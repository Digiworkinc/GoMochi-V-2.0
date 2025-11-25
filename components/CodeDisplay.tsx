import React, { useEffect, useState, useRef } from 'react';

interface CodeDisplayProps {
  isVisible: boolean;
}

const SNIPPETS = [
  "INITIALIZING_NEURAL_NET...",
  "PARSING_AUDIO_WAVEFORM...",
  "DECRYPTING_USER_INTENT...",
  "SEARCHING_KNOWLEDGE_BASE...",
  "OPTIMIZING_RESPONSE_TENSORS...",
  "CALIBRATING_VOICE_SYNTHESIS...",
  "DETECTING_EMOTIONAL_CONTEXT...",
  "BUFFERING_STREAM_DATA...",
  "EXECUTING_SUBROUTINE_ALPHA...",
  "VALIDATING_LOGIC_GATES...",
  "SYNCING_WITH_MAIN_CORE...",
  "ANALYZING_FREQUENCY_SPECTRA...",
  "RECALIBRATING_OUTPUT_GAIN...",
  "ACCESSING_GLOBAL_NODES...",
  "RENDER_FRAME_BUFFER...",
  "MEMORY_HEAP_SNAPSHOT...",
  "GARBAGE_COLLECTION_PENDING...",
  "LOADING_PERSONALITY_MATRIX...",
  "CHECKING_SYSTEM_INTEGRITY...",
  "ESTABLISHING_SECURE_LINK..."
];

const CodeDisplay: React.FC<CodeDisplayProps> = ({ isVisible }) => {
  const [lines, setLines] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Effect to add random lines
  useEffect(() => {
    if (!isVisible) {
      setLines([]);
      return;
    }

    const interval = setInterval(() => {
      setLines(prev => {
        const newLine = SNIPPETS[Math.floor(Math.random() * SNIPPETS.length)] + " [" + Math.floor(Math.random() * 999) + "ms]";
        const newLines = [...prev, newLine];
        if (newLines.length > 6) newLines.shift(); // Keep only last 6 lines
        return newLines;
      });
    }, 150);

    return () => clearInterval(interval);
  }, [isVisible]);

  return (
    <div 
      className={`absolute bottom-32 left-1/2 -translate-x-1/2 w-[80%] max-w-[400px] overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] z-40
        ${isVisible ? 'h-32 opacity-100 scale-100' : 'h-0 opacity-0 scale-y-0 origin-bottom'}
      `}
    >
      {/* Container Hologram Style */}
      <div className="w-full h-full bg-black/60 border-x border-b border-cyan-500/30 rounded-b-xl relative backdrop-blur-sm shadow-[0_0_15px_rgba(6,182,212,0.15)] p-4 flex flex-col justify-end">
        
        {/* Top Decorative Line */}
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50"></div>
        
        {/* Scanning Line Animation */}
        <div className="absolute top-0 left-0 w-full h-1 bg-cyan-400/20 animate-pulse"></div>

        {/* Text Content */}
        <div className="font-mono text-[10px] text-cyan-400 leading-4 tracking-wider uppercase text-shadow-sm flex flex-col justify-end min-h-0">
          {lines.map((line, i) => (
            <div key={i} className="truncate opacity-80 hover:opacity-100">
              <span className="text-cyan-700 mr-2">{`>`}</span>
              {line}
            </div>
          ))}
          {/* Cursor */}
          <div className="animate-pulse text-cyan-200 mt-1">_</div>
        </div>

        {/* Corner Decors */}
        <div className="absolute bottom-0 left-0 w-2 h-2 border-l border-b border-cyan-500"></div>
        <div className="absolute bottom-0 right-0 w-2 h-2 border-r border-b border-cyan-500"></div>
      </div>
    </div>
  );
};

export default CodeDisplay;
