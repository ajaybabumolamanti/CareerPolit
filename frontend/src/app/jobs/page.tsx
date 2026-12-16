"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  Flag,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import type { Job, JobMatch } from "@/lib/types";

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    q: "",
    experience: "",
    job_type: "",
    remote: "",
    company: "",
    location: "",
    skill: "",
    recently_posted: true,
  });
  const [matchResult, setMatchResult] = useState<JobMatch | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (filters.q) params.set("q", filters.q);
      if (filters.experience) params.set("experience", filters.experience);
      if (filters.job_type) params.set("job_type", filters.job_type);
      if (filters.remote) params.set("remote", filters.remote);
      if (filters.company) params.set("company", filters.company);
      if (filters.location) params.set("location", filters.location);
      if (filters.skill) params.set("skill", filters.skill);
      if (filters.recently_posted) params.set("recently_posted", "true");

      const data = await apiFetch<Job[]>(`/jobs?${params.toString()}`);
      setJobs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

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

  return (
    <AppShell
      title="Verified Global Jobs"
      subtitle="Aggregated from public employer feeds with source URLs, posting dates, and verification timestamps"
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
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Role, keyword..."
              className="input-dark w-full pl-9 text-sm"
            />
          </div>
          <input
            value={filters.company}
            onChange={(e) => setFilters({ ...filters, company: e.target.value })}
            placeholder="Company (e.g. Stripe, Microsoft)"
            className="input-dark text-sm"
          />
          <input
            value={filters.location}
            onChange={(e) => setFilters({ ...filters, location: e.target.value })}
            placeholder="Location"
            className="input-dark text-sm"
          />
          <input
            value={filters.skill}
            onChange={(e) => setFilters({ ...filters, skill: e.target.value })}
            placeholder="Skill (e.g. Python, SQL)"
            className="input-dark text-sm"
          />
          <select
            value={filters.experience}
            onChange={(e) => setFilters({ ...filters, experience: e.target.value })}
            className="input-dark text-sm"
          >
            <option value="">All Experience Levels</option>
            <option value="fresher">Freshers / Entry Level</option>
            <option value="experienced">Experienced</option>
          </select>
          <select
            value={filters.job_type}
            onChange={(e) => setFilters({ ...filters, job_type: e.target.value })}
            className="input-dark text-sm"
          >
            <option value="">All Job Types</option>
            <option value="full_time">Full-time</option>
            <option value="part_time">Part-time</option>
            <option value="internship">Internships</option>
            <option value="contract">Contract</option>
          </select>
          <select
            value={filters.remote}
            onChange={(e) => setFilters({ ...filters, remote: e.target.value })}
            className="input-dark text-sm"
          >
            <option value="">Work Mode: All</option>
            <option value="true">Work From Home / Remote</option>
            <option value="false">Onsite / Hybrid</option>
          </select>
          <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={filters.recently_posted}
              onChange={(e) => setFilters({ ...filters, recently_posted: e.target.checked })}
            />
            Recently Posted First
          </label>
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
            An Admin can trigger the live Public Job Aggregator from the Admin Control Center to fetch fresh openings from Remotive, Arbeitnow, The Muse, and Greenhouse boards.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <div key={job.id} className="glass-panel glass-card-hover flex flex-col justify-between rounded-2xl p-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white">{job.title}</h3>
                    <p className="text-sm font-medium text-sky-300">{job.company_name}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      job.verification_status === "verified"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {job.verification_status === "verified" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <AlertTriangle className="h-3 w-3" />
                    )}
                    {job.verification_status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1">{job.location}</span>
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1">{job.experience_level}</span>
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1">{job.job_type.replace("_", " ")}</span>
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1">{job.salary_or_stipend}</span>
                </div>

                <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-400">{job.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {job.required_skills.slice(0, 6).map((s) => (
                    <span key={s} className="rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-200">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-slate-800/80 pt-4">
                <div className="mb-3 flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
                  <span>Source: {job.source_platform}</span>
                  <span>
                    Posted: {job.posted_at ? new Date(job.posted_at).toLocaleDateString() : "N/A"} • Verified:{" "}
                    {new Date(job.last_verified_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={job.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                  >
                    Apply Official Link
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    onClick={() => handleMatch(job.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Match
                  </button>
                  <button
                    onClick={() => handleTrack(job)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:text-white"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    Track
                  </button>
                  <button
                    onClick={() => handleVerifyLink(job.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-800 px-2.5 py-2 text-xs text-slate-400 hover:text-white"
                    title="Re-verify URL"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleReport(job.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-800 px-2.5 py-2 text-xs text-slate-400 hover:text-rose-300"
                    title="Flag suspicious listing"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}

