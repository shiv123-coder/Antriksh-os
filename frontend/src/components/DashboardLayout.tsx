"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { auth } from "@/lib/firebase";
import {
  LayoutDashboard,
  Satellite,
  Settings,
  User,
  LogOut,
  PanelLeft,
  Menu,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

const NAV_ITEMS = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard, href: "/dashboard" },
  { id: "aether-sar", label: "Cloud removal", icon: Satellite, href: "/cloud-removal" },
];

const ROLE_LABELS: Record<string, string> = {
  COMMANDER: "HQ commander",
  ANALYST: "EO analyst",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, role, loading } = useAuth();

  useEffect(() => {
    const savedContrast = localStorage.getItem("antariksh_high_contrast");
    if (savedContrast === "true") {
      document.documentElement.dataset.contrast = "high";
    } else {
      delete document.documentElement.dataset.contrast;
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/");
    }
  }, [user, loading, router]);

  if (loading || !user || !role) {
    return (
      <div className="min-h-screen bg-[#f5f7fa] flex items-center justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-[#111827]/15 border-t-[#0066cc] animate-spin" />
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      await auth.signOut();
      router.push("/");
    } catch (err) {
      console.error("Failed to sign out", err);
    }
  };

  const visibleNav = NAV_ITEMS;

  const activeTitle =
    NAV_ITEMS.find((i) => i.href === pathname)?.label ||
    (pathname === "/profile"
      ? "Operator profile"
      : pathname === "/settings"
      ? "Settings"
      : "Overview");

  const operatorName =
    user.displayName || (role === "COMMANDER" ? "Mission Control" : ROLE_LABELS[role] || "Operator");

  const navContent = (collapsed: boolean, onNavigate?: () => void) => (
    <>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {!collapsed && (
          <p className="px-3 pb-2 text-[12px] font-medium text-[#6b7487]">Modules</p>
        )}
        <nav className="space-y-1" aria-label="Primary">
          {visibleNav.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                className={`relative flex items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] transition-colors ${
                  isActive
                    ? "bg-[#eceff4] text-[#111827] font-medium"
                    : "text-[#4b5565] hover:bg-[#f5f7fa] hover:text-[#111827]"
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#0066cc]"
                  />
                )}
                <span className="w-4 h-4 flex items-center justify-center shrink-0">
                  <Icon
                    className={`w-4 h-4 ${isActive ? "text-[#0066cc]" : "text-[#6b7487]"}`}
                    strokeWidth={1.5}
                  />
                </span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-[var(--hairline)] space-y-1">
        <Link
          href="/settings"
          onClick={onNavigate}
          title={collapsed ? "Settings" : undefined}
          className={`flex items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] transition-colors ${
            pathname === "/settings"
              ? "bg-[#eceff4] text-[#111827] font-medium"
              : "text-[#4b5565] hover:bg-[#f5f7fa] hover:text-[#111827]"
          }`}
        >
          <span className="w-4 h-4 flex items-center justify-center shrink-0">
            <Settings
              className={`w-4 h-4 ${pathname === "/settings" ? "text-[#0066cc]" : "text-[#6b7487]"}`}
              strokeWidth={1.5}
            />
          </span>
          {!collapsed && <span>Settings</span>}
        </Link>

        <Link
          href="/profile"
          onClick={onNavigate}
          title={collapsed ? "Profile" : undefined}
          className={`flex items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] transition-colors ${
            pathname === "/profile"
              ? "bg-[#eceff4] text-[#111827] font-medium"
              : "text-[#4b5565] hover:bg-[#f5f7fa] hover:text-[#111827]"
          }`}
        >
          <span className="w-4 h-4 flex items-center justify-center shrink-0">
            <User
              className={`w-4 h-4 ${pathname === "/profile" ? "text-[#0066cc]" : "text-[#6b7487]"}`}
              strokeWidth={1.5}
            />
          </span>
          {!collapsed && <span>Profile</span>}
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? "Sign out" : undefined}
          className="w-full flex items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] text-[#4b5565] hover:bg-red-50 hover:text-[#dc2626] transition-colors"
        >
          <span className="w-4 h-4 flex items-center justify-center shrink-0">
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
          </span>
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-[#f5f7fa] text-[#111827] overflow-hidden selection:bg-[#0066cc]/15 selection:text-[#0052a3]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col h-full bg-[#ffffff] border-r border-[var(--hairline)] shrink-0 transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCollapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b border-[var(--hairline)] shrink-0">
          <Link href="/dashboard" className="flex items-center overflow-hidden">
            <BrandMark compact={isCollapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-md text-[#6b7487] hover:text-[#111827] hover:bg-[#f5f7fa] transition-colors"
          >
            <PanelLeft className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
        {navContent(isCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#111827]/25"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full bg-[#ffffff] border-r border-[var(--hairline)] flex flex-col shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
            <div className="h-14 flex items-center justify-between px-4 border-b border-[var(--hairline)]">
              <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                <BrandMark />
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-md text-[#6b7487] hover:text-[#111827]"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            {navContent(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full min-w-0">
        <header className="h-14 flex items-center justify-between px-4 sm:px-6 bg-[#ffffff]/90 backdrop-blur-md border-b border-[var(--hairline)] shrink-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-md text-[#4b5565] hover:text-[#111827] hover:bg-[#f5f7fa] transition-colors"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <h1 className="text-[15px] font-medium text-[#111827]">{activeTitle}</h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-[12px] text-[#4b5565]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
              <span>Edge runtime ready</span>
            </div>

            <Link
              href="/profile"
              className="flex items-center gap-2.5 pl-4 border-l border-[var(--hairline)] group"
            >
              <div className="text-right hidden sm:block">
                <p className="text-[13px] font-medium text-[#111827] leading-tight group-hover:text-[#0066cc] transition-colors">
                  {operatorName}
                </p>
                <p className="text-[12px] font-mono text-[#6b7487] leading-tight">
                  {ROLE_LABELS[role] || role}
                </p>
              </div>
              <div className="w-8 h-8 rounded-full bg-[#eceff4] border border-[var(--hairline-strong)] flex items-center justify-center text-[#4b5565] group-hover:border-[#0066cc]/40 transition-colors">
                <User className="w-4 h-4" strokeWidth={1.5} />
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-[1440px] mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
