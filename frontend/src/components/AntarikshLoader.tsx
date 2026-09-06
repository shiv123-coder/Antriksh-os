import React from 'react';

export default function AntarikshLoader() {
  return (
    <div className="relative w-24 h-24 rounded-full border-2 border-indigo-500/30 bg-slate-900/80 shadow-[0_0_40px_rgba(99,102,241,0.3)] flex items-center justify-center overflow-hidden mx-auto">
      {/* Grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:12px_12px]" />
      
      {/* Radar sweep */}
      <div className="absolute inset-0 origin-center animate-[spin_2s_linear_infinite]" style={{ background: 'conic-gradient(from 0deg, transparent 60%, rgba(99, 102, 241, 0.6) 100%)' }}>
        <div className="absolute top-0 bottom-1/2 left-1/2 w-0.5 bg-indigo-400 blur-[1px] transform -translate-x-1/2" />
      </div>

      {/* Target blips */}
      <div className="absolute top-1/4 left-1/4 w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]" />
      <div className="absolute bottom-1/3 right-1/4 w-1.5 h-1.5 rounded-full bg-orange-400 shadow-[0_0_8px_#fb923c] animate-[ping_4s_cubic-bezier(0,0,0.2,1)_infinite_1s]" />

      {/* Center dot */}
      <div className="absolute w-3 h-3 rounded-full bg-indigo-500 z-10 shadow-[0_0_15px_#6366f1]" />
      
      {/* Concentric rings */}
      <div className="absolute w-10 h-10 rounded-full border border-indigo-500/20" />
      <div className="absolute w-16 h-16 rounded-full border border-indigo-500/20" />
    </div>
  );
}
