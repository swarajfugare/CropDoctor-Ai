"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AdminApiError, AdminMe, fetchAdminMe, getStoredToken, setStoredToken } from "@/lib/adminApi";
import { clearAdminQueryCache } from "@/lib/adminQueryCache";

const ADMIN_ME_HINT_KEY = "cropdoctor_admin_me_hint";

interface CachedAdminHint {
  tokenPrefix: string;
  me: AdminMe;
}

function readAdminHint(token: string | null): AdminMe | null {
  if (typeof window === "undefined" || !token) return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_ME_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedAdminHint;
    if (parsed.tokenPrefix === token.slice(-16) && parsed.me?.role === "super_admin") {
      return parsed.me;
    }
  } catch {
    // Ignore malformed hint
  }
  return null;
}

function writeAdminHint(token: string | null, me: AdminMe | null): void {
  if (typeof window === "undefined") return;
  if (!token || !me) {
    window.sessionStorage.removeItem(ADMIN_ME_HINT_KEY);
    return;
  }
  try {
    const payload: CachedAdminHint = { tokenPrefix: token.slice(-16), me };
    window.sessionStorage.setItem(ADMIN_ME_HINT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
}

interface AdminAuthContextValue {
  admin: AdminMe | null;
  checking: boolean;
  setVerifiedAdmin: (me: AdminMe) => void;
  verifySession: (force?: boolean) => Promise<AdminMe | null>;
  signOut: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const initialToken = getStoredToken();
  const initialHint = readAdminHint(initialToken);

  const [admin, setAdmin] = useState<AdminMe | null>(initialHint);
  const [checking, setChecking] = useState<boolean>(Boolean(initialToken && !initialHint));
  const inflightRef = useRef<Promise<AdminMe | null> | null>(null);

  const clearSessionState = useCallback(() => {
    setStoredToken(null);
    writeAdminHint(null, null);
    clearAdminQueryCache();
    setAdmin(null);
  }, []);

  const verifySession = useCallback(
    async (force = false): Promise<AdminMe | null> => {
      const token = getStoredToken();
      if (!token) {
        clearSessionState();
        setChecking(false);
        return null;
      }
      if (!force && admin && readAdminHint(token)?.user_id === admin.user_id) {
        setChecking(false);
        return admin;
      }
      if (inflightRef.current) {
        return inflightRef.current;
      }

      const task = fetchAdminMe()
        .then((me) => {
          setAdmin(me);
          writeAdminHint(getStoredToken(), me);
          setChecking(false);
          return me;
        })
        .catch((err) => {
          const isAuthFailure =
            err instanceof AdminApiError
              ? err.status === 401 || err.status === 403
              : err instanceof Error && err.message === "UNAUTHORIZED";
          if (isAuthFailure) {
            clearSessionState();
          }
          setChecking(false);
          return null;
        })
        .finally(() => {
          inflightRef.current = null;
        });

      inflightRef.current = task;
      return task;
    },
    [admin, clearSessionState],
  );

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setChecking(false);
      return;
    }
    // Re-verify against /api/v1/admin/me once on provider mount (non-blocking if hint exists).
    void verifySession(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setVerifiedAdmin = useCallback((me: AdminMe) => {
    setAdmin(me);
    writeAdminHint(getStoredToken(), me);
    setChecking(false);
  }, []);

  const signOut = useCallback(() => {
    clearSessionState();
    setChecking(false);
  }, [clearSessionState]);

  return (
    <AdminAuthContext.Provider value={{ admin, checking, setVerifiedAdmin, verifySession, signOut }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  }
  return ctx;
}
