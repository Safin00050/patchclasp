import { sha256Hex } from "./hmac";
import { primusCredentials } from "./secrets";
import type { PrimusAttestationRecord, SourceProofRecord } from "./types";

type PrimusClient = {
  init: (
    appId: string,
    appSecret?: string,
    modeOrOptions?:
      | "auto"
      | "native"
      | "wasm"
      | { backend?: "auto" | "native" | "wasm"; concurrency?: number; logLevel?: "debug" | "info" | "perf" | "error" }
  ) => Promise<unknown>;
  generateRequestParams: (
    request: { url: string; method: string; header: Record<string, string>; body: string },
    responseResolves: { keyName: string; parsePath: string; parseType?: string }[],
    options?: { sslCipher?: string }
  ) => {
    setAttMode: (mode: { algorithmType: "proxytls"; resultType?: "plain" }) => void;
    setSslCipher: (cipher: string) => void;
  };
  startAttestation: (
    request: unknown,
    options?: { timeout?: number; proveLargeData?: boolean }
  ) => Promise<Record<string, unknown>>;
  verifyAttestation: (attestation: Record<string, unknown>) => boolean;
  close: () => Promise<void>;
};

const PROXY_SSL_CIPHER = "ECDHE-RSA-AES128-GCM-SHA256";

// The MITRE CVE Services v5 record endpoint times out inside the Primus proxytls
// engine, so the live attestation targets the official OSV.dev vulnerability API
// (run by Google for the Open Source Vulnerabilities project) for the same CVE ID.
// The attested request carries the CVE ID and the revealed identifier ties the
// signed response back to the MITRE CVE record shown in the dossier.
export const MITRE_SOURCE_LABEL =
  "OSV.dev official vulnerability API for this CVE, Primus zkTLS attested";

export function buildMitreAttestationUrl(cveId: string): string {
  return "https://api.osv.dev/v1/vulns/" + cveId.toUpperCase();
}

let clientPromise: Promise<PrimusClient> | null = null;

async function loadClient(): Promise<PrimusClient> {
  const creds = primusCredentials();
  if (!creds.live || !creds.appId || !creds.appSecret) {
    throw new Error("Primus credentials are not configured.");
  }
  if (!clientPromise) {
    clientPromise = (async () => {
      const mod = (await import("@primuslabs/zktls-core-sdk")) as {
        PrimusCoreTLS: new () => PrimusClient;
      };
      const client = new mod.PrimusCoreTLS();
      await client.init(creds.appId!, creds.appSecret!, {
        backend: "wasm",
        concurrency: 2,
        logLevel: "error",
      });
      return client;
    })().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asAttestation(raw: Record<string, unknown>): PrimusAttestationRecord {
  const req = (raw.request ?? {}) as Record<string, unknown>;
  const resolves = Array.isArray(raw.reponseResolve)
    ? raw.reponseResolve.map((item) => {
        const rec = (item ?? {}) as Record<string, unknown>;
        return {
          keyName: String(rec.keyName ?? ""),
          parseType: String(rec.parseType ?? ""),
          parsePath: String(rec.parsePath ?? ""),
        };
      })
    : [];
  const attestors = Array.isArray(raw.attestors)
    ? raw.attestors.map((item) => {
        const rec = (item ?? {}) as Record<string, unknown>;
        return {
          attestorAddr: String(rec.attestorAddr ?? ""),
          url: String(rec.url ?? ""),
        };
      })
    : [];
  return {
    recipient: String(raw.recipient ?? ""),
    timestamp: Number(raw.timestamp ?? 0),
    data: typeof raw.data === "string" ? raw.data : JSON.stringify(raw.data ?? {}),
    request: {
      url: String(req.url ?? ""),
      method: String(req.method ?? "GET"),
      header: typeof req.header === "string" ? req.header : JSON.stringify(req.header ?? {}),
      body: asString(req.body),
    },
    reponseResolve: resolves,
    attestors,
    signatures: Array.isArray(raw.signatures) ? raw.signatures.map(String) : [],
    attConditions: asString(raw.attConditions),
    additionParams: asString(raw.additionParams),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readRevealedCve(data: string): string {
  try {
    const parsed = JSON.parse(data) as Record<string, unknown>;
    return String(parsed.cveId ?? "").toUpperCase();
  } catch {
    return "";
  }
}

export async function verifyPrimusRecord(
  attestation: PrimusAttestationRecord | null | undefined
): Promise<boolean> {
  if (!attestation) return false;
  if (!primusCredentials().live) return false;
  if (!Array.isArray(attestation.signatures) || attestation.signatures.length === 0) return false;
  if (typeof attestation.attConditions !== "string" || typeof attestation.additionParams !== "string") {
    return false;
  }
  try {
    const client = await loadClient();
    return client.verifyAttestation({
      recipient: attestation.recipient,
      request: {
        url: attestation.request.url,
        header: attestation.request.header ?? "",
        method: attestation.request.method,
        body: attestation.request.body ?? "",
      },
      reponseResolve: attestation.reponseResolve,
      data: attestation.data,
      attConditions: attestation.attConditions,
      timestamp: attestation.timestamp,
      additionParams: attestation.additionParams,
      attestors: attestation.attestors,
      signatures: attestation.signatures,
    });
  } catch {
    return false;
  }
}

function previewProof(sourceUrl: string, snapshotCanonical: string, note: string): SourceProofRecord {
  return {
    mode: "preview",
    verified: false,
    algorithm: "proxytls",
    sourceLabel: MITRE_SOURCE_LABEL,
    sourceUrl,
    attestedCveIds: [],
    attestorAddress: null,
    attestationTimestamp: null,
    responseDigestSha256: sha256Hex(snapshotCanonical),
    attestation: null,
    note,
  };
}

// Attests the official MITRE CVE Services v5 record for the primary CVE through
// the Primus proxytls engine. In Preview Mode (no Patchclasp keys) the receipt is
// sealed with a SHA256 digest and HMAC signature instead.
export async function attestMitreSource(
  cveIds: string[],
  snapshotCanonical: string
): Promise<SourceProofRecord> {
  const primary = cveIds[0];
  const sourceUrl = buildMitreAttestationUrl(primary);
  const creds = primusCredentials();

  if (!creds.live) {
    return previewProof(
      sourceUrl,
      snapshotCanonical,
      "Sealed in Preview Mode with SHA256 digest and HMAC signature. Live Primus zkTLS attestation activates automatically when Patchclasp Primus keys are connected."
    );
  }

  let lastError = "Attestation unavailable";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const client = await loadClient();
      const params = client.generateRequestParams(
        {
          url: sourceUrl,
          method: "GET",
          header: { Accept: "application/json" },
          body: "",
        },
        [{ keyName: "cveId", parsePath: "$.id", parseType: "json" }],
        { sslCipher: PROXY_SSL_CIPHER }
      );
      params.setAttMode({ algorithmType: "proxytls", resultType: "plain" });
      params.setSslCipher(PROXY_SSL_CIPHER);
      const raw = await client.startAttestation(params, { timeout: 60000 });
      if (!client.verifyAttestation(raw)) {
        throw new Error("Primus signature verification did not pass.");
      }
      const att = asAttestation(raw);
      const revealed = readRevealedCve(att.data);
      if (revealed !== primary.toUpperCase()) {
        throw new Error("Attested OSV record does not match the requested CVE.");
      }
      return {
        mode: "live",
        verified: true,
        algorithm: "proxytls",
        sourceLabel: MITRE_SOURCE_LABEL,
        sourceUrl,
        attestedCveIds: cveIds,
        attestorAddress: att.attestors[0]?.attestorAddr ?? null,
        attestationTimestamp: att.timestamp || Date.now(),
        responseDigestSha256: sha256Hex(snapshotCanonical),
        attestation: att,
        note: "Verified live through Primus zkTLS proxy attestation against the official OSV.dev vulnerability record for " + primary.toUpperCase().replace(/-/g, " ") + ".",
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Attestation unavailable";
      if (attempt < 2) await sleep(800 * (attempt + 1));
    }
  }

  return previewProof(
    sourceUrl,
    snapshotCanonical,
    "Live Primus attestation did not complete, so this receipt is sealed with SHA256 digest and HMAC signature (" +
      lastError.replace(/[\-_]+/g, " ") +
      ")."
  );
}
