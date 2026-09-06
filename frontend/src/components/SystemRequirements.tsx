import { useState, useEffect } from "react";
import { CheckCircle2, Cpu, HardDrive, MemoryStick, AlertTriangle } from "lucide-react";

export function SystemRequirements() {
  const [isOpen, setIsOpen] = useState(false);
  const [health, setHealth] = useState(0);

  useEffect(() => {
    // Simulate a brief health check loading
    if (isOpen && health === 0) {
      const timer = setTimeout(() => setHealth(100), 800);
      return () => clearTimeout(timer);
    }
  }, [isOpen, health]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900/80 backdrop-blur-md border border-slate-700 hover:border-indigo-500/50 px-4 py-2 rounded-full text-sm font-medium text-slate-300 transition-all shadow-lg hover:shadow-indigo-500/20"
      >
        <Cpu className="w-4 h-4 text-indigo-400" />
        System Readiness Check
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative">
        <div className="p-6">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400" />
                Edge AI Readiness
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Hardware requirements for local ONNX execution
              </p>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-500 hover:text-slate-300 transition-colors"
            >
              ✕
            </button>
          </div>

          <div className="space-y-4 mb-6">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-700/50 rounded-lg">
                  <Cpu className="w-4 h-4 text-slate-300" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-200">CPU</div>
                  <div className="text-xs text-slate-400">Multi-core (i5/Ryzen 5+)</div>
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-700/50 rounded-lg">
                  <MemoryStick className="w-4 h-4 text-slate-300" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-200">RAM</div>
                  <div className="text-xs text-slate-400">16GB Recommended</div>
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-700/50 rounded-lg">
                  <HardDrive className="w-4 h-4 text-slate-300" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-200">Storage</div>
                  <div className="text-xs text-slate-400">2GB Free (Int8 Models)</div>
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-700/50 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-200">GPU</div>
                  <div className="text-xs text-slate-400">Not Required (CPU Provider)</div>
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-slate-400">System Health</span>
              <span className="text-indigo-400">{health}% Ready</span>
            </div>
            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-1000 ease-out"
                style={{ width: `${health}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
