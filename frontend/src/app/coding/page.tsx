"use client";

import React, { useEffect, useState } from "react";
import { Award, Clock, Play, Send } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface Challenge {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  topic: string;
  description: string;
  constraints: string;
  supported_languages: string[];
  starter_code: Record<string, string>;
  sample_tests: Array<{ input: string; expected_output: string }>;
  sql_schema?: string | null;
}

const ALL_LANGS = ["python", "javascript", "typescript", "cpp", "c", "java", "go", "rust", "php", "sql"];

export default function CodingArenaPage() {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [selected, setSelected] = useState<Challenge | null>(null);
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState("");
  const [stdin, setStdin] = useState("");
  const [timedMode, setTimedMode] = useState(false);
  const [timerSec, setTimerSec] = useState(0);
  const [output, setOutput] = useState<{ stdout: string; stderr: string; status?: string; passed?: string } | null>(null);
  const [leaderboard, setLeaderboard] = useState<Array<{ rank: number; full_name: string; solved_count: number }>>([]);
  const [progress, setProgress] = useState<{ solved_count: number; total_challenges: number }>({ solved_count: 0, total_challenges: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refreshStats() {
    const [lb, pr] = await Promise.all([
      apiFetch<Array<{ rank: number; full_name: string; solved_count: number }>>("/coding/leaderboard").catch(() => []),
      apiFetch<{ solved_count: number; total_challenges: number }>("/coding/progress").catch(() => ({ solved_count: 0, total_challenges: 0 })),
    ]);
    setLeaderboard(lb);
    setProgress(pr);
  }

  useEffect(() => {
    apiFetch<Challenge[]>("/coding/challenges").then((list) => {
      setChallenges(list);
      if (list[0]) chooseChallenge(list[0]);
    });
    refreshStats();
  }, []);

  useEffect(() => {
    if (!timedMode) return;
    const t = setInterval(() => setTimerSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [timedMode]);

  function chooseChallenge(ch: Challenge) {
    setSelected(ch);
    const defaultLang = ch.supported_languages[0] || "python";
    setLanguage(defaultLang);
    setCode(ch.starter_code[defaultLang] || `// Write ${defaultLang} solution for ${ch.title}\n`);
    setStdin(ch.sample_tests[0]?.input || "");
    setOutput(null);
  }

  function handleLanguageChange(lang: string) {
    setLanguage(lang);
    if (selected) {
      setCode(selected.starter_code[lang] || `// Write ${lang} solution for ${selected.title}\n`);
    }
  }

  async function runCode() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch<{ stdout: string; stderr: string }>("/coding/execute", {
        method: "POST",
        body: JSON.stringify({
          challenge_slug: selected.slug,
          language,
          source_code: code,
          stdin,
        }),
      });
      setOutput({ stdout: res.stdout, stderr: res.stderr });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code execution failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCode() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch<{
        status: string;
        passed_count: number;
        total_count: number;
        stdout: string;
        stderr: string;
      }>("/coding/submit", {
        method: "POST",
        body: JSON.stringify({
          challenge_slug: selected.slug,
          language,
          source_code: code,
          is_timed: timedMode,
        }),
      });
      setOutput({
        status: res.status,
        passed: `${res.passed_count}/${res.total_count} tests passed`,
        stdout: res.stdout,
        stderr: res.stderr,
      });
      refreshStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      title="Multi-Language Coding Arena"
      subtitle="Practice C, C++, Java, Python, JavaScript, TypeScript, Go, Rust, PHP, and SQL in an isolated sandbox"
    >
      {error && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-[#64748B]">Challenges Solved</p>
          <p className="mt-1 text-xl font-bold text-[#15803D]">
            {progress.solved_count} / {progress.total_challenges}
          </p>
        </div>
        <div className="glass-panel flex items-center justify-between rounded-2xl p-4">
          <div>
            <p className="text-xs text-[#64748B]">Timed Assessment Mode</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#14532D]">
              {String(Math.floor(timerSec / 60)).padStart(2, "0")}:{String(timerSec % 60).padStart(2, "0")}
            </p>
          </div>
          <button
            onClick={() => {
              setTimedMode((v) => !v);
              if (!timedMode) setTimerSec(0);
            }}
            className="btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <Clock className="h-3.5 w-3.5" />
            {timedMode ? "Stop Timer" : "Start Timed"}
          </button>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
            <Award className="h-4 w-4" /> Top Coder
          </div>
          <p className="mt-1 text-sm font-semibold text-[#1F2937]">
            {leaderboard[0] ? `${leaderboard[0].full_name} (${leaderboard[0].solved_count} solved)` : "Be the first!"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Challenges & Problem Statement */}
        <div className="space-y-4 lg:col-span-5">
          <div className="glass-panel rounded-2xl p-4">
            <h2 className="mb-3 text-sm font-bold text-[#1F2937]">Challenges</h2>
            <div className="space-y-2">
              {challenges.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => chooseChallenge(ch)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                    selected?.id === ch.id
                      ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]"
                      : "border-[#E2E8F0] bg-white text-[#1F2937] hover:bg-[#F0FDF4]"
                  }`}
                >
                  <span className="font-semibold">{ch.title}</span>
                  <span className="rounded bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-medium text-[#15803D]">
                    {ch.difficulty} • {ch.topic}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {selected && (
            <div className="glass-panel rounded-2xl p-5">
              <h3 className="text-base font-bold text-[#1F2937]">{selected.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#64748B]">{selected.description}</p>
              <p className="mt-2 text-[11px] text-[#64748B]">
                <strong className="text-[#1F2937]">Constraints:</strong> {selected.constraints}
              </p>
              <div className="mt-3 space-y-2">
                {selected.sample_tests.map((t, i) => (
                  <div key={i} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-3 font-mono text-[11px] text-[#1F2937]">
                    {t.input && <p>Input: {t.input.replace(/\n/g, " | ")}</p>}
                    <p className="font-semibold text-[#15803D]">Expected: {t.expected_output.replace(/\n/g, " | ")}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Editor & Sandbox Output */}
        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="input-dark text-xs uppercase"
            >
              {(selected?.supported_languages.length ? selected.supported_languages : ALL_LANGS).map((lang) => (
                <option key={lang} value={lang}>
                  {lang.toUpperCase()}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={runCode}
                disabled={busy}
                className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                Run Custom Input
              </button>
              <button
                onClick={submitCode}
                disabled={busy}
                className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Send className="h-3.5 w-3.5" />
                Submit & Judge
              </button>
            </div>
          </div>

          <textarea
            rows={14}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="input-dark w-full font-mono text-xs leading-relaxed"
          />

          {language !== "sql" && (
            <div className="mt-3">
              <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Custom Stdin</label>
              <textarea
                rows={2}
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                className="input-dark w-full font-mono text-xs"
              />
            </div>
          )}

          {output && (
            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-4 font-mono text-xs">
              {output.status && (
                <p
                  className={`mb-2 font-bold ${
                    output.status === "accepted" ? "text-[#15803D]" : "text-amber-700"
                  }`}
                >
                  Verdict: {output.status.toUpperCase()} ({output.passed})
                </p>
              )}
              {output.stdout && (
                <pre className="whitespace-pre-wrap text-[#14532D]">stdout: {output.stdout}</pre>
              )}
              {output.stderr && (
                <pre className="mt-1 whitespace-pre-wrap text-rose-700">stderr: {output.stderr}</pre>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
