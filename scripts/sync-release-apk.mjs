import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const apkSrc = path.join(
  rootDir,
  "apps",
  "android",
  "app",
  "build",
  "outputs",
  "apk",
  "release",
  "app-release.apk",
);
const metaSrc = path.join(
  rootDir,
  "apps",
  "android",
  "app",
  "build",
  "outputs",
  "apk",
  "release",
  "output-metadata.json",
);
const outDir = path.join(rootDir, "apps", "web", "public", "downloads");
const apkDest = path.join(outDir, "cropdoctor-ai-latest.apk");
const metaDest = path.join(outDir, "release-metadata.json");

if (!fs.existsSync(apkSrc)) {
  console.error(`ERROR: Signed release APK not found at ${apkSrc}`);
  process.exit(1);
}

let versionName = "0.9.0-rc1";
let versionCode = 1;
let applicationId = "com.cropdoctor.ai";
let minSdk = 24;

if (fs.existsSync(metaSrc)) {
  const raw = JSON.parse(fs.readFileSync(metaSrc, "utf8"));
  applicationId = raw.applicationId || applicationId;
  minSdk = raw.minSdkVersionForDexing || minSdk;
  const el = Array.isArray(raw.elements) ? raw.elements[0] : null;
  if (el) {
    versionName = el.versionName || versionName;
    versionCode = el.versionCode || versionCode;
  }
}

fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(apkSrc, apkDest);

const buf = fs.readFileSync(apkDest);
const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
const stat = fs.statSync(apkDest);

const releaseMetadata = {
  application_id: applicationId,
  version_name: versionName,
  version_code: versionCode,
  min_sdk: minSdk,
  target_sdk: 35,
  filename: "cropdoctor-ai-latest.apk",
  download_filename: `cropdoctor-ai-v${versionName}.apk`,
  download_url: "/download/cropdoctor-ai-latest.apk",
  size_bytes: stat.size,
  sha256,
  released_at: new Date().toISOString(),
};

fs.writeFileSync(metaDest, JSON.stringify(releaseMetadata, null, 2) + "\n");
console.log("Synced release APK & metadata:", JSON.stringify(releaseMetadata, null, 2));
