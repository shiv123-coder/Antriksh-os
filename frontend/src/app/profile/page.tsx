"use client";

import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { User, ShieldAlert, Satellite, Mail, Calendar } from "lucide-react";

const ROLE_META: Record<string, { label: string; scope: string; badgeClass: string }> = {
  COMMANDER: {
    label: "HQ commander",
    scope: "Master access across Aether-SAR cloud removal and 3D terrain analysis",
    badgeClass: "bg-[#0066cc]/10 text-[#0066cc] border-[#0066cc]/20",
  },
  ANALYST: {
    label: "EO analyst",
    scope: "Live Sentinel-1/2 cloud removal and surface classification",
    badgeClass: "bg-emerald-50 text-[#16a34a] border-emerald-200",
  },
};

export default function ProfilePage() {
  const { user, role } = useAuth();
  const meta = (role && ROLE_META[role]) || {
    label: "Operator",
    scope: "Standard console access",
    badgeClass: "bg-[#eceff4] text-[#4b5565] border-[var(--hairline)]",
  };

  const RoleIcon =
    role === "COMMANDER"
      ? ShieldAlert
      : role === "ANALYST"
      ? Satellite
      : User;

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h2 className="text-[28px] font-medium tracking-[-0.02em] text-[#111827]">
            Operator profile
          </h2>
          <p className="text-[14px] text-[#4b5565] mt-1">
            Clearance credentials and assigned station permissions
          </p>
        </div>

        <section className="p-6 sm:p-8 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="w-20 h-20 rounded-2xl bg-[#f5f7fa] border border-[var(--hairline-strong)] flex items-center justify-center text-[#0066cc] shrink-0">
              <RoleIcon className="w-8 h-8" strokeWidth={1.5} />
            </div>

            <div className="space-y-2 min-w-0">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[12px] font-medium ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              <h3 className="text-[22px] font-medium text-[#111827] truncate">
                {user?.displayName || "Authorized operator"}
              </h3>
              <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#4b5565]">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-[#6b7487]" strokeWidth={1.5} />
                  {user?.email || "Unavailable"}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Calendar className="w-4 h-4 text-[#6b7487]" strokeWidth={1.5} />
                  Joined{" "}
                  {user?.metadata?.creationTime
                    ? new Date(user.metadata.creationTime).toLocaleDateString()
                    : "Recently"}
                </span>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
            <h3 className="text-[16px] font-medium text-[#111827]">Security credentials</h3>
            <div className="space-y-3">
              <div>
                <p className="text-[12px] text-[#6b7487] mb-1">Authentication provider</p>
                <div className="px-3.5 py-2.5 rounded-lg bg-[#f5f7fa] border border-[var(--hairline)] text-[14px] text-[#111827]">
                  Firebase Auth (Email and Password)
                </div>
              </div>
              <div>
                <p className="text-[12px] text-[#6b7487] mb-1">Unique identifier (UID)</p>
                <div className="px-3.5 py-2.5 rounded-lg bg-[#f5f7fa] border border-[var(--hairline)] font-mono text-[12px] text-[#4b5565] break-all">
                  {user?.uid}
                </div>
              </div>
            </div>
          </section>

          <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
            <h3 className="text-[16px] font-medium text-[#111827]">Assigned protocols</h3>
            <p className="text-[13px] text-[#4b5565]">{meta.scope}</p>
            <ul className="space-y-2.5 text-[14px] text-[#111827]">
              <li className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#16a34a]" />
                Real-time edge telemetry access
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#16a34a]" />
                Firestore clearance verification
              </li>
              {role === "COMMANDER" && (
                <li className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[#0066cc]" />
                  Full Aether-SAR cloud removal &amp; 3D terrain clearance
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
