"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Shield, Sun, Activity, AlertOctagon, ArrowUpRight, Zap, Radio, Target } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

const MAX_DATA_POINTS = 30;

export default function SuryaShieldPage() {
  const [data, setData] = useState<{ time: string, flux: number }[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [alertActive, setAlertActive] = useState(false);
  const [countdown, setCountdown] = useState(7200); // 2 hours in seconds
  const [safeMode, setSafeMode] = useState(false);
  const [microSlope, setMicroSlope] = useState(0.002);

  // Initialize random baseline data
  useEffect(() => {
    const initialData = [];
    for (let i = MAX_DATA_POINTS; i > 0; i--) {
      const time = new Date(Date.now() - i * 1000).toLocaleTimeString([], { hour12: false, second: '2-digit', minute: '2-digit', hour: '2-digit' });
      initialData.push({ time, flux: 1.2e-7 + (Math.random() * 0.5e-7) });
    }
    setData(initialData);
  }, []);

  // Tick data every second
  useEffect(() => {
    const interval = setInterval(() => {
      setData(currentData => {
        const time = new Date().toLocaleTimeString([], { hour12: false, second: '2-digit', minute: '2-digit', hour: '2-digit' });
        let newFlux = 1.2e-7 + (Math.random() * 0.5e-7); // Baseline

        if (isSimulating) {
           newFlux = 3.5e-4 + (Math.random() * 1e-4); // Spike to X-Class levels
           setMicroSlope(prev => prev + 0.05); // Rapid acceleration
        } else {
           setMicroSlope(0.002 + Math.random() * 0.001);
        }

        if (isSimulating && !alertActive && newFlux > 1e-4) {
           setAlertActive(true);
        }

        const newData = [...currentData, { time, flux: newFlux }];
        if (newData.length > MAX_DATA_POINTS) newData.shift();
        return newData;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isSimulating, alertActive]);

  // Countdown timer for alert
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (alertActive && countdown > 0 && !safeMode) {
      timer = setInterval(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [alertActive, countdown, safeMode]);

  const simulateFlare = () => {
    setIsSimulating(true);
    setTimeout(() => {
      setIsSimulating(false); // Stop injecting spike after 15s, but alert remains
    }, 15000);
  };

  const resetSystem = () => {
    setIsSimulating(false);
    setAlertActive(false);
    setSafeMode(false);
    setCountdown(7200);
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h}h ${m}m ${s}s`;
  };

  return (
    <DashboardLayout>
      <div className="w-full h-full text-slate-50 font-sans selection:bg-amber-500/30 flex flex-col h-[calc(100vh-6rem)]">
        <main className="w-full flex-1 min-h-0 flex flex-col gap-6">
          
          {/* Top Status Bar */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 shrink-0">
            <div className="p-4 rounded-xl border border-slate-800 bg-[#0F172A]/80 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                <Sun className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-0.5">Aditya-L1 Link</p>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-sm font-bold text-emerald-400">ONLINE</span>
                </div>
              </div>
            </div>
            
            <div className="p-4 rounded-xl border border-slate-800 bg-[#0F172A]/80 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20">
                <Activity className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-0.5">Micro-Slope</p>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-bold font-mono ${microSlope > 0.05 ? 'text-red-400' : 'text-white'}`}>{microSlope.toFixed(4)}</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-800 bg-[#0F172A]/80 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                <Target className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-0.5">wTSS Skill Score</p>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white font-mono">0.98</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-800 bg-[#0F172A]/80 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                <Shield className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-0.5">ISRO Assets</p>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-bold ${safeMode ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {safeMode ? "SAFE MODE ACTIVE" : "SECURE"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
            {/* Chart Section */}
            <div className="lg:col-span-2 p-6 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex flex-col relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                 <Sun className="w-64 h-64 text-amber-500" />
              </div>
              
              <div className="flex justify-between items-center mb-6 relative z-10">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Radio className="w-5 h-5 text-amber-400" /> Real-time X-Ray Flux
                  </h3>
                  <p className="text-xs text-slate-400">1.0–8.0 Å band monitoring via Aditya-L1</p>
                </div>
                {!alertActive ? (
                  <button onClick={simulateFlare} className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors border border-slate-700 flex items-center gap-2">
                    <Zap className="w-3 h-3 text-amber-400" /> Simulate X-Class Flare
                  </button>
                ) : (
                  <button onClick={resetSystem} className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors border border-slate-700 flex items-center gap-2">
                    Reset System
                  </button>
                )}
              </div>

              <div className="flex-1 w-full relative z-10 min-h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 10, right: 10, left: 20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="time" stroke="#475569" fontSize={10} tickMargin={10} />
                    <YAxis 
                      stroke="#475569" 
                      fontSize={10} 
                      domain={['auto', 'auto']}
                      scale="log"
                      tickFormatter={(val) => val.toExponential(1)}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                      itemStyle={{ color: '#FBBF24' }}
                      formatter={(val: any) => typeof val === 'number' ? val.toExponential(2) + " W/m²" : val}
                    />
                    <ReferenceLine y={1e-4} stroke="#EF4444" strokeDasharray="3 3" label={{ position: 'insideTopLeft', value: 'X-Class Threshold', fill: '#EF4444', fontSize: 10 }} />
                    <ReferenceLine y={1e-5} stroke="#F59E0B" strokeDasharray="3 3" label={{ position: 'insideTopLeft', value: 'M-Class Threshold', fill: '#F59E0B', fontSize: 10 }} />
                    
                    <Line 
                      type="monotone" 
                      dataKey="flux" 
                      stroke={alertActive ? "#EF4444" : "#FBBF24"} 
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Alert / Control Panel */}
            <div className="p-6 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex flex-col h-full">
              <h3 className="text-lg font-bold text-white mb-6">Defense Protocols</h3>
              
              <div className="flex-1 flex flex-col gap-4">
                <AnimatePresence mode="wait">
                  {!alertActive ? (
                    <motion.div 
                      key="secure"
                      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                      className="flex-1 flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-emerald-500/20 rounded-xl bg-emerald-500/5"
                    >
                      <Shield className="w-16 h-16 text-emerald-500/50 mb-4" />
                      <h4 className="text-emerald-400 font-bold mb-2">Space Weather Normal</h4>
                      <p className="text-xs text-slate-400">All ISRO assets operating at standard capacity. No anomalous solar activity detected in the past 24 hours.</p>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="alert"
                      initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col border-2 border-red-500 rounded-xl bg-red-500/10 overflow-hidden relative shadow-[0_0_30px_rgba(239,68,68,0.2)]"
                    >
                      <div className="bg-red-500 text-white text-xs font-bold uppercase tracking-wider py-1.5 px-4 text-center animate-pulse">
                        Critical Alert: X-Class Flare Detected
                      </div>
                      <div className="p-6 flex flex-col items-center text-center relative z-10 flex-1 justify-center">
                        <AlertOctagon className="w-16 h-16 text-red-500 mb-4 animate-bounce" />
                        <div className="text-3xl font-black text-white font-mono mb-1">{formatTime(countdown)}</div>
                        <p className="text-xs text-red-300 uppercase tracking-widest font-semibold mb-6">Estimated Impact Time</p>
                        
                        <div className="w-full space-y-3">
                          <button 
                            disabled={safeMode}
                            onClick={() => setSafeMode(true)}
                            className={`w-full py-3 rounded-lg font-bold text-sm uppercase tracking-wider transition-all shadow-lg ${safeMode ? 'bg-slate-700 text-slate-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-500 text-white shadow-red-500/20 active:scale-95'}`}
                          >
                            {safeMode ? "Assets in Safe Mode" : "Trigger ISRO Safe Mode"}
                          </button>
                          
                          {safeMode && (
                            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-emerald-400 font-medium">
                              ✓ Protective shields angled. Sensors deactivated.
                            </motion.p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-800">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Model Telemetry</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Algorithm</span>
                    <span className="text-slate-300">Deep Ensemble (wTSS)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Latency</span>
                    <span className="text-emerald-400">12.4 ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Prediction Window</span>
                    <span className="text-slate-300">2 Hours</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
          
        </main>
      </div>
    </DashboardLayout>
  );
}
