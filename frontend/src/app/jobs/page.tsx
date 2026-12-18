"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import OpportunityCard from "@/components/OpportunityCard";
import { API_BASE, apiFetch, getStoredToken } from "@/lib/api";
import type { Job, JobMatch, JobsMeta } from "@/lib/types";

const JOB_CATEGORIES = [
  "Software Engineering",
  "Full Stack Development",
  "Frontend Development",
  "Backend Development",
  "AI Engineering",
  "Machine Learning",
  "Generative AI",
  "Data Science",
  "Data Analytics",
  "Cloud Computing",
  "Cybersecurity",
  "DevOps",
  "Python Development",
  "Java Development",
];

const PAGE_SIZE = 30;

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [meta, setMeta] = useState<JobsMeta | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    q: "",
    experience: "",
    job_type: "",
    work_mode: "",
    category: "",
    company: "",
    location: "",
    state: "",
    city: "",
    skill: "",
    paid: "",
    has_salary: false,
    india_only: false,
    recently_posted: true,
  });
  const [matchResult, setMatchResult] = useState<JobMatch | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<JobsMeta>("/jobs/meta")
      .then(setMeta)
      .catch(() => {});
  }, []);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (filters.q.trim()) params.set("q", filters.q.trim());
      if (filters.experience) params.set("experience", filters.experience);
      if (filters.job_type) params.set("job_type", filters.job_type);
      if (filters.work_mode) params.set("work_mode", filters.work_mode);
      if (filters.category) params.set("category", filters.category);
      if (filters.company.trim()) params.set("company", filters.company.trim());
      if (filters.location.trim()) params.set("location", filters.location.trim());
      if (filters.state) params.set("state", filters.state);
      if (filters.city) params.set("city", filters.city);
      if (filters.skill.trim()) params.set("skill", filters.skill.trim());
      if (filters.paid) params.set("paid", filters.paid);
      if (filters.has_salary) params.set("has_salary", "true");
      if (filters.india_only) params.set("india_only", "true");
      if (filters.recently_posted) params.set("recently_posted", "true");
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(page * PAGE_SIZE));

      const token = getStoredToken();
      const res = await fetch(`${API_BASE}/jobs?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new Error(`Failed to load jobs (${res.status})`);
      }
      const totalHeader = res.headers.get("X-Total-Count");
      setTotalCount(totalHeader ? Number(totalHeader) : null);
      const data = (await res.json()) as Job[];
      setJobs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchJobs();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchJobs]);

  function updateFilter<K extends keyof typeof filters>(key: K, value: (typeof filters)[K]) {
    setPage(0);
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function clearFilters() {
    setPage(0);
    setFilters({
      q: "",
      experience: "",
      job_type: "",
      work_mode: "",
      category: "",
      company: "",
      location: "",
      state: "",
      city: "",
      skill: "",
      paid: "",
      has_salary: false,
      india_only: false,
      recently_posted: true,
    });
  }

  async function handleMatch(jobId: string) {
    setNotice("");
    try {
      const res = await apiFetch<JobMatch>(`/jobs/${jobId}/match`);
      setMatchResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not compute match.");
    }
  }

  async function handleTrack(job: Job) {
    try {
      await apiFetch("/applications", {
        method: "POST",
        body: JSON.stringify({
          job_id: job.id,
          company_name: job.company_name,
          role_title: job.title,
          job_url: job.official_url,
          status: "Interested",
        }),
      });
      setNotice(`Saved "${job.title}" at ${job.company_name} to your Application Tracker.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save application.");
    }
  }

  async function handleVerifyLink(jobId: string) {
    try {
      const res = await apiFetch<{ verification_status: string }>(`/jobs/${jobId}/verify-link`, {
        method: "POST",
      });
      setNotice(`Link verification status updated: ${res.verification_status}`);
      fetchJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Link check failed.");
    }
  }

  async function handleReport(jobId: string) {
    const reason = window.prompt("Describe why this listing looks suspicious (e.g. asks for registration fee):");
    if (!reason || reason.trim().length < 5) return;
    try {
      await apiFetch(`/jobs/${jobId}/report`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setNotice("Listing flagged for manual admin verification.");
      fetchJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Report failed.");
    }
  }

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.experience ||
      filters.job_type ||
      filters.work_mode ||
      filters.category ||
      filters.company ||
      filters.location ||
      filters.state ||
      filters.city ||
      filters.skill ||
      filters.paid ||
      filters.has_salary ||
      filters.india_only
  );

  const totalPages = totalCount != null ? Math.max(1, Math.ceil(totalCount / PAGE_SIZE)) : 1;

  return (
    <AppShell
      title="India-Wide & Global Verified Jobs"
      subtitle="Aggregated from official employer career boards and authorized job APIs with direct Apply Now links"
    >
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="glass-panel mb-6 rounded-2xl p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              placeholder="Search role, keyword, stack..."
              className="input-dark w-full pl-9 text-sm"
            />
          </div>
          <input
            value={filters.company}
            onChange={(e) => updateFilter("company", e.target.value)}
            placeholder="Company (e.g. Paytm, Razorpay, Stripe)"
            className="input-dark text-sm"
          />
          <input
            value={filters.skill}
            onChange={(e) => updateFilter("skill", e.target.value)}
            placeholder="Required skill (e.g. Python, React, LLM)"
            className="input-dark text-sm"
          />
          <input
            value={filters.location}
            onChange={(e) => updateFilter("location", e.target.value)}
            placeholder="Location search (city or state)"
            className="input-dark text-sm"
          />

          <select
            value={filters.state}
            onChange={(e) => updateFilter("state", e.target.value)}
            className="input-dark text-sm"
          >
            <option value="">All States / Regions</option>
            {(meta?.states || []).map((st) => (
              <option key={st.name} value={st.name}>
                {st.name} ({st.count})
              </option>
            ))}
          </select>

          <select
            value={filters.city}
            onChange={(e) => updateFilter("city", e.target.value)}
            className="input-dark text-sm"
          >
            <option value="">All Cities</option>
            {(meta?.cities || []).map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>

          <select
            value={filters.category}
            onChange={(e) => updateFilter("category", e.target.value)}
            className="input-dark text-sm"
          >
            <option value="">All Domains / Categories</option>
            {JOB_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={filters.work_mode}
            onChange={(e) => updateFilter("work_mode", e.target.value)}
            className="input-dark text-sm"
          >
            <option value="">Work Mode: All</option>
            <option value="remote">Remote / Work From Home</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
          </select>

          <select
            value={filters.job_type}
            onChange={(e) => updateFilter("job_type", e.target.value)}
            className="input-dark text-sm"
          >
            <option value="">Job & Internship Types</option>
            <option value="full_time">Full-time</option>
            <option value="internship">Internships</option>
            <option value="part_time">Part-time</option>
            <option value="contract">Contract</option>
          </select>

          <select
            value={filters.experience}
            onChange={(e) => updateFilter("experience", e.target.value)}
            className="input-dark text-sm"
          >
            <option value="">All Experience Levels</option>
            <option value="fresher">Fresher / Entry Level</option>
            <option value="mid">Mid / Entry Level</option>
            <option value="experienced">Experienced</option>
          </select>

          <select
            value={filters.paid}
            onChange={(e) => updateFilter("paid", e.target.value)}
            className="input-dark text-sm"
          >
            <option value="">Paid & Unpaid</option>
            <option value="true">Paid Only</option>
            <option value="false">Unpaid Only</option>
          </select>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.recently_posted}
                onChange={(e) => updateFilter("recently_posted", e.target.checked)}
              />
              Latest
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.india_only}
                onChange={(e) => updateFilter("india_only", e.target.checked)}
              />
              India Only
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.has_salary}
                onChange={(e) => updateFilter("has_salary", e.target.checked)}
              />
              Salary Listed
            </label>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            Showing <strong className="text-white">{jobs.length}</strong>
            {totalCount != null ? (
              <>
                {" "}
                of <strong className="text-white">{totalCount}</strong> active opportunities
              </>
            ) : (
              " active opportunities"
            )}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Match Modal */}
      {matchResult && (
        <div className="glass-panel mb-6 rounded-2xl border-sky-400/50 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">AI Job Compatibility Report</p>
              <h3 className="mt-1 text-lg font-bold text-white">
                {matchResult.job_title} — {matchResult.company_name}
              </h3>
            </div>
            <div className="text-right">
              <span className="rounded-xl bg-sky-500/20 px-3 py-1.5 text-lg font-bold text-sky-300">
                {matchResult.match_score}% Match
              </span>
              <button
                onClick={() => setMatchResult(null)}
                className="mt-2 block w-full text-xs text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-300">{matchResult.explanation}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-emerald-300">Matching Skills</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {matchResult.matching_skills.map((s) => (
                  <span key={s} className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">
                    {s}
                  </span>
                ))}
                {matchResult.matching_skills.length === 0 && <span className="text-xs text-slate-500">None detected</span>}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-300">Missing Skills</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {matchResult.missing_skills.map((s) => (
                  <span key={s} className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">
                    {s}
                  </span>
                ))}
                {matchResult.missing_skills.length === 0 && <span className="text-xs text-slate-500">No gaps detected</span>}
              </div>
            </div>
          </div>
          <p className="mt-4 text-[11px] text-slate-400">{matchResult.disclaimer}</p>
        </div>
      )}

      {/* Job Cards */}
      {loading ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-400">
          Loading verified opportunities...
        </div>
      ) : jobs.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center">
          <p className="text-sm text-slate-300">No matching verified job listings found.</p>
          <p className="mt-1 text-xs text-slate-400">
            Try clearing filters or trigger the live Job Aggregator from the Admin Control Center.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((job) => (
              <OpportunityCard
                key={job.id}
                job={job}
                onMatch={handleMatch}
                onTrack={handleTrack}
                onVerifyLink={handleVerifyLink}
                onReport={handleReport}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3 text-xs">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-slate-200 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-slate-400">
                Page <strong className="text-white">{page + 1}</strong> of{" "}
                <strong className="text-white">{totalPages}</strong>
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-slate-200 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
