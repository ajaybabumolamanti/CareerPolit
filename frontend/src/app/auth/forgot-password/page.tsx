"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { apiFetch } from "@/lib/api";

function ForgotPasswordInner() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState<"request" | "reset">(params.get("token") ? "reset" : "request");

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    try {
      const res = await apiFetch<{ message: string; dev_reset_token?: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setInfo(res.message);
      if (res.dev_reset_token) {
        setToken(res.dev_reset_token);
        setStep("reset");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to request reset.");
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    try {
      const res = await apiFetch<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password.");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cosmic-grid px-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-[#1F2937]">Password Recovery</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Request a secure reset token or enter your reset token to set a new password.
        </p>

        {info && (
          <div className="mt-4 rounded-xl border border-[#15803D]/35 bg-[#DCFCE7] p-3 text-xs text-[#14532D]">
            {info}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {step === "request" ? (
          <form onSubmit={handleRequest} className="mt-5 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Registered email address"
              className="input-dark w-full text-sm"
            />
            <button className="btn-electric w-full rounded-xl py-2.5 text-sm font-semibold">
              Send Reset Instructions
            </button>
            <button
              type="button"
              onClick={() => setStep("reset")}
              className="w-full text-xs font-medium text-[#15803D] hover:underline"
            >
              Already have a reset token?
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-5 space-y-4">
            <input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Reset token"
              className="input-dark w-full text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="input-dark w-full text-sm"
            />
            <button className="btn-electric w-full rounded-xl py-2.5 text-sm font-semibold">
              Reset Password
            </button>
          </form>
        )}

        <div className="mt-5 text-center text-xs">
          <Link href="/auth/login" className="font-semibold text-[#15803D] hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-cosmic-grid" />}>
      <ForgotPasswordInner />
    </Suspense>
  );
}
