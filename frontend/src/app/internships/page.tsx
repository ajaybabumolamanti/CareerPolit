"use client";

import React, { useEffect, useState } from "react";
import { BookmarkPlus, ExternalLink, GraduationCap, Search, Sparkles, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import type { Job, RecommendedInternship } from "@/lib/types";

export default function InternshipsPage() {
  const [internships, setInternships] = useState<Job[]>([]);
  const [recommended, setRecommended] = useState<RecommendedInternship[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [skillQuery, setSkillQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [companyQuery, setCompanyQuery] = useState("");
  const [category, setCategory] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [paidFilter, setPaidFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        if (skillQuery.trim()) params.set("skill", skillQuery.trim());
        if (locationQuery.trim()) params.set("location", locationQuery.trim());
        if (companyQuery.trim()) params.set("company", companyQuery.trim());
        if (category) params.set("category", category);
        if (remoteOnly) params.set("remote", "true");
        if (paidFilter) params.set("paid", paidFilter);

        const [all, recs] = await Promise.all([
          apiFetch<Job[]>(`/internships?${params.toString()}`),
          apiFetch<RecommendedInternship[]>("/internships/recommended").catch(() => []),
        ]);
        setInternships(all);
        setRecommended(recs);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery, skillQuery, locationQuery, companyQuery, category, remoteOnly, paidFilter]);

  function clearFilters() {
    setSearchQuery("");
    setSkillQuery("");
    setLocationQuery("");
    setCompanyQuery("");
    setCategory("");
    setRemoteOnly(false);
    setPaidFilter("");
  }

  async function handleTrack(intern: Job) {
    await apiFetch("/applications", {
      method: "POST",
      body: JSON.stringify({
        job_id: intern.id,
        company_name: intern.company_name,
        role_title: intern.title,
        job_url: intern.official_url,
        status: "Interested",
      }),
    });
    setNotice(`Saved "${intern.title}" at ${intern.company_name} to Application Tracker.`);
  }

  const hasActiveFilters =
    searchQuery || skillQuery || locationQuery || companyQuery || category || remoteOnly || paidFilter;

  return (
    <AppShell
      title="Automatic Internship Finder"
      subtitle="Search & discover AI-matched internships across AI/ML, Data Science, Web Development, Software Engineering & Remote teams"
    >
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Search & Filters */}
      <div className="glass-panel mb-6 rounded-2xl p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search internship role or keyword..."
              className="input-dark w-full pl-9 text-sm"
            />
          </div>
          <input
            value={skillQuery}
            onChange={(e) => setSkillQuery(e.target.value)}
            placeholder="Skill (e.g. Python, React, ML)"
            className="input-dark text-sm"
          />
          <input
            value={companyQuery}
            onChange={(e) => setCompanyQuery(e.target.value)}
            placeholder="Company (e.g. Databricks, Stripe)"
            className="input-dark text-sm"
          />
          <input
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            placeholder="Location (e.g. Remote, Bengaluru)"
            className="input-dark text-sm"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-dark text-sm">
              <option value="">All Categories</option>
              <option value="AI/ML">AI/ML Internships</option>
              <option value="Data Science">Data Science Internships</option>
              <option value="Web Development">Web Development Internships</option>
              <option value="Software Engineering">Software Engineering Internships</option>
              <option value="Company">Company Internships</option>
              <option value="Startup">Startup Internships</option>
            </select>

            <select value={paidFilter} onChange={(e) => setPaidFilter(e.target.value)} className="input-dark text-sm">
              <option value="">Paid & Unpaid</option>
              <option value="true">Paid Only</option>
              <option value="false">Unpaid Only</option>
            </select>

            <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
              <input type="checkbox" checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} />
              Remote Internships Only
            </label>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">
              Showing <strong className="text-white">{internships.length}</strong> internships
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* AI Internship Recommendation Engine */}
      <section className="mb-8">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-violet-400" />
          <h2 className="text-lg font-bold text-white">AI Internship Recommendation Engine</h2>
        </div>
        {recommended.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {recommended.slice(0, 4).map((rec) => (
              <div key={rec.internship.id} className="glass-panel rounded-2xl border-violet-500/35 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white">{rec.internship.title}</h3>
                    <p className="text-xs font-medium text-sky-300">
                      {rec.internship.company_name} • {rec.internship.location}
                    </p>
                  </div>
                  <span className="rounded-xl bg-violet-500/20 px-3 py-1 text-xs font-bold text-violet-200">
                    {rec.match_score}% Match
                  </span>
                </div>
                <p className="mt-3 rounded-xl bg-slate-950/60 p-3 text-xs leading-relaxed text-slate-300">
                  <strong className="text-violet-300">Why Recommended: </strong>
                  {rec.why_recommended}
                </p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    Stipend: {rec.internship.salary_or_stipend}
                  </span>
                  <a
                    href={rec.internship.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
                  >
                    Apply Official
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-panel rounded-2xl p-6 text-xs text-slate-400">
            No active internships in database yet. Trigger the Admin Aggregator or add verified internships to populate recommendations.
          </div>
        )}
      </section>

      {/* All Filtered Internships */}
      {loading ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-400">Searching internships...</div>
      ) : internships.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-xs text-slate-400">
          No internships matched your search criteria. Try clearing filters or searching broader keywords.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {internships.map((intern) => (
            <div key={intern.id} className="glass-panel glass-card-hover flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-300">
                    <GraduationCap className="h-3 w-3" />
                    {intern.internship_category || "Internship"}
                  </span>
                  <span className="text-[11px] text-slate-400">{intern.duration || "Duration per employer"}</span>
                </div>
                <h3 className="mt-3 text-base font-bold text-white">{intern.title}</h3>
                <p className="text-xs font-medium text-sky-300">{intern.company_name}</p>
                <p className="mt-2 line-clamp-3 text-xs text-slate-400">{intern.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {intern.required_skills.slice(0, 5).map((s) => (
                    <span key={s} className="rounded bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
                <p>Location: {intern.location}</p>
                <p>Stipend: {intern.salary_or_stipend}</p>
                <p>Eligibility: {intern.education_qualification}</p>
                <div className="mt-3 flex gap-2">
                  <a
                    href={intern.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-electric flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
                  >
                    Apply Official
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleTrack(intern)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:text-white"
                    title="Track in Application Tracker"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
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
