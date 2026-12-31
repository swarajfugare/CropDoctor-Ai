export interface WebFarmerProfile {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_language: string;
  role: string;
  district: string | null;
  state: string | null;
  is_active: boolean;
}

export interface WebAuthSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user_id: string;
  email: string;
  profile: WebFarmerProfile | null;
}

const STORAGE_KEY = "cropdoctor_web_session_v1";

function apiBase(): string {
  const configured = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").trim().replace(/\/$/, "");
  if (configured) return configured;
  return "/api/v1";
}

export function loadWebSession(): WebAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WebAuthSession;
    if (!parsed?.access_token || !parsed?.refresh_token || !parsed?.user_id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWebSession(session: WebAuthSession): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearWebSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as {
      error?: { message?: string };
      message?: string;
    };
    return data?.error?.message || data?.message || `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export async function webSignup(input: {
  full_name: string;
  email: string;
  mobile_number: string;
  password: string;
  preferred_language: "mr" | "hi" | "en";
}): Promise<WebAuthSession> {
  const res = await fetch(`${apiBase()}/web/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as {
    user_id: string;
    email: string;
    access_token: string;
    refresh_token: string;
    expires_in: number;
    profile: WebFarmerProfile | null;
  };
  const session: WebAuthSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user_id: data.user_id,
    email: data.email,
    profile: data.profile,
  };
  saveWebSession(session);
  return session;
}

export async function webLogin(input: {
  email: string;
  password: string;
}): Promise<WebAuthSession> {
  const res = await fetch(`${apiBase()}/web/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as {
    user_id: string;
    email: string;
    access_token: string;
    refresh_token: string;
    expires_in: number;
    profile: WebFarmerProfile | null;
  };
  const session: WebAuthSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user_id: data.user_id,
    email: data.email,
    profile: data.profile,
  };
  saveWebSession(session);
  return session;
}

export async function webForgotPassword(email: string): Promise<string> {
  const res = await fetch(`${apiBase()}/web/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as { message?: string };
  return data.message || "If an account exists for this email, a reset link has been sent.";
}

export async function ensureFreshWebSession(): Promise<WebAuthSession | null> {
  const current = loadWebSession();
  if (!current) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (current.expires_at - 60 > nowSec) {
    return current;
  }
  try {
    const res = await fetch(`${apiBase()}/web/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: current.refresh_token }),
    });
    if (!res.ok) {
      clearWebSession();
      return null;
    }
    const data = (await res.json()) as {
      user_id: string;
      email: string | null;
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };
    const updated: WebAuthSession = {
      ...current,
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    };
    saveWebSession(updated);
    return updated;
  } catch {
    return current;
  }
}

export async function webFetchJson<T>(path: string): Promise<T> {
  const session = await ensureFreshWebSession();
  if (!session) {
    throw new Error("Session expired. Please sign in again.");
  }
  const res = await fetch(`${apiBase()}${path}`, {
    headers: { Authorization: `Bearer ${session.access_token}` },
    cache: "no-store",
  });
  if (res.status === 401) {
    clearWebSession();
    throw new Error("Session expired. Please sign in again.");
  }
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as T;
}
