"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import type { ApplicationItem } from "@/lib/types";

const STATUSES = [
  "Interested",
  "Applied",
  "Assessment Pending",
  "Shortlisted",
  "Interview Scheduled",
  "Selected",
  "Rejected",
];

export default function ApplicationsPage() {
  const [items, setItems] = useState<ApplicationItem[]>([]);
  const [form, setForm] = useState({ company_name: "", role_title: "", job_url: "", status: "Applied", notes: "" });

  async function load() {
    const data = await apiFetch<ApplicationItem[]>("/applications");
    setItems(data);
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/applications", { method: "POST", body: JSON.stringify(form) });
    setForm({ company_name: "", role_title: "", job_url: "", status: "Applied", notes: "" });
    load();
  }

  async function handleStatusChange(id: string, status: string) {
    await apiFetch(`/applications/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    load();
  }

  async function handleDelete(id: string) {
    await apiFetch(`/applications/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <AppShell
      title="Application Tracker"
      subtitle="Track every job & internship from Interested to Selected with notes and reminders"
    >
      <form onSubmit={handleCreate} className="glass-panel mb-6 grid gap-3 rounded-2xl p-5 md:grid-cols-5">
        <input
          required
          value={form.company_name}
          onChange={(e) => setForm({ ...form, company_name: e.target.value })}
          placeholder="Company Name"
          className="input-dark text-xs"
        />
        <input
          required
          value={form.role_title}
          onChange={(e) => setForm({ ...form, role_title: e.target.value })}
          placeholder="Role Title"
          className="input-dark text-xs"
        />
        <input
          value={form.job_url}
          onChange={(e) => setForm({ ...form, job_url: e.target.value })}
          placeholder="Official Job URL"
          className="input-dark text-xs"
        />
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
          className="input-dark text-xs"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button className="btn-electric inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold">
          <Plus className="h-4 w-4" />
          Add Application
        </button>
      </form>

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">{item.role_title}</h3>
              <p className="text-xs font-semibold text-[#15803D]">{item.company_name}</p>
              {item.job_url && (
                <a href={item.job_url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#64748B] underline hover:text-[#15803D]">
                  {item.job_url}
                </a>
              )}
            </div>
            <div className="flex items-center gap-3">
              <select
                value={item.status}
                onChange={(e) => handleStatusChange(item.id, e.target.value)}
                className="input-dark text-xs"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button
                onClick={() => handleDelete(item.id)}
                className="rounded-xl border border-[#E2E8F0] p-2 text-[#64748B] hover:border-rose-300 hover:text-rose-600"
                title="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="glass-panel rounded-2xl p-8 text-center text-xs text-[#64748B]">
            No applications tracked yet. Add one above or click &ldquo;Track&rdquo; on any job listing.
          </div>
        )}
      </div>
    </AppShell>
  );
}
