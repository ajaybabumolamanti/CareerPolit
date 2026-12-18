"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { User } from "@/lib/types";

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    degree: "B.Tech",
    branch: "Computer Science",
    college_name: "",
    graduation_year: 2026,
    technical_skills: "Python, SQL, React",
    preferred_roles: "Software Engineer, AI Engineer",
    preferred_locations: "Remote, Bengaluru, Hyderabad",
    experience_level: "Fresher",
  });
  const [error, setError] = useState("");
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = {
        ...form,
        graduation_year: Number(form.graduation_year),
        technical_skills: form.technical_skills.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_roles: form.preferred_roles.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_locations: form.preferred_locations.split(",").map((s) => s.trim()).filter(Boolean),
      };
      const res = await apiFetch<{
        access_token: string;
        user: User;
        dev_verification_token?: string | null;
      }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSession(res.access_token, res.user);
      if (res.dev_verification_token) {
        setDevVerifyToken(res.dev_verification_token);
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cosmic-grid px-4 py-10">
      <div className="glass-panel w-full max-w-3xl rounded-3xl p-8">
        <Link href="/" className="mb-4 inline-flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#15803D] to-[#14532D] font-bold text-white">
            JS
          </div>
          <span className="text-lg font-bold text-[#1F2937]">JobSphere AI</span>
        </Link>

        <h1 className="text-2xl font-bold text-[#1F2937]">Create Your Student Career Profile</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Used for AI Job Matching, Internship Recommendations, Resume ATS Calibration, and Placement Prep.
        </p>

        {devVerifyToken ? (
          <div className="mt-6 space-y-4 rounded-2xl border border-[#15803D]/35 bg-[#F0FDF4] p-6">
            <div className="flex items-center gap-2 text-[#14532D]">
              <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
              <h2 className="font-semibold">Account Created! Verify Email to Unlock Full Status</h2>
            </div>
            <p className="text-xs text-[#64748B]">
              In development mode (when SMTP is not configured), use this verification token or proceed directly to your dashboard:
            </p>
            <code className="block break-all rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs text-[#15803D]">
              {devVerifyToken}
            </code>
            <div className="flex flex-wrap gap-3">
              <Link
                href={`/auth/verify-email?token=${encodeURIComponent(devVerifyToken)}`}
                className="btn-electric rounded-xl px-4 py-2.5 text-xs font-semibold"
              >
                Verify Email Now
              </Link>
              <Link
                href="/dashboard"
                className="btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold"
              >
                Continue to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Full Name *</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Aarav Sharma"
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Email Address *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="aarav@college.edu"
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Phone Number *</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 9876543210"
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Password (min 8 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Degree *</label>
                <input
                  required
                  value={form.degree}
                  onChange={(e) => setForm({ ...form, degree: e.target.value })}
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Branch *</label>
                <input
                  required
                  value={form.branch}
                  onChange={(e) => setForm({ ...form, branch: e.target.value })}
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">College Name *</label>
                <input
                  required
                  value={form.college_name}
                  onChange={(e) => setForm({ ...form, college_name: e.target.value })}
                  placeholder="National Institute of Technology"
                  className="input-dark w-full text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1F2937]">Graduation Year *</label>
                  <input
                    type="number"
                    required
                    min={1995}
                    max={2035}
                    value={form.graduation_year}
                    onChange={(e) => setForm({ ...form, graduation_year: Number(e.target.value) })}
                    className="input-dark w-full text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1F2937]">Experience Level *</label>
                  <select
                    value={form.experience_level}
                    onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
                    className="input-dark w-full text-sm"
                  >
                    <option value="Fresher">Fresher</option>
                    <option value="Internship Experience">Internship Experience</option>
                    <option value="1-2 Years">1-2 Years</option>
                    <option value="Experienced (3+ Years)">Experienced (3+ Years)</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#1F2937]">Technical Skills (comma-separated)</label>
              <input
                value={form.technical_skills}
                onChange={(e) => setForm({ ...form, technical_skills: e.target.value })}
                className="input-dark w-full text-sm"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Preferred Job Roles (comma-separated)</label>
                <input
                  value={form.preferred_roles}
                  onChange={(e) => setForm({ ...form, preferred_roles: e.target.value })}
                  className="input-dark w-full text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1F2937]">Preferred Locations (comma-separated)</label>
                <input
                  value={form.preferred_locations}
                  onChange={(e) => setForm({ ...form, preferred_locations: e.target.value })}
                  className="input-dark w-full text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-electric flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
            >
              {loading ? "Creating account..." : "Register & Enter JobSphere AI"}
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="my-2 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#64748B]">
              <div className="h-px flex-1 bg-[#E2E8F0]" />
              <span>or quick sign up</span>
              <div className="h-px flex-1 bg-[#E2E8F0]" />
            </div>

            <GoogleSignInButton label="Sign up with Google" onError={setError} />
          </form>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            Already registered?{" "}
            <Link href="/auth/login" className="font-semibold text-[#15803D] hover:underline">
              Sign In
            </Link>
          </span>
          <Link href="/dashboard" className="font-semibold text-[#14532D] hover:underline">
            Go Directly to Dashboard →
          </Link>
        </div>
      </div>
    </div>
  );
}
