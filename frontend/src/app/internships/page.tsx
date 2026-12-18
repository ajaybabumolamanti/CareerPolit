"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Search, Sparkles, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import OpportunityCard from "@/components/OpportunityCard";
import { API_BASE, apiFetch, getStoredToken } from "@/lib/api";
import type { Job, JobsMeta, RecommendedInternship } from "@/lib/types";

const INTERNSHIP_CATEGORIES = [
  "AI/ML",
  "Generative AI",
  "LLM Engineering",
  "AI Agent Development",
  "RAG Development",
  "Data Science",
  "Python Development",
  "Full Stack Development",
  "Software Development",
];

export default function InternshipsPage() {
  const [internships, setInternships] = useState<Job[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [meta, setMeta] = useState<JobsMeta | null>(null);
  const [recommended, setRecommended] = useState<RecommendedInternship[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [skillQuery, setSkillQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [companyQuery, setCompanyQuery] = useState("");
  const [category, setCategory] = useState("");
  const [workMode, setWorkMode] = useState("");
  const [paidFilter, setPaidFilter] = useState("");
  const [indiaOnly, setIndiaOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    apiFetch<JobsMeta>("/jobs/meta")
      .then(setMeta)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        if (skillQuery.trim()) params.set("skill", skillQuery.trim());
        if (locationQuery.trim()) params.set("location", locationQuery.trim());
        if (stateFilter) params.set("state", stateFilter);
        if (cityFilter) params.set("city", cityFilter);
        if (companyQuery.trim()) params.set("company", companyQuery.trim());
        if (category) params.set("category", category);
        if (workMode) params.set("work_mode", workMode);
        if (paidFilter) params.set("paid", paidFilter);
        if (indiaOnly) params.set("india_only", "true");
        params.set("limit", "100");

        const token = getStoredToken();
        const [listRes, recs] = await Promise.all([
          fetch(`${API_BASE}/internships?${params.toString()}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }),
          apiFetch<RecommendedInternship[]>("/internships/recommended").catch(() => []),
        ]);

        if (listRes.ok) {
          const totalHeader = listRes.headers.get("X-Total-Count");
          setTotalCount(totalHeader ? Number(totalHeader) : null);
          setInternships((await listRes.json()) as Job[]);
        }
        setRecommended(recs);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [
    searchQuery,
    skillQuery,
    locationQuery,
    stateFilter,
    cityFilter,
    companyQuery,
    category,
    workMode,
    paidFilter,
    indiaOnly,
  ]);

  function clearFilters() {
    setSearchQuery("");
    setSkillQuery("");
    setLocationQuery("");
    setStateFilter("");
    setCityFilter("");
    setCompanyQuery("");
    setCategory("");
    setWorkMode("");
    setPaidFilter("");
    setIndiaOnly(false);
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

  const hasActiveFilters = Boolean(
    searchQuery ||
      skillQuery ||
      locationQuery ||
      stateFilter ||
      cityFilter ||
      companyQuery ||
      category ||
      workMode ||
      paidFilter ||
      indiaOnly
  );

  return (
    <AppShell
      title="India-Wide Internship Discovery"
      subtitle="Verified AI/ML, Generative AI, LLM, AI Agent, RAG, Data Science, Python, Full Stack & Software Internships"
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
            placeholder="Skill (e.g. Python, PyTorch, React)"
            className="input-dark text-sm"
          />
          <input
            value={companyQuery}
            onChange={(e) => setCompanyQuery(e.target.value)}
            placeholder="Company (e.g. Paytm, TrueFoundry, Groww)"
            className="input-dark text-sm"
          />
          <input
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            placeholder="Location (e.g. Bengaluru, Noida, Remote)"
            className="input-dark text-sm"
          />

          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-dark text-sm">
            <option value="">All Internship Domains</option>
            {INTERNSHIP_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c} Internships
              </option>
            ))}
          </select>

          <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="input-dark text-sm">
            <option value="">All States</option>
            {(meta?.states || []).map((st) => (
              <option key={st.name} value={st.name}>
                {st.name}
              </option>
            ))}
          </select>

          <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="input-dark text-sm">
            <option value="">All Cities</option>
            {(meta?.cities || []).map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select value={workMode} onChange={(e) => setWorkMode(e.target.value)} className="input-dark text-sm">
            <option value="">Work Mode: All</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select value={paidFilter} onChange={(e) => setPaidFilter(e.target.value)} className="input-dark text-sm">
              <option value="">Paid & Unpaid</option>
              <option value="true">Paid Only</option>
              <option value="false">Unpaid Only</option>
            </select>

            <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={indiaOnly} onChange={(e) => setIndiaOnly(e.target.checked)} />
              India Locations Only
            </label>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">
              Showing <strong className="text-white">{internships.length}</strong>
              {totalCount != null ? ` of ${totalCount}` : ""} internships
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
                    Apply Now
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
            <OpportunityCard key={intern.id} job={intern} onTrack={handleTrack} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
