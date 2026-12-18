"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogIn } from "lucide-react";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { User } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setSession(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cosmic-grid px-4 py-10">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8">
        <Link href="/" className="mb-4 inline-flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-violet-600 font-bold text-white">
            JS
          </div>
          <span className="text-lg font-bold text-white">JobSphere AI</span>
        </Link>

        <div className="mt-2 flex items-center gap-2 text-sky-400">
          <LogIn className="h-5 w-5" />
          <h1 className="text-2xl font-bold text-white">Sign In</h1>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Access your personalized India-wide jobs, AI Resume Studio, Mock Interviews & Placement Prep.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="input-dark w-full text-sm"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs text-slate-300">Password</label>
              <Link href="/auth/forgot-password" className="text-[11px] text-sky-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-dark w-full text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-electric flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
          >
            {loading ? "Signing in..." : "Sign In to Dashboard"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />
          <span>or</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <GoogleSignInButton label="Continue with Google" onError={setError} />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            New here?{" "}
            <Link href="/auth/register" className="font-semibold text-sky-400 hover:underline">
              Create account
            </Link>
          </span>
          <Link href="/dashboard" className="text-slate-300 hover:text-white hover:underline">
            Demo Dashboard →
          </Link>
        </div>
      </div>
    </div>
  );
}
