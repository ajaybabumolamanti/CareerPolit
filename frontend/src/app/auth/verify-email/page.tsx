"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function VerifyEmailInner() {
  const params = useSearchParams();
  const { refreshUser } = useAuth();
  const [token, setToken] = useState(params.get("token") || "");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function verify(tok: string) {
    if (!tok.trim()) return;
    setLoading(true);
    setError("");
    setStatusMsg("");
    try {
      await apiFetch("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token: tok.trim() }),
      });
      await refreshUser();
      setStatusMsg("Your email address has been verified!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const q = params.get("token");
    if (q) {
      setToken(q);
      verify(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-cosmic-grid px-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
          <MailCheck className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-white">Verify Your Email</h1>
        <p className="mt-1 text-xs text-slate-400">Paste your verification token to activate verified status.</p>

        {statusMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify(token);
          }}
          className="mt-5 space-y-4"
        >
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Verification token"
            className="input-dark w-full text-sm"
          />
          <button disabled={loading} className="btn-electric w-full rounded-xl py-2.5 text-sm font-semibold">
            {loading ? "Verifying..." : "Verify Email"}
          </button>
        </form>

        <div className="mt-5 text-center text-xs">
          <Link href="/dashboard" className="text-sky-400 hover:underline">
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-cosmic-grid" />}>
      <VerifyEmailInner />
    </Suspense>
  );
}

