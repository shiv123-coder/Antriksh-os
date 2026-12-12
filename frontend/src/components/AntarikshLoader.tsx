import React from "react";

export default function AntarikshLoader() {
  return (
    <div
      className="relative w-16 h-16 rounded-full border border-[var(--hairline-strong)] bg-[#ffffff] shadow-[0_1px_2px_rgba(0,0,0,0.05)] flex items-center justify-center mx-auto"
      role="status"
      aria-label="Processing pipeline"
    >
      <div className="w-10 h-10 rounded-full border-2 border-[#eceff4] border-t-[#0066cc] animate-spin" />
      <div className="absolute w-2 h-2 rounded-full bg-[#0066cc]" />
    </div>
  );
}
