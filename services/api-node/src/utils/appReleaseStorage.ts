import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NodeApiConfig } from "../config/env.js";
import { ValidationError } from "./errors.js";

export const MAX_APK_UPLOAD_BYTES = 150 * 1024 * 1024; // 150 MB

export interface AppReleaseMetadata {
  application_id: string;
  version_name: string;
  version_code: number;
  min_sdk: number;
  target_sdk: number;
  filename: string;
  download_filename: string;
  download_url: string;
  size_bytes: number;
  sha256: string;
  released_at: string;
  release_notes?: string | null;
  uploaded_by?: string | null;
  download_count?: number;
  available?: boolean;
}

export function resolveDownloadsDir(cfg: NodeApiConfig, createIfMissing = false): string | null {
  const candidates = [
    path.join(cfg.webDir, "public", "downloads"),
    path.resolve(process.cwd(), "apps", "web", "public", "downloads"),
    path.resolve(process.cwd(), "..", "..", "apps", "web", "public", "downloads"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "cropdoctor-ai-latest.apk"))) {
      return dir;
    }
  }
  if (createIfMissing) {
    const preferred = candidates.find((d) => fs.existsSync(path.dirname(d))) ?? candidates[0];
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  }
  return null;
}

export function readAppReleaseMetadata(
  cfg: NodeApiConfig,
  downloadCount = 0,
): AppReleaseMetadata | null {
  const dir = resolveDownloadsDir(cfg, false);
  if (!dir) return null;
  const metaPath = path.join(dir, "release-metadata.json");
  const apkPath = path.join(dir, "cropdoctor-ai-latest.apk");
  if (!fs.existsSync(apkPath)) return null;
  const stat = fs.statSync(apkPath);

  if (fs.existsSync(metaPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8")) as Partial<AppReleaseMetadata>;
      return {
        application_id: parsed.application_id || "com.cropdoctor.ai",
        version_name: parsed.version_name || "0.9.0-rc1",
        version_code: typeof parsed.version_code === "number" ? parsed.version_code : 1,
        min_sdk: typeof parsed.min_sdk === "number" ? parsed.min_sdk : 24,
        target_sdk: typeof parsed.target_sdk === "number" ? parsed.target_sdk : 35,
        filename: "cropdoctor-ai-latest.apk",
        download_filename: parsed.download_filename || "cropdoctor-ai-latest.apk",
        download_url: "/download/cropdoctor-ai-latest.apk",
        size_bytes: stat.size,
        sha256: parsed.sha256 || "",
        released_at: parsed.released_at || stat.mtime.toISOString(),
        release_notes: parsed.release_notes ?? null,
        uploaded_by: parsed.uploaded_by ?? null,
        download_count: downloadCount,
        available: true,
      };
    } catch {
      // Fallback below
    }
  }

  return {
    application_id: "com.cropdoctor.ai",
    version_name: "0.9.0-rc1",
    version_code: 1,
    min_sdk: 24,
    target_sdk: 35,
    filename: "cropdoctor-ai-latest.apk",
    download_filename: "cropdoctor-ai-latest.apk",
    download_url: "/download/cropdoctor-ai-latest.apk",
    size_bytes: stat.size,
    sha256: "",
    released_at: stat.mtime.toISOString(),
    release_notes: null,
    uploaded_by: null,
    download_count: downloadCount,
    available: true,
  };
}

export function saveUploadedApk(
  cfg: NodeApiConfig,
  input: {
    buffer: Buffer;
    originalFilename?: string;
    versionName: string;
    versionCode: number;
    releaseNotes?: string | null;
    uploadedBy?: string | null;
  },
): AppReleaseMetadata {
  const { buffer } = input;
  if (!buffer || buffer.length === 0) {
    throw new ValidationError("APK file is empty.");
  }
  if (buffer.length > MAX_APK_UPLOAD_BYTES) {
    throw new ValidationError("APK file exceeds maximum allowed size of 150 MB.");
  }

  const orig = (input.originalFilename ?? "").trim();
  if (orig && !orig.toLowerCase().endsWith(".apk")) {
    throw new ValidationError("Only .apk files are supported.");
  }

  // Android APKs are ZIP archives starting with PK\x03\x04
  if (
    buffer.length < 4 ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    throw new ValidationError("Invalid APK file: missing Android APK/ZIP signature.");
  }

  const cleanVersion = input.versionName.trim().replace(/[^a-zA-Z0-9._-]/g, "");
  if (!cleanVersion) {
    throw new ValidationError("Valid version_name is required (e.g. 0.9.1).");
  }
  if (!Number.isInteger(input.versionCode) || input.versionCode < 1) {
    throw new ValidationError("version_code must be a positive integer.");
  }

  const existing = readAppReleaseMetadata(cfg, 0);
  const dir = resolveDownloadsDir(cfg, true)!;
  const apkPath = path.join(dir, "cropdoctor-ai-latest.apk");
  const tmpApkPath = path.join(dir, `cropdoctor-ai-latest.apk.tmp-${Date.now()}`);
  const metaPath = path.join(dir, "release-metadata.json");
  const tmpMetaPath = path.join(dir, `release-metadata.json.tmp-${Date.now()}`);

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const downloadFilename = `cropdoctor-ai-v${cleanVersion}.apk`;
  const metadata: AppReleaseMetadata = {
    application_id: existing?.application_id || "com.cropdoctor.ai",
    version_name: cleanVersion,
    version_code: input.versionCode,
    min_sdk: existing?.min_sdk || 24,
    target_sdk: existing?.target_sdk || 35,
    filename: "cropdoctor-ai-latest.apk",
    download_filename: downloadFilename,
    download_url: "/download/cropdoctor-ai-latest.apk",
    size_bytes: buffer.length,
    sha256,
    released_at: new Date().toISOString(),
    release_notes: input.releaseNotes?.trim() || null,
    uploaded_by: input.uploadedBy || null,
  };

  fs.writeFileSync(tmpApkPath, buffer);
  fs.renameSync(tmpApkPath, apkPath);
  fs.writeFileSync(tmpMetaPath, `${JSON.stringify(metadata, null, 2)}\n`, "utf8");
  fs.renameSync(tmpMetaPath, metaPath);

  return {
    ...metadata,
    download_count: 0,
    available: true,
  };
}
