"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Code2,
  FileCheck2,
  GraduationCap,
  Mic,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Job } from "@/lib/types";

interface DashboardSummary {
  metrics: {
    total_available_jobs: number;
    total_internships: number;
    total_active_opportunities?: number;
    newly_added_24h?: number;
    newly_added_7d?: number;
    remote_opportunities?: number;
    india_opportunities?: number;
    last_aggregation_at?: string | null;
    resume_ats_score: number | null;
    resume_overall_score: number | null;
    avg_mock_interview_score: number | null;
    mock_interviews_completed: number;
    coding_challenges_solved: number;
    coding_total_submissions: number;
    applications_count: number;
    unread_notifications: number;
    skill_readiness_pct: number;
  };
  opportunities_by_location?: Array<{ location: string; count: number }>;
  opportunities_by_category?: Array<{ category: string; count: number }>;
  recently_updated_listings?: Job[];
  latest_internships: Job[];
  recommended_jobs: Array<{
    job: Job;
    match_score: number;
    matching_skills: string[];
    missing_skills: string[];
  }>;
  recommended_internships: Array<{
    internship: Job;
    match_score: number;
    why_recommended: string;
  }>;
  upcoming_deadlines: Job[];
  interview_trend: Array<{ label: string; score: number; technical: number; communication: number }>;
  placement_history: Array<{ company: string; score: number; mode: string }>;
  recently_applied: Array<{ id: string; company_name: string; role_title: string; status: string; updated_at: string }>;
  skill_suggestions: Array<{ skill: string; priority: string; practice_exercise: string; recommended_project: string }>;
  career_recommendations: { target_career: string; missing_skills: string[]; readiness_pct: number };
  activity_feed: Array<{ action: string; details: string; created_at: string }>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<DashboardSummary>("/dashboard/summary")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."));
  }, []);

  const m = data?.metrics;
  const displayName = user?.profile?.full_name || "Career Explorer";

  return (
    <AppShell
      title="Career Dashboard"
      subtitle="Live database metrics, AI recommendations, and placement readiness intelligence"
    >
      {error && (
        <div className="mb-6 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Personalized Welcome Banner + Quick Actions */}
      <div className="glass-panel mb-6 rounded-2xl bg-gradient-to-r from-[#F0FDF4] via-white to-[#DCFCE7]/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-semibold text-[#14532D]">
              <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
              India-Wide Live Career Command Center
            </span>
            <h2 className="mt-2 text-2xl font-bold text-[#1F2937]">Welcome back, {displayName}</h2>
            <p className="mt-1 text-xs text-[#64748B]">
              {m?.newly_added_24h ?? 0} new opportunities added in the last 24 hours •{" "}
              {m?.india_opportunities ?? 0} roles across India • {m?.remote_opportunities ?? 0} remote roles
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/jobs" className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold">
              Find Jobs
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/internships" className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold">
              Internships
            </Link>
            <Link href="/resume" className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold">
              AI Resume Analyzer
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Available Jobs</span>
            <Briefcase className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#1F2937]">{m?.total_available_jobs?.toLocaleString() ?? "—"}</p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {m?.india_opportunities ?? 0} in India • {m?.remote_opportunities ?? 0} Remote
          </p>
          <Link href="/jobs" className="mt-1.5 inline-block text-xs font-semibold text-[#15803D] hover:underline">
            Browse verified jobs →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Available Internships</span>
            <GraduationCap className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#1F2937]">{m?.total_internships?.toLocaleString() ?? "—"}</p>
          <p className="mt-1 text-[11px] text-[#64748B]">+{m?.newly_added_7d ?? 0} added this week</p>
          <Link href="/internships" className="mt-1.5 inline-block text-xs font-semibold text-[#15803D] hover:underline">
            View AI matches →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Resume ATS Score</span>
            <FileCheck2 className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#1F2937]">
            {m?.resume_ats_score != null ? `${m.resume_ats_score}%` : "Not scanned"}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">Non-destructive AI critique</p>
          <Link href="/resume" className="mt-1.5 inline-block text-xs font-semibold text-[#15803D] hover:underline">
            Open AI Resume Studio →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Mock Interview Avg</span>
            <Mic className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#1F2937]">
            {m?.avg_mock_interview_score != null ? `${m.avg_mock_interview_score}%` : "0 sessions"}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">{m?.mock_interviews_completed ?? 0} completed</p>
          <Link href="/interviews" className="mt-1.5 inline-block text-xs font-semibold text-[#15803D] hover:underline">
            Start AI interview →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Coding Progress</span>
            <Code2 className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#1F2937]">
            {m ? `${m.coding_challenges_solved} solved` : "—"}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">{m?.applications_count ?? 0} applications tracked</p>
          <Link href="/coding" className="mt-1.5 inline-block text-xs font-semibold text-[#15803D] hover:underline">
            Open Coding Arena →
          </Link>
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: "Placement Prep", desc: "Practice 5 company hiring rounds", href: "/placement", cta: "Start Prep" },
          { title: "Mock Interviews", desc: "Voice & text AI technical rounds", href: "/interviews", cta: "Practice Now" },
          { title: "Company Q-Bank", desc: "TCS, Infosys, Amazon, Google intel", href: "/companies", cta: "Explore" },
          { title: "Application Tracker", desc: "Track deadlines & interview dates", href: "/applications", cta: "Open Tracker" },
        ].map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="glass-panel glass-card-hover flex items-center justify-between rounded-2xl p-4"
          >
            <div>
              <p className="text-sm font-bold text-[#1F2937]">{card.title}</p>
              <p className="mt-0.5 text-xs text-[#64748B]">{card.desc}</p>
            </div>
            <span className="rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#14532D]">
              {card.cta}
            </span>
          </Link>
        ))}
      </div>

      {/* Charts + Career Readiness */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#1F2937]">Mock Interview Performance Trend</h2>
              <p className="text-xs text-[#64748B]">Technical accuracy vs communication across completed sessions</p>
            </div>
            <TrendingUp className="h-4 w-4 text-[#15803D]" />
          </div>
          {data?.interview_trend?.length ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.interview_trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fill: "#64748B", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E2E8F0", fontSize: 12, color: "#1F2937" }} />
                  <Area type="monotone" dataKey="score" stroke="#15803D" fill="rgba(21, 128, 61, 0.16)" />
                  <Area type="monotone" dataKey="technical" stroke="#14532D" fill="rgba(22, 163, 74, 0.1)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F0FDF4]/60 text-center">
              <p className="text-sm text-[#64748B]">Complete an AI Mock Interview to visualize your performance trend.</p>
              <Link href="/interviews" className="mt-3 text-xs font-semibold text-[#15803D] hover:underline">
                Launch First Mock Interview →
              </Link>
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#1F2937]">Career & Skill Readiness</h2>
              <p className="text-xs text-[#64748B]">
                Target: {data?.career_recommendations.target_career || "Software Engineer"}
              </p>
            </div>
            <Sparkles className="h-4 w-4 text-[#15803D]" />
          </div>

          <div className="mb-4">
            <div className="flex justify-between text-xs">
              <span className="text-[#1F2937]">Role Skill Alignment</span>
              <span className="font-bold text-[#15803D]">
                {data?.career_recommendations.readiness_pct ?? 0}%
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#DCFCE7]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#15803D] to-[#22C55E]"
                style={{ width: `${data?.career_recommendations.readiness_pct ?? 0}%` }}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Priority Skill Suggestions
            </p>
            {(data?.skill_suggestions || []).slice(0, 3).map((s) => (
              <div key={s.skill} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#1F2937]">{s.skill}</span>
                  <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#14532D]">
                    {s.priority}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#64748B]">{s.recommended_project}</p>
              </div>
            ))}
            {(!data?.skill_suggestions || data.skill_suggestions.length === 0) && (
              <p className="text-xs font-medium text-[#15803D]">All core skills for your target career are covered!</p>
            )}
          </div>
        </div>
      </div>

      {/* Recommended Jobs & Internships */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1F2937]">Recommended Jobs for You</h2>
            <Link href="/jobs" className="text-xs font-semibold text-[#15803D] hover:underline">View all</Link>
          </div>
          {data?.recommended_jobs?.length ? (
            <div className="space-y-3">
              {data.recommended_jobs.map((item) => (
                <a
                  key={item.job.id}
                  href={item.job.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-4 transition hover:border-[#15803D]/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#1F2937]">{item.job.title}</p>
                      <p className="text-xs text-[#64748B]">
                        {item.job.company_name} • {item.job.location}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-xs font-bold text-[#14532D]">
                      {item.match_score}% match
                    </span>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">No live jobs cached yet.</p>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1F2937]">Recommended Internships</h2>
            <Link href="/internships" className="text-xs font-semibold text-[#15803D] hover:underline">Explore</Link>
          </div>
          {data?.recommended_internships?.length ? (
            <div className="space-y-3">
              {data.recommended_internships.map((item) => (
                <a
                  key={item.internship.id}
                  href={item.internship.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-4 transition hover:border-[#15803D]/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#1F2937]">{item.internship.title}</p>
                      <p className="text-xs text-[#64748B]">{item.internship.company_name}</p>
                    </div>
                    <span className="rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-xs font-bold text-[#14532D]">
                      {item.match_score}% fit
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#64748B]">{item.why_recommended}</p>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">No internships currently cached.</p>
          )}
        </div>
      </div>

      {/* Real-DB Location, Category & Recently Added Opportunities */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1F2937]">Opportunities by Location</h2>
            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-semibold text-[#14532D]">Live DB</span>
          </div>
          <div className="space-y-2">
            {(data?.opportunities_by_location || []).map((loc) => (
              <div key={loc.location} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 px-3 py-2 text-xs">
                <span className="font-medium text-[#1F2937]">{loc.location}</span>
                <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 font-bold text-[#14532D]">{loc.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1F2937]">Opportunities by Category</h2>
            <span className="text-[11px] font-semibold text-[#15803D]">+{m?.newly_added_24h ?? 0} in 24h</span>
          </div>
          <div className="space-y-2">
            {(data?.opportunities_by_category || []).map((cat) => (
              <div key={cat.category} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 px-3 py-2 text-xs">
                <span className="font-medium text-[#1F2937]">{cat.category}</span>
                <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 font-bold text-[#14532D]">{cat.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1F2937]">Recently Added Opportunities</h2>
            <span className="text-[11px] font-semibold text-[#15803D]">
              {m?.last_aggregation_at ? `Synced ${new Date(m.last_aggregation_at).toLocaleDateString()}` : "Verified"}
            </span>
          </div>
          <div className="space-y-2">
            {(data?.recently_updated_listings || []).map((j) => (
              <a
                key={j.id}
                href={j.official_url}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 px-3 py-2 text-xs transition hover:border-[#15803D]"
              >
                <p className="truncate font-semibold text-[#1F2937]">{j.title}</p>
                <p className="truncate text-[#64748B]">
                  {j.company_name} • {j.city || j.location}
                </p>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Placement Bar + Recently Applied + Activity */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="mb-3 text-base font-semibold text-[#1F2937]">Placement Simulation Scores</h2>
          {data?.placement_history?.length ? (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.placement_history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="company" tick={{ fill: "#64748B", fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E2E8F0", fontSize: 12, color: "#1F2937" }} />
                  <Bar dataKey="score" fill="#15803D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">No completed 5-round simulations yet.</p>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1F2937]">Recently Tracked Applications</h2>
            <Link href="/applications" className="text-xs font-semibold text-[#15803D] hover:underline">Manage</Link>
          </div>
          {data?.recently_applied?.length ? (
            <div className="space-y-2.5">
              {data.recently_applied.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1F2937]">{a.role_title}</p>
                    <p className="truncate text-[#64748B]">{a.company_name}</p>
                  </div>
                  <span className="ml-2 rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#14532D]">
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">No applications tracked yet.</p>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h2 className="mb-3 text-base font-semibold text-[#1F2937]">Recent Activity Log</h2>
          <div className="space-y-2.5">
            {(data?.activity_feed || []).slice(0, 5).map((act, idx) => (
              <div key={idx} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 px-3 py-2 text-xs">
                <p className="font-semibold capitalize text-[#15803D]">{act.action.replace(/_/g, " ")}</p>
                <p className="text-[#64748B]">{act.details}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
