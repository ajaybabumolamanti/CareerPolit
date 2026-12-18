"use client";

import React, { useEffect, useState } from "react";
import { Bot, CheckSquare, Send, Sparkles, Square } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface SkillGapData {
  target_role: string;
  current_skills: string[];
  missing_skills: string[];
  readiness_pct: number;
  learning_plan: Array<{ skill: string; priority: string; practice_exercise: string; recommended_project: string }>;
  available_roles: string[];
}

interface Roadmap {
  id: string;
  target_role: string;
  progress_pct: number;
  milestones: Array<{ id: string; title: string; priority: string; exercise: string; project: string; completed: boolean }>;
}

export default function CareerAIPage() {
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [prompt, setPrompt] = useState("");
  const [targetRole, setTargetRole] = useState("AI Engineer");
  const [gap, setGap] = useState<SkillGapData | null>(null);
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<Array<{ role: string; content: string }>>("/career/chat/history").then(setMessages).catch(() => {});
    apiFetch<Roadmap[]>("/career/roadmap").then(setRoadmaps).catch(() => {});
    analyzeGap("AI Engineer");
  }, []);

  async function analyzeGap(role: string) {
    const res = await apiFetch<SkillGapData>("/career/skill-gap", {
      method: "POST",
      body: JSON.stringify({ target_role: role }),
    });
    setGap(res);
  }

  async function generateRoadmap() {
    setBusy(true);
    try {
      const rm = await apiFetch<Roadmap>("/career/roadmap/generate", {
        method: "POST",
        body: JSON.stringify({ target_role: targetRole }),
      });
      setRoadmaps((prev) => [rm, ...prev.filter((r) => r.id !== rm.id)]);
    } finally {
      setBusy(false);
    }
  }

  async function toggleMilestone(roadmapId: string, milestoneId: string) {
    const updated = await apiFetch<Roadmap>(`/career/roadmap/${roadmapId}/milestones/${milestoneId}`, {
      method: "PATCH",
    });
    setRoadmaps((prev) => prev.map((r) => (r.id === roadmapId ? updated : r)));
  }

  async function sendChat(text?: string) {
    const msg = (text ?? prompt).trim();
    if (!msg) return;
    setPrompt("");
    setMessages((prev) => [...prev, { role: "user", content: msg }]);
    setBusy(true);
    try {
      const res = await apiFetch<{ reply: string }>("/career/chat", {
        method: "POST",
        body: JSON.stringify({ session_id: "default", message: msg }),
      });
      setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
    } finally {
      setBusy(false);
    }
  }

  const activeRoadmap = roadmaps[0];

  return (
    <AppShell
      title="AI Career Assistant, Skill Gap & Roadmap"
      subtitle="Profile-aware career guidance, target role skill gap diagnosis, and milestone tracking"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Career Assistant Chat */}
        <div className="glass-panel flex h-[640px] flex-col rounded-2xl p-5 lg:col-span-6">
          <div className="mb-3 flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <Bot className="h-5 w-5 text-[#15803D]" />
            <h2 className="text-base font-bold text-[#1F2937]">Personal AI Career Assistant</h2>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {[
              "Which internship should I apply for?",
              "How can I improve my resume?",
              "How should I prepare for TCS?",
              "What should I learn to become an AI Engineer?",
            ].map((q) => (
              <button
                key={q}
                onClick={() => sendChat(q)}
                className="rounded-lg border border-[#E2E8F0] bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-medium text-[#14532D] hover:border-[#15803D]"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {messages.length === 0 && (
              <p className="text-xs text-[#64748B]">
                Ask any career question! Responses are grounded in your student profile, resume analysis, and live DB listings.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-2xl p-3.5 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "ml-8 border border-[#15803D]/25 bg-[#DCFCE7] text-[#14532D]"
                    : "mr-6 border border-[#E2E8F0] bg-[#F0FDF4]/70 text-[#1F2937]"
                }`}
              >
                <p className="mb-1 text-[10px] font-bold uppercase text-[#15803D]">{m.role}</p>
                <div className="whitespace-pre-wrap">{m.content}</div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChat();
            }}
            className="mt-3 flex gap-2"
          >
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask follow-up questions about jobs, skills, or companies..."
              className="input-dark flex-1 text-xs"
            />
            <button disabled={busy} className="btn-electric rounded-xl px-4 py-2 text-xs font-semibold">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Skill Gap Analyzer & Personalized Career Roadmap */}
        <div className="space-y-6 lg:col-span-6">
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#15803D]" />
                <h2 className="text-base font-bold text-[#1F2937]">Skill Gap Analyzer</h2>
              </div>
              <div className="flex gap-2">
                <select
                  value={targetRole}
                  onChange={(e) => {
                    setTargetRole(e.target.value);
                    analyzeGap(e.target.value);
                  }}
                  className="input-dark text-xs"
                >
                  {(gap?.available_roles || ["AI Engineer", "Machine Learning Engineer", "Data Analyst", "Data Scientist", "Full Stack Developer", "Software Engineer", "Cybersecurity Engineer"]).map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <button onClick={generateRoadmap} disabled={busy} className="btn-electric rounded-xl px-3.5 py-2 text-xs font-semibold">
                  Build Roadmap
                </button>
              </div>
            </div>

            {gap && (
              <div className="mt-4 space-y-3 text-xs">
                <p className="text-[#1F2937]">
                  Readiness for <strong>{gap.target_role}</strong>: <span className="font-bold text-[#15803D]">{gap.readiness_pct}%</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {gap.current_skills.map((s) => (
                    <span key={s} className="rounded-md bg-[#DCFCE7] px-2 py-0.5 font-medium text-[#14532D]">✓ {s}</span>
                  ))}
                  {gap.missing_skills.map((s) => (
                    <span key={s} className="rounded-md bg-amber-100 px-2 py-0.5 font-medium text-amber-800">+ Learn {s}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {activeRoadmap && (
            <div className="glass-panel rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1F2937]">{activeRoadmap.target_role} Roadmap</h3>
                <span className="text-xs font-bold text-[#15803D]">{activeRoadmap.progress_pct}% Complete</span>
              </div>
              <div className="space-y-2.5">
                {activeRoadmap.milestones.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => toggleMilestone(activeRoadmap.id, m.id)}
                    className="flex w-full items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/60 p-3 text-left text-xs hover:border-[#15803D]"
                  >
                    {m.completed ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
                    )}
                    <div>
                      <p className={`font-semibold ${m.completed ? "line-through text-[#64748B]" : "text-[#1F2937]"}`}>
                        {m.title}
                      </p>
                      <p className="mt-0.5 text-[#64748B]">Exercise: {m.exercise}</p>
                      <p className="font-medium text-[#15803D]">Project: {m.project}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
