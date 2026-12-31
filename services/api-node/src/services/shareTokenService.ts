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

export interface StoredShortShare {
  scanId: string;
  codeHash: string;
  jti: string;
  active: boolean;
  expiresAt: string;
  payload: PublicSharedReportPayload;
}

const SHORT_CODE_REGEX = /^[A-Za-z0-9_-]{8,32}$/;

function signData(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

/**
 * Generates a compact, URL-safe, cryptographically random identifier
 * (9 random bytes = 72 bits of entropy -> 12 base64url characters).
 */
export function generateShortShareCode(): string {
  return crypto.randomBytes(9).toString("base64url");
}

export function isShortShareCode(token: string): boolean {
  return SHORT_CODE_REGEX.test(token);
}

export function hashShortShareCode(code: string, secret: string): string {
  const key = secret || "cropdoctor-short-share-fallback";
  return crypto.createHmac("sha256", key).update(code).digest("base64url");
}

export class ShortShareStore {
  private readonly byCodeHash = new Map<string, StoredShortShare>();
  private readonly codeHashByScanId = new Map<string, string>();
  private readonly revokedJtis = new Set<string>();

  save(entry: StoredShortShare): void {
    const prevHash = this.codeHashByScanId.get(entry.scanId);
    if (prevHash && prevHash !== entry.codeHash) {
      this.byCodeHash.delete(prevHash);
    }
    this.byCodeHash.set(entry.codeHash, entry);
    this.codeHashByScanId.set(entry.scanId, entry.codeHash);
  }

  getActiveByCodeHash(codeHash: string): StoredShortShare | null {
    const entry = this.byCodeHash.get(codeHash);
    if (!entry || !entry.active) return null;
    if (Date.parse(entry.expiresAt) <= Date.now()) {
      this.byCodeHash.delete(codeHash);
      return null;
    }
    return entry;
  }

  revokeByScanId(scanId: string, revokedJti?: string | null): void {
    const codeHash = this.codeHashByScanId.get(scanId);
    if (codeHash) {
      const existing = this.byCodeHash.get(codeHash);
      if (existing) {
        this.revokedJtis.add(existing.jti);
        this.byCodeHash.delete(codeHash);
      }
      this.codeHashByScanId.delete(scanId);
    }
    if (revokedJti) {
      this.revokedJtis.add(revokedJti);
    }
  }

  isJtiRevoked(jti: string): boolean {
    return this.revokedJtis.has(jti);
  }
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
