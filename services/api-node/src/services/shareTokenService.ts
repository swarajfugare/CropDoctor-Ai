import crypto from "node:crypto";
import zlib from "node:zlib";
import type { DetailedReportContent } from "./geminiAdapter.js";

export interface PublicSharedReportPayload {
  v: 1;
  jti: string;
  exp: number;
  scan_date: string;
  crop_name: string | null;
  confidence: number | null;
  is_low_confidence: boolean;
  report: DetailedReportContent;
}

function signData(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

export function createShareToken(
  payload: Omit<PublicSharedReportPayload, "v" | "exp">,
  secret: string,
  ttlDays = 30,
): { token: string; expiresAt: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlDays * 24 * 60 * 60;
  const full: PublicSharedReportPayload = {
    v: 1,
    exp,
    ...payload,
  };
  const compressed = zlib.deflateSync(Buffer.from(JSON.stringify(full), "utf8")).toString("base64url");
  const body = `v1.${compressed}`;
  const sig = signData(body, secret);
  return {
    token: `${body}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyShareToken(token: string, secret: string): PublicSharedReportPayload | null {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return null;
  const body = `${parts[0]}.${parts[1]}`;
  const expectedSig = signData(body, secret);
  const actualBuf = Buffer.from(parts[2], "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }
  try {
    const raw = zlib.inflateSync(Buffer.from(parts[1], "base64url")).toString("utf8");
    const parsed = JSON.parse(raw) as PublicSharedReportPayload;
    if (parsed.v !== 1 || typeof parsed.exp !== "number") return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
