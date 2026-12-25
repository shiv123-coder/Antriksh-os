"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { formatAuthError } from "@/lib/authError";
import { useAuth } from "@/context/AuthContext";
import { BrandMark } from "@/components/BrandMark";
import { Satellite, Activity, Layers, ArrowRight } from "lucide-react";

const MODULES = [
  {
    id: "cloud-removal",
    name: "SAR Cloud Removal",
    summary: "Radar-guided optical reconstruction",
    metricLabel: "Resolution",
    metricValue: "10 m / px",
    detail: "Fuses Sentinel-1 VV SAR radar with cloudy Sentinel-2 optical imagery to reconstruct surface detail through monsoon cloud cover.",
    coords: "18.5204 N, 73.8567 E",
    icon: Satellite,
  },
  {
    id: "uncertainty",
    name: "Uncertainty Map",
    summary: "Pixel-level epistemic confidence",
    metricLabel: "Backbone",
    metricValue: "Prithvi + UNet",
    detail: "Quantifies prediction confidence per pixel so analysts can distinguish radar-inferred terrain from clear optical observations.",
    coords: "SEN12MS-CR",
    icon: Activity,
  },
  {
    id: "terrain-land",
    name: "3D SRTM & Land",
    summary: "Elevation and land-cover profiling",
    metricLabel: "Scale",
    metricValue: "30 m DEM",
    detail: "Generates NASA SRTM 3D heightmaps alongside NDVI and NDWI semantic segmentation for farmland, urban, water, and forest zones.",
    coords: "5 km AOI radius",
    icon: Layers,
  },
];

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedModule, setSelectedModule] = useState(MODULES[0].id);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [user, loading, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.replace("/dashboard");
    } catch (err: unknown) {
      setError(formatAuthError(err, "Unable to sign in. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading || user) {
    return (
      <div className="min-h-screen bg-[#f5f7fa] flex items-center justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-[#111827]/15 border-t-[#0066cc] animate-spin" />
      </div>
    );
  }

  const active = MODULES.find((m) => m.id === selectedModule) || MODULES[0];
  const ActiveIcon = active.icon;

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-[#111827] flex flex-col">
      <header className="h-16 px-6 sm:px-10 border-b border-[var(--hairline)] bg-[#ffffff]/80 backdrop-blur-md flex items-center justify-between">
        <BrandMark />
        <div className="flex items-center gap-6 text-[14px]">
          <span className="hidden sm:inline font-mono text-[12px] text-[#6b7487]">
            Edge EO Platform
          </span>
          <Link
            href="/register"
            className="text-[#0066cc] hover:text-[#0052a3] font-medium transition-colors"
          >
            Request clearance
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 sm:px-10 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Product Showcase */}
        <section className="lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <h1 className="text-[36px] sm:text-[52px] font-medium tracking-[-0.03em] leading-[1.06] text-[#111827]">
              Earth observation that works through clouds and blackouts
            </h1>
            <p className="text-[17px] sm:text-[18px] leading-[1.55] text-[#4b5565] max-w-[36rem]">
              Antariksh OS fuses Sentinel-1 SAR radar with optical imagery for cloud removal, epistemic uncertainty mapping, and 3D terrain reconstruction on local edge hardware.
            </p>
          </div>

          {/* Interactive Pipeline Preview */}
          <div className="bg-[#ffffff] rounded-2xl border border-[var(--hairline)] shadow-[0_8px_24px_rgba(0,0,0,0.05)] p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-[#f5f7fa] p-1 rounded-xl border border-[var(--hairline)]">
              {MODULES.map((mod) => {
                const isSelected = mod.id === active.id;
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setSelectedModule(mod.id)}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-[13px] transition-colors ${
                      isSelected
                        ? "bg-[#ffffff] text-[#111827] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                        : "text-[#4b5565] hover:text-[#111827]"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isSelected ? "text-[#0066cc]" : "text-[#6b7487]"}`}
                      strokeWidth={1.5}
                    />
                    <span className="truncate">{mod.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center pt-1">
              <div className="sm:col-span-2 space-y-2">
                <div className="flex items-center gap-2">
                  <ActiveIcon className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                  <span className="text-[15px] font-medium text-[#111827]">{active.summary}</span>
                </div>
                <p className="text-[14px] leading-relaxed text-[#4b5565]">{active.detail}</p>
              </div>
              <div className="rounded-xl bg-[#f5f7fa] border border-[var(--hairline)] p-4 space-y-2">
                <div className="text-[12px] text-[#6b7487]">{active.metricLabel}</div>
                <div className="text-[20px] font-medium font-mono tabular-nums text-[#111827]">
                  {active.metricValue}
                </div>
                <div className="text-[12px] font-mono tabular-nums text-[#4b5565] pt-1 border-t border-[var(--hairline)]">
                  {active.coords}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sign-In Card */}
        <section className="lg:col-span-5 flex justify-center lg:justify-end">
          <div className="w-full max-w-[420px] bg-[#ffffff] rounded-2xl border border-[var(--hairline)] shadow-[0_8px_24px_rgba(0,0,0,0.06)] p-7 sm:p-8">
            <div className="mb-6 space-y-1.5">
              <h2 className="text-[22px] font-medium tracking-[-0.015em] text-[#111827]">
                Sign in to console
              </h2>
              <p className="text-[14px] text-[#4b5565]">
                Access mission telemetry and edge AI pipelines
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[#dc2626] text-[13px]">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[13px] font-medium text-[#111827] mb-1.5"
                >
                  Operator email
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="commander@isro.gov.in"
                  className="w-full h-11 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3.5 text-[14px] text-[#111827] placeholder-[#6b7487] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[13px] font-medium text-[#111827] mb-1.5"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Enter password"
                  className="w-full h-11 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3.5 text-[14px] text-[#111827] placeholder-[#6b7487] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff] transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 mt-2 bg-[#0066cc] hover:bg-[#0052a3] text-white text-[14px] font-medium rounded-lg transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <span>{isSubmitting ? "Signing in..." : "Sign in"}</span>
                {!isSubmitting && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[var(--hairline)] flex items-center justify-between text-[13px] text-[#4b5565]">
              <span>New operator</span>
              <Link
                href="/register"
                className="text-[#0066cc] hover:text-[#0052a3] font-medium transition-colors"
              >
                Create clearance profile
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
