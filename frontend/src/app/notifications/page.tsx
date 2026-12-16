"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { NotificationItem } from "@/lib/types";

export default function NotificationsPage() {
  const { user, refreshUser } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    email_jobs: true,
    email_deadlines: true,
    in_app_matches: true,
    in_app_interviews: true,
    in_app_resume: true,
  });
  const [saved, setSaved] = useState("");

  async function load() {
    const data = await apiFetch<NotificationItem[]>("/notifications");
    setItems(data);
  }

  useEffect(() => {
    load().catch(() => {});
    if (user?.profile?.notification_prefs) {
      setPrefs(user.profile.notification_prefs);
    }
  }, [user]);

  async function markAll() {
    await apiFetch("/notifications/read-all", { method: "POST" });
    load();
  }

  async function savePrefs() {
    await apiFetch("/notifications/preferences", { method: "PUT", body: JSON.stringify(prefs) });
    await refreshUser();
    setSaved("Notification preferences saved.");
  }

  return (
    <AppShell title="Notifications & Preferences" subtitle="Real-time alerts for jobs, deadlines, resume reviews, and interviews">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Inbox</h2>
            <button onClick={markAll} className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:underline">
              <CheckCheck className="h-4 w-4" /> Mark all read
            </button>
          </div>
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-4 text-xs ${
                  n.is_read ? "border-slate-800 bg-slate-950/50 text-slate-400" : "border-sky-500/40 bg-sky-500/10 text-slate-100"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <Bell className="h-3.5 w-3.5 text-sky-400" /> {n.title}
                  </span>
                  <span className="text-[10px] text-slate-500">{new Date(n.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-1.5">{n.message}</p>
              </div>
            ))}
            {items.length === 0 && <p className="text-xs text-slate-500">No notifications yet.</p>}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 lg:col-span-4">
          <h2 className="mb-4 text-base font-bold text-white">Alert Preferences</h2>
          {saved && <p className="mb-3 text-xs text-emerald-300">{saved}</p>}
          <div className="space-y-3 text-xs">
            {Object.entries(prefs).map(([k, v]) => (
              <label key={k} className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2.5">
                <span className="capitalize text-slate-300">{k.replace(/_/g, " ")}</span>
                <input
                  type="checkbox"
                  checked={v}
                  onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })}
                />
              </label>
            ))}
          </div>
          <button onClick={savePrefs} className="btn-electric mt-4 w-full rounded-xl py-2.5 text-xs font-semibold">
            Save Preferences
          </button>
        </div>
      </div>
    </AppShell>
  );
}

