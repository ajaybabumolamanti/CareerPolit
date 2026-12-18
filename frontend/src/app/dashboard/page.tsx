"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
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
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<DashboardSummary>("/dashboard/summary")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."));
  }, []);

  const m = data?.metrics;

  return (
    <AppShell
      title="Welcome User"
      subtitle="Live database metrics, AI recommendations, and placement readiness intelligence"
    >
      {error && (
        <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Jobs</span>
            <Briefcase className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{m?.total_available_jobs ?? "—"}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            {m?.india_opportunities ?? 0} in India • {m?.remote_opportunities ?? 0} Remote
          </p>
          <Link href="/jobs" className="mt-1 inline-block text-xs text-sky-400 hover:underline">
            Browse verified jobs →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Internships</span>
            <GraduationCap className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{m?.total_internships ?? "—"}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            +{m?.newly_added_7d ?? 0} added this week
          </p>
          <Link href="/internships" className="mt-1 inline-block text-xs text-violet-400 hover:underline">
            View AI matches →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Resume ATS Score</span>
            <FileCheck2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {m?.resume_ats_score != null ? `${m.resume_ats_score}%` : "Not scanned"}
          </p>
          <Link href="/resume" className="mt-2 inline-block text-xs text-emerald-400 hover:underline">
            Open AI Resume Studio →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Mock Interview Avg</span>
            <Mic className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {m?.avg_mock_interview_score != null ? `${m.avg_mock_interview_score}%` : "0 sessions"}
          </p>
          <Link href="/interviews" className="mt-2 inline-block text-xs text-amber-400 hover:underline">
            Start AI interview →
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Coding Progress</span>
            <Code2 className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {m ? `${m.coding_challenges_solved} solved` : "—"}
          </p>
          <Link href="/coding" className="mt-2 inline-block text-xs text-cyan-400 hover:underline">
            Open Coding Arena →
          </Link>
        </div>
      </div>

      {/* Charts + Career Readiness */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Mock Interview Performance Trend</h2>
              <p className="text-xs text-slate-400">Technical accuracy vs communication across completed sessions</p>
            </div>
            <TrendingUp className="h-4 w-4 text-sky-400" />
          </div>
          {data?.interview_trend?.length ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.interview_trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Area type="monotone" dataKey="score" stroke="#38bdf8" fill="rgba(56,189,248,0.22)" />
                  <Area type="monotone" dataKey="technical" stroke="#a855f7" fill="rgba(168,85,247,0.15)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-center">
              <p className="text-sm text-slate-400">Complete an AI Mock Interview to visualize your performance trend.</p>
              <Link href="/interviews" className="mt-3 text-xs font-semibold text-sky-400 hover:underline">
                Launch First Mock Interview →
              </Link>
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Career & Skill Readiness</h2>
              <p className="text-xs text-slate-400">
                Target: {data?.career_recommendations.target_career || "Software Engineer"}
              </p>
            </div>
            <Sparkles className="h-4 w-4 text-violet-400" />
          </div>

          <div className="mb-4">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Role Skill Alignment</span>
              <span className="font-semibold text-sky-400">
                {data?.career_recommendations.readiness_pct ?? 0}%
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-violet-500"
                style={{ width: `${data?.career_recommendations.readiness_pct ?? 0}%` }}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Priority Skill Suggestions
            </p>
            {(data?.skill_suggestions || []).slice(0, 3).map((s) => (
              <div key={s.skill} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-white">{s.skill}</span>
                  <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] text-violet-300">
                    {s.priority}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{s.recommended_project}</p>
              </div>
            ))}
            {(!data?.skill_suggestions || data.skill_suggestions.length === 0) && (
              <p className="text-xs text-emerald-300">All core skills for your target career are covered!</p>
            )}
          </div>
        </div>
      </div>

      {/* Recommended Jobs, Internships, Applications & Activity */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recommended Jobs for You</h2>
            <Link href="/jobs" className="text-xs text-sky-400 hover:underline">View all</Link>
          </div>
          {data?.recommended_jobs?.length ? (
            <div className="space-y-3">
              {data.recommended_jobs.map((item) => (
                <div key={item.job.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">{item.job.title}</p>
                      <p className="text-xs text-slate-400">
                        {item.job.company_name} • {item.job.location}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-300">
                      {item.match_score}% match
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No live jobs cached yet. Visit Admin Control Center to trigger the live public job aggregator or add a verified listing.
            </p>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recommended Internships</h2>
            <Link href="/internships" className="text-xs text-violet-400 hover:underline">Explore</Link>
          </div>
          {data?.recommended_internships?.length ? (
            <div className="space-y-3">
              {data.recommended_internships.map((item) => (
                <div key={item.internship.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">{item.internship.title}</p>
                      <p className="text-xs text-slate-400">{item.internship.company_name}</p>
                    </div>
                    <span className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-xs font-bold text-violet-300">
                      {item.match_score}% fit
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-300">{item.why_recommended}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No internships currently cached. Run the job aggregator or check back after the daily sync.
            </p>
          )}
        </div>
      </div>

      {/* India-Wide Real-Database Market Breakdown */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Opportunities by Location</h2>
            <span className="text-[11px] text-slate-400">Live DB</span>
          </div>
          <div className="space-y-2">
            {(data?.opportunities_by_location || []).map((loc) => (
              <div key={loc.location} className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2 text-xs">
                <span className="text-slate-200">{loc.location}</span>
                <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-300">{loc.count}</span>
              </div>
            ))}
            {(!data?.opportunities_by_location || data.opportunities_by_location.length === 0) && (
              <p className="text-xs text-slate-400">No location statistics yet.</p>
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Opportunities by Category</h2>
            <span className="text-[11px] text-slate-400">+{m?.newly_added_24h ?? 0} in 24h</span>
          </div>
          <div className="space-y-2">
            {(data?.opportunities_by_category || []).map((cat) => (
              <div key={cat.category} className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2 text-xs">
                <span className="text-slate-200">{cat.category}</span>
                <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-semibold text-violet-300">{cat.count}</span>
              </div>
            ))}
            {(!data?.opportunities_by_category || data.opportunities_by_category.length === 0) && (
              <p className="text-xs text-slate-400">No category statistics yet.</p>
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recently Updated Listings</h2>
            <span className="text-[11px] text-emerald-400">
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
                className="block rounded-xl bg-slate-950/60 px-3 py-2 text-xs hover:bg-slate-900"
              >
                <p className="truncate font-semibold text-white">{j.title}</p>
                <p className="truncate text-slate-400">
                  {j.company_name} • {j.city || j.location}
                </p>
              </a>
            ))}
            {(!data?.recently_updated_listings || data.recently_updated_listings.length === 0) && (
              <p className="text-xs text-slate-400">No recently updated listings yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Placement Bar + Recently Applied + Activity */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="mb-3 text-base font-semibold text-white">Placement Simulation Scores</h2>
          {data?.placement_history?.length ? (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.placement_history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="company" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: 12 }} />
                  <Bar dataKey="score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400">No completed 5-round simulations yet.</p>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recently Tracked Applications</h2>
            <Link href="/applications" className="text-xs text-sky-400 hover:underline">Manage</Link>
          </div>
          {data?.recently_applied?.length ? (
            <div className="space-y-2.5">
              {data.recently_applied.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{a.role_title}</p>
                    <p className="truncate text-slate-400">{a.company_name}</p>
                  </div>
                  <span className="ml-2 rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No applications tracked yet.</p>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h2 className="mb-3 text-base font-semibold text-white">Recent Activity Log</h2>
          <div className="space-y-2.5">
            {(data?.activity_feed || []).slice(0, 5).map((act, idx) => (
              <div key={idx} className="rounded-xl bg-slate-950/60 px-3 py-2 text-xs">
                <p className="font-medium text-sky-300">{act.action.replace(/_/g, " ")}</p>
                <p className="text-slate-400">{act.details}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

