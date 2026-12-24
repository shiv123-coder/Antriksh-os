"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { BrandMark } from "@/components/BrandMark";
import { ArrowRight, ShieldCheck } from "lucide-react";

const ROLES = [
  {
    value: "COMMANDER",
    title: "HQ commander",
    scope: "Full console access: SAR cloud removal, uncertainty maps, and 3D terrain",
  },
  {
    value: "ANALYST",
    title: "EO analyst",
    scope: "Live Sentinel-1/2 scene inspection and land-cover analysis",
  },
];

export default function Register() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("COMMANDER");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      await setDoc(doc(db, "users", user.uid), {
        name,
        email,
        role,
        createdAt: new Date().toISOString(),
      });

      router.replace("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-[#111827] flex flex-col">
      <header className="h-16 px-6 sm:px-10 border-b border-[var(--hairline)] bg-[#ffffff]/80 backdrop-blur-md flex items-center justify-between">
        <Link href="/">
          <BrandMark />
        </Link>
        <Link
          href="/"
          className="text-[14px] text-[#0066cc] hover:text-[#0052a3] font-medium transition-colors"
        >
          Sign in
        </Link>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 sm:px-10 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-4">
            <h1 className="text-[36px] sm:text-[48px] font-medium tracking-[-0.03em] leading-[1.08] text-[#111827]">
              Request console clearance
            </h1>
            <p className="text-[17px] leading-[1.55] text-[#4b5565] max-w-[34rem]">
              Choose the operational role matching your station. Permissions control which telemetry modules appear in your console sidebar.
            </p>
          </div>

          <div className="bg-[#ffffff] rounded-2xl border border-[var(--hairline)] divide-y divide-[var(--hairline)]">
            {ROLES.map((item) => (
              <div key={item.value} className="p-4 flex items-start gap-3">
                <ShieldCheck
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    role === item.value ? "text-[#0066cc]" : "text-[#6b7487]"
                  }`}
                  strokeWidth={1.5}
                />
                <div>
                  <p className="text-[14px] font-medium text-[#111827]">{item.title}</p>
                  <p className="text-[13px] text-[#4b5565] mt-0.5">{item.scope}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 flex justify-center lg:justify-end">
          <div className="w-full max-w-[440px] bg-[#ffffff] rounded-2xl border border-[var(--hairline)] shadow-[0_8px_24px_rgba(0,0,0,0.06)] p-7 sm:p-8">
            <div className="mb-6 space-y-1.5">
              <h2 className="text-[22px] font-medium tracking-[-0.015em] text-[#111827]">
                Create clearance profile
              </h2>
              <p className="text-[14px] text-[#4b5565]">
                Provision operator identity in Firebase Auth
              </p>
            </div>

            <form onSubmit={handleRegister} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[#dc2626] text-[13px]">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-[13px] font-medium text-[#111827] mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Dr. Rajesh Kumar"
                  className="w-full h-11 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3.5 text-[14px] text-[#111827] placeholder-[#6b7487] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-[13px] font-medium text-[#111827] mb-1.5"
                >
                  Operator email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="rajesh@isro.gov.in"
                  className="w-full h-11 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3.5 text-[14px] text-[#111827] placeholder-[#6b7487] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-[13px] font-medium text-[#111827] mb-1.5"
                >
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  className="w-full h-11 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3.5 text-[14px] text-[#111827] placeholder-[#6b7487] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-role"
                  className="block text-[13px] font-medium text-[#111827] mb-1.5"
                >
                  Clearance role
                </label>
                <select
                  id="reg-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full h-11 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3.5 text-[14px] text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff] transition-colors"
                >
                  <option value="COMMANDER">HQ commander (full access)</option>
                  <option value="ANALYST">EO analyst (cloud removal &amp; terrain)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 mt-2 bg-[#0066cc] hover:bg-[#0052a3] text-white text-[14px] font-medium rounded-lg transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <span>{isSubmitting ? "Creating account..." : "Create account"}</span>
                {!isSubmitting && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[var(--hairline)] flex items-center justify-between text-[13px] text-[#4b5565]">
              <span>Already cleared</span>
              <Link
                href="/"
                className="text-[#0066cc] hover:text-[#0052a3] font-medium transition-colors"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
