import React from 'react';
import { AppStatus } from '../types';

interface ControlsProps {
  status: AppStatus;
  onConnect: () => void;
  onDisconnect: () => void;
}

const Controls: React.FC<ControlsProps> = ({ status, onConnect, onDisconnect }) => {
  const isConnected = status === AppStatus.CONNECTED || status === AppStatus.CONNECTING;

  return (
    <div className="fixed bottom-8 left-0 w-full flex justify-center z-50 px-4">
      {!isConnected ? (
        <button
          onClick={onConnect}
          className="bg-white/10 backdrop-blur-lg hover:bg-white/20 text-cyan-300 font-semibold py-4 px-8 rounded-full border border-cyan-500/30 shadow-[0_0_20px_rgba(34,211,238,0.2)] transition-all active:scale-95 flex items-center gap-2"
        >
          <span className="w-3 h-3 bg-cyan-400 rounded-full animate-pulse"></span>
          Bangunkan Mochi
        </button>
      ) : (
        <button
          onClick={onDisconnect}
          className="bg-red-500/20 backdrop-blur-lg hover:bg-red-500/30 text-red-300 font-semibold py-3 px-6 rounded-full border border-red-500/30 transition-all active:scale-95"
        >
          Tidur
        </button>
      )}
    </div>
  );
};

export default Controls;