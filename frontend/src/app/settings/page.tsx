"use client";

import { useState, useSyncExternalStore } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { SystemRequirements } from "@/components/SystemRequirements";
import { Wifi, Monitor, Lock, Shield, HardDrive, Globe } from "lucide-react";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { formatAuthError } from "@/lib/authError";
import { useAuth } from "@/context/AuthContext";
import { CESIUM_TOKEN_STORAGE_KEY } from "@/components/GodsEye3D";

const PREFS_EVENT = "antariksh-prefs-change";

function subscribePrefs(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(PREFS_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(PREFS_EVENT, onStoreChange);
  };
}

function useBooleanPref(key: string, defaultValue: boolean): [boolean, (next: boolean) => void] {
  const value = useSyncExternalStore(
    subscribePrefs,
    () => {
      const stored = localStorage.getItem(key);
      return stored === null ? defaultValue : stored === "true";
    },
    () => defaultValue
  );

  const setValue = (next: boolean) => {
    localStorage.setItem(key, String(next));
    window.dispatchEvent(new Event(PREFS_EVENT));
  };

  return [value, setValue];
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full relative transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#0066cc] focus-visible:outline-offset-2 shrink-0 ${checked ? "bg-[#0066cc]" : "bg-[#d1d5db]"
        }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.18)] transition-transform duration-150 ${checked ? "translate-x-[22px]" : "translate-x-[2px]"
          }`}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useBooleanPref("antariksh_notifications", true);
  const [autoSync, setAutoSync] = useBooleanPref("antariksh_auto_sync", true);
  const [dataCollection, setDataCollection] = useBooleanPref("antariksh_diagnostics", false);
  const [highContrast, setHighContrast] = useBooleanPref("antariksh_high_contrast", false);
  const [cesiumToken, setCesiumToken] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem(CESIUM_TOKEN_STORAGE_KEY) || "" : ""
  );
  const [statusMessage, setStatusMessage] = useState("");

  const toggleHighContrast = (next: boolean) => {
    setHighContrast(next);
    if (next) {
      document.documentElement.dataset.contrast = "high";
    } else {
      delete document.documentElement.dataset.contrast;
    }
  };

  const handleResetPassword = async () => {
    if (!user?.email) return;
    try {
      await sendPasswordResetEmail(auth, user.email);
      setStatusMessage(`Password reset link sent to ${user.email}`);
    } catch (err: unknown) {
      setStatusMessage(formatAuthError(err, "Could not send password reset email."));
    }
  };

  const handleClearCache = () => {
    localStorage.removeItem("antariksh_auto_sync");
    localStorage.removeItem("antariksh_notifications");
    localStorage.removeItem("antariksh_high_contrast");
    localStorage.removeItem("antariksh_diagnostics");
    localStorage.removeItem(CESIUM_TOKEN_STORAGE_KEY);
    setCesiumToken("");
    delete document.documentElement.dataset.contrast;
    window.dispatchEvent(new Event(PREFS_EVENT));
    setStatusMessage("Local console preferences reset");
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h2 className="text-[28px] font-medium tracking-[-0.02em] text-[#111827]">Settings</h2>
          <p className="text-[14px] text-[#4b5565] mt-1">
            Console preferences, contrast, and local edge node status
          </p>
        </div>

        {statusMessage && (
          <div className="px-4 py-2.5 rounded-lg bg-[#0066cc]/8 border border-[#0066cc]/20 text-[13px] text-[#0052a3]">
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                <h3 className="text-[16px] font-medium text-[#111827]">
                  God&apos;s Eye 3D Buildings (Optional)
                </h3>
              </div>
              <p className="text-[13px] text-[#4b5565] leading-relaxed">
                By default the 3D globe uses keyless Esri Aerial imagery. Paste a free Cesium ion
                Community token (no credit card required at{" "}
                <a
                  href="https://ion.cesium.com/tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0066cc] underline"
                >
                  ion.cesium.com
                </a>
                ) to upgrade to Google Photorealistic 3D Tiles.
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={cesiumToken}
                  onChange={(e) => setCesiumToken(e.target.value)}
                  placeholder="Optional Cesium ion access token"
                  className="flex-1 h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3 text-[13px] font-mono text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = cesiumToken.trim();
                    if (clean) localStorage.setItem(CESIUM_TOKEN_STORAGE_KEY, clean);
                    else localStorage.removeItem(CESIUM_TOKEN_STORAGE_KEY);
                    setStatusMessage(
                      clean ? "Cesium ion token saved locally" : "Cesium ion token cleared"
                    );
                  }}
                  className="px-4 h-9 rounded-lg bg-[#0066cc] hover:bg-[#0052a3] text-white text-[13px] font-medium transition-colors"
                >
                  Save
                </button>
              </div>
            </section>

            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
              <div className="flex items-center gap-2.5">
                <Wifi className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                <h3 className="text-[16px] font-medium text-[#111827]">Network and sync</h3>
              </div>

              <div className="divide-y divide-[var(--hairline)]">
                <div className="pb-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#111827]">Satellite auto-sync</p>
                    <p className="text-[13px] text-[#4b5565]">
                      Automatically query updated Sentinel scenes on workspace open
                    </p>
                  </div>
                  <Switch checked={autoSync} onChange={setAutoSync} label="Satellite auto-sync" />
                </div>

                <div className="pt-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#111827]">Alert notifications</p>
                    <p className="text-[13px] text-[#4b5565]">
                      Surface cloud removal and terrain reconstruction telemetry
                    </p>
                  </div>
                  <Switch
                    checked={notifications}
                    onChange={setNotifications}
                    label="Alert notifications"
                  />
                </div>
              </div>
            </section>

            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                <h3 className="text-[16px] font-medium text-[#111827]">
                  God&apos;s Eye 3D Buildings (Optional)
                </h3>
              </div>
              <p className="text-[13px] text-[#4b5565] leading-relaxed">
                By default the 3D globe uses keyless Esri Aerial imagery. Paste a free Cesium ion
                Community token (no credit card required at{" "}
                <a
                  href="https://ion.cesium.com/tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0066cc] underline"
                >
                  ion.cesium.com
                </a>
                ) to upgrade to Google Photorealistic 3D Tiles.
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={cesiumToken}
                  onChange={(e) => setCesiumToken(e.target.value)}
                  placeholder="Optional Cesium ion access token"
                  className="flex-1 h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3 text-[13px] font-mono text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = cesiumToken.trim();
                    if (clean) localStorage.setItem(CESIUM_TOKEN_STORAGE_KEY, clean);
                    else localStorage.removeItem(CESIUM_TOKEN_STORAGE_KEY);
                    setStatusMessage(
                      clean ? "Cesium ion token saved locally" : "Cesium ion token cleared"
                    );
                  }}
                  className="px-4 h-9 rounded-lg bg-[#0066cc] hover:bg-[#0052a3] text-white text-[13px] font-medium transition-colors"
                >
                  Save
                </button>
              </div>
            </section>

            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
              <div className="flex items-center gap-2.5">
                <Monitor className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                <h3 className="text-[16px] font-medium text-[#111827]">Display</h3>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[14px] font-medium text-[#111827]">High contrast hairlines</p>
                  <p className="text-[13px] text-[#4b5565]">
                    Strengthen borders and muted text for outdoor field screens
                  </p>
                </div>
                <Switch
                  checked={highContrast}
                  onChange={toggleHighContrast}
                  label="High contrast hairlines"
                />
              </div>
            </section>

            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                <h3 className="text-[16px] font-medium text-[#111827]">
                  God&apos;s Eye 3D Buildings (Optional)
                </h3>
              </div>
              <p className="text-[13px] text-[#4b5565] leading-relaxed">
                By default the 3D globe uses keyless Esri Aerial imagery. Paste a free Cesium ion
                Community token (no credit card required at{" "}
                <a
                  href="https://ion.cesium.com/tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0066cc] underline"
                >
                  ion.cesium.com
                </a>
                ) to upgrade to Google Photorealistic 3D Tiles.
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={cesiumToken}
                  onChange={(e) => setCesiumToken(e.target.value)}
                  placeholder="Optional Cesium ion access token"
                  className="flex-1 h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3 text-[13px] font-mono text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = cesiumToken.trim();
                    if (clean) localStorage.setItem(CESIUM_TOKEN_STORAGE_KEY, clean);
                    else localStorage.removeItem(CESIUM_TOKEN_STORAGE_KEY);
                    setStatusMessage(
                      clean ? "Cesium ion token saved locally" : "Cesium ion token cleared"
                    );
                  }}
                  className="px-4 h-9 rounded-lg bg-[#0066cc] hover:bg-[#0052a3] text-white text-[13px] font-medium transition-colors"
                >
                  Save
                </button>
              </div>
            </section>

            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                <h3 className="text-[16px] font-medium text-[#111827]">Security and privacy</h3>
              </div>

              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--hairline)]">
                <div>
                  <p className="text-[14px] font-medium text-[#111827]">Diagnostic telemetry</p>
                  <p className="text-[13px] text-[#4b5565]">
                    Share anonymized inference timings with local station logs
                  </p>
                </div>
                <Switch
                  checked={dataCollection}
                  onChange={setDataCollection}
                  label="Diagnostic telemetry"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleResetPassword}
                  className="px-4 h-9 rounded-lg bg-[#f5f7fa] hover:bg-[#eceff4] border border-[var(--hairline-strong)] text-[13px] font-medium text-[#111827] transition-colors"
                >
                  Send password reset email
                </button>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
              <div className="flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-[#16a34a]" strokeWidth={1.5} />
                <h3 className="text-[15px] font-medium text-[#111827]">Local endpoints</h3>
              </div>
              <div className="space-y-2.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#4b5565]">Aether-SAR</span>
                  <span className="font-mono tabular-nums text-[#111827]">:8000</span>
                </div>
              </div>
              <div className="pt-2">
                <SystemRequirements />
              </div>
            </section>

            <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                <h3 className="text-[15px] font-medium text-[#111827]">Console cache</h3>
              </div>
              <p className="text-[13px] text-[#4b5565]">
                Clear locally stored display and sync flags in this browser
              </p>
              <button
                type="button"
                onClick={handleClearCache}
                className="w-full h-9 rounded-lg bg-[#f5f7fa] hover:bg-[#eceff4] border border-[var(--hairline-strong)] text-[13px] font-medium text-[#111827] transition-colors"
              >
                Reset local preferences
              </button>
            </section>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
