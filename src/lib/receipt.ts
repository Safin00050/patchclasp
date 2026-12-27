import {
  canonicalStringify,
  hmacHex,
  makeReceiptId,
  safeEqualHex,
  sha256Hex,
} from "./hmac";
import { attestMitreSource } from "./primus";
import { cleanDisplayText, formatIsoTimestamp } from "./sanitize";
import { tokenSecret } from "./secrets";
import type {
  AdvisoryDossier,
  AdvisorySubject,
  ComparisonSubject,
  PatchclaspReceiptPayload,
  SignedPatchclaspReceipt,
} from "./types";

export function buildAdvisorySubject(d: AdvisoryDossier): AdvisorySubject {
  return {
    cveId: d.cveId,
    cveDisplay: d.cveDisplay,
    title: d.title,
    assigner: d.assigner,
    datePublished: d.datePublishedDisplay,
    dateUpdated: d.dateUpdatedDisplay,
    cvssScore: d.cvss ? d.cvss.score : null,
    cvssSeverity: d.cvss ? d.cvss.severity : "Not scored",
    cvssVersion: d.cvss ? d.cvss.version : "None",
    cvssVector: d.cvss ? d.cvss.vector : "",
    weaknesses: d.weaknesses.map((w) => (w.idDisplay + " " + w.name).trim()),
    affectedSummary: d.affected.slice(0, 6).map((a) => [a.vendor, a.product].filter(Boolean).join(" ")),
    kevListed: d.kevListed,
    kevDateAdded: d.kev ? d.kev.dateAddedDisplay : null,
    kevDueDate: d.kev ? d.kev.dueDateDisplay : null,
    ransomwareUse: d.kev ? d.kev.knownRansomwareCampaignUse : "Not listed",
    requiredAction: d.kev ? d.kev.requiredAction : "Not listed in CISA KEV",
    vendorProject: d.kev ? d.kev.vendorProject : d.affected[0]?.vendor ?? "Not listed",
    product: d.kev ? d.kev.product : d.affected[0]?.product ?? "Not listed",
  };
}

function signPayload(payload: PatchclaspReceiptPayload): SignedPatchclaspReceipt {
  const digestSha256 = sha256Hex(canonicalStringify(payload));
  const signatureHmac = hmacHex(digestSha256, tokenSecret());
  return { payload, digestSha256, signatureHmac };
}

export async function sealAdvisoryReceipt(
  dossier: AdvisoryDossier,
  actorLabel?: string
): Promise<SignedPatchclaspReceipt> {
  const subject = buildAdvisorySubject(dossier);
  const snapshotCanonical = canonicalStringify(subject);
  const sourceProof = await attestMitreSource([dossier.cveId], snapshotCanonical);
  const issuedAt = new Date().toISOString();
  const payload: PatchclaspReceiptPayload = {
    id: makeReceiptId("PCA"),
    kind: "advisory",
    issuedAt,
    issuedAtDisplay: formatIsoTimestamp(issuedAt),
    issuer: "Patchclasp Vulnerability Advisory Provenance Engine",
    actorLabel: cleanDisplayText(actorLabel, "Public Security Analyst Session"),
    sourceProof,
    subject,
    snapshotHashSha256: sha256Hex(snapshotCanonical),
  };
  return signPayload(payload);
}

function urgency(s: AdvisorySubject): number {
  // Lower is more urgent.
  if (s.kevListed && s.ransomwareUse.toLowerCase() === "known") return 0;
  if (s.kevListed) return 1;
  const score = s.cvssScore ?? 0;
  if (score >= 9) return 2;
  if (score >= 7) return 3;
  return 4;
}

export async function sealComparisonReceipt(
  leftDossier: AdvisoryDossier,
  rightDossier: AdvisoryDossier,
  actorLabel?: string
): Promise<SignedPatchclaspReceipt> {
  const left = buildAdvisorySubject(leftDossier);
  const right = buildAdvisorySubject(rightDossier);
  const severityDelta =
    left.cvssScore !== null && right.cvssScore !== null
      ? Math.round(Math.abs(left.cvssScore - right.cvssScore) * 10) / 10
      : null;
  const higherSeverityCve =
    (left.cvssScore ?? -1) === (right.cvssScore ?? -1)
      ? "Equal severity"
      : (left.cvssScore ?? -1) > (right.cvssScore ?? -1)
        ? left.cveDisplay
        : right.cveDisplay;
  const lu = urgency(left);
  const ru = urgency(right);
  const moreUrgentCve = lu === ru ? "Equal urgency" : lu < ru ? left.cveDisplay : right.cveDisplay;
  const urgencyNote =
    lu === ru
      ? "Both advisories carry the same remediation urgency tier."
      : (lu < ru ? left.cveDisplay : right.cveDisplay) +
        " ranks higher for remediation urgency based on CISA KEV listing, ransomware use, and CVSS severity.";

  const subject: ComparisonSubject = {
    left,
    right,
    severityDelta,
    higherSeverityCve,
    moreUrgentCve,
    urgencyNote,
  };
  const snapshotCanonical = canonicalStringify(subject);
  const sourceProof = await attestMitreSource([left.cveId, right.cveId], snapshotCanonical);
  const issuedAt = new Date().toISOString();
  const payload: PatchclaspReceiptPayload = {
    id: makeReceiptId("PCC"),
    kind: "comparison",
    issuedAt,
    issuedAtDisplay: formatIsoTimestamp(issuedAt),
    issuer: "Patchclasp Vulnerability Advisory Provenance Engine",
    actorLabel: cleanDisplayText(actorLabel, "Public Security Analyst Session"),
    sourceProof,
    subject,
    snapshotHashSha256: sha256Hex(snapshotCanonical),
  };
  return signPayload(payload);
}

export interface VerifyResult {
  valid: boolean;
  checks: {
    structureValid: boolean;
    digestMatches: boolean;
    signatureValid: boolean;
    primusVerified: boolean;
  };
  computedDigest: string | null;
  reason: string;
}

export function verifySignedReceipt(receipt: unknown): VerifyResult {
  const fail = (reason: string, structureValid = false, computedDigest: string | null = null, digestMatches = false): VerifyResult => ({
    valid: false,
    checks: { structureValid, digestMatches, signatureValid: false, primusVerified: false },
    computedDigest,
    reason,
  });
  if (!receipt || typeof receipt !== "object") {
    return fail("Receipt object is missing or malformed.");
  }
  const r = receipt as Partial<SignedPatchclaspReceipt>;
  const structureValid = Boolean(
    r.payload &&
      typeof r.payload === "object" &&
      typeof r.payload.id === "string" &&
      typeof r.payload.issuedAt === "string" &&
      typeof r.digestSha256 === "string" &&
      typeof r.signatureHmac === "string" &&
      r.payload.subject &&
      r.payload.sourceProof
  );
  if (!structureValid || !r.payload || !r.digestSha256 || !r.signatureHmac) {
    return fail("Required cryptographic fields are missing from this receipt.");
  }
  const computedDigest = sha256Hex(canonicalStringify(r.payload));
  const digestMatches = safeEqualHex(computedDigest, r.digestSha256);
  const signatureValid = safeEqualHex(hmacHex(computedDigest, tokenSecret()), r.signatureHmac);
  const primusVerified = r.payload.sourceProof.mode === "live" && Boolean(r.payload.sourceProof.verified);
  if (!digestMatches) {
    return { valid: false, checks: { structureValid, digestMatches, signatureValid, primusVerified }, computedDigest, reason: "Tamper detected: payload content no longer matches the sealed SHA256 digest." };
  }
  if (!signatureValid) {
    return { valid: false, checks: { structureValid, digestMatches, signatureValid, primusVerified }, computedDigest, reason: "Tamper detected: HMAC signature verification failed for this receipt." };
  }
  return { valid: true, checks: { structureValid, digestMatches, signatureValid, primusVerified }, computedDigest, reason: "All cryptographic integrity checks passed." };
}
