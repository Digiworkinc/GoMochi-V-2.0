import React, { useState, useRef, useEffect, useCallback } from 'react';
import { LiveService } from './services/liveService';
import Avatar from './components/Avatar';
import Controls from './components/Controls';
import CodeDisplay from './components/CodeDisplay';
import SystemOverlay from './components/SystemOverlay';
import FileDownloadUI from './components/FileDownloadUI';
import { playSystemSound } from './utils/soundEffects';
import { AppStatus, FileDownloadEvent } from './types';

const App: React.FC = () => {
  const [status, setStatus] = useState<AppStatus>(AppStatus.DISCONNECTED);
  const [inputVolume, setInputVolume] = useState(0); 
  const [outputVolume, setOutputVolume] = useState(0);
  const [frequency, setFrequency] = useState(0); 
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Logic for Thinking State (Code Display)
  const [isThinking, setIsThinking] = useState(false);
  
  // Logic for Overlay System (Boot/Shutdown)
  const [overlayMode, setOverlayMode] = useState<'boot' | 'shutdown' | 'none'>('none');

  // Logic for File Download
  const [downloadState, setDownloadState] = useState<{ isVisible: boolean, filename: string }>({ isVisible: false, filename: '' });

  const liveServiceRef = useRef<LiveService | null>(null);

  // Animation Loop for Smooth Visualization
  useEffect(() => {
    let animationFrameId: number;
    
    const loop = () => {
      if (liveServiceRef.current && status === AppStatus.CONNECTED) {
          // Poll the service for real-time audio data
          const visuals = liveServiceRef.current.getOutputVisuals();
          
          // Smooth the volume transition slightly
          setOutputVolume(prev => prev + (visuals.volume - prev) * 0.3);
          setFrequency(visuals.frequency);
          
          // Update input volume for logic
          setInputVolume(visuals.inputVolume);

      } else {
          setOutputVolume(0);
          setInputVolume(0);
      }
      animationFrameId = requestAnimationFrame(loop);
    };
    
    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [status]);

  // Update Thinking Logic based on volume
  useEffect(() => {
    // Thresholds
    const INPUT_THRESHOLD = 0.02; // Level detected when speaking
    const OUTPUT_THRESHOLD = 0.01; // Level detected when AI responding

    if (status !== AppStatus.CONNECTED) {
        setIsThinking(false);
        return;
    }

    // If User is speaking -> Activate Display (Listening/Analyzing)
    if (inputVolume > INPUT_THRESHOLD) {
        if (!isThinking) setIsThinking(true);
    } 
    // If AI starts speaking -> Deactivate Display (Responding)
    else if (outputVolume > OUTPUT_THRESHOLD) {
        if (isThinking) setIsThinking(false);
    }
    
  }, [inputVolume, outputVolume, isThinking, status]);

  const handleStatusChange = useCallback((newStatus: string) => {
    switch (newStatus) {
        case 'connecting': setStatus(AppStatus.CONNECTING); break;
        case 'connected': setStatus(AppStatus.CONNECTED); break;
        case 'disconnected': setStatus(AppStatus.DISCONNECTED); break;
        case 'error': setStatus(AppStatus.ERROR); break;
        default: setStatus(AppStatus.DISCONNECTED);
    }
    // Reset thinking on disconnect
    if (newStatus === 'disconnected' || newStatus === 'error') {
        setIsThinking(false);
    }
  }, []);

  const handleError = useCallback((msg: string) => {
    console.error("App Error:", msg);
    let finalMsg = msg;
    
    // Catch common permission/key errors specifically
    if (msg.toLowerCase().includes('permission') || msg.includes('403')) {
        finalMsg = "Izin Ditolak: Cek API Key & Billing GCP";
    } else if (msg.toLowerCase().includes('network')) {
        finalMsg = "Masalah Koneksi: Cek Internet/API Key";
    }
    
    setErrorMessage(finalMsg);
    setStatus(AppStatus.ERROR);
    setIsThinking(false);
    
    // Clear error after 5s
    setTimeout(() => setErrorMessage(null), 8000);
  }, []);

  const handleFileDownload = useCallback((data: FileDownloadEvent) => {
    // 1. Trigger Animation
    setDownloadState({ isVisible: true, filename: data.filename });

    // 2. Generate and Download after a small delay (to match animation)
    setTimeout(() => {
        try {
            // HTML Template to mimic Word Doc
            const preHtml = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Export HTML to Word Document with JavaScript</title></head><body>";
            const postHtml = "</body></html>";
            
            // Convert newlines to breaks for HTML
            const formattedContent = data.content.replace(/\n/g, "<br/>");
            
            const html = preHtml + `<div style="font-family: Calibri, sans-serif;">${formattedContent}</div>` + postHtml;

            const blob = new Blob(['\ufeff', html], {
                type: 'application/msword'
            });
            
            // Create download link
            const url = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(html);
            const downloadLink = document.createElement("a");
            document.body.appendChild(downloadLink);
            
            // Handle IE10+ specific method
            const nav = navigator as any;
            if (nav.msSaveOrOpenBlob) {
                nav.msSaveOrOpenBlob(blob, data.filename);
            } else {
                downloadLink.href = url;
                downloadLink.download = data.filename;
                downloadLink.click();
            }
            
            document.body.removeChild(downloadLink);
        } catch(e) {
            console.error("Download failed", e);
        }

        // 3. Hide animation after done
        setTimeout(() => {
            setDownloadState({ isVisible: false, filename: '' });
        }, 3000);

    }, 1500); // Wait for "Generating" animation
  }, []);

  const connect = async () => {
    // 1. Start Boot Sequence
    setOverlayMode('boot');
    playSystemSound('startup');

    // 2. Wait for animation to finish
    // Phase 1 (Loading): ~2000ms
    // Phase 2 (Battery): 5 steps * 800ms = 4000ms (Slowed down from 400ms)
    // Total Wait = ~6500ms + buffer -> 7000ms
    setTimeout(async () => {
        try {
            if (liveServiceRef.current) {
              await liveServiceRef.current.disconnect();
              liveServiceRef.current = null;
            }
            
            setOverlayMode('none'); // Hide overlay

            liveServiceRef.current = new LiveService();
            await liveServiceRef.current.connect(handleStatusChange, handleError, handleFileDownload);
            setIsThinking(true); // Assume thinking/waiting for first input
        } catch (e: any) {
            setOverlayMode('none');
            handleError(e.message || "Gagal memulai sesi");
        }
    }, 7000); // INCREASED TIMEOUT
  };

  const disconnect = async () => {
    // 1. Start Shutdown Sequence
    setOverlayMode('shutdown');
    playSystemSound('shutdown');

    // 2. Wait for animation (e.g. 1 second)
    setTimeout(async () => {
        if (liveServiceRef.current) {
          await liveServiceRef.current.disconnect();
          setStatus(AppStatus.DISCONNECTED);
          setIsThinking(false);
        }
        setOverlayMode('none'); // Reset overlay
    }, 1200);
  };

  useEffect(() => {
    return () => {
      if (liveServiceRef.current) {
        liveServiceRef.current.disconnect();
      }
    };
  }, []);

  return (
    <div className="relative h-full w-full bg-gradient-to-b from-gray-900 to-black flex flex-col items-center justify-center overflow-hidden">
      
      {/* Overlay System (Boot/Shutdown) */}
      <SystemOverlay mode={overlayMode} />
      
      {/* File Download Animation */}
      <FileDownloadUI isVisible={downloadState.isVisible} filename={downloadState.filename} />

      {/* Background Ambient Effect */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
         <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-[100px] transition-all duration-1000 ${status === AppStatus.CONNECTED ? 'scale-150 opacity-30' : 'scale-100 opacity-10'}`}></div>
      </div>

      {/* Main Content */}
      <main className={`flex-1 flex flex-col items-center justify-center w-full z-10 pb-20 transition-opacity duration-500 ${overlayMode !== 'none' ? 'opacity-0' : 'opacity-100'}`}>
        <Avatar 
            status={status} 
            inputVolume={inputVolume} 
            outputVolume={outputVolume} 
            frequency={frequency}
        />
        
        {/* Holographic Code Display */}
        {/* Shows when thinking (user speaking or waiting) AND AI is not speaking */}
        <CodeDisplay isVisible={isThinking && outputVolume <= 0.01 && !downloadState.isVisible} />

        {errorMessage && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-4 bg-red-600/90 text-white rounded-xl text-sm font-semibold shadow-2xl animate-bounce text-center max-w-[90%] border border-red-400">
                <div className="font-bold mb-1">TERJADI KESALAHAN</div>
                {errorMessage}
            </div>
        )}
      </main>

      <Controls 
        status={status} 
        onConnect={connect} 
        onDisconnect={disconnect} 
      />
      
      {!process.env.API_KEY && (
        <div className="absolute top-0 left-0 w-full h-full bg-black/90 z-[100] flex items-center justify-center text-white p-8 text-center">
          <div>
            <h2 className="text-2xl font-bold text-red-500 mb-4">Missing API Key</h2>
            <p>Please configure process.env.API_KEY in your environment.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;