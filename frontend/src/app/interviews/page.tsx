"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Mic, MicOff, Send, Volume2 } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import type { MockInterview } from "@/lib/types";

export default function MockInterviewsPage() {
  const [history, setHistory] = useState<MockInterview[]>([]);
  const [active, setActive] = useState<MockInterview | null>(null);
  const [category, setCategory] = useState("Technical");
  const [companyName, setCompanyName] = useState("");
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [qIdx, setQIdx] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<MockInterview[]>("/interviews").then(setHistory).catch(() => {});
  }, []);

  async function startSession() {
    setBusy(true);
    setError("");
    try {
      const created = await apiFetch<MockInterview>("/interviews/start", {
        method: "POST",
        body: JSON.stringify({
          category,
          company_name: companyName.trim() || null,
          mode,
          question_count: 5,
        }),
      });
      setActive(created);
      setQIdx(0);
      setAnswerText("");
      if (mode === "voice" && typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(created.questions[0]?.prompt || "");
        window.speechSynthesis.speak(utter);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start interview.");
    } finally {
      setBusy(false);
    }
  }

  function startVoiceDictation() {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError("Browser SpeechRecognition API is unavailable in this browser. Type your response below.");
      return;
    }

    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = "en-US";
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || "";
      setAnswerText((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  async function submitAnswer() {
    if (!active || !answerText.trim()) return;
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch<MockInterview>(`/interviews/${active.id}/answer`, {
        method: "POST",
        body: JSON.stringify({ question_index: qIdx, answer_text: answerText }),
      });
      setActive(updated);
      setAnswerText("");
      if (qIdx + 1 < updated.questions.length) {
        const nextIdx = qIdx + 1;
        setQIdx(nextIdx);
        if (updated.mode === "voice" && typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(updated.questions[nextIdx]?.prompt || ""));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit answer.");
    } finally {
      setBusy(false);
    }
  }

  async function finishInterview() {
    if (!active) return;
    setBusy(true);
    try {
      const done = await apiFetch<MockInterview>(`/interviews/${active.id}/complete`, { method: "POST" });
      setActive(done);
      setHistory((prev) => [done, ...prev.filter((h) => h.id !== done.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete interview.");
    } finally {
      setBusy(false);
    }
  }

  const currentQuestion = active?.questions[qIdx];
  const currentAnswer = active?.answers.find((a) => a.question_index === qIdx);

  return (
    <AppShell
      title="AI Mock Interview Studio"
      subtitle="Voice & Text interviews across HR, Technical, Coding, Behavioral, Managerial, and Company-specific tracks"
    >
      {error && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Launcher & History */}
        <div className="space-y-6 lg:col-span-4">
          <div className="glass-panel rounded-2xl p-5">
            <h2 className="text-base font-bold text-[#1F2937]">Configure Interview</h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-dark w-full text-sm">
                  <option value="HR">HR Interview</option>
                  <option value="Technical">Technical Interview</option>
                  <option value="Coding">Coding Interview</option>
                  <option value="Behavioral">Behavioral Interview</option>
                  <option value="Managerial">Managerial Interview</option>
                  <option value="Company-specific">Company-specific Interview</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Target Company (Optional)</label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. TCS, Amazon, Google"
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Interview Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  {(["text", "voice"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`rounded-xl py-2 text-xs font-semibold capitalize ${
                        mode === m
                          ? "border border-[#15803D] bg-[#DCFCE7] text-[#14532D]"
                          : "border border-[#E2E8F0] bg-white text-[#64748B]"
                      }`}
                    >
                      {m} Mode
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={startSession}
                disabled={busy}
                className="btn-electric w-full rounded-xl py-2.5 text-sm font-semibold"
              >
                {busy ? "Preparing..." : "Start AI Interview"}
              </button>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5">
            <h3 className="mb-3 text-sm font-bold text-[#1F2937]">Past Interview Reports</h3>
            <div className="space-y-2">
              {history.map((h) => (
                <button
                  key={h.id}
                  onClick={() => {
                    setActive(h);
                    setQIdx(0);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 px-3 py-2.5 text-left text-xs hover:border-[#15803D]"
                >
                  <div>
                    <p className="font-semibold text-[#1F2937]">
                      {h.category} {h.company_name ? `(${h.company_name})` : ""}
                    </p>
                    <p className="text-[#64748B]">{new Date(h.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className="font-bold text-[#15803D]">
                    {h.total_score != null ? `${h.total_score}%` : "In Progress"}
                  </span>
                </button>
              ))}
              {history.length === 0 && <p className="text-xs text-[#64748B]">No sessions yet.</p>}
            </div>
          </div>
        </div>

        {/* Active Interview Runner / Report */}
        <div className="glass-panel rounded-2xl p-6 lg:col-span-8">
          {!active ? (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center text-center">
              <Mic className="mb-3 h-10 w-10 text-[#15803D]" />
              <h2 className="text-lg font-semibold text-[#1F2937]">Ready When You Are</h2>
              <p className="mt-1 max-w-md text-xs text-[#64748B]">
                Select an interview category and Text or Voice mode to practice realistic interview prompts with instant evaluation.
              </p>
            </div>
          ) : active.status === "completed" ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" /> Completed Interview Report
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-[#1F2937]">
                    {active.category} {active.company_name ? `— ${active.company_name}` : ""}
                  </h2>
                </div>
                <div className="rounded-2xl bg-[#DCFCE7] px-5 py-2 text-center">
                  <p className="text-[11px] font-medium text-[#14532D]">Total Score</p>
                  <p className="text-2xl font-bold text-[#15803D]">{active.total_score}%</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-3 text-center">
                  <p className="text-xs text-[#64748B]">Technical Accuracy</p>
                  <p className="mt-1 text-lg font-bold text-[#15803D]">{active.technical_score}%</p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-3 text-center">
                  <p className="text-xs text-[#64748B]">Communication</p>
                  <p className="mt-1 text-lg font-bold text-[#14532D]">{active.communication_score}%</p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-3 text-center">
                  <p className="text-xs text-[#64748B]">Confidence & Clarity</p>
                  <p className="mt-1 text-lg font-bold text-[#15803D]">{active.clarity_score}%</p>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#1F2937]">Answer-by-Answer Feedback</h3>
                {active.answers.map((a) => (
                  <div key={a.question_index} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-4 text-xs">
                    <p className="font-semibold text-[#14532D]">
                      Q{a.question_index + 1}: {active.questions[a.question_index]?.prompt}
                    </p>
                    <p className="mt-2 text-[#1F2937]">Your Answer: {a.answer_text}</p>
                    <p className="mt-2 font-medium text-[#15803D]">Feedback: {a.feedback}</p>
                    {a.missing_concepts.length > 0 && (
                      <p className="mt-1 text-amber-700">Missing Concepts: {a.missing_concepts.join(" • ")}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#15803D]">
                  Question {qIdx + 1} of {active.questions.length} • Focus: {currentQuestion?.focus}
                </span>
                <div className="flex gap-1.5">
                  {active.questions.map((q) => (
                    <button
                      key={q.index}
                      onClick={() => setQIdx(q.index)}
                      className={`h-7 w-7 rounded-lg text-xs font-semibold ${
                        q.index === qIdx
                          ? "bg-[#15803D] text-white"
                          : active.answers.some((a) => a.question_index === q.index)
                          ? "bg-[#DCFCE7] text-[#14532D]"
                          : "border border-[#E2E8F0] bg-white text-[#64748B]"
                      }`}
                    >
                      {q.index + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#15803D]/25 bg-[#F0FDF4] p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-base font-semibold leading-relaxed text-[#1F2937]">{currentQuestion?.prompt}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== "undefined" && "speechSynthesis" in window && currentQuestion) {
                        window.speechSynthesis.speak(new SpeechSynthesisUtterance(currentQuestion.prompt));
                      }
                    }}
                    className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#15803D] hover:bg-[#DCFCE7]"
                    title="Read aloud"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {currentAnswer && (
                <div className="rounded-xl border border-[#15803D]/35 bg-[#DCFCE7] p-4 text-xs text-[#14532D]">
                  <p className="font-semibold">
                    Submitted Evaluation — Tech {currentAnswer.technical_score}% | Comm {currentAnswer.communication_score}%
                  </p>
                  <p className="mt-1">{currentAnswer.feedback}</p>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-medium text-[#1F2937]">Your Response</label>
                  <button
                    type="button"
                    onClick={startVoiceDictation}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold ${
                      listening ? "bg-rose-100 text-rose-700" : "border border-[#E2E8F0] bg-[#F0FDF4] text-[#15803D]"
                    }`}
                  >
                    {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {listening ? "Listening..." : "Speak Answer"}
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Structure your answer clearly (Context, Technical Approach, Trade-offs, Measurable Result)..."
                  className="input-dark w-full text-sm"
                />
              </div>

              <div className="flex flex-wrap justify-between gap-3">
                <button
                  onClick={submitAnswer}
                  disabled={busy || !answerText.trim()}
                  className="btn-electric inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
                >
                  <Send className="h-3.5 w-3.5" />
                  Submit Answer
                </button>
                <button
                  onClick={finishInterview}
                  disabled={busy || active.answers.length === 0}
                  className="btn-secondary rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-40"
                >
                  Complete & Generate Report ({active.answers.length}/{active.questions.length} answered)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
