import React, { useMemo, useEffect, useState, useRef } from 'react';

interface AvatarProps {
  status: string;
  inputVolume: number;
  outputVolume: number;
  frequency: number; // New prop for tone/pitch
}

type DeepIdleType = 'none' | 'laser' | 'gum' | 'steam';

const Avatar: React.FC<AvatarProps> = ({ status, inputVolume, outputVolume, frequency }) => {
  
  const isSpeaking = outputVolume > 0.01;
  const isSleeping = status === 'disconnected' || status === 'error';

  // --- Idle Logic ---
  const [idleAction, setIdleAction] = useState<'none' | 'whistle' | 'lookLeft' | 'lookRight'>('none');
  const [blinkState, setBlinkState] = useState(false);
  
  // --- Deep Idle (Save Mode) Logic ---
  const [deepIdleMode, setDeepIdleMode] = useState<DeepIdleType>('none');
  const lastActivityRef = useRef<number>(Date.now());

  // REFS for Interval State (Crucial for preventing re-render loops)
  const stateRef = useRef({
      isSpeaking,
      isSleeping,
      inputVolume,
      deepIdleMode,
      idleAction
  });

  // Keep refs synced with props
  useEffect(() => {
      stateRef.current = { isSpeaking, isSleeping, inputVolume, deepIdleMode, idleAction };
  }, [isSpeaking, isSleeping, inputVolume, deepIdleMode, idleAction]);

  // Reset timer on activity (Listening or Speaking)
  useEffect(() => {
    // Threshold increased to 0.05 to ignore mic static noise more aggressively
    if (isSpeaking || inputVolume > 0.05) {
        lastActivityRef.current = Date.now();
        if (stateRef.current.deepIdleMode !== 'none') {
            setDeepIdleMode('none');
        }
        if (stateRef.current.idleAction !== 'none') {
            setIdleAction('none');
        }
    }
  }, [isSpeaking, inputVolume]);

  // --- LOOP: Check for Deep Idle (3 Minutes) ---
  useEffect(() => {
    const interval = setInterval(() => {
        const { isSleeping, deepIdleMode } = stateRef.current;
        if (isSleeping) return;

        const now = Date.now();
        const diff = now - lastActivityRef.current;
        
        // 3 Minutes = 180000ms
        if (diff > 180000 && deepIdleMode === 'none') {
            const r = Math.floor(Math.random() * 3);
            if (r === 0) setDeepIdleMode('laser');
            else if (r === 1) setDeepIdleMode('gum');
            else setDeepIdleMode('steam');
        }
    }, 1000);

    return () => clearInterval(interval);
  }, []); // Empty dependency array ensures interval persists


  // --- LOOP: Regular Idle Animation (Short Term) ---
  useEffect(() => {
    const interval = setInterval(() => {
      const { isSleeping, isSpeaking, inputVolume, deepIdleMode, idleAction } = stateRef.current;

      // If doing something else, skip
      if (isSleeping || isSpeaking || inputVolume > 0.05 || deepIdleMode !== 'none' || idleAction !== 'none') {
        return;
      }

      // Random chance to trigger idle action
      const rand = Math.random();
      if (rand > 0.6) { // 40% chance every 3 seconds
        const actions: ('whistle' | 'lookLeft' | 'lookRight')[] = ['whistle', 'lookLeft', 'lookRight'];
        const action = actions[Math.floor(Math.random() * actions.length)];
        
        setIdleAction(action);
        
        // Reset action after animation duration
        setTimeout(() => {
            setIdleAction('none');
        }, 2000);
      }
    }, 3000); // Check every 3 seconds

    return () => clearInterval(interval);
  }, []); // Empty dependency array ensures interval persists

  // Random Blink
  useEffect(() => {
    const blinkLoop = () => {
      const { isSleeping, deepIdleMode } = stateRef.current;
      
      if (!isSleeping && deepIdleMode !== 'laser') {
         setBlinkState(true);
         setTimeout(() => setBlinkState(false), 200);
      }
      
      const nextBlink = Math.random() * 3000 + 2000;
      setTimeout(blinkLoop, nextBlink);
    };
    
    const t = setTimeout(blinkLoop, 1000);
    return () => clearTimeout(t);
  }, []);

  // --- Visual Calculations ---

  // Mouth Height & Width based on Volume AND Frequency
  const mouthStyle = useMemo(() => {
      if (isSleeping) return { width: '30px', height: '4px' }; 
      if (deepIdleMode !== 'none') {
          if (deepIdleMode === 'gum') return { width: '20px', height: '10px' }; 
          if (deepIdleMode === 'steam') return { width: '40px', height: '40px', borderRadius: '50%' }; 
          if (deepIdleMode === 'laser') return { width: '30px', height: '4px' }; 
      }
      
      if (idleAction === 'whistle') return { width: '15px', height: '15px', borderRadius: '50%' };

      if (isSpeaking) {
          const baseOpen = Math.min(60, Math.max(8, outputVolume * 300));
          const freqFactor = Math.min(1, Math.max(0, frequency));
          const widthMod = 1 - (freqFactor * 0.5); 
          const heightMod = 1 + (freqFactor * 0.8); 
          
          const w = Math.max(20, (baseOpen * 1.5) * widthMod);
          const h = Math.max(8, baseOpen * heightMod);

          return { width: `${w}px`, height: `${h}px` };
      }

      return { width: '40px', height: '8px' };
  }, [isSpeaking, outputVolume, isSleeping, idleAction, frequency, deepIdleMode]);


  // Eye Logic
  const eyeHeight = isSleeping || blinkState ? '4px' : '50px';
  const eyeWidth = '36px';
  
  const eyeTransform = useMemo(() => {
      if (deepIdleMode === 'laser') return 'translateX(0)'; 
      if (idleAction === 'lookLeft') return 'translateX(-15px)';
      if (idleAction === 'lookRight') return 'translateX(15px)';
      return 'translateX(0)';
  }, [idleAction, deepIdleMode]);

  const eyeContainerScale = useMemo(() => {
      if (isSleeping) return 1;
      if (inputVolume > 0.1) return 1.3; 
      return 1;
  }, [inputVolume, isSleeping]);


  // Theme Colors
  const themeClass = useMemo(() => {
      if (status === 'error') return 'bg-red-500 shadow-[0_0_30px_rgba(239,68,68,0.6)]';
      if (status === 'connecting') return 'bg-yellow-400 shadow-[0_0_30px_rgba(250,204,21,0.6)]';
      if (status === 'connected') return 'bg-cyan-300 shadow-[0_0_50px_rgba(34,211,238,0.6)]';
      return 'bg-gray-600 opacity-40';
  }, [status]);

  // Background Stars
  const stars = useMemo(() => {
    return Array.from({ length: 20 }).map((_, i) => ({
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      delay: `${Math.random() * 3}s`,
      size: Math.random() > 0.5 ? 'w-1 h-1' : 'w-0.5 h-0.5'
    }));
  }, []);

  // --- RENDER STANDBY LOGO (Sleeping) ---
  if (isSleeping) {
      return (
        <div className="relative flex items-center justify-center w-full h-full">
            <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
                {stars.map((s, i) => (
                    <div 
                        key={i}
                        className={`absolute bg-cyan-900 rounded-full animate-twinkle ${s.size}`}
                        style={{ left: s.left, top: s.top, animationDelay: s.delay }}
                    />
                ))}
            </div>
            <div className="relative animate-float">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-cyan-500 rounded-full blur-[40px] opacity-20 animate-pulse"></div>
                <div className="relative w-40 h-40 rounded-full border border-cyan-500/30 bg-black/40 backdrop-blur-sm flex flex-col items-center justify-center shadow-[0_0_25px_rgba(34,211,238,0.15)_inset]">
                    <div className="absolute inset-2 border border-dashed border-cyan-400/20 rounded-full animate-spin-slow"></div>
                    <div className="absolute inset-4 border border-cyan-500/10 rounded-full animate-spin-reverse opacity-50"></div>
                    <div className="z-10 flex flex-col items-center gap-1 mt-2">
                        <div className="text-3xl text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.6)] animate-wiggle" style={{ animationDuration: '3s' }}>
                            ( ᴗ ⏑ ᴗ )
                        </div>
                        <div className="text-xl font-black tracking-[0.2em] text-cyan-100 font-mono drop-shadow-md">
                            MOCHI
                        </div>
                        <div className="text-[7px] text-cyan-500 uppercase tracking-widest bg-cyan-900/30 px-2 py-0.5 rounded-full border border-cyan-700/30 mt-1">
                            SLEEP MODE
                        </div>
                    </div>
                </div>
                <div className="absolute -top-4 -right-4 pointer-events-none">
                    <div className="absolute text-cyan-400 font-mono text-lg animate-float-up" style={{animationDelay: '0s', left: '0px', top: '0px'}}>z</div>
                    <div className="absolute text-cyan-600 font-mono text-sm animate-float-up" style={{animationDelay: '1.5s', left: '15px', top: '-15px'}}>z</div>
                </div>
            </div>
        </div>
      );
  }

  // --- RENDER ACTIVE AVATAR ---
  return (
    <div className="relative flex items-center justify-center w-full h-full">
      
      {/* Background Particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {stars.map((s, i) => (
            <div 
                key={i}
                className={`absolute bg-cyan-200 rounded-full animate-twinkle ${s.size}`}
                style={{ left: s.left, top: s.top, animationDelay: s.delay }}
            />
        ))}
      </div>

      <div className={`absolute w-[350px] h-[350px] rounded-full bg-gradient-to-r from-yellow-300 via-cyan-400 to-purple-500 blur-[60px] opacity-0 transition-opacity duration-500 ${isSpeaking ? 'opacity-40 animate-spin-slow' : 'opacity-10'}`}></div>

      {/* --- MOCHI CONTAINER --- */}
      <div className="relative animate-battle-float z-10">
        
        {/* Holographic Ears */}
        <div className="absolute -top-8 -left-2 w-10 h-14 bg-cyan-500/20 border-2 border-cyan-400 rounded-t-full -rotate-[20deg] backdrop-blur-sm z-0">
             <div className="absolute inset-1 bg-cyan-400/20 rounded-t-full"></div>
        </div>
        <div className="absolute -top-8 -right-2 w-10 h-14 bg-cyan-500/20 border-2 border-cyan-400 rounded-t-full rotate-[20deg] backdrop-blur-sm z-0">
             <div className="absolute inset-1 bg-cyan-400/20 rounded-t-full"></div>
        </div>

        {/* Sphere Body */}
        <div className={`relative w-64 h-64 rounded-full border-4 ${isSpeaking ? 'border-yellow-300 shadow-[0_0_40px_rgba(253,224,71,0.5)]' : 'border-cyan-400 shadow-[0_0_30px_rgba(34,211,238,0.4)]'} bg-gradient-to-br from-white/10 to-black/60 backdrop-blur-md overflow-hidden transition-all duration-300`}>
            
            <div className="absolute top-4 left-6 w-16 h-8 bg-white/20 rounded-full rotate-[-25deg] blur-md"></div>
            <div className="absolute top-1/2 left-0 w-full h-1 bg-cyan-500/50 -translate-y-1/2"></div>
            
            {/* The FACE Container */}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 mt-4">
                
                {/* Eyes */}
                <div className="flex gap-8 items-center" style={{ transform: eyeTransform, transition: 'transform 0.5s ease-in-out' }}>
                    {/* Left Eye */}
                    <div className="relative transition-transform duration-200 ease-out" style={{ transform: `scale(${eyeContainerScale})` }}>
                        <div 
                            className={`rounded-full transition-all duration-200 ${deepIdleMode === 'laser' ? 'bg-red-500 shadow-[0_0_20px_red]' : themeClass}`} 
                            style={{ width: eyeWidth, height: eyeHeight }} 
                        />
                        {!blinkState && deepIdleMode !== 'laser' && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full opacity-80"></div>}
                    </div>
                    
                    {/* Right Eye */}
                    <div className="relative transition-transform duration-200 ease-out" style={{ transform: `scale(${eyeContainerScale})` }}>
                        <div 
                            className={`rounded-full transition-all duration-200 ${deepIdleMode === 'laser' ? 'bg-red-500 shadow-[0_0_20px_red]' : themeClass}`} 
                            style={{ width: eyeWidth, height: eyeHeight }} 
                        />
                        {!blinkState && deepIdleMode !== 'laser' && <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full opacity-80"></div>}
                    </div>
                </div>

                {/* DEEP IDLE: LASER BEAM (From Eyes) */}
                {deepIdleMode === 'laser' && (
                    <div className="absolute top-[45%] flex justify-center w-full pointer-events-none">
                         <div className="w-[4px] bg-red-500 shadow-[0_0_15px_red] animate-laser"></div>
                    </div>
                )}

                {/* DEEP IDLE: STEAM (From Mouth) */}
                {deepIdleMode === 'steam' && (
                    <div className="absolute top-[30%] flex flex-col items-center pointer-events-none">
                         <div className="w-6 h-6 bg-white/40 rounded-full blur-md animate-steam"></div>
                         <div className="w-8 h-8 bg-white/30 rounded-full blur-md animate-steam" style={{animationDelay: '0.5s'}}></div>
                    </div>
                )}

                {/* Electric Cheeks */}
                <div className="absolute top-[45%] w-full flex justify-between px-8 pointer-events-none opacity-80">
                    <div className={`w-8 h-8 rounded-full bg-red-500/50 blur-md ${isSpeaking ? 'animate-pulse opacity-100' : 'opacity-40'}`}></div>
                    <div className={`w-8 h-8 rounded-full bg-red-500/50 blur-md ${isSpeaking ? 'animate-pulse opacity-100' : 'opacity-40'}`}></div>
                </div>

                {/* Mouth */}
                <div className="relative flex justify-center items-center">
                    <div 
                        className={`rounded-full transition-all ease-linear ${idleAction !== 'none' ? 'duration-500' : 'duration-75'} ${themeClass}`}
                        style={{ 
                            width: mouthStyle.width, 
                            height: mouthStyle.height,
                            borderRadius: mouthStyle.borderRadius
                        }}
                    />
                    
                    {/* DEEP IDLE: BUBBLEGUM */}
                    {deepIdleMode === 'gum' && (
                        <div className="absolute w-2 h-2 bg-pink-500 rounded-full animate-bubblegum opacity-80 border border-pink-300"></div>
                    )}
                </div>
            </div>
        </div>

        {/* Ring */}
        <div className="absolute -inset-6 border border-cyan-500/20 rounded-full skew-x-12 skew-y-6 animate-spin-reverse opacity-60"></div>

        {/* Sparks */}
        {isSpeaking && (
             <>
               <div className="absolute -left-8 top-1/2 w-8 h-1 bg-yellow-400 shadow-[0_0_10px_yellow] animate-electric-shiver"></div>
               <div className="absolute -right-8 top-1/2 w-8 h-1 bg-yellow-400 shadow-[0_0_10px_yellow] animate-electric-shiver" style={{animationDelay:'0.1s'}}></div>
             </>
        )}
        
        {/* DEEP IDLE: MOSQUITO FLYING */}
        {deepIdleMode === 'laser' && (
            <div className="absolute w-2 h-2 bg-white rounded-full animate-mosquito pointer-events-none shadow-[0_0_5px_white]"></div>
        )}

      </div>

      <div className="absolute bottom-24 bg-black/60 border border-cyan-500/40 px-6 py-1 rounded-full backdrop-blur-sm">
         <div className="font-mono text-xs text-cyan-300 tracking-[0.3em] uppercase flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full animate-pulse ${deepIdleMode !== 'none' ? 'bg-orange-500' : 'bg-green-500'}`}></span>
            {deepIdleMode !== 'none' ? 'SAVE_MODE' : (status === 'connected' ? 'MOCHI_V2' : status)}
         </div>
      </div>
    </div>
  );
};

export default Avatar;