"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  Building2,
  ClipboardCheck,
  Code2,
  Compass,
  FileSearch,
  GraduationCap,
  Home,
  LayoutDashboard,
  Menu,
  Mic,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserCircle2,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import type { NotificationItem } from "@/lib/types";

const TOP_NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/jobs", label: "Find Jobs" },
  { href: "/internships", label: "Internships" },
  { href: "/resume", label: "AI Resume Analyzer" },
  { href: "/interviews", label: "Mock Interviews" },
  { href: "/placement", label: "Placement Preparation" },
  { href: "/profile", label: "Profile" },
];

const SIDEBAR_NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Find Jobs", icon: Briefcase },
  { href: "/internships", label: "Internships", icon: GraduationCap },
  { href: "/resume", label: "AI Resume Analyzer", icon: FileSearch },
  { href: "/interviews", label: "Mock Interviews", icon: Mic },
  { href: "/placement", label: "Placement Preparation", icon: Compass },
  { href: "/companies", label: "Company Intel & Q-Bank", icon: Building2 },
  { href: "/coding", label: "Coding Arena", icon: Code2 },
  { href: "/career", label: "Career AI & Roadmap", icon: Sparkles },
  { href: "/applications", label: "App Tracker", icon: ClipboardCheck },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: UserCircle2 },
];

export default function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { user, loading, authError, refreshUser, switchRole } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    apiFetch<NotificationItem[]>("/notifications")
      .then((items) => setUnreadCount(items.filter((i) => !i.is_read).length))
      .catch(() => {});
  }, [user, pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F0FDF4]">
        <div className="glass-panel rounded-2xl px-8 py-6 text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#15803D] border-t-transparent" />
          <p className="text-sm font-medium text-[#1F2937]">Connecting to JobSphere AI...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F0FDF4] px-4">
        <div className="glass-panel max-w-lg rounded-2xl p-8 text-center">
          <h2 className="text-lg font-bold text-[#1F2937]">Backend Connection Required</h2>
          <p className="mt-2 text-xs leading-relaxed text-rose-700">
            {authError || "Could not reach the JobSphere AI backend API."}
          </p>
          <p className="mt-3 text-xs text-[#64748B]">
            Ensure the backend API service is running and{" "}
            <code className="font-semibold text-[#15803D]">NEXT_PUBLIC_API_URL</code> is configured for this deployment.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button onClick={() => refreshUser()} className="btn-electric rounded-xl px-5 py-2.5 text-xs font-semibold">
              Retry Connection
            </button>
            <Link href="/" className="btn-secondary rounded-xl px-5 py-2.5 text-xs font-semibold">
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link href="/" className="mb-6 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#15803D] to-[#14532D] font-bold text-white shadow-sm">
            JS
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-[#1F2937]">JobSphere AI</p>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#15803D]">Career Intelligence</p>
          </div>
        </Link>

        <nav className="space-y-1">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-[#DCFCE7] text-[#14532D] border border-[#15803D]/25 font-semibold"
                    : "text-[#1F2937] hover:bg-[#F0FDF4] hover:text-[#15803D]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? "text-[#15803D]" : "text-[#64748B]"}`} />
                  {item.label}
                </span>
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="rounded-full bg-[#15803D] px-2 py-0.5 text-[11px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}

          {user.role === "admin" && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className={`mt-2 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                pathname === "/admin"
                  ? "bg-[#14532D] text-white"
                  : "border border-[#15803D]/30 bg-[#F0FDF4] text-[#14532D] hover:bg-[#DCFCE7]"
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Admin Control Center
            </Link>
          )}
        </nav>
      </div>

      <div className="mt-6 border-t border-[#E2E8F0] pt-4">
        <div className="mb-3 rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-[#1F2937]">
            {user.profile?.full_name || user.email}
          </p>
          <p className="truncate text-xs text-[#64748B]">{user.email}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#14532D]">
              {user.role}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                user.is_verified ? "bg-[#DCFCE7] text-[#15803D]" : "bg-amber-100 text-amber-800"
              }`}
            >
              {user.is_verified ? "Verified" : "Unverified"}
            </span>
          </div>
        </div>
        <button
          onClick={() => switchRole(user.role === "admin" ? "student" : "admin")}
          className="btn-secondary flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Switch to {user.role === "admin" ? "Student View" : "Admin View"}
        </button>
        <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] font-medium text-[#64748B]">
          <Link href="/auth/login" className="hover:text-[#15803D]">
            Switch Account
          </Link>
          <Link href="/auth/register" className="hover:text-[#15803D]">
            Register
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F0FDF4]/55 text-[#1F2937]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E2E8F0] bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-72 overflow-y-auto border-r border-[#E2E8F0] bg-white shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-2 text-[#64748B] hover:bg-[#F0FDF4] hover:text-[#1F2937]"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 px-4 py-3 backdrop-blur-md md:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#1F2937] hover:bg-[#F0FDF4] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-[#1F2937] md:text-xl">{title}</h1>
                {subtitle && <p className="truncate text-xs text-[#64748B]">{subtitle}</p>}
              </div>
            </div>

            <nav className="hidden items-center gap-1 xl:flex">
              {TOP_NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-[#DCFCE7] text-[#14532D] font-semibold"
                        : "text-[#64748B] hover:bg-[#F0FDF4] hover:text-[#15803D]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5">
              <Link
                href="/notifications"
                className="relative rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#1F2937] transition hover:border-[#15803D] hover:bg-[#F0FDF4]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4 text-[#15803D]" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#15803D] text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link
                href="/career"
                className="btn-electric hidden items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold sm:inline-flex"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask Career AI
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
