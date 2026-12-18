"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Clock, Play } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface RoundCfg {
  round_number: number;
  round_type: string;
  title: string;
  duration_minutes: number;
  question_count: number;
  description: string;
}

interface QuestionItem {
  id: string;
  question_text: string;
  options: string[];
  topic: string;
  difficulty: string;
  source_tier: string;
  source_attribution: string;
}

interface Attempt {
  id: string;
  company_name: string;
  mode: string;
  current_round: number;
  overall_score: number | null;
  status: string;
  round_results: Record<string, { title: string; score: number; passed: boolean }>;
}

export default function PlacementPrepPage() {
  const [companies, setCompanies] = useState<Array<{ name: string; slug: string }>>([]);
  const [companySlug, setCompanySlug] = useState("");
  const [rounds, setRounds] = useState<RoundCfg[]>([]);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [activeRound, setActiveRound] = useState<RoundCfg | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [history, setHistory] = useState<Attempt[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<Array<{ name: string; slug: string }>>("/companies").then(setCompanies).catch(() => {});
    apiFetch<Attempt[]>("/placement/attempts").then(setHistory).catch(() => {});
  }, []);

  useEffect(() => {
    const q = companySlug ? `?company_slug=${companySlug}` : "";
    apiFetch<{ rounds: RoundCfg[] }>(`/placement/rounds${q}`).then((d) => setRounds(d.rounds)).catch(() => {});
  }, [companySlug]);

  useEffect(() => {
    if (!activeRound || secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [activeRound, secondsLeft]);

  async function startPrep(mode: "full_simulation" | "single_round", roundNumber = 1) {
    setError("");
    try {
      const res = await apiFetch<{
        attempt: Attempt;
        current_round_config: RoundCfg;
        questions: QuestionItem[];
      }>("/placement/start", {
        method: "POST",
        body: JSON.stringify({
          company_slug: companySlug || null,
          mode,
          round_number: roundNumber,
        }),
      });
      setAttempt(res.attempt);
      setActiveRound(res.current_round_config);
      setQuestions(res.questions);
      setAnswers({});
      setSecondsLeft((res.current_round_config.duration_minutes || 20) * 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start placement prep.");
    }
  }

  async function submitRound() {
    if (!attempt || !activeRound) return;
    try {
      const payload = {
        round_number: activeRound.round_number,
        responses: questions.map((q) => ({ question_id: q.id, answer: answers[q.id] || "" })),
      };
      const res = await apiFetch<{
        attempt: Attempt;
        next_round_config: RoundCfg | null;
        next_questions: QuestionItem[];
      }>(`/placement/attempts/${attempt.id}/submit-round`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setAttempt(res.attempt);
      if (res.next_round_config) {
        setActiveRound(res.next_round_config);
        setQuestions(res.next_questions);
        setAnswers({});
        setSecondsLeft((res.next_round_config.duration_minutes || 20) * 60);
      } else {
        setActiveRound(null);
        setQuestions([]);
        setHistory((prev) => [res.attempt, ...prev.filter((a) => a.id !== res.attempt.id)]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit round.");
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <AppShell
      title="Placement Preparation"
      subtitle="Practice Aptitude, Technical Assessment, Technical Interview, Managerial & HR rounds or simulate full company hiring"
    >
      {error && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!activeRound ? (
        <div className="space-y-6">
          <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
            <div>
              <h2 className="text-base font-bold text-[#1F2937]">Select Company Track</h2>
              <p className="text-xs text-[#64748B]">
                Choose the Standard 5-Round Journey or a company-configured recruitment track.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={companySlug}
                onChange={(e) => setCompanySlug(e.target.value)}
                className="input-dark text-sm"
              >
                <option value="">Standard 5-Round Track</option>
                {companies.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} Track
                  </option>
                ))}
              </select>
              <button
                onClick={() => startPrep("full_simulation", 1)}
                className="btn-electric inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                Start Full Simulation
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rounds.map((r) => (
              <div key={r.round_number} className="glass-panel flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <span className="rounded-md bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-semibold text-[#14532D]">
                    Round {r.round_number} • {r.duration_minutes} mins
                  </span>
                  <h3 className="mt-3 text-base font-bold text-[#1F2937]">{r.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{r.description}</p>
                </div>
                <button
                  onClick={() => startPrep("single_round", r.round_number)}
                  className="btn-secondary mt-4 w-full rounded-xl py-2 text-xs font-semibold"
                >
                  Practice This Round Independently
                </button>
              </div>
            ))}
          </div>

          {attempt?.status === "completed" && (
            <div className="glass-panel rounded-2xl border-[#15803D]/35 bg-[#F0FDF4] p-6">
              <div className="flex items-center gap-2 text-[#14532D]">
                <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
                <h3 className="text-base font-bold">Simulation Completed — Overall Score: {attempt.overall_score}%</h3>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {Object.values(attempt.round_results || {}).map((rr, i) => (
                  <div key={i} className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs">
                    <p className="font-semibold text-[#1F2937]">{rr.title}</p>
                    <p className="mt-1 font-bold text-[#15803D]">Score: {rr.score}%</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div className="glass-panel rounded-2xl p-6">
              <h3 className="mb-3 text-sm font-bold text-[#1F2937]">Recent Placement Attempts</h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {history.slice(0, 6).map((h) => (
                  <div key={h.id} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-3 text-xs">
                    <p className="font-semibold text-[#1F2937]">{h.company_name}</p>
                    <p className="text-[#64748B]">Mode: {h.mode.replace("_", " ")}</p>
                    <p className="mt-1 font-bold text-[#15803D]">
                      {h.overall_score != null ? `Score: ${h.overall_score}%` : "In progress"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
            <div>
              <p className="text-xs font-semibold text-[#15803D]">{attempt?.company_name}</p>
              <h2 className="text-lg font-bold text-[#1F2937]">{activeRound.title}</h2>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#15803D]/30 bg-[#DCFCE7] px-4 py-2 font-mono text-sm font-bold text-[#14532D]">
              <Clock className="h-4 w-4" />
              {mm}:{ss}
            </div>
          </div>

          <div className="space-y-5">
            {questions.map((q, idx) => (
              <div key={q.id} className="rounded-2xl border border-[#E2E8F0] bg-[#F0FDF4]/50 p-5">
                <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>
                    Q{idx + 1} • {q.topic} ({q.difficulty})
                  </span>
                  <span>{q.source_attribution}</span>
                </div>
                <p className="mt-2 text-sm font-medium text-[#1F2937]">{q.question_text}</p>

                {q.options && q.options.length > 0 ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt) => (
                      <label
                        key={opt}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                          answers[q.id] === opt
                            ? "border-[#15803D] bg-[#DCFCE7] font-semibold text-[#14532D]"
                            : "border-[#E2E8F0] bg-white text-[#1F2937]"
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === opt}
                          onChange={() => setAnswers({ ...answers, [q.id]: opt })}
                          className="accent-[#15803D]"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={answers[q.id] || ""}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    placeholder="Write your structured interview response..."
                    className="input-dark mt-3 w-full text-xs"
                  />
                )}
              </div>
            ))}
          </div>

          <button
            onClick={submitRound}
            className="btn-electric mt-6 w-full rounded-xl py-3 text-sm font-semibold"
          >
            Submit {activeRound.title}
          </button>
        </div>
      )}
    </AppShell>
  );
}
