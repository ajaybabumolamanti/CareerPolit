"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { User } from "@/lib/types";

interface GoogleAccounts {
  id: {
    initialize: (opts: {
      client_id: string;
      callback: (res: { credential?: string }) => void;
    }) => void;
    renderButton: (
      parent: HTMLElement,
      options: { theme?: string; size?: string; width?: number; text?: string; shape?: string }
    ) => void;
  };
  oauth2: {
    initTokenClient: (opts: {
      client_id: string;
      scope: string;
      callback: (res: { access_token?: string; error?: string }) => void;
    }) => { requestAccessToken: () => void };
  };
}

declare global {
  interface Window {
    google?: { accounts: GoogleAccounts };
  }
}

export default function GoogleSignInButton({
  label = "Continue with Google",
  onError,
}: {
  label?: string;
  onError?: (msg: string) => void;
}) {
  const router = useRouter();
  const { setSession } = useAuth();
  const btnContainerRef = useRef<HTMLDivElement>(null);
  const [clientId, setClientId] = useState(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "");
  const [gisReady, setGisReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showSetupHint, setShowSetupHint] = useState(false);

  async function exchangeToken(payload: { id_token?: string; access_token?: string }) {
    setBusy(true);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/auth/google", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSession(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Google authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    apiFetch<{ enabled: boolean; client_id: string }>("/auth/google/config")
      .then((cfg) => {
        if (cfg.enabled && cfg.client_id) {
          setClientId(cfg.client_id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!clientId) return;

    const initGis = () => {
      if (!window.google?.accounts) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res.credential) {
            exchangeToken({ id_token: res.credential });
          }
        },
      });
      if (btnContainerRef.current) {
        btnContainerRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(btnContainerRef.current, {
          theme: "filled_black",
          size: "large",
          width: 360,
          text: "continue_with",
          shape: "pill",
        });
      }
      setGisReady(true);
    };

    if (window.google?.accounts) {
      initGis();
      return;
    }

    const existing = document.getElementById("google-gsi-script");
    if (!existing) {
      const script = document.createElement("script");
      script.id = "google-gsi-script";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = initGis;
      document.head.appendChild(script);
    } else {
      existing.addEventListener("load", initGis);
      return () => existing.removeEventListener("load", initGis);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  function handlePopupClick() {
    if (!clientId) {
      setShowSetupHint((v) => !v);
      onError?.(
        "Google OAuth Client ID is not configured yet. Add GOOGLE_CLIENT_ID in backend/.env to enable live Google Sign-In."
      );
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      onError?.("Google Sign-In script is still loading. Please try again in a moment.");
      return;
    }
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "openid email profile",
      callback: (res) => {
        if (res.access_token) {
          exchangeToken({ access_token: res.access_token });
        } else if (res.error) {
          onError?.(`Google sign-in error: ${res.error}`);
        }
      },
    });
    tokenClient.requestAccessToken();
  }

  return (
    <div className="space-y-2.5">
      {clientId && gisReady && (
        <div ref={btnContainerRef} className="flex justify-center overflow-hidden rounded-xl" />
      )}

      {(!clientId || !gisReady) && (
        <button
          type="button"
          onClick={handlePopupClick}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900/80 py-2.5 text-sm font-medium text-slate-100 transition hover:border-sky-400/50 hover:bg-slate-900"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          {busy ? "Signing in with Google..." : label}
        </button>
      )}

      {showSetupHint && !clientId && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-[11px] leading-relaxed text-sky-200">
          To activate live Google Sign-In: create an OAuth 2.0 Web Client ID in Google Cloud Console with
          Authorized JavaScript origin <code className="text-white">http://127.0.0.1:3000</code> and{" "}
          <code className="text-white">http://localhost:3000</code>, then add{" "}
          <code className="text-white">GOOGLE_CLIENT_ID=your-id.apps.googleusercontent.com</code> to{" "}
          <code className="text-white">backend/.env</code> and restart the backend.
        </div>
      )}
    </div>
  );
}

