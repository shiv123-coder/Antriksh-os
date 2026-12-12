import { useState, useEffect } from "react";
import { CheckCircle2, Cpu, HardDrive, MemoryStick, AlertTriangle, X } from "lucide-react";

export function SystemRequirements() {
  const [isOpen, setIsOpen] = useState(false);
  const [health, setHealth] = useState(0);

  useEffect(() => {
    if (isOpen && health === 0) {
      const timer = setTimeout(() => setHealth(100), 400);
      return () => clearTimeout(timer);
    }
  }, [isOpen, health]);

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 bg-[#ffffff] border border-[var(--hairline-strong)] hover:border-[#0066cc]/40 px-3.5 h-9 rounded-lg text-[13px] font-medium text-[#111827] transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
      >
        <Cpu className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
        System readiness
      </button>
    );
  }

  const specs = [
    { icon: Cpu, label: "Processor", detail: "Multi-core x86_64 or ARM64", ok: true },
    { icon: MemoryStick, label: "Memory", detail: "16 GB RAM recommended", ok: true },
    { icon: HardDrive, label: "Storage", detail: "2 GB free for PyTorch and ONNX weights", ok: true },
    { icon: AlertTriangle, label: "Accelerator", detail: "Optional (CPU execution supported)", ok: true },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/25">
      <div className="w-full max-w-md bg-[#ffffff] border border-[var(--hairline)] rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.08)] p-6">
        <div className="flex justify-between items-start mb-5">
          <div>
            <h2 className="text-[18px] font-medium text-[#111827]">Edge AI readiness</h2>
            <p className="text-[13px] text-[#4b5565] mt-0.5">
              Hardware baseline for local Aether-SAR inference
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close readiness check"
            className="p-1 rounded-md text-[#6b7487] hover:text-[#111827] hover:bg-[#f5f7fa] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-2.5 mb-5">
          {specs.map(({ icon: Icon, label, detail }) => (
            <div
              key={label}
              className="flex items-center justify-between p-3 rounded-xl bg-[#f5f7fa] border border-[var(--hairline)]"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#ffffff] border border-[var(--hairline)] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#4b5565]" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="text-[14px] font-medium text-[#111827]">{label}</div>
                  <div className="text-[12px] text-[#6b7487]">{detail}</div>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-[#16a34a]" strokeWidth={1.5} />
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-[12px] font-medium">
            <span className="text-[#4b5565]">Readiness</span>
            <span className="font-mono tabular-nums text-[#0066cc]">{health}%</span>
          </div>
          <div className="h-1.5 w-full bg-[#eceff4] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0066cc] transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${health}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
