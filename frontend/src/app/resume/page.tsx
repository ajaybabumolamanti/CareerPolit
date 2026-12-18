"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Download,
  FileText,
  Save,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch, downloadResumePdf } from "@/lib/api";
import type { Resume, ResumeAnalysis } from "@/lib/types";

export default function ResumeStudioPage() {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selected, setSelected] = useState<Resume | null>(null);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [templateName, setTemplateName] = useState("executive_navy");
  const [editSummary, setEditSummary] = useState("");
  const [editSkills, setEditSkills] = useState("");
  const [editProjects, setEditProjects] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadResumes = useCallback(async (selectId?: string) => {
    try {
      const list = await apiFetch<Resume[]>("/resumes");
      setResumes(list);
      const target = (selectId && list.find((r) => r.id === selectId)) || list[0] || null;
      if (target) {
        const detail = await apiFetch<{ resume: Resume; latest_analysis: ResumeAnalysis | null }>(
          `/resumes/${target.id}`
        );
        setSelected(detail.resume);
        setAnalysis(detail.latest_analysis);
        setTemplateName(detail.resume.template_name || "executive_navy");
        setEditSummary(detail.resume.parsed_data?.summary || "");
        setEditSkills((detail.resume.parsed_data?.skills || []).join(", "));
        setEditProjects((detail.resume.parsed_data?.projects || []).join("\n"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load resumes.");
    }
  }, []);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const created = await apiFetch<Resume>("/resumes/upload", { method: "POST", body: fd });
      const ana = await apiFetch<ResumeAnalysis>(`/resumes/${created.id}/analyze`, { method: "POST" });
      setAnalysis(ana);
      setNotice("Resume uploaded and analyzed! Review the AI findings below and Accept or Reject changes.");
      await loadResumes(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  async function handleAnalyze() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const ana = await apiFetch<ResumeAnalysis>(`/resumes/${selected.id}/analyze`, { method: "POST" });
      setAnalysis(ana);
      setNotice("Resume analysis updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(decision: "accept" | "reject") {
    if (!selected || !analysis) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch<{ status: string; resume: Resume; analysis: ResumeAnalysis }>(
        `/resumes/${selected.id}/decision`,
        {
          method: "POST",
          body: JSON.stringify({
            analysis_id: analysis.id,
            decision,
            template_name: templateName,
          }),
        }
      );
      setAnalysis(res.analysis);
      setNotice(
        decision === "accept"
          ? `Created improved version v${res.resume.version_number} while keeping your original intact.`
          : "Suggestions rejected. Your original resume was preserved untouched."
      );
      await loadResumes(res.resume.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process decision.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdits() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch<Resume>(`/resumes/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({
          template_name: templateName,
          parsed_data: {
            ...selected.parsed_data,
            summary: editSummary,
            skills: editSkills.split(",").map((s) => s.trim()).filter(Boolean),
            projects: editProjects.split("\n").map((p) => p.trim()).filter(Boolean),
          },
        }),
      });
      setSelected(updated);
      setNotice("Saved resume content and template selection.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save edits.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      title="AI Resume Analyzer & Studio"
      subtitle="Upload PDF or DOCX, review ATS insights, Accept or Reject improvements safely, and export PDF"
    >
      {notice && (
        <div className="mb-4 rounded-xl border border-[#15803D]/35 bg-[#DCFCE7] px-4 py-3 text-xs font-medium text-[#14532D]">
          {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Upload & Version Bar */}
      <div className="glass-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn-electric inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold">
            <Upload className="h-4 w-4" />
            {busy ? "Processing..." : "Upload PDF / DOCX Resume"}
            <input type="file" accept=".pdf,.docx,.txt" onChange={handleUpload} className="hidden" disabled={busy} />
          </label>

          {resumes.length > 0 && (
            <select
              value={selected?.id || ""}
              onChange={(e) => loadResumes(e.target.value)}
              className="input-dark text-xs"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  v{r.version_number} — {r.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {selected && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              className="input-dark text-xs"
            >
              <option value="executive_navy">Template: Executive Navy</option>
              <option value="modern_tech">Template: Modern Tech</option>
              <option value="ats_minimal">Template: Clean ATS Minimal</option>
            </select>
            <button
              onClick={handleAnalyze}
              disabled={busy}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Re-Scan ATS
            </button>
            <button
              onClick={() => downloadResumePdf(selected.id, `JobSphere_Resume_v${selected.version_number}.pdf`)}
              className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
          </div>
        )}
      </div>

      {!selected ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <FileText className="mx-auto mb-3 h-10 w-10 text-[#15803D]" />
          <h2 className="text-lg font-semibold text-[#1F2937]">Upload Your Resume to Begin</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Supports PDF and DOCX files. Your original file is never modified without your explicit approval.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Analysis & Accept/Reject */}
          <div className="space-y-6 lg:col-span-6">
            {analysis && (
              <>
                <div className="glass-panel rounded-2xl p-6">
                  <h2 className="text-base font-bold text-[#1F2937]">ATS & Section Breakdown</h2>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      ["Overall", analysis.overall_score],
                      ["ATS", analysis.ats_score],
                      ["Skills", analysis.skills_score],
                      ["Projects", analysis.project_score],
                      ["Experience", analysis.experience_score],
                    ].map(([label, score]) => (
                      <div key={String(label)} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-3 text-center">
                        <p className="text-[11px] text-[#64748B]">{label}</p>
                        <p className="mt-1 text-lg font-bold text-[#15803D]">{score}%</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 space-y-2 text-xs">
                    <p className="text-[#1F2937]">
                      <strong className="text-[#14532D]">Education Check: </strong>
                      {analysis.education_analysis.recommendation}
                    </p>
                    <div>
                      <strong className="text-amber-700">Missing Keywords: </strong>
                      <span className="text-[#64748B]">
                        {analysis.missing_keywords.length > 0 ? analysis.missing_keywords.join(", ") : "None"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Problem -> Suggestion -> Accept / Reject */}
                <div className="glass-panel rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#1F2937]">Detected Weaknesses & AI Improvements</h2>
                    <span className="rounded-md bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-semibold uppercase text-[#14532D]">
                      {analysis.status.replace("_", " ")}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {analysis.issues.map((issue) => (
                      <div key={issue.id} className="rounded-xl border border-[#E2E8F0] bg-[#F0FDF4]/50 p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#15803D]">{issue.section}</span>
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                            {issue.priority}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-rose-700">
                          <strong>Problem: </strong>
                          {issue.problem}
                        </p>
                        <p className="mt-1.5 text-xs text-[#14532D]">
                          <strong>Suggestion: </strong>
                          {issue.suggestion}
                        </p>
                      </div>
                    ))}
                  </div>

                  {analysis.status === "pending_review" && (
                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        onClick={() => handleDecision("accept")}
                        disabled={busy}
                        className="btn-electric inline-flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold"
                      >
                        <Check className="h-4 w-4" />
                        Accept Changes (Create Improved Version)
                      </button>
                      <button
                        onClick={() => handleDecision("reject")}
                        disabled={busy}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <X className="h-4 w-4" />
                        Reject Changes (Keep Original)
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right: Live Editor & Preview */}
          <div className="glass-panel rounded-2xl p-6 lg:col-span-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1F2937]">Resume Content Editor & Live Preview</h2>
              <button
                onClick={handleSaveEdits}
                disabled={busy}
                className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Professional Summary</label>
                <textarea
                  rows={3}
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  className="input-dark w-full text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Technical Skills (comma-separated)</label>
                <input
                  value={editSkills}
                  onChange={(e) => setEditSkills(e.target.value)}
                  className="input-dark w-full text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Projects (one bullet per line)</label>
                <textarea
                  rows={5}
                  value={editProjects}
                  onChange={(e) => setEditProjects(e.target.value)}
                  className="input-dark w-full text-xs"
                />
              </div>

              {/* Clean Live Preview Card */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F0FDF4]/50 p-6 text-[#1F2937]">
                <h3 className="text-lg font-bold text-[#1F2937]">
                  {selected.parsed_data?.header?.full_name || selected.title}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {selected.parsed_data?.header?.email} • {selected.parsed_data?.header?.phone}
                </p>
                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">Summary</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#1F2937]">{editSummary}</p>
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">Skills</p>
                  <p className="mt-1 text-xs text-[#1F2937]">{editSkills}</p>
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">Projects</p>
                  <ul className="mt-1 list-disc pl-4 text-xs text-[#1F2937]">
                    {editProjects.split("\n").filter(Boolean).map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
