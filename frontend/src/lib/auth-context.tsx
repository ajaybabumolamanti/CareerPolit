"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getStoredToken, setStoredToken } from "./api";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setSession: (token: string, user: User) => void;
  switchRole: (role: "student" | "admin") => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  setSession: () => {},
  switchRole: async () => {},
  logout: () => {},
});

const DEFAULT_CREDENTIALS: Record<"student" | "admin", { email: string; password: string }> = {
  student: { email: "student@jobsphere.ai", password: "Student@JobSphere2026" },
  admin: { email: "admin@jobsphere.ai", password: "Admin@JobSphere2026" },
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const ensureWorkspaceSession = useCallback(async (role: "student" | "admin" = "student") => {
    try {
      const creds = DEFAULT_CREDENTIALS[role];
      const res = await apiFetch<{ access_token: string; user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(creds),
      });
      setStoredToken(res.access_token);
      setUser(res.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      await ensureWorkspaceSession("student");
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<User>("/auth/me");
      setUser(me);
    } catch {
      await ensureWorkspaceSession("student");
    } finally {
      setLoading(false);
    }
  }, [ensureWorkspaceSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback((token: string, nextUser: User) => {
    setStoredToken(token);
    setUser(nextUser);
  }, []);

  const switchRole = useCallback(
    async (role: "student" | "admin") => {
      setLoading(true);
      await ensureWorkspaceSession(role);
      setLoading(false);
    },
    [ensureWorkspaceSession]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, setSession, switchRole, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

