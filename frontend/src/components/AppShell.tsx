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

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Live Jobs", icon: Briefcase },
  { href: "/internships", label: "Internships", icon: GraduationCap },
  { href: "/resume", label: "AI Resume Studio", icon: FileSearch },
  { href: "/interviews", label: "Mock Interviews", icon: Mic },
  { href: "/placement", label: "5-Round Prep", icon: Compass },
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
      <div className="flex min-h-screen items-center justify-center bg-cosmic-grid">
        <div className="glass-panel rounded-2xl px-8 py-6 text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
          <p className="text-sm text-slate-300">Connecting to JobSphere AI dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cosmic-grid px-4">
        <div className="glass-panel max-w-lg rounded-2xl p-8 text-center">
          <h2 className="text-lg font-bold text-white">Backend Connection Required</h2>
          <p className="mt-2 text-xs leading-relaxed text-rose-200">
            {authError || "Could not reach the JobSphere AI backend API."}
          </p>
          <p className="mt-3 text-xs text-slate-400">
            Ensure the backend API service is running and{" "}
            <code className="text-sky-300">NEXT_PUBLIC_API_URL</code> is configured for this deployment.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button onClick={() => refreshUser()} className="btn-electric rounded-xl px-5 py-2.5 text-xs font-semibold">
              Retry Connection
            </button>
            <Link href="/" className="rounded-xl border border-slate-700 px-5 py-2.5 text-xs text-slate-300">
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
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-violet-600 font-bold text-white shadow-lg shadow-indigo-500/30">
            JS
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">JobSphere AI</p>
            <p className="text-[10px] uppercase tracking-widest text-sky-400">Career Intelligence</p>
          </div>
        </Link>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-gradient-to-r from-sky-500/20 to-violet-500/20 text-white border border-sky-400/35 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? "text-sky-400" : "text-slate-400"}`} />
                  {item.label}
                </span>
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="rounded-full bg-sky-500 px-2 py-0.5 text-[11px] font-semibold text-slate-950">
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
              className={`mt-2 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                pathname === "/admin"
                  ? "bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-200 border border-amber-400/40"
                  : "text-amber-300 hover:bg-amber-500/10"
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Admin Control Center
            </Link>
          )}
        </nav>
      </div>

      <div className="mt-6 border-t border-slate-800 pt-4">
        <div className="mb-3 rounded-xl bg-slate-900/70 px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-white">
            {user.profile?.full_name || user.email}
          </p>
          <p className="truncate text-xs text-slate-400">{user.email}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
              {user.role}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                user.is_verified ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
              }`}
            >
              {user.is_verified ? "Verified" : "Unverified"}
            </span>
          </div>
        </div>
        <button
          onClick={() => switchRole(user.role === "admin" ? "student" : "admin")}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-sky-400/50 hover:text-sky-300"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Switch to {user.role === "admin" ? "Student View" : "Admin View"}
        </button>
        <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-slate-400">
          <Link href="/auth/login" className="hover:text-sky-300">
            Switch Account
          </Link>
          <Link href="/auth/register" className="hover:text-sky-300">
            Register
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-cosmic-grid">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-slate-950/75 backdrop-blur-xl lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-72 overflow-y-auto border-r border-slate-800 bg-slate-950">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/70 px-4 py-3.5 backdrop-blur-xl md:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-800 p-2 text-slate-300 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-white md:text-xl">{title}</h1>
                {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/notifications"
                className="relative rounded-xl border border-slate-800 bg-slate-900/80 p-2 text-slate-300 hover:border-sky-400/40 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-sky-500 text-[10px] font-bold text-slate-950">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link
                href="/career"
                className="hidden items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 sm:flex"
              >
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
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

