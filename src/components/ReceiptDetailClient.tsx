"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, BadgeCheck, ShieldAlert, Copy, Check, Lock } from "lucide-react";
import type { AdvisorySubject, ComparisonSubject, SignedPatchclaspReceipt } from "@/lib/types";

function clean(input: string | null | undefined, fallback = ""): string {
  if (!input) return fallback;
  return input.replace(/[\u2010-\u2015\u2212\-_]+/g, " ").replace(/\s+/g, " ").trim() || fallback;
}

// Older receipts may carry the placeholder "Unspecified vendor" in front of a
// product or package name. Drop that placeholder so the product reads cleanly.
function cleanAffected(input: string | null | undefined): string {
  if (!input) return "";
  return input.replace(/\bUnspecified vendor\b/gi, " ").replace(/\s+/g, " ").trim();
}

function SubjectPanel({ s, tone }: { s: AdvisorySubject; tone: "cyan" | "gold" }) {
  const rows: [string, string][] = [
    ["Title", s.title],
    ["Assigner", s.assigner],
    ["Published", s.datePublished],
    ["Last updated", s.dateUpdated],
    ["CVSS score", s.cvssScore === null ? "Not scored" : s.cvssScore.toFixed(1) + " " + s.cvssSeverity + " (CVSS " + s.cvssVersion + ")"],
    ["CVSS vector", s.cvssVector ? clean(s.cvssVector.replace(/[:\/]/g, " ")) : "Not published"],
    ["Weaknesses", s.weaknesses.length ? s.weaknesses.join(", ") : "No CWE mapping published"],
    ["Affected", s.affectedSummary.length ? s.affectedSummary.map(cleanAffected).filter(Boolean).join(", ") : "Not listed"],
    ["CISA KEV", s.kevListed ? "Listed, added " + s.kevDateAdded : "Not listed"],
    ["Remediation due", s.kevDueDate ?? "Not listed"],
    ["Ransomware use", s.ransomwareUse],
    ["Vendor and product", [cleanAffected(s.vendorProject), s.product].filter(Boolean).join(" / ")],
  ];
  return (
    <div className={"rounded-2xl border p-5 " + (tone === "cyan" ? "border-cyan-300/25 bg-cyan-500/5" : "border-amber-300/25 bg-amber-400/5")}>
      <div className="font-mono-code text-sm font-semibold text-cyan-100">{s.cveDisplay}</div>
      <h3 className="font-display mt-1 text-2xl font-bold text-slate-50">{s.title}</h3>
      <dl className="mt-4 grid gap-2 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="ocean-inset rounded-xl px-3 py-2">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">{k}</dt>
            <dd className="mt-0.5 break-words text-sm text-slate-100">{clean(v)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ReceiptDetailClient({
  receipt,
  verification,
  id,
}: {
  receipt: SignedPatchclaspReceipt | null;
  verification: { valid: boolean; reason: string; checks: { structureValid: boolean; digestMatches: boolean; signatureValid: boolean; primusVerified: boolean } } | null;
  id: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // ignore
    }
  };

  if (!receipt || !verification) {
    return (
      <div className="ocean-glass rounded-3xl p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-300" />
        <h1 className="font-display mt-4 text-3xl font-bold text-slate-50">Receipt not found</h1>
        <p className="mt-2 text-slate-300">No sealed receipt matches {id || "this link"}. Seal a new advisory from the workbench.</p>
        <Link href="/" className="btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"><ArrowLeft className="h-4 w-4" /> Back to workbench</Link>
      </div>
    );
  }

  const p = receipt.payload;
  const comparison = p.kind === "comparison" ? (p.subject as ComparisonSubject) : null;
  const single = p.kind === "advisory" ? (p.subject as AdvisorySubject) : null;

  return (
    <div>
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-sky-200 hover:text-amber-200">
        <ArrowLeft className="h-4 w-4" /> Back to workbench
      </Link>
      <div className="ocean-glass fade-up mt-6 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {p.sourceProof.mode === "live" ? (
                <span className="rounded-full border border-cyan-300/40 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-100">Live on Primus</span>
              ) : (
                <span className="rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">Preview Mode</span>
              )}
              <span className="rounded-full border border-sky-300/25 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-100">{p.kind === "advisory" ? "Advisory receipt" : "Comparison receipt"}</span>
            </div>
            <h1 className="font-display mt-3 text-4xl font-extrabold text-slate-50 sm:text-5xl">
              <span className="kinetic-word" style={{ animationDelay: "0.1s" }}>Proof</span>{" "}
              <span className="kinetic-word shimmer-text" style={{ animationDelay: "0.2s" }}>receipt</span>{" "}
              <span className="kinetic-word font-mono-code text-3xl sm:text-4xl" style={{ animationDelay: "0.3s" }}>{p.id}</span>
            </h1>
            <p className="mt-3 text-slate-300">Issued {p.issuedAtDisplay} by {p.issuer} for {clean(p.actorLabel)}.</p>
          </div>
          <div className={"flex items-center gap-3 rounded-2xl border px-4 py-3 " + (verification.valid ? "border-cyan-300/40 bg-cyan-400/10" : "border-amber-300/50 bg-amber-400/10")}>
            {verification.valid ? <BadgeCheck className="h-8 w-8 text-cyan-300" /> : <ShieldAlert className="h-8 w-8 text-amber-300" />}
            <div>
              <div className="font-display text-lg font-bold text-slate-50">{verification.valid ? "Integrity verified" : "Integrity failed"}</div>
              <div className="text-xs text-slate-300">{clean(verification.reason)}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            ["Structure", verification.checks.structureValid],
            ["SHA256 digest", verification.checks.digestMatches],
            ["HMAC signature", verification.checks.signatureValid],
          ].map(([k, v]) => (
            <div key={String(k)} className="ocean-inset flex items-center justify-between rounded-xl px-4 py-3">
              <span className="text-sm text-slate-300">{String(k)}</span>
              <span className={"text-sm font-semibold " + (v ? "text-cyan-200" : "text-amber-200")}>{v ? "Passed" : "Not passed"}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="ocean-inset rounded-xl px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">SHA256 digest</div>
            <div className="font-mono-code mt-1 break-all text-xs text-cyan-100">{receipt.digestSha256}</div>
          </div>
          <div className="ocean-inset rounded-xl px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">HMAC signature</div>
            <div className="font-mono-code mt-1 break-all text-xs text-cyan-100">{receipt.signatureHmac}</div>
          </div>
          <div className="ocean-inset rounded-xl px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Snapshot hash</div>
            <div className="font-mono-code mt-1 break-all text-xs text-cyan-100">{p.snapshotHashSha256}</div>
          </div>
          <div className="ocean-inset rounded-xl px-4 py-3">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-slate-400"><Lock className="h-3.5 w-3.5" /> Primus zkTLS source proof</div>
            <div className="mt-1 text-sm text-slate-100">{clean(p.sourceProof.sourceLabel)}</div>
            <div className="mt-1 text-xs text-slate-300">{clean(p.sourceProof.note)}</div>
            {p.sourceProof.attestorAddress && <div className="font-mono-code mt-1 break-all text-xs text-amber-200">Attestor {p.sourceProof.attestorAddress}</div>}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => copy("json", JSON.stringify(receipt, null, 2))} className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/25 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-100">
            {copied === "json" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied === "json" ? "Copied" : "Copy receipt JSON"}
          </button>
          <button
            type="button"
            onClick={() => copy("cite", "Patchclasp receipt " + p.id + " issued " + p.issuedAtDisplay + ". SHA256 " + receipt.digestSha256 + ".")}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100"
          >
            {copied === "cite" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied === "cite" ? "Copied" : "Copy citation"}
          </button>
        </div>
      </div>

      <div className="mt-6">
        {single && <SubjectPanel s={single} tone="cyan" />}
        {comparison && (
          <div>
            <div className="grid gap-4 lg:grid-cols-2">
              <SubjectPanel s={comparison.left} tone="cyan" />
              <SubjectPanel s={comparison.right} tone="gold" />
            </div>
            <div className="ocean-glass mt-4 grid gap-3 rounded-2xl p-5 sm:grid-cols-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Severity delta</div>
                <div className="font-display text-2xl font-extrabold text-amber-300">{comparison.severityDelta === null ? "NA" : comparison.severityDelta.toFixed(1)}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Higher severity</div>
                <div className="text-base font-semibold text-slate-100">{comparison.higherSeverityCve}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Remediation urgency</div>
                <div className="text-sm font-semibold text-slate-100">{clean(comparison.urgencyNote)}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
