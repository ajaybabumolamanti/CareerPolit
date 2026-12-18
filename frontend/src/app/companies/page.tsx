"use client";

import React, { useEffect, useState } from "react";
import { Building2, ExternalLink } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface CompanySummary {
  id: string;
  name: string;
  slug: string;
  industry: string;
  headquarters: string;
  overview: string;
  careers_url: string;
  required_skills: string[];
  logo_color: string;
  active_vacancies_count: number;
}

interface CompanyDetail extends CompanySummary {
  eligibility_criteria: Record<string, string>;
  recruitment_process: Array<{ step: number; title: string; details: string }>;
  internship_programs: Array<{ program: string; note: string }>;
  interview_experiences: Array<{ source: string; summary: string }>;
  prep_roadmap: string[];
}

interface BankQuestion {
  id: string;
  year: number | null;
  round_type: string;
  topic: string;
  difficulty: string;
  question_text: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  source_tier: string;
  source_attribution: string;
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [detail, setDetail] = useState<CompanyDetail | null>(null);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [yearFilter, setYearFilter] = useState("");
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [testResult, setTestResult] = useState<{ score_pct: number; correct_count: number; total_count: number } | null>(null);

  useEffect(() => {
    apiFetch<CompanySummary[]>("/companies").then((list) => {
      setCompanies(list);
      if (list[0]) selectCompany(list[0].slug);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function selectCompany(slug: string, year = yearFilter) {
    setTestResult(null);
    setSelectedAnswers({});
    const [d, q] = await Promise.all([
      apiFetch<CompanyDetail>(`/companies/${slug}`),
      apiFetch<BankQuestion[]>(`/companies/${slug}/questions${year ? `?year=${year}` : ""}`),
    ]);
    setDetail(d);
    setQuestions(q);
  }

  async function submitPracticeTest() {
    if (!detail) return;
    const res = await apiFetch<{ score_pct: number; correct_count: number; total_count: number }>(
      `/companies/${detail.slug}/practice-test`,
      {
        method: "POST",
        body: JSON.stringify({ answers: selectedAnswers }),
      }
    );
    setTestResult(res);
  }

  return (
    <AppShell
      title="Company Intelligence & 5-Year Question Bank (2022–2026)"
      subtitle="Official career portals, hiring processes, and attributed question banks distinguishing official samples from community reports"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Company Selector */}
        <div className="glass-panel max-h-[78vh] overflow-y-auto rounded-2xl p-4 lg:col-span-4">
          <h2 className="mb-3 px-2 text-sm font-bold text-[#1F2937]">Select Company</h2>
          <div className="space-y-2">
            {companies.map((c) => (
              <button
                key={c.id}
                onClick={() => selectCompany(c.slug)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                  detail?.slug === c.slug
                    ? "border-[#15803D] bg-[#DCFCE7]"
                    : "border-[#E2E8F0] bg-white hover:border-[#15803D]/50 hover:bg-[#F0FDF4]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: c.logo_color }}
                  >
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1F2937]">{c.name}</p>
                    <p className="text-[11px] text-[#64748B]">{c.industry}</p>
                  </div>
                </div>
                <span className="rounded-md bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">
                  {c.active_vacancies_count} live
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Company Detail + Question Bank */}
        <div className="space-y-6 lg:col-span-8">
          {detail && (
            <>
              <div className="glass-panel rounded-2xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                      <Building2 className="h-4 w-4" />
                      {detail.headquarters} • {detail.industry}
                    </div>
                    <h2 className="mt-1 text-2xl font-bold text-[#1F2937]">{detail.name}</h2>
                  </div>
                  <a
                    href={detail.careers_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Official Careers Page
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#64748B]">{detail.overview}</p>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-4">
                    <h3 className="text-xs font-bold uppercase text-[#14532D]">Recruitment Process</h3>
                    <ul className="mt-2 space-y-2 text-xs text-[#1F2937]">
                      {detail.recruitment_process.map((s) => (
                        <li key={s.step}>
                          <strong>Step {s.step}: {s.title}</strong> — {s.details}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-4">
                    <h3 className="text-xs font-bold uppercase text-[#14532D]">Eligibility & Prep Roadmap</h3>
                    <ul className="mt-2 space-y-1 text-xs text-[#1F2937]">
                      {Object.entries(detail.eligibility_criteria).map(([k, v]) => (
                        <li key={k}>
                          <span className="capitalize text-[#64748B]">{k.replace("_", " ")}:</span> {v}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 border-t border-[#E2E8F0] pt-2">
                      {detail.prep_roadmap.map((tip, i) => (
                        <p key={i} className="text-xs font-medium text-[#15803D]">• {tip}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Last 5 Years Question Bank */}
              <div className="glass-panel rounded-2xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#1F2937]">{detail.name} Question Bank (2022–2026)</h3>
                    <p className="text-xs text-[#64748B]">
                      Every question displays its verified source tier and attribution.
                    </p>
                  </div>
                  <select
                    value={yearFilter}
                    onChange={(e) => {
                      setYearFilter(e.target.value);
                      selectCompany(detail.slug, e.target.value);
                    }}
                    className="input-dark text-xs"
                  >
                    <option value="">All Years (2022–2026)</option>
                    {[2026, 2025, 2024, 2023, 2022].map((y) => (
                      <option key={y} value={String(y)}>{y} Questions</option>
                    ))}
                  </select>
                </div>

                {testResult && (
                  <div className="mb-4 rounded-xl border border-[#15803D]/35 bg-[#DCFCE7] p-4 text-xs text-[#14532D]">
                    Practice Test Score: <strong>{testResult.score_pct}%</strong> ({testResult.correct_count}/{testResult.total_count} correct)
                  </div>
                )}

                <div className="space-y-4">
                  {questions.map((q) => (
                    <div key={q.id} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#15803D]">
                          {q.year || "Core"} • {q.topic} • {q.difficulty}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-semibold ${
                            q.source_tier === "official_sample"
                              ? "bg-[#DCFCE7] text-[#14532D]"
                              : q.source_tier === "verified_historical"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {q.source_tier.replace("_", " ")}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-[#1F2937]">{q.question_text}</p>
                      <p className="mt-1 text-[11px] text-[#64748B]">Source: {q.source_attribution}</p>

                      {q.options.length > 0 ? (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt) => (
                            <label
                              key={opt}
                              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                                selectedAnswers[q.id] === opt
                                  ? "border-[#15803D] bg-[#DCFCE7] font-semibold text-[#14532D]"
                                  : "border-[#E2E8F0] bg-white text-[#1F2937]"
                              }`}
                            >
                              <input
                                type="radio"
                                name={`qbank-${q.id}`}
                                checked={selectedAnswers[q.id] === opt}
                                onChange={() => setSelectedAnswers({ ...selectedAnswers, [q.id]: opt })}
                                className="accent-[#15803D]"
                              />
                              {opt}
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2 text-xs font-medium text-[#15803D]">Guidance: {q.correct_answer}</p>
                      )}

                      {testResult && (
                        <p className="mt-2 rounded-lg border border-[#E2E8F0] bg-white p-2 text-xs font-medium text-[#14532D]">
                          Answer: {q.correct_answer} — {q.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {questions.some((q) => q.options.length > 0) && (
                  <button
                    onClick={submitPracticeTest}
                    className="btn-electric mt-4 rounded-xl px-5 py-2.5 text-xs font-semibold"
                  >
                    Grade Practice Test
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
