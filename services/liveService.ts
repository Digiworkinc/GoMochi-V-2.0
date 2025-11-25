import { GoogleGenAI, LiveServerMessage, FunctionDeclaration, Type } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';
import { FileDownloadEvent } from '../types';

export class LiveService {
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private inputSource: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private outputNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private inputAnalyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private stopFlag = false;
  private isConnected = false;
  
  // Buffering for transmission
  private pcmBuffer: Float32Array = new Float32Array(0);
  // LARGE CHUNK SIZE: 8192 samples at 16kHz is ~512ms. 
  // Larger chunks = fewer network requests = stable connection.
  private readonly TARGET_CHUNK_SIZE = 8192; 

  // Data arrays for visualization
  private dataArray: Uint8Array | null = null;
  private inputDataArray: Uint8Array | null = null;

  async connect(
    onStatusChange: (status: string) => void,
    onError: (error: string) => void,
    onFileDownload: (data: FileDownloadEvent) => void
  ) {
    // Ensure clean state before starting
    await this.disconnect();
    
    this.stopFlag = false;
    this.isConnected = false;
    onStatusChange('connecting');

    try {
      const apiKey = process.env.API_KEY;
      if (!apiKey) {
        throw new Error("API Key tidak ditemukan di environment variables");
      }

      const ai = new GoogleGenAI({ apiKey });

      // Initialize Audio Contexts
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.inputAudioContext = new AudioContextClass();
      this.outputAudioContext = new AudioContextClass();
      
      // Resume contexts immediately (needed for some browsers)
      if (this.inputAudioContext.state === 'suspended') await this.inputAudioContext.resume();
      if (this.outputAudioContext.state === 'suspended') await this.outputAudioContext.resume();

      // --- Output Audio Setup ---
      this.outputNode = this.outputAudioContext.createGain();
      this.analyser = this.outputAudioContext.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.4;
      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.connect(this.outputNode);
      this.outputNode.connect(this.outputAudioContext.destination);

      // --- Input Audio Setup ---
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        throw new Error("Gagal mengakses mikrofon. Periksa izin browser.");
      }

      // RACE CONDITION CHECK: Abort if stopped during await
      if (this.stopFlag) {
         this.stream?.getTracks().forEach(t => t.stop());
         return; 
      }
      
      if (!this.inputAudioContext) {
          throw new Error("Audio Context invalid");
      }

      this.inputSource = this.inputAudioContext.createMediaStreamSource(this.stream);
      
      // Visualization Analyser (Input)
      this.inputAnalyser = this.inputAudioContext.createAnalyser();
      this.inputAnalyser.fftSize = 256;
      this.inputDataArray = new Uint8Array(this.inputAnalyser.frequencyBinCount);
      this.inputSource.connect(this.inputAnalyser);

      // Processor Setup
      // 4096 buffer size reduces main thread load
      this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);
      this.inputSource.connect(this.processor);
      this.processor.connect(this.inputAudioContext.destination);

      // --- TOOL DEFINITION ---
      // Use Type enums strictly to prevent protocol errors
      const createDocTool: FunctionDeclaration = {
        name: "create_word_document",
        description: "Use this tool to create and save a Word document (.docx) when the user asks to save notes, summaries, or specific text.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            content: {
              type: Type.STRING,
              description: "The full content to write into the document. Format it nicely with sections if needed.",
            },
            filename: {
              type: Type.STRING,
              description: "A short, descriptive filename ending in .doc or .docx (e.g., 'Meeting_Notes.doc').",
            }
          },
          required: ["content", "filename"],
        }
      };

      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: ['AUDIO'] as any, // Use String Literal for safety
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
          },
          systemInstruction: `Kamu adalah Mochi, teman robot yang SANGAT BERSEMANGAT dan CERDAS.
          
          Instruksi Khusus:
          1. Suaramu di-lock pada kecepatan 1.5x (sangat cepat).
          2. Kamu harus menyesuaikan gaya bicaramu: Ceria, Antusias, dan Ringkas.
          3. Jika user meminta untuk membuat catatan atau menyimpan percakapan, GUNAKAN tool 'create_word_document'.
          4. Beritahu user saat kamu sedang membuat filenya.
          5. TUGAS WAJIB: Sesaat setelah koneksi dimulai, kamu HARUS langsung menyapa (tanpa menunggu input user) dengan kalimat persis ini: "Halo, aku mochi, sudah aktif, siap ngobrol... Hehe"
          
          6. INFORMASI PENTING IDENTITASMU (WAJIB DIGUNAKAN JIKA DITANYA TENTANG MOCHI/IDENTITAS/PEMBUAT):
             Jika user bertanya "Siapa Mochi?", "Siapa pembuatmu?", "Tentang aplikasi ini", atau "Info developer", kamu harus menjawab dengan data berikut secara jelas namun tetap ceria:
             - Ide Konsep: Eleazar Agung
             - Produksi: Digiwork
             - Pengolahan Program: AI Gemini
             - API Key: Gemini Studio
             - Information Product & Software Development: Digiwork (Nomor Telepon: 087 878 234 307)
          `,
          tools: [{ functionDeclarations: [createDocTool] }],
        },
      };

      const sessionPromise = ai.live.connect({
        model: config.model,
        config: config.config,
        callbacks: {
          onopen: () => {
            if (this.stopFlag) return;
            console.log("Session Opened");
            this.isConnected = true;
            onStatusChange('connected');
            
            // Start streaming only after connection is confirmed AND SUBSTANTIAL delay 
            // to allow server handshake to fully complete.
            if (this.inputAudioContext) {
                setTimeout(() => {
                   if (!this.stopFlag && this.isConnected && this.inputAudioContext) {
                       this.startStreaming(sessionPromise, this.inputAudioContext.sampleRate);
                   }
                }, 2000); // Increased delay to 2s for stability
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            if (this.stopFlag) return;

            // Handle Tool Calls (Function Calling)
            if (message.toolCall) {
                console.log("Tool Call Received:", message.toolCall);
                const responses = [];
                
                for (const fc of message.toolCall.functionCalls) {
                    if (fc.name === 'create_word_document') {
                        const { content, filename } = fc.args as any;
                        // Trigger Callback to Frontend
                        onFileDownload({ content, filename });
                        
                        responses.push({
                            id: fc.id,
                            name: fc.name,
                            response: { result: "File created and download initiated successfully." }
                        });
                    }
                }

                // Send Response back to model so conversation continues
                sessionPromise.then(session => {
                    session.sendToolResponse({
                        functionResponses: responses
                    });
                });
            }

            await this.handleServerMessage(message);
          },
          onclose: (e) => {
            console.log("Session Closed", e);
            if (!this.stopFlag) {
                this.isConnected = false;
                onStatusChange('disconnected');
            }
          },
          onerror: (e: ErrorEvent) => {
            console.error("Session Error:", e);
            if (!this.stopFlag) {
              const msg = (e as any).message || "Connection Error";
              // SUPPRESS Common Transient Network Errors to prevent UI Flash
              if (!msg.includes('aborted') && !msg.includes('close') && !msg.includes('Network error')) {
                  onError(msg);
              } else if (msg.includes('Network error')) {
                  console.warn("Suppressed transient network error");
              }
            }
          },
        },
      });

      // Handle Initial Connection Failures
      sessionPromise.catch(err => {
          console.error("Handshake Failed:", err);
          if (!this.stopFlag) {
             let msg = "Gagal terhubung ke server.";
             if (err.message?.includes('403') || err.message?.includes('permission')) {
                 msg = "Akses Ditolak: Cek API Key & Billing Project.";
             } else if (err.message?.includes('Network')) {
                 msg = "Network Error: Koneksi Internet/WebSocket bermasalah.";
             }
             onError(msg);
             onStatusChange('error');
             this.disconnect();
          }
      });

    } catch (error: any) {
      console.error("Setup Error:", error);
      this.disconnect();
      onError(error.message || "Gagal inisialisasi sistem");
      onStatusChange('error');
    }
  }

  // --- Audio Processing & Streaming ---

  private downsampleTo16k(buffer: Float32Array, inputRate: number): Float32Array {
    if (inputRate === 16000) return buffer;
    
    const ratio = inputRate / 16000;
    const newLength = Math.ceil(buffer.length / ratio);
    const result = new Float32Array(newLength);
    
    for (let i = 0; i < newLength; i++) {
      const offset = Math.floor(i * ratio);
      if (offset < buffer.length) {
          result[i] = buffer[offset];
      }
    }
    return result;
  }

  private startStreaming(sessionPromise: Promise<any>, inputSampleRate: number) {
    if (!this.processor) return;

    // Reset buffer
    this.pcmBuffer = new Float32Array(0);

    this.processor.onaudioprocess = (e) => {
      if (this.stopFlag || !this.isConnected) return;
      
      const inputData = e.inputBuffer.getChannelData(0);
      
      // 1. Downsample to 16kHz standard
      const downsampled = this.downsampleTo16k(inputData, inputSampleRate);
      
      // 2. Accumulate in buffer
      const newBuffer = new Float32Array(this.pcmBuffer.length + downsampled.length);
      newBuffer.set(this.pcmBuffer);
      newBuffer.set(downsampled, this.pcmBuffer.length);
      this.pcmBuffer = newBuffer;

      // 3. Send when we have enough data (Chunking)
      if (this.pcmBuffer.length >= this.TARGET_CHUNK_SIZE) {
          const chunkToSend = this.pcmBuffer.slice(0, this.TARGET_CHUNK_SIZE);
          this.pcmBuffer = this.pcmBuffer.slice(this.TARGET_CHUNK_SIZE);
          
          const pcmBlob = createBlob(chunkToSend, 16000);
          
          sessionPromise.then((session) => {
            // Check connection state again inside the promise resolution
            if (!this.stopFlag && this.isConnected) {
                try {
                    session.sendRealtimeInput({ media: pcmBlob });
                } catch (err) {
                    // SILENTLY CATCH send errors to prevent App crash on "Network Error"
                    // This allows the socket to potentially recover or close gracefully
                    console.warn("Packet send failed (ignoring to maintain stability):", err);
                }
            }
          }).catch(err => {
             // Catch promise rejections silently for send errors
             // If the session promise itself failed, we should stop trying to send
             this.isConnected = false;
          });
      }
    };
  }

  // --- Output Handling ---

  private async handleServerMessage(message: LiveServerMessage) {
    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    
    if (base64Audio && this.outputAudioContext && this.analyser) {
      if (this.outputAudioContext.state === 'closed') return;

      try {
        const audioData = decode(base64Audio);
        const audioBuffer = await decodeAudioData(audioData, this.outputAudioContext, 24000, 1);
        
        // Ensure accurate timing
        this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);

        const source = this.outputAudioContext.createBufferSource();
        source.buffer = audioBuffer;
        
        // LOCKED: 1.5x Speed as requested
        source.playbackRate.value = 1.5;

        source.connect(this.analyser);
        
        source.addEventListener('ended', () => {
          this.activeSources.delete(source);
        });

        source.start(this.nextStartTime);
        
        // Adjust duration calculation for playback rate
        this.nextStartTime += (audioBuffer.duration / 1.5);
        this.activeSources.add(source);

      } catch (e) {
        console.error("Playback Error", e);
      }
    }

    if (message.serverContent?.interrupted) {
      this.stopAudioOutput();
    }
  }

  private stopAudioOutput() {
    this.activeSources.forEach(s => {
        try { s.stop(); } catch(e) {}
    });
    this.activeSources.clear();
    if (this.outputAudioContext) {
        this.nextStartTime = this.outputAudioContext.currentTime;
    }
  }

  // --- Visualization Data ---

  getOutputVisuals() {
    let outputVol = 0;
    let freqBalance = 0;
    let inputVol = 0;

    if (this.analyser && this.dataArray) {
        this.analyser.getByteFrequencyData(this.dataArray);
        let sum = 0;
        let highSum = 0;
        const binCount = this.dataArray.length;
        for (let i = 0; i < binCount; i++) {
            sum += this.dataArray[i];
            if (i > binCount / 2) highSum += this.dataArray[i];
        }
        outputVol = (sum / binCount) / 255;
        freqBalance = highSum / (sum || 1); // Ratio of high freq
    }

    if (this.inputAnalyser && this.inputDataArray) {
        this.inputAnalyser.getByteFrequencyData(this.inputDataArray);
        let sum = 0;
        for (let i = 0; i < this.inputDataArray.length; i++) {
            sum += this.inputDataArray[i];
        }
        inputVol = (sum / this.inputDataArray.length) / 255;
    }

    return { volume: outputVol, frequency: freqBalance, inputVolume: inputVol };
  }

  // --- Cleanup ---

  async disconnect() {
    this.stopFlag = true;
    this.isConnected = false;
    
    this.stopAudioOutput();

    if (this.processor) {
        this.processor.disconnect();
        this.processor.onaudioprocess = null;
        this.processor = null;
    }

    if (this.inputSource) {
        try { this.inputSource.disconnect(); } catch(e) {}
        this.inputSource = null;
    }

    if (this.stream) {
        this.stream.getTracks().forEach(t => t.stop());
        this.stream = null;
    }

    if (this.inputAudioContext && this.inputAudioContext.state !== 'closed') {
        try { await this.inputAudioContext.close(); } catch(e) {}
    }
    
    if (this.outputAudioContext && this.outputAudioContext.state !== 'closed') {
        try { await this.outputAudioContext.close(); } catch(e) {}
    }

    this.inputAudioContext = null;
    this.outputAudioContext = null;
    this.analyser = null;
    this.outputNode = null;
    this.inputAnalyser = null;
    this.pcmBuffer = new Float32Array(0);
  }
}