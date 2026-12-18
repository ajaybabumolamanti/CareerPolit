"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Flag,
  MapPin,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type { Job } from "@/lib/types";

interface OpportunityCardProps {
  job: Job;
  onMatch?: (jobId: string) => void;
  onTrack: (job: Job) => void;
  onVerifyLink?: (jobId: string) => void;
  onReport?: (jobId: string) => void;
}

export default function OpportunityCard({
  job,
  onMatch,
  onTrack,
  onVerifyLink,
  onReport,
}: OpportunityCardProps) {
  const [logoError, setLogoError] = useState(false);

  const workModeLabel =
    job.work_mode === "remote" || job.is_remote
      ? "Remote"
      : job.work_mode === "hybrid"
      ? "Hybrid"
      : "On-site";

  const displayLocation =
    job.city && job.state && !job.state.toLowerCase().includes("remote")
      ? `${job.city}, ${job.state}`
      : job.location;

  const categoryLabel =
    job.job_type === "internship"
      ? job.internship_category || job.job_category || "Internship"
      : job.job_category || job.job_type.replace("_", " ");

  const initials = job.company_name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="glass-panel glass-card-hover flex flex-col justify-between rounded-2xl p-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {job.company_logo_url && !logoError ? (
              <img
                src={job.company_logo_url}
                alt={`${job.company_name} logo`}
                onError={() => setLogoError(true)}
                className="h-10 w-10 shrink-0 rounded-xl border border-slate-700/70 bg-white/95 object-contain p-1"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/20 to-violet-500/20 text-xs font-bold text-sky-200">
                {initials || "JS"}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white leading-snug">{job.title}</h3>
              <p className="text-sm font-medium text-sky-300 truncate">{job.company_name}</p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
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

        <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1">
            <MapPin className="h-3 w-3 text-sky-400" />
            {displayLocation}
          </span>
          <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-sky-200">{workModeLabel}</span>
          <span className="rounded-lg bg-slate-900 px-2.5 py-1 capitalize">{job.job_type.replace("_", " ")}</span>
          <span className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-violet-200">{categoryLabel}</span>
          <span className="rounded-lg bg-slate-900 px-2.5 py-1">{job.experience_level}</span>
          <span className="rounded-lg bg-slate-900 px-2.5 py-1">{job.salary_or_stipend}</span>
          {job.job_type === "internship" && job.is_paid !== null && job.is_paid !== undefined && (
            <span
              className={`rounded-lg px-2.5 py-1 ${
                job.is_paid ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-800 text-slate-300"
              }`}
            >
              {job.is_paid ? "Paid" : "Unpaid"}
            </span>
          )}
        </div>

        <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-400">{job.description}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.required_skills.slice(0, 7).map((s) => (
            <span
              key={s}
              className="rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-200"
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 border-t border-slate-800/80 pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>Source: {job.source_platform}</span>
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Posted: {job.posted_at ? new Date(job.posted_at).toLocaleDateString() : "N/A"}</span>
            {job.deadline && (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Calendar className="h-3 w-3" />
                Deadline: {new Date(job.deadline).toLocaleDateString()}
              </span>
            )}
            <span>Verified: {new Date(job.last_verified_at).toLocaleDateString()}</span>
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={job.official_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            Apply Now
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {onMatch && (
            <button
              type="button"
              onClick={() => onMatch(job.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Match
            </button>
          )}
          <button
            type="button"
            onClick={() => onTrack(job)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:text-white"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Track
          </button>
          {onVerifyLink && (
            <button
              type="button"
              onClick={() => onVerifyLink(job.id)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-800 px-2.5 py-2 text-xs text-slate-400 hover:text-white"
              title="Re-verify URL"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}
          {onReport && (
            <button
              type="button"
              onClick={() => onReport(job.id)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-800 px-2.5 py-2 text-xs text-slate-400 hover:text-rose-300"
              title="Flag suspicious listing"
            >
              <Flag className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

