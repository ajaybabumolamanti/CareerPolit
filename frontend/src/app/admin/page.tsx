"use client";

import React, { useEffect, useState } from "react";
import { Check, RefreshCw, ShieldAlert, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Job, User } from "@/lib/types";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<Record<string, number>>({});
  const [reviewQueue, setReviewQueue] = useState<Job[]>([]);
  const [logs, setLogs] = useState<Array<{ id: string; source_name: string; status: string; jobs_fetched: number; jobs_added: number; jobs_flagged: number; error_message?: string }>>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [apiStatus, setApiStatus] = useState<Record<string, unknown>>({});
  const [manualJob, setManualJob] = useState({
    company_name: "",
    title: "",
    description: "",
    location: "Remote",
    job_type: "full_time",
    official_url: "https://",
    salary_or_stipend: "Not disclosed by employer",
  });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    const [a, r, l, u, s] = await Promise.all([
      apiFetch<Record<string, number>>("/admin/analytics"),
      apiFetch<Job[]>("/admin/jobs/review"),
      apiFetch<Array<{ id: string; source_name: string; status: string; jobs_fetched: number; jobs_added: number; jobs_flagged: number; error_message?: string }>>("/admin/aggregator/logs"),
      apiFetch<User[]>("/admin/users"),
      apiFetch<Record<string, unknown>>("/admin/api-status"),
    ]);
    setAnalytics(a);
    setReviewQueue(r);
    setLogs(l);
    setUsers(u);
    setApiStatus(s);
  }

  useEffect(() => {
    if (user?.role === "admin") {
      loadAll().catch(() => {});
    }
  }, [user]);

  if (user?.role !== "admin") {
    return (
      <AppShell title="Admin Control Center">
        <div className="glass-panel rounded-2xl p-8 text-center text-sm font-medium text-rose-700">
          Administrator role required to view this control center.
        </div>
      </AppShell>
    );
  }

  async function runAggregator() {
    setBusy(true);
    setMsg("");
    try {
      await apiFetch("/admin/aggregator/run", { method: "POST" });
      setMsg("Live job aggregation completed across public employer feeds.");
      await loadAll();
    } catch (err) {
      setMsg(err instanceof Error ? `Aggregation error: ${err.message}` : "Aggregation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function moderateJob(id: string, approve: boolean) {
    await apiFetch(`/admin/jobs/${id}/moderate`, {
      method: "PATCH",
      body: JSON.stringify({
        is_approved: approve,
        verification_status: approve ? "verified" : "flagged",
      }),
    });
    loadAll();
  }

  async function addManualJob(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/admin/jobs/manual", { method: "POST", body: JSON.stringify(manualJob) });
    setManualJob({
      company_name: "",
      title: "",
      description: "",
      location: "Remote",
      job_type: "full_time",
      official_url: "https://",
      salary_or_stipend: "Not disclosed by employer",
    });
    setMsg("Manual verified job posting added.");
    loadAll();
  }

  return (
    <AppShell title="Admin Control Center" subtitle="Automated job aggregation, fraud review queue, user management & API monitoring">
      {msg && <div className="mb-4 rounded-xl border border-[#15803D]/35 bg-[#DCFCE7] p-3 text-xs font-medium text-[#14532D]">{msg}</div>}

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        {[
          ["Total Users", analytics.total_users],
          ["Verified Live Jobs", analytics.verified_jobs],
          ["Flagged Review Queue", analytics.flagged_or_unverified_jobs],
          ["Mock Interviews", analytics.total_mock_interviews],
        ].map(([k, v]) => (
          <div key={String(k)} className="glass-panel rounded-2xl p-4">
            <p className="text-xs text-[#64748B]">{k}</p>
            <p className="mt-1 text-2xl font-bold text-[#15803D]">{v ?? 0}</p>
          </div>
        ))}
      </div>

      {/* Aggregator Control + API Health */}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1F2937]">Automated Job Aggregation</h2>
            <button onClick={runAggregator} disabled={busy} className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold">
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              {busy ? "Fetching..." : "Run Live Aggregation Now"}
            </button>
          </div>
          <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
            {logs.map((l) => (
              <div key={l.id} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-3">
                <div className="flex justify-between font-semibold">
                  <span className="text-[#1F2937]">{l.source_name}</span>
                  <span className={l.status === "success" ? "text-[#15803D]" : "text-amber-700"}>{l.status}</span>
                </div>
                <p className="mt-1 text-[#64748B]">
                  Fetched {l.jobs_fetched} • Added {l.jobs_added} • Flagged {l.jobs_flagged}
                </p>
                {l.error_message && <p className="text-rose-700">{l.error_message}</p>}
              </div>
            ))}
            {logs.length === 0 && <p className="text-[#64748B]">No aggregation runs recorded yet. Click Run Live Aggregation Now.</p>}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h2 className="mb-4 text-base font-bold text-[#1F2937]">System & API Integration Status</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {Object.entries(apiStatus)
              .filter(([k]) => !["recent_aggregation_errors", "recent_activity", "job_integrations"].includes(k))
              .slice(0, 8)
              .map(([k, v]) => (
                <div key={k} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-3">
                  <p className="text-[#64748B]">{k.replace(/_/g, " ")}</p>
                  <p className="mt-1 font-semibold text-[#14532D]">{String(v)}</p>
                </div>
              ))}
          </div>
          {Boolean(apiStatus.job_integrations) && (
            <div className="mt-4 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-[11px]">
              <p className="font-semibold text-[#1F2937]">Job & Internship Source Integrations</p>
              <div className="max-h-36 space-y-1 overflow-y-auto">
                {Object.entries(apiStatus.job_integrations as Record<string, string>).map(([src, st]) => (
                  <div key={src} className="flex justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1">
                    <span className="text-[#1F2937]">{src.replace(/_/g, " ")}</span>
                    <span className={st.startsWith("active") ? "font-semibold text-[#15803D]" : "text-amber-700"}>{st}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Flagged / Unverified Review Queue + Manual Job Form */}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-[#1F2937]">Flagged & Unverified Review Queue</h2>
          </div>
          <div className="space-y-3">
            {reviewQueue.map((j) => (
              <div key={j.id} className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
                <p className="font-bold text-[#1F2937]">{j.title} — {j.company_name}</p>
                <p className="text-amber-800">Fraud Risk Score: {j.fraud_score} • {j.fraud_flags.join(" | ")}</p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => moderateJob(j.id, true)} className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-3 py-1.5 font-semibold text-[#14532D]">
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button onClick={() => moderateJob(j.id, false)} className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-3 py-1.5 font-semibold text-rose-700">
                    <X className="h-3.5 w-3.5" /> Keep Rejected
                  </button>
                </div>
              </div>
            ))}
            {reviewQueue.length === 0 && <p className="text-xs text-[#64748B]">Review queue is clear.</p>}
          </div>
        </div>

        <form onSubmit={addManualJob} className="glass-panel space-y-3 rounded-2xl p-6">
          <h2 className="text-base font-bold text-[#1F2937]">Manual Verified Job Addition (Backup)</h2>
          <input required value={manualJob.company_name} onChange={(e) => setManualJob({ ...manualJob, company_name: e.target.value })} placeholder="Company Name" className="input-dark w-full text-xs" />
          <input required value={manualJob.title} onChange={(e) => setManualJob({ ...manualJob, title: e.target.value })} placeholder="Job Title" className="input-dark w-full text-xs" />
          <input required type="url" value={manualJob.official_url} onChange={(e) => setManualJob({ ...manualJob, official_url: e.target.value })} placeholder="https://careers.company.com/..." className="input-dark w-full text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <select value={manualJob.job_type} onChange={(e) => setManualJob({ ...manualJob, job_type: e.target.value })} className="input-dark text-xs">
              <option value="full_time">Full-time</option>
              <option value="internship">Internship</option>
              <option value="part_time">Part-time</option>
            </select>
            <input value={manualJob.location} onChange={(e) => setManualJob({ ...manualJob, location: e.target.value })} placeholder="Location" className="input-dark text-xs" />
          </div>
          <textarea required rows={3} value={manualJob.description} onChange={(e) => setManualJob({ ...manualJob, description: e.target.value })} placeholder="Verified job description & required skills..." className="input-dark w-full text-xs" />
          <button className="btn-electric w-full rounded-xl py-2.5 text-xs font-semibold">Publish Verified Listing</button>
        </form>
      </div>

      {/* Students Table */}
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="mb-3 text-base font-bold text-[#1F2937]">Registered Users ({users.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] text-[#64748B]">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-medium text-[#1F2937]">{u.profile?.full_name || "—"}</td>
                  <td className="py-2.5 text-[#64748B]">{u.email}</td>
                  <td className="py-2.5 font-semibold uppercase text-[#15803D]">{u.role}</td>
                  <td className="py-2.5 text-[#1F2937]">{u.is_active ? "Active" : "Disabled"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
