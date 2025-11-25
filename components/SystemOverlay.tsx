import React, { useEffect, useState } from 'react';
import { playBatteryTone } from '../utils/soundEffects';

interface SystemOverlayProps {
  mode: 'boot' | 'shutdown' | 'none';
}

const SystemOverlay: React.FC<SystemOverlayProps> = ({ mode }) => {
  const [progress, setProgress] = useState(0);
  const [bootPhase, setBootPhase] = useState<'loading' | 'charging'>('loading');
  const [batteryLevel, setBatteryLevel] = useState(0);

  useEffect(() => {
    if (mode === 'boot') {
      // RESET STATE
      setProgress(0);
      setBootPhase('loading');
      setBatteryLevel(0);

      // PHASE 1: LOADING SPINNER
      const interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            // Trigger Phase 2 after a brief pause
            setTimeout(() => {
                setBootPhase('charging');
            }, 300);
            return 100;
          }
          return prev + 1.5; 
        });
      }, 30);
      
      return () => clearInterval(interval);
    } else {
      setProgress(0);
      setBootPhase('loading');
      setBatteryLevel(0);
    }
  }, [mode]);

  // PHASE 2: BATTERY CHARGE EFFECT
  useEffect(() => {
    if (bootPhase === 'charging') {
        let currentLevel = 0;
        const chargeInterval = setInterval(() => {
            currentLevel += 1;
            setBatteryLevel(currentLevel);
            
            // Play sound for each block
            playBatteryTone(currentLevel - 1);

            if (currentLevel >= 5) {
                clearInterval(chargeInterval);
            }
        }, 800); // SLOWED DOWN: 800ms per block

        return () => clearInterval(chargeInterval);
    }
  }, [bootPhase]);

  if (mode === 'none') return null;

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center pointer-events-none overflow-hidden font-mono
      ${mode === 'boot' ? 'bg-black/90 backdrop-blur-md' : 'bg-transparent'}
    `}>
      
      {/* BOOT SEQUENCE (JARVIS HUD STYLE) */}
      {mode === 'boot' && (
        <div className="relative w-full h-full flex items-center justify-center">
          
          {/* Background Grid Scan */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.1)_1px,transparent_1px)] bg-[size:40px_40px] opacity-20"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black"></div>
          
          {/* Scanning Line */}
          <div className="absolute w-full h-2 bg-cyan-400/30 blur-md animate-scan"></div>

          {/* Left Data Column */}
          <div className="absolute left-8 top-1/2 -translate-y-1/2 w-48 text-[10px] text-cyan-700 hidden md:block opacity-70">
            {Array.from({ length: 15 }).map((_, i) => (
               <div key={i} className="flex justify-between mb-1">
                 <span>SYS_CHECK_{100 + i}</span>
                 <span className={`${Math.random() > 0.5 ? 'text-cyan-400' : 'text-cyan-900'}`}>
                   {Math.random() > 0.8 ? 'OK' : Math.floor(Math.random() * 9999)}
                 </span>
               </div>
            ))}
          </div>

          {/* Right Data Column */}
          <div className="absolute right-8 top-1/2 -translate-y-1/2 w-48 text-[10px] text-cyan-700 hidden md:block text-right opacity-70">
            {Array.from({ length: 15 }).map((_, i) => (
               <div key={i} className="flex justify-between mb-1">
                 <span className="text-cyan-400">{Math.random().toString(16).substring(2, 8).toUpperCase()}</span>
                 <span>MEM_ADDR_{i}</span>
               </div>
            ))}
          </div>

          {/* CENTRAL HUD AREA */}
          <div className="relative flex flex-col items-center justify-center scale-75 md:scale-100">
            
             {/* PHASE 1: SPINNER UI */}
             {bootPhase === 'loading' && (
               <>
                 {/* Center Glow (Arc Reactor feel) */}
                 <div className="absolute w-40 h-40 bg-cyan-500 rounded-full blur-[60px] opacity-20 animate-pulse"></div>

                 {/* RING 1: Outer Scale - Slow Spin */}
                 <div className="absolute w-[350px] h-[350px] border border-cyan-800/50 rounded-full animate-spin-slow flex items-center justify-center">
                    <div className="absolute top-0 w-2 h-2 bg-cyan-500 rounded-full shadow-[0_0_10px_#22d3ee]"></div>
                    <div className="absolute bottom-0 w-2 h-2 bg-cyan-500 rounded-full shadow-[0_0_10px_#22d3ee]"></div>
                    <div className="absolute left-0 w-2 h-2 bg-cyan-500 rounded-full shadow-[0_0_10px_#22d3ee]"></div>
                    <div className="absolute right-0 w-2 h-2 bg-cyan-500 rounded-full shadow-[0_0_10px_#22d3ee]"></div>
                 </div>

                 {/* RING 2: Dashed Technical - Reverse Spin */}
                 <div className="absolute w-[280px] h-[280px] border-2 border-dashed border-cyan-600/60 rounded-full animate-spin-reverse"></div>

                 {/* RING 3: Fast Inner Spinner */}
                 <div className="absolute w-[220px] h-[220px] rounded-full border-t-2 border-cyan-400 border-r-transparent border-b-cyan-400 border-l-transparent animate-spin-fast shadow-[0_0_15px_rgba(34,211,238,0.4)]"></div>

                 {/* CORE: Percentage & Text */}
                 <div className="relative z-10 flex flex-col items-center">
                    <div className="text-6xl font-bold text-cyan-300 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)] tracking-tighter">
                       {Math.round(progress)}
                       <span className="text-2xl align-top opacity-70">%</span>
                    </div>
                    <div className="text-xs text-cyan-500 tracking-[0.5em] mt-2 animate-flash font-bold">
                       INITIALIZING
                    </div>
                 </div>

                 {/* Loading Bar at bottom */}
                 <div className="absolute -bottom-24 w-64 h-1 bg-cyan-900/30">
                    <div 
                      className="h-full bg-cyan-400 shadow-[0_0_15px_#22d3ee] transition-all duration-75"
                      style={{ width: `${progress}%` }}
                    ></div>
                    <div className="flex justify-between text-[8px] text-cyan-600 mt-1 uppercase">
                       <span>Sys_Main</span>
                       <span>Ver 2.5.0</span>
                    </div>
                 </div>
               </>
             )}

             {/* PHASE 2: BATTERY CHARGE UI */}
             {bootPhase === 'charging' && (
               <div className="animate-pop-in flex flex-col items-center gap-6">
                   <div className="text-cyan-400 tracking-[0.3em] font-bold text-lg animate-pulse">POWER LEVELS</div>
                   
                   {/* Battery Container */}
                   <div className="flex gap-4">
                       {[1, 2, 3, 4, 5].map((level) => (
                           <div 
                               key={level}
                               className={`w-12 h-24 border-2 rounded-lg transition-all duration-100 flex items-end p-1 relative overflow-hidden
                                  ${level <= batteryLevel ? 'border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.5)]' : 'border-cyan-900/50'}
                               `}
                           >
                               {/* Fill */}
                               <div 
                                  className={`w-full transition-all duration-300
                                      ${level <= batteryLevel ? 'h-full bg-cyan-400' : 'h-0 bg-transparent'}
                                  `}
                               ></div>
                               
                               {/* Inner Glow/Reflection */}
                               {level <= batteryLevel && (
                                   <div className="absolute inset-0 bg-white/20 blur-sm"></div>
                               )}
                           </div>
                       ))}
                   </div>
                   
                   <div className="text-cyan-600 font-mono text-xs">
                       {batteryLevel < 5 ? 'CHARGING AUXILIARY POWER...' : 'SYSTEMS ONLINE'}
                   </div>
               </div>
             )}
          </div>
        </div>
      )}

      {/* SHUTDOWN SEQUENCE (CLEAN CYAAN JARVIS STYLE) */}
      {mode === 'shutdown' && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-black animate-crt-power-down">
            
            {/* Faint Background Grid */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.1)_1px,transparent_1px)] bg-[size:40px_40px] opacity-10"></div>
            
            {/* Central Implosion Effect */}
            <div className="relative flex flex-col items-center gap-8 animate-implode">
                
                {/* Outer Power Ring (Shrinking) */}
                <div className="relative w-48 h-48 flex items-center justify-center">
                    <div className="absolute inset-0 border border-cyan-500/30 rounded-full animate-spin-reverse opacity-50"></div>
                    <div className="absolute inset-4 border border-cyan-400/50 rounded-full border-t-transparent border-b-transparent animate-spin-fast"></div>
                    
                    {/* Glowing Core */}
                    <div className="w-24 h-24 bg-cyan-500 rounded-full shadow-[0_0_80px_#22d3ee] animate-pulse"></div>
                </div>

                {/* Shutdown Text */}
                <div className="text-center">
                    <div className="text-cyan-300 font-mono tracking-[0.5em] text-sm font-bold animate-pulse">
                        MOCHI SYSTEMS
                    </div>
                    <div className="text-cyan-700 font-mono text-[10px] tracking-widest mt-1">
                        GOING OFFLINE...
                    </div>
                </div>
            </div>

            {/* Scanning Lines overlay */}
            <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.5)_50%)] bg-[length:100%_4px] opacity-50"></div>
            
            {/* Final Horizontal Collapse Line (White/Cyan) */}
            <div className="absolute w-full h-[1px] bg-white shadow-[0_0_50px_#22d3ee] z-50 opacity-50"></div>
        </div>
      )}
    </div>
  );
};

export default SystemOverlay;