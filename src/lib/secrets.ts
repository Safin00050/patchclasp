import fs from "fs";
import os from "os";
import path from "path";

function normalizeHexSecret(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^0x[0-9a-fA-F]{1,64}$/.test(trimmed)) {
    return "0x" + trimmed.slice(2).padStart(64, "0");
  }
  return trimmed;
}

// Only Patchclasp's own Primus credentials are read. Until they are provided the
// engine stays in Preview Mode and seals receipts with SHA256 plus HMAC.
export function primusCredentials(): {
  live: boolean;
  appId: string | null;
  appSecret: string | null;
} {
  const appId = process.env.PATCHCLASP_PRIMUS_APP_ID?.trim() || null;
  const appSecret = normalizeHexSecret(process.env.PATCHCLASP_PRIMUS_APP_SECRET);
  return {
    live: Boolean(appId && appSecret),
    appId,
    appSecret,
  };
}

export function tokenSecret(): string {
  const fromEnv = process.env.PATCHCLASP_SIGNING_SECRET?.trim();
  if (fromEnv) return fromEnv;
  try {
    const fromFile = fs
      .readFileSync(path.join(os.tmpdir(), "patchclasp-dev-signing.key"), "utf8")
      .trim();
    if (fromFile) return fromFile;
  } catch {
    // preview fallback
  }
  return "patchclaspPreviewSigningKey2026";
}
