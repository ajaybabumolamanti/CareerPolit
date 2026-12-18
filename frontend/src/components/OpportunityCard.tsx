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

  const isNew = Boolean(
    job.posted_at && Date.now() - new Date(job.posted_at).getTime() <= 48 * 60 * 60 * 1000
  );

  const initials = job.company_name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div
      className={`glass-panel glass-card-hover flex flex-col justify-between rounded-2xl p-6 ${
        isNew ? "border-[#15803D]/35 ring-1 ring-[#DCFCE7]" : ""
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {job.company_logo_url && !logoError ? (
              <img
                src={job.company_logo_url}
                alt={`${job.company_name} logo`}
                onError={() => setLogoError(true)}
                className="h-11 w-11 shrink-0 rounded-xl border border-[#E2E8F0] bg-white object-contain p-1.5"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#15803D]/25 bg-[#F0FDF4] text-xs font-bold text-[#14532D]">
                {initials || "JS"}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold leading-snug text-[#1F2937]">{job.title}</h3>
                {isNew && (
                  <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#15803D]">
                    New
                  </span>
                )}
              </div>
              <p className="truncate text-sm font-semibold text-[#15803D]">{job.company_name}</p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              job.verification_status === "verified"
                ? "bg-[#DCFCE7] text-[#14532D]"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {job.verification_status === "verified" ? (
              <CheckCircle2 className="h-3 w-3 text-[#15803D]" />
            ) : (
              <AlertTriangle className="h-3 w-3" />
            )}
            {job.verification_status}
          </span>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F0FDF4] px-2.5 py-1 font-medium text-[#1F2937]">
            <MapPin className="h-3 w-3 text-[#15803D]" />
            {displayLocation}
          </span>
          <span className="rounded-lg bg-[#DCFCE7] px-2.5 py-1 font-semibold text-[#14532D]">
            {categoryLabel}
          </span>
          <span className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#1F2937]">
            {workModeLabel}
          </span>
          <span className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 capitalize text-[#64748B]">
            {job.job_type.replace("_", " ")}
          </span>
          <span className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#64748B]">
            {job.experience_level}
          </span>
          <span className="rounded-lg border border-[#E2E8F0] bg-[#F0FDF4] px-2.5 py-1 font-medium text-[#14532D]">
            {job.salary_or_stipend}
          </span>
          {job.job_type === "internship" && job.is_paid !== null && job.is_paid !== undefined && (
            <span
              className={`rounded-lg px-2.5 py-1 font-semibold ${
                job.is_paid ? "bg-[#DCFCE7] text-[#15803D]" : "bg-slate-100 text-[#64748B]"
              }`}
            >
              {job.is_paid ? "Paid" : "Unpaid"}
            </span>
          )}
        </div>

        <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#64748B]">{job.description}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.required_skills.slice(0, 7).map((s) => (
            <span
              key={s}
              className="rounded-md border border-[#15803D]/20 bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#14532D]"
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 border-t border-[#E2E8F0] pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
          <span>Source: {job.source_platform}</span>
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Posted: {job.posted_at ? new Date(job.posted_at).toLocaleDateString() : "N/A"}</span>
            {job.deadline && (
              <span className="inline-flex items-center gap-1 font-medium text-amber-700">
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
            className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Apply Now
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {onMatch && (
            <button
              type="button"
              onClick={() => onMatch(job.id)}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Match
            </button>
          )}
          <button
            type="button"
            onClick={() => onTrack(job)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#1F2937] transition hover:border-[#15803D] hover:bg-[#F0FDF4]"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-[#15803D]" />
            Track
          </button>
          {onVerifyLink && (
            <button
              type="button"
              onClick={() => onVerifyLink(job.id)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs text-[#64748B] hover:border-[#15803D] hover:text-[#15803D]"
              title="Re-verify URL"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}
          {onReport && (
            <button
              type="button"
              onClick={() => onReport(job.id)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs text-[#64748B] hover:border-rose-300 hover:text-rose-600"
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
