import React, { useEffect, useState } from 'react';

interface FileDownloadUIProps {
  isVisible: boolean;
  filename: string;
}

const FileDownloadUI: React.FC<FileDownloadUIProps> = ({ isVisible, filename }) => {
  const [status, setStatus] = useState<'initializing' | 'compiling' | 'transferring' | 'complete'>('initializing');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (isVisible) {
      setStatus('initializing');
      setProgress(0);

      // Simulate download sequence
      setTimeout(() => setStatus('compiling'), 500);
      
      const interval = setInterval(() => {
        setProgress(prev => {
           if (prev >= 100) {
               clearInterval(interval);
               return 100;
           }
           return prev + 2; // Speed of download simulation
        });
      }, 50);

      setTimeout(() => setStatus('transferring'), 1500);
      setTimeout(() => setStatus('complete'), 3500);

      return () => clearInterval(interval);
    } else {
        setProgress(0);
    }
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    // Positioning: Top Right corner, avoiding the center Avatar
    <div className="fixed top-8 right-8 z-[90] pointer-events-none w-64">
      
      {/* Main HUD Container */}
      <div className={`relative bg-black/40 backdrop-blur-md border border-cyan-500/30 rounded-lg p-4 transition-all duration-500 overflow-hidden
          ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
      `}>
        
        {/* Decorative Corner Lines */}
        <div className="absolute top-0 left-0 w-2 h-2 border-l-2 border-t-2 border-cyan-400"></div>
        <div className="absolute top-0 right-0 w-2 h-2 border-r-2 border-t-2 border-cyan-400"></div>
        <div className="absolute bottom-0 left-0 w-2 h-2 border-l-2 border-b-2 border-cyan-400"></div>
        <div className="absolute bottom-0 right-0 w-2 h-2 border-r-2 border-b-2 border-cyan-400"></div>

        {/* Scan Line Background */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-cyan-500/5 to-transparent animate-scan"></div>

        <div className="flex items-center gap-4 relative z-10">
            
            {/* 3D Holographic Icon */}
            <div className="relative w-12 h-12 flex items-center justify-center perspective-[100px]">
                 {/* Spinning Cube Wireframe */}
                 <div className={`w-8 h-8 border border-cyan-400 absolute animate-spin-3d ${status === 'complete' ? 'border-green-400' : 'border-cyan-400'}`}></div>
                 <div className={`w-8 h-8 border border-cyan-600/50 absolute animate-spin-reverse ${status === 'complete' ? 'border-green-600/50' : 'border-cyan-600/50'}`}></div>
                 
                 {/* Center Dot */}
                 <div className={`w-2 h-2 rounded-full shadow-[0_0_10px_currentColor] animate-pulse ${status === 'complete' ? 'bg-green-400 text-green-400' : 'bg-cyan-400 text-cyan-400'}`}></div>
            </div>

            {/* Text Info */}
            <div className="flex-1 min-w-0">
                <div className="text-[10px] font-mono text-cyan-600 uppercase tracking-widest mb-1">
                    {status === 'initializing' && "HANDSHAKE..."}
                    {status === 'compiling' && "ENCRYPTING..."}
                    {status === 'transferring' && "DOWNLOADING..."}
                    {status === 'complete' && "SAVED_TO_DISK"}
                </div>
                
                {/* Filename with truncation */}
                <div className={`text-xs font-bold truncate font-mono ${status === 'complete' ? 'text-green-400' : 'text-cyan-100'}`}>
                    {filename}
                </div>
            </div>
        </div>

        {/* Progress Bar System */}
        <div className="mt-3 relative h-1 bg-cyan-900/40 w-full overflow-hidden rounded-full">
            <div 
                className={`h-full shadow-[0_0_10px_currentColor] transition-all duration-100 ease-linear ${status === 'complete' ? 'bg-green-500 text-green-500' : 'bg-cyan-400 text-cyan-400'}`}
                style={{ width: `${progress}%` }}
            ></div>
        </div>

        {/* Data Stream Details (Decorative) */}
        <div className="flex justify-between mt-2 text-[8px] font-mono text-cyan-700">
            <span>PKT: {Math.floor(progress * 12.5)}MB</span>
            <span>{status === 'complete' ? '100%' : `${Math.floor(progress)}%`}</span>
        </div>

      </div>

      {/* Connecting Line to 'Off screen' (Top) to anchor it visually */}
      <div className={`absolute -top-8 right-8 w-[1px] h-8 bg-cyan-500/50 transition-all duration-500 ${isVisible ? 'h-8 opacity-100' : 'h-0 opacity-0'}`}></div>
    </div>
  );
};

export default FileDownloadUI;