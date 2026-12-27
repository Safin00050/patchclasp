"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Search, ShieldAlert, ShieldCheck, Flame, ArrowRight, Copy, Check, ExternalLink,
  FileSearch, GitCompareArrows, Radio, ScanSearch, Lock, Fingerprint, BadgeCheck, Loader2,
} from "lucide-react";
import type {
  AdvisoryDossier, AdvisorySubject, ComparisonSubject, KevEntry, LedgerEntry,
  SignedPatchclaspReceipt, VendorSummary,
} from "@/lib/types";

function clean(input: string | null | undefined, fallback = ""): string {
  if (!input) return fallback;
  return input.replace(/[\u2010-\u2015\u2212\-_]+/g, " ").replace(/\s+/g, " ").trim() || fallback;
}

function useCountUp(target: number, duration = 1600) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!target) { setValue(0); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function KineticHeadline({ lines }: { lines: { text: string; shimmer?: boolean }[] }) {
  let idx = 0;
  return (
    <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.02] text-slate-50 sm:text-6xl lg:text-[4.6rem]" style={{ perspective: "800px" }}>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.text.split(" ").map((word) => {
            const delay = 0.12 + idx * 0.09;
            idx += 1;
            return (
              <span key={word + idx} className={"kinetic-word mr-[0.24em] " + (line.shimmer ? "shimmer-text" : "")} style={{ animationDelay: delay + "s" }}>
                {word}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

function CopyButton({ getText, label }: { getText: () => string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(getText());
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } catch {
          // clipboard unavailable
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/25 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-400/20"
    >
      {done ? <Check className="h-3.5 w-3.5 text-amber-300" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? "Copied" : label}
    </button>
  );
}

function severityColor(sev: string | undefined) {
  const s = (sev ?? "").toLowerCase();
  if (s === "critical") return "#F59E0B";
  if (s === "high") return "#FB923C";
  if (s === "medium") return "#38BDF8";
  if (s === "low") return "#06B6D4";
  return "#94A3B8";
}

function SeverityGauge({ score, severity, version }: { score: number | null; severity: string; version: string }) {
  const radius = 52;
  const circ = 2 * Math.PI * radius;
  const pct = score === null ? 0 : Math.max(0, Math.min(10, score)) / 10;
  const color = severityColor(severity);
  return (
    <div className="relative flex h-[136px] w-[136px] shrink-0 items-center justify-center">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(56,189,248,0.14)" strokeWidth="10" />
        <circle
          cx="64" cy="64" r={radius} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={circ}
          className="ring-anim"
          style={{ ["--ring-full" as string]: String(circ), ["--ring-to" as string]: String(circ * (1 - pct)), strokeDashoffset: circ }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-extrabold text-slate-50">{score === null ? "NA" : score.toFixed(1)}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color }}>{clean(severity, "Not scored")}</span>
        <span className="text-[10px] text-slate-400">CVSS {version}</span>
      </div>
    </div>
  );
}

function KevBadges({ d }: { d: AdvisoryDossier }) {
  if (!d.kev) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/25 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-100">
        <ShieldCheck className="h-3.5 w-3.5" /> Not listed in CISA KEV
      </span>
    );
  }
  return (
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-200">
        <ShieldAlert className="h-3.5 w-3.5" /> Exploited in the wild
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/25 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-100">
        Remediation due {d.kev.dueDateDisplay}
      </span>
      <span className={"inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold " + (d.kev.ransomwareLinked ? "border-amber-300/50 bg-amber-500/20 text-amber-100" : "border-sky-300/25 bg-sky-400/10 text-sky-100")}>
        <Flame className="h-3.5 w-3.5" /> Ransomware use {d.kev.knownRansomwareCampaignUse}
      </span>
    </>
  );
}

function ReceiptCard({ receipt, label }: { receipt: SignedPatchclaspReceipt; label: string }) {
  return (
    <div className="ocean-glass ocean-glass-gold fade-up mt-5 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-5 w-5 text-amber-300" />
          <span className="font-display text-lg font-bold text-slate-50">{label}</span>
          {receipt.payload.sourceProof.mode === "live" ? (
            <span className="rounded-full border border-cyan-300/40 bg-cyan-400/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-100">Live on Primus</span>
          ) : (
            <span className="rounded-full border border-amber-300/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">Preview Mode</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton label="Copy receipt JSON" getText={() => JSON.stringify(receipt, null, 2)} />
          <Link href={"/r/" + receipt.payload.id} className="btn-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs">
            Open proof page <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Receipt ID", receipt.payload.id],
          ["Issued", receipt.payload.issuedAtDisplay],
          ["SHA256 digest", receipt.digestSha256.slice(0, 24).toUpperCase()],
          ["HMAC signature", receipt.signatureHmac.slice(0, 24).toUpperCase()],
        ].map(([k, v]) => (
          <div key={k} className="ocean-inset rounded-xl px-3 py-2">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">{k}</dt>
            <dd className="font-mono-code mt-1 break-all text-xs text-cyan-100">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-slate-300">{clean(receipt.payload.sourceProof.note)}</p>
    </div>
  );
}

type Status = {
  kevCount: number;
  ransomwareCount: number;
  mitreOk: boolean;
  kevOk: boolean;
  receiptCount: number;
  mode?: "live" | "preview";
  catalogVersion: string;
  dateReleased: string;
};

const QUICK = ["CVE 2024 3094", "CVE 2021 44228", "CVE 2023 20198", "CVE 2024 3400", "CVE 2024 21762"];

const MODULES = [
  { id: "dossier", num: "01", title: "Advisory Dossier", icon: FileSearch },
  { id: "compare", num: "02", title: "Compare Two Advisories", icon: GitCompareArrows },
  { id: "kevfeed", num: "03", title: "Live KEV Threat Feed", icon: Radio },
  { id: "audit", num: "04", title: "Audit and Citations", icon: ScanSearch },
] as const;

type ModuleId = (typeof MODULES)[number]["id"];

export function PatchclaspWorkbench() {
  const [status, setStatus] = useState<Status | null>(null);
  const [vendors, setVendors] = useState<VendorSummary[]>([]);
  const [activeVendor, setActiveVendor] = useState<string | null>(null);
  const [moduleId, setModule] = useState<ModuleId>("dossier");

  const [query, setQuery] = useState("CVE 2024 3094");
  const [dossier, setDossier] = useState<AdvisoryDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState<string | null>(null);
  const [advisoryReceipt, setAdvisoryReceipt] = useState<SignedPatchclaspReceipt | null>(null);
  const [sealing, setSealing] = useState(false);

  const [leftQ, setLeftQ] = useState("CVE 2024 3094");
  const [rightQ, setRightQ] = useState("CVE 2021 44228");
  const [compare, setCompare] = useState<{ left: AdvisoryDossier; right: AdvisoryDossier } | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareReceipt, setCompareReceipt] = useState<SignedPatchclaspReceipt | null>(null);
  const [compareSealing, setCompareSealing] = useState(false);

  const [kevQ, setKevQ] = useState("");
  const [kevRansom, setKevRansom] = useState(false);
  const [kevSort, setKevSort] = useState("newest");
  const [kevRows, setKevRows] = useState<KevEntry[]>([]);
  const [kevTotal, setKevTotal] = useState(0);
  const [kevLimit, setKevLimit] = useState(20);
  const [kevLoading, setKevLoading] = useState(false);

  const [paste, setPaste] = useState("");
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; reason: string; checks: Record<string, boolean> } | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);

  const workbenchRef = useRef<HTMLDivElement | null>(null);

  const refreshLedger = useCallback(async () => {
    try {
      const res = await fetch("/api/ledger", { cache: "no-store" });
      const json = await res.json();
      setLedger(json.entries ?? []);
    } catch {
      // ignore
    }
  }, []);

  const loadDossier = useCallback(async (q: string) => {
    setDossierLoading(true);
    setDossierError(null);
    setAdvisoryReceipt(null);
    try {
      const res = await fetch("/api/advisory?q=" + encodeURIComponent(q), { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.dossier) throw new Error(json.error || "Unable to load advisory.");
      setDossier(json.dossier);
    } catch (err) {
      setDossierError(clean(err instanceof Error ? err.message : "Unable to load advisory."));
    } finally {
      setDossierLoading(false);
    }
  }, []);

  const runCompare = useCallback(async (l: string, r: string) => {
    setCompareLoading(true);
    setCompareError(null);
    setCompareReceipt(null);
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ left: l, right: r, seal: false }),
      });
      const json = await res.json();
      if (!res.ok || !json.left) throw new Error(json.error || "Unable to compare advisories.");
      setCompare({ left: json.left, right: json.right });
    } catch (err) {
      setCompareError(clean(err instanceof Error ? err.message : "Unable to compare advisories."));
    } finally {
      setCompareLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/status", { cache: "no-store" }).then((r) => r.json()).then(setStatus).catch(() => undefined);
    fetch("/api/vendors", { cache: "no-store" }).then((r) => r.json()).then((j) => setVendors(j.vendors ?? [])).catch(() => undefined);
    loadDossier("CVE 2024 3094");
    runCompare("CVE 2024 3094", "CVE 2021 44228");
    refreshLedger();
  }, [loadDossier, runCompare, refreshLedger]);

  useEffect(() => {
    let cancelled = false;
    setKevLoading(true);
    const t = setTimeout(() => {
      const params = new URLSearchParams({ q: kevQ, sort: kevSort, limit: String(kevLimit) });
      if (kevRansom) params.set("ransomware", "1");
      fetch("/api/kev?" + params.toString(), { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => {
          if (cancelled) return;
          setKevRows(j.rows ?? []);
          setKevTotal(j.total ?? 0);
        })
        .catch(() => undefined)
        .finally(() => !cancelled && setKevLoading(false));
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [kevQ, kevRansom, kevSort, kevLimit]);

  const scrollToWorkbench = () => {
    workbenchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const inspect = (cveDisplay: string) => {
    setQuery(cveDisplay);
    setModule("dossier");
    loadDossier(cveDisplay);
    scrollToWorkbench();
  };

  const pickVendor = (v: VendorSummary) => {
    setActiveVendor(v.slug);
    setQuery(v.flagshipDisplay);
    setModule("dossier");
    loadDossier(v.flagshipCve);
    scrollToWorkbench();
  };

  const sealAdvisory = async () => {
    if (!dossier) return;
    setSealing(true);
    try {
      const res = await fetch("/api/attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cveId: dossier.cveId }),
      });
      const json = await res.json();
      if (json.receipt) {
        setAdvisoryReceipt(json.receipt);
        refreshLedger();
        fetch("/api/status", { cache: "no-store" }).then((r) => r.json()).then(setStatus).catch(() => undefined);
      }
    } finally {
      setSealing(false);
    }
  };

  const sealComparison = async () => {
    if (!compare) return;
    setCompareSealing(true);
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ left: compare.left.cveId, right: compare.right.cveId, seal: true }),
      });
      const json = await res.json();
      if (json.receipt) {
        setCompareReceipt(json.receipt);
        refreshLedger();
      }
    } finally {
      setCompareSealing(false);
    }
  };

  const runVerify = async (text: string) => {
    try {
      const parsed = JSON.parse(text);
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receipt: parsed }),
      });
      setVerifyResult(await res.json());
    } catch {
      setVerifyResult({ valid: false, reason: "The pasted text is not valid receipt JSON.", checks: {} });
    }
  };

  const kevCount = useCountUp(status?.kevCount ?? 0);
  const ransomCount = useCountUp(status?.ransomwareCount ?? 0);
  const receiptCount = useCountUp(status?.receiptCount ?? 0);

  const compareDelta = useMemo(() => {
    if (!compare) return null;
    const l = compare.left.cvss?.score ?? null;
    const r = compare.right.cvss?.score ?? null;
    if (l === null || r === null) return null;
    return Math.round(Math.abs(l - r) * 10) / 10;
  }, [compare]);

  return (
    <>
      {/* HERO */}
      <section className="relative mx-auto w-full max-w-[1400px] px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:px-10 lg:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div className="fade-up mb-6 inline-flex items-center gap-2 rounded-full border border-sky-300/25 bg-[#071329]/70 px-3.5 py-1.5 text-xs font-semibold text-sky-100 sm:text-sm" style={{ animationDelay: "0.05s" }}>
              <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.9)]" />
              MITRE CVE Services v5 and U.S. CISA KEV, sealed with Primus zkTLS
            </div>
            <KineticHeadline lines={[{ text: "Every exploited flaw," }, { text: "sealed as proof", shimmer: true }, { text: "you can verify." }]} />
            <p className="fade-up mt-6 max-w-2xl text-lg leading-relaxed text-slate-200 sm:text-xl" style={{ animationDelay: "0.9s" }}>
              Patchclasp pulls live vulnerability records from MITRE and the CISA Known Exploited Vulnerabilities catalog.
              <br className="hidden sm:block" /> Each advisory snapshot is sealed into a tamper evident receipt that anyone can audit independently.
            </p>

            <form
              className="fade-up ocean-glass mt-8 flex flex-col gap-2 rounded-2xl p-2 sm:flex-row sm:items-center"
              style={{ animationDelay: "1.05s" }}
              onSubmit={(e) => { e.preventDefault(); setModule("dossier"); loadDossier(query); scrollToWorkbench(); }}
            >
              <div className="flex flex-1 items-center gap-2 px-3">
                <Search className="h-5 w-5 shrink-0 text-cyan-300" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a CVE or vendor, for example CVE 2024 3094"
                  aria-label="Search a CVE or vendor"
                  className="w-full bg-transparent py-3 text-base text-slate-50 placeholder:text-slate-400 sm:text-lg"
                />
              </div>
              <button type="submit" className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-base">
                Open Dossier <ArrowRight className="h-4 w-4" />
              </button>
            </form>
            <div className="fade-up mt-4 flex flex-wrap items-center gap-2" style={{ animationDelay: "1.2s" }}>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Flagship advisories</span>
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => { setQuery(q); inspect(q); }}
                  className="rounded-full border border-sky-300/20 bg-[#071329]/70 px-3 py-1 font-mono-code text-xs text-sky-100 transition hover:border-amber-300/50 hover:text-amber-200"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Hero telemetry panel */}
          <div className="fade-up ocean-glass scanline relative overflow-hidden rounded-3xl p-5 sm:p-6" style={{ animationDelay: "0.6s" }}>
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-bold text-slate-50">Live Telemetry</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                <span className={"pulse-dot h-1.5 w-1.5 rounded-full " + (status?.mode === "live" ? "bg-cyan-300" : "bg-amber-400")} /> {status?.mode === "live" ? "Live on Primus" : "Preview Mode"}
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="ocean-inset rounded-2xl p-4">
                <div className="text-xs text-slate-400">CISA KEV catalog</div>
                <div className="font-display mt-1 text-4xl font-extrabold text-cyan-200">{kevCount.toLocaleString("en-US")}</div>
                <div className="mt-1 text-[11px] text-slate-400">{status?.kevOk === false ? "Feed reconnecting" : "Known exploited entries"}</div>
              </div>
              <div className="ocean-inset rounded-2xl p-4">
                <div className="text-xs text-slate-400">Ransomware linked</div>
                <div className="font-display mt-1 text-4xl font-extrabold text-amber-300">{ransomCount.toLocaleString("en-US")}</div>
                <div className="mt-1 text-[11px] text-slate-400">Flagged campaign use</div>
              </div>
              <div className="ocean-inset rounded-2xl p-4">
                <div className="text-xs text-slate-400">MITRE CVE v5 feed</div>
                <div className="mt-2 flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full " + (status?.mitreOk === false ? "bg-amber-400" : "bg-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.9)]")} />
                  <span className="font-display text-xl font-bold text-slate-50">{status ? (status.mitreOk ? "Online" : "Retrying") : "Checking"}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Official CVE Services API</div>
              </div>
              <div className="ocean-inset rounded-2xl p-4">
                <div className="text-xs text-slate-400">Primus zkTLS engine</div>
                <div className="mt-2 flex items-center gap-2">
                  <Lock className="h-4 w-4 text-amber-300" />
                  <span className="font-display text-xl font-bold text-slate-50">proxytls ready</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Activates with Patchclasp keys</div>
              </div>
            </div>
            <div className="ocean-inset mt-3 flex items-center justify-between rounded-2xl px-4 py-3">
              <div>
                <div className="text-xs text-slate-400">Verified receipts in ledger</div>
                <div className="font-display text-2xl font-extrabold text-slate-50">{receiptCount}</div>
              </div>
              <Fingerprint className="h-8 w-8 text-cyan-300/80" />
            </div>
            {dossier && (
              <div className="mt-3 rounded-2xl border border-sky-300/15 bg-gradient-to-r from-cyan-500/10 to-amber-400/10 px-4 py-3">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Now inspecting</div>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono-code text-sm font-semibold text-cyan-200">{dossier.cveDisplay}</span>
                  <span className="text-sm text-slate-200">{dossier.title}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* VENDORS */}
      <section id="vendors" className="mx-auto w-full max-w-[1400px] px-4 pb-16 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-slate-50 sm:text-4xl">Vendor Directory</h2>
            <p className="mt-2 max-w-2xl text-base text-slate-300">Live CISA KEV advisory counts for eight widely deployed vendors. Select any vendor to load its newest exploited advisory.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {vendors.map((v, i) => (
            <button
              key={v.slug}
              type="button"
              onClick={() => pickVendor(v)}
              className={"vendor-card ocean-glass fade-up flex flex-col items-center rounded-2xl px-3 py-5 text-center " + (activeVendor === v.slug ? "border-amber-300/60" : "")}
              style={{ animationDelay: 0.1 * i + "s" }}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-300/15 bg-[#040C1C]/70 p-2.5">
                <img src={v.logo} alt={v.name + " logo"} width={40} height={40} className="max-h-9 max-w-9 object-contain" />
              </span>
              <span className="mt-3 text-sm font-semibold text-slate-100">{v.name}</span>
              <span className="font-display mt-2 text-3xl font-extrabold text-cyan-200">{v.kevCount}</span>
              <span className="text-[11px] text-slate-400">CISA KEV entries</span>
              <span className="mt-2 font-mono-code text-[11px] text-amber-200">{v.flagshipDisplay}</span>
            </button>
          ))}
          {vendors.length === 0 && Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="ocean-glass h-[190px] animate-pulse rounded-2xl" />
          ))}
        </div>
      </section>

      {/* WORKBENCH */}
      <section id="workbench" ref={workbenchRef} className="mx-auto w-full max-w-[1400px] scroll-mt-24 px-4 pb-20 sm:px-6 lg:px-10">
        <div className="mb-6">
          <h2 className="font-display text-3xl font-extrabold text-slate-50 sm:text-5xl">Provenance Workbench</h2>
          <p className="mt-2 max-w-3xl text-base text-slate-300 sm:text-lg">Four modules for inspecting, comparing, tracking, and auditing vulnerability advisories with cryptographic receipts.</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
          <div className="ocean-glass flex gap-2 overflow-x-auto rounded-2xl p-2 lg:sticky lg:top-24 lg:flex-col lg:self-start lg:p-3">
            {MODULES.map((m) => {
              const Icon = m.icon;
              const active = moduleId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModule(m.id)}
                  className={"flex min-w-[200px] items-center gap-3 rounded-xl px-3 py-3 text-left transition lg:min-w-0 " + (active ? "bg-gradient-to-r from-cyan-500/25 to-amber-400/10 text-slate-50 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.35)]" : "text-slate-300 hover:bg-sky-400/10")}
                >
                  <span className={"font-mono-code text-xs " + (active ? "text-amber-300" : "text-slate-500")}>{m.num}</span>
                  <Icon className={"h-5 w-5 " + (active ? "text-cyan-300" : "text-slate-400")} />
                  <span className="text-sm font-semibold">{m.title}</span>
                </button>
              );
            })}
          </div>

          <div className="min-w-0">
            {moduleId === "dossier" && (
              <div className="ocean-glass rounded-3xl p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono-code text-sm text-amber-300">01</span>
                    <h3 className="font-display text-2xl font-bold text-slate-50 sm:text-3xl">Advisory Dossier</h3>
                  </div>
                  <form className="flex w-full gap-2 sm:w-auto" onSubmit={(e) => { e.preventDefault(); loadDossier(query); }}>
                    <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="CVE identifier" className="ocean-inset w-full rounded-xl px-3 py-2 text-sm text-slate-50 sm:w-56" />
                    <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-sm">Load</button>
                  </form>
                </div>

                {dossierLoading && (
                  <div className="mt-8 flex items-center gap-2 text-slate-300"><Loader2 className="h-5 w-5 animate-spin text-cyan-300" /> Loading live MITRE record</div>
                )}
                {dossierError && !dossierLoading && <p className="mt-6 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">{dossierError}</p>}

                {dossier && !dossierLoading && (
                  <div className="fade-up mt-6" key={dossier.cveId}>
                    <div className="flex flex-col gap-6 md:flex-row md:items-start">
                      <SeverityGauge score={dossier.cvss?.score ?? null} severity={dossier.cvss?.severity ?? "Not scored"} version={dossier.cvss?.version ?? "NA"} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-code rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-1 text-sm font-semibold text-cyan-100">{dossier.cveDisplay}</span>
                          <span className="rounded-lg border border-sky-300/20 px-2.5 py-1 text-xs text-slate-300">Assigned by {dossier.assigner}</span>
                          <span className="rounded-lg border border-sky-300/20 px-2.5 py-1 text-xs text-slate-300">{dossier.state}</span>
                        </div>
                        <h4 className="font-display mt-3 text-2xl font-bold leading-tight text-slate-50 sm:text-3xl">{dossier.title}</h4>
                        <div className="mt-3 flex flex-wrap gap-2"><KevBadges d={dossier} /></div>
                        <p className="mt-4 text-[15px] leading-relaxed text-slate-300">{dossier.description}</p>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        ["Published", dossier.datePublishedDisplay],
                        ["Last updated", dossier.dateUpdatedDisplay],
                        ["KEV date added", dossier.kev ? dossier.kev.dateAddedDisplay : "Not listed"],
                        ["KEV due date", dossier.kev ? dossier.kev.dueDateDisplay : "Not listed"],
                      ].map(([k, v]) => (
                        <div key={k} className="ocean-inset rounded-xl px-4 py-3">
                          <div className="text-[11px] uppercase tracking-wider text-slate-400">{k}</div>
                          <div className="mt-1 text-base font-semibold text-slate-100">{v}</div>
                        </div>
                      ))}
                    </div>

                    {dossier.cvss && dossier.cvss.breakdown.length > 0 && (
                      <div className="mt-6">
                        <h5 className="font-display text-lg font-bold text-slate-100">CVSS vector breakdown</h5>
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {dossier.cvss.breakdown.map((b) => (
                            <div key={b.label} className="ocean-inset rounded-xl px-3 py-2">
                              <div className="text-[11px] text-slate-400">{b.label}</div>
                              <div className="text-sm font-semibold text-cyan-100">{b.value}</div>
                            </div>
                          ))}
                        </div>
                        <p className="font-mono-code mt-2 break-all text-xs text-slate-400">{dossier.cvss.vectorDisplay}</p>
                      </div>
                    )}

                    <div className="mt-6 grid gap-5 lg:grid-cols-2">
                      <div>
                        <h5 className="font-display text-lg font-bold text-slate-100">Weakness classification</h5>
                        <ul className="mt-3 space-y-2">
                          {dossier.weaknesses.length === 0 && <li className="text-sm text-slate-400">No CWE mapping published</li>}
                          {dossier.weaknesses.map((w) => (
                            <li key={w.idDisplay + w.name} className="ocean-inset flex items-center gap-3 rounded-xl px-3 py-2">
                              <span className="font-mono-code text-xs font-semibold text-amber-200">{w.idDisplay}</span>
                              <span className="text-sm text-slate-200">{w.name}</span>
                            </li>
                          ))}
                        </ul>
                        {dossier.kev && (
                          <div className="mt-4 rounded-xl border border-amber-300/25 bg-amber-400/5 px-4 py-3">
                            <div className="text-[11px] uppercase tracking-wider text-amber-200">CISA required action</div>
                            <p className="mt-1 text-sm leading-relaxed text-slate-200">{dossier.kev.requiredAction}</p>
                          </div>
                        )}
                      </div>
                      <div>
                        <h5 className="font-display text-lg font-bold text-slate-100">Affected products and versions</h5>
                        <ul className="mt-3 space-y-2">
                          {dossier.affected.length === 0 && <li className="text-sm text-slate-400">No affected product list published</li>}
                          {dossier.affected.slice(0, 6).map((a) => (
                            <li key={a.vendor + a.product} className="ocean-inset rounded-xl px-3 py-2">
                              <div className="text-sm font-semibold text-slate-100">{a.vendor ? <>{a.vendor} <span className="text-slate-400">/</span> </> : null}{a.product}</div>
                              {a.versions.length > 0 && <div className="mt-1 text-xs text-slate-400">Affected: {a.versions.join(", ")}</div>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {dossier.references.length > 0 && (
                      <div className="mt-6">
                        <h5 className="font-display text-lg font-bold text-slate-100">Official references</h5>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {dossier.references.map((r) => (
                            <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sky-300/20 bg-sky-400/5 px-3 py-1.5 text-xs text-sky-100 transition hover:border-cyan-300/50">
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{clean(r.label)}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <button type="button" onClick={sealAdvisory} disabled={sealing} className="btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-3 text-base">
                        {sealing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Seal Advisory Receipt
                      </button>
                      <button type="button" onClick={() => { setLeftQ(dossier.cveDisplay); setModule("compare"); }} className="inline-flex items-center gap-2 rounded-xl border border-sky-300/25 bg-sky-400/10 px-5 py-3 text-base font-semibold text-sky-100 hover:bg-sky-400/20">
                        <GitCompareArrows className="h-4 w-4" /> Compare with another
                      </button>
                    </div>
                    {advisoryReceipt && <ReceiptCard receipt={advisoryReceipt} label="Advisory receipt sealed" />}
                  </div>
                )}
              </div>
            )}

            {moduleId === "compare" && (
              <div className="ocean-glass rounded-3xl p-5 sm:p-7">
                <div className="flex items-center gap-3">
                  <span className="font-mono-code text-sm text-amber-300">02</span>
                  <h3 className="font-display text-2xl font-bold text-slate-50 sm:text-3xl">Compare Two Advisories</h3>
                </div>
                <form className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-center" onSubmit={(e) => { e.preventDefault(); runCompare(leftQ, rightQ); }}>
                  <input value={leftQ} onChange={(e) => setLeftQ(e.target.value)} aria-label="First CVE" className="ocean-inset rounded-xl px-3 py-2.5 text-sm text-slate-50" />
                  <span className="hidden text-center font-display text-lg font-bold text-amber-300 sm:block">vs</span>
                  <input value={rightQ} onChange={(e) => setRightQ(e.target.value)} aria-label="Second CVE" className="ocean-inset rounded-xl px-3 py-2.5 text-sm text-slate-50" />
                  <button type="submit" className="btn-primary rounded-xl px-5 py-2.5 text-sm">Compare</button>
                </form>
                {compareLoading && <div className="mt-6 flex items-center gap-2 text-slate-300"><Loader2 className="h-5 w-5 animate-spin text-cyan-300" /> Loading both live records</div>}
                {compareError && !compareLoading && <p className="mt-6 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">{compareError}</p>}
                {compare && !compareLoading && (
                  <div className="fade-up mt-6">
                    <div className="grid gap-4 md:grid-cols-2">
                      {[compare.left, compare.right].map((d, i) => (
                        <div key={d.cveId + i} className={"rounded-2xl border p-5 " + (i === 0 ? "border-cyan-300/25 bg-cyan-500/5" : "border-amber-300/25 bg-amber-400/5")}>
                          <div className="flex items-start gap-4">
                            <SeverityGauge score={d.cvss?.score ?? null} severity={d.cvss?.severity ?? "Not scored"} version={d.cvss?.version ?? "NA"} />
                            <div className="min-w-0">
                              <span className="font-mono-code text-sm font-semibold text-cyan-100">{d.cveDisplay}</span>
                              <h4 className="font-display mt-1 text-xl font-bold leading-snug text-slate-50">{d.title}</h4>
                            </div>
                          </div>
                          <div className="mt-4 flex flex-wrap gap-2"><KevBadges d={d} /></div>
                          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                            {[
                              ["Published", d.datePublishedDisplay],
                              ["Assigner", d.assigner],
                              ["KEV added", d.kev ? d.kev.dateAddedDisplay : "Not listed"],
                              ["Patch timeline", d.kev ? "Due " + d.kev.dueDateDisplay : "No federal due date"],
                              ["Vendor", d.kev ? d.kev.vendorProject : d.affected[0]?.vendor || "Not listed"],
                              ["Product", d.kev ? d.kev.product : d.affected[0]?.product ?? "Not listed"],
                            ].map(([k, v]) => (
                              <div key={k} className="ocean-inset rounded-lg px-3 py-2">
                                <dt className="text-[11px] text-slate-400">{k}</dt>
                                <dd className="font-semibold text-slate-100">{v}</dd>
                              </div>
                            ))}
                          </dl>
                          <button type="button" onClick={() => inspect(d.cveDisplay)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-200 hover:text-amber-200">
                            Inspect Dossier <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <div className="ocean-inset rounded-xl px-4 py-3">
                        <div className="text-[11px] uppercase tracking-wider text-slate-400">Severity delta</div>
                        <div className="font-display text-2xl font-extrabold text-amber-300">{compareDelta === null ? "NA" : compareDelta.toFixed(1)}</div>
                      </div>
                      <div className="ocean-inset rounded-xl px-4 py-3">
                        <div className="text-[11px] uppercase tracking-wider text-slate-400">KEV status</div>
                        <div className="text-sm font-semibold text-slate-100">{compare.left.cveDisplay}: {compare.left.kevListed ? "Listed" : "Not listed"}</div>
                        <div className="text-sm font-semibold text-slate-100">{compare.right.cveDisplay}: {compare.right.kevListed ? "Listed" : "Not listed"}</div>
                      </div>
                      <div className="ocean-inset rounded-xl px-4 py-3">
                        <div className="text-[11px] uppercase tracking-wider text-slate-400">Remediation urgency</div>
                        <div className="text-sm font-semibold text-slate-100">
                          {(() => {
                            const rank = (d: AdvisoryDossier) => (d.kev?.ransomwareLinked ? 0 : d.kevListed ? 1 : (d.cvss?.score ?? 0) >= 9 ? 2 : (d.cvss?.score ?? 0) >= 7 ? 3 : 4);
                            const l = rank(compare.left); const r = rank(compare.right);
                            return l === r ? "Equal urgency" : (l < r ? compare.left.cveDisplay : compare.right.cveDisplay) + " is more urgent";
                          })()}
                        </div>
                      </div>
                    </div>
                    <button type="button" onClick={sealComparison} disabled={compareSealing} className="btn-gold mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-base">
                      {compareSealing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Seal Comparison Receipt
                    </button>
                    {compareReceipt && <ReceiptCard receipt={compareReceipt} label="Comparison receipt sealed" />}
                  </div>
                )}
              </div>
            )}

            {moduleId === "kevfeed" && <KevFeedPanel {...{ kevQ, setKevQ, kevRansom, setKevRansom, kevSort, setKevSort, kevRows, kevTotal, kevLoading, kevLimit, setKevLimit, inspect }} />}
          </div>
        </div>

        {/* KEV feed anchor section also visible as its own block */}
        <div id="kevfeed" className="scroll-mt-24 pt-10">
          {moduleId !== "kevfeed" && (
            <KevFeedPanel {...{ kevQ, setKevQ, kevRansom, setKevRansom, kevSort, setKevSort, kevRows, kevTotal, kevLoading, kevLimit, setKevLimit, inspect }} standalone />
          )}
        </div>

        <div className="pt-10">
          <AuditPanel paste={paste} setPaste={setPaste} verifyResult={verifyResult} runVerify={runVerify} ledger={ledger} latest={advisoryReceipt ?? compareReceipt} />
        </div>
      </section>

      {/* ARCHITECTURE */}
      <section id="architecture" className="mx-auto w-full max-w-[1400px] scroll-mt-24 px-4 pb-20 sm:px-6 lg:px-10">
        <h2 className="font-display text-3xl font-extrabold text-slate-50 sm:text-5xl">How Primus zkTLS Verification Works</h2>
        <p className="mt-3 max-w-3xl text-base text-slate-300 sm:text-lg">A four step chain turns a live public advisory into a receipt that any researcher can verify without trusting Patchclasp.</p>
        <div className="relative mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { n: "01", t: "Live TLS fetch", d: "Patchclasp reads the official MITRE CVE Services v5 record and the U.S. CISA KEV catalog over authenticated TLS sessions.", icon: Radio },
            { n: "02", t: "Primus proxytls attestation", d: "The Primus proxytls engine has the attestor witness the TLS session and sign the revealed CVE identity without exposing secrets.", icon: Fingerprint },
            { n: "03", t: "SHA256 canonical sealing", d: "The advisory snapshot is canonicalized, hashed with SHA256, and bound to an HMAC signature with its issue time.", icon: Lock },
            { n: "04", t: "Independent tamper check", d: "Anyone can paste the receipt JSON into the audit module. Any altered field breaks the digest and is reported as tampering.", icon: ShieldCheck },
          ].map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={s.n} className="ocean-glass fade-up relative rounded-2xl p-6" style={{ animationDelay: i * 0.12 + "s" }}>
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/25 bg-cyan-400/10">
                    <Icon className="h-6 w-6 text-cyan-200" />
                  </span>
                  <span className="font-display text-4xl font-extrabold text-amber-300/80">{s.n}</span>
                </div>
                <h3 className="font-display mt-5 text-xl font-bold text-slate-50">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{s.d}</p>
                {i < 3 && <ArrowRight className="absolute -right-3.5 top-1/2 hidden h-6 w-6 -translate-y-1/2 text-cyan-300/70 xl:block" />}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function KevFeedPanel(props: {
  kevQ: string; setKevQ: (v: string) => void;
  kevRansom: boolean; setKevRansom: (v: boolean) => void;
  kevSort: string; setKevSort: (v: string) => void;
  kevRows: KevEntry[]; kevTotal: number; kevLoading: boolean;
  kevLimit: number; setKevLimit: (v: number) => void;
  inspect: (cve: string) => void;
  standalone?: boolean;
}) {
  const { kevQ, setKevQ, kevRansom, setKevRansom, kevSort, setKevSort, kevRows, kevTotal, kevLoading, kevLimit, setKevLimit, inspect } = props;
  return (
    <div className="ocean-glass rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-mono-code text-sm text-amber-300">03</span>
          <h3 className="font-display text-2xl font-bold text-slate-50 sm:text-3xl">Live KEV Threat Feed</h3>
        </div>
        <span className="rounded-full border border-sky-300/20 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-100">{kevTotal.toLocaleString("en-US")} matching entries</span>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <div className="ocean-inset flex items-center gap-2 rounded-xl px-3">
          <Search className="h-4 w-4 text-cyan-300" />
          <input value={kevQ} onChange={(e) => setKevQ(e.target.value)} placeholder="Filter by vendor, product, or keyword" aria-label="Filter KEV feed" className="w-full bg-transparent py-2.5 text-sm text-slate-50 placeholder:text-slate-400" />
        </div>
        <button
          type="button"
          onClick={() => setKevRansom(!kevRansom)}
          className={"inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition " + (kevRansom ? "border-amber-300/60 bg-amber-400/20 text-amber-100" : "border-sky-300/20 bg-sky-400/5 text-sky-100")}
        >
          <Flame className="h-4 w-4" /> Ransomware linked only
        </button>
        <select value={kevSort} onChange={(e) => setKevSort(e.target.value)} aria-label="Sort KEV feed" className="ocean-inset rounded-xl px-3 py-2.5 text-sm text-slate-50">
          <option value="newest" className="bg-[#071329]">Newest added</option>
          <option value="oldest" className="bg-[#071329]">Oldest added</option>
          <option value="due" className="bg-[#071329]">Earliest due date</option>
        </select>
      </div>

      <ul className="mt-5 space-y-2 md:hidden">
        {kevRows.map((r) => (
          <li key={r.cveId} className="ocean-inset rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono-code text-xs font-semibold text-cyan-100">{r.cveDisplay}</div>
                <div className="mt-1 text-sm font-semibold text-slate-100">{r.vendorProject} <span className="font-normal text-slate-400">{r.product}</span></div>
              </div>
              <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold " + (r.ransomwareLinked ? "bg-amber-400/20 text-amber-200" : "bg-sky-400/10 text-sky-200")}>Ransomware {r.knownRansomwareCampaignUse}</span>
            </div>
            <p className="mt-2 text-sm leading-snug text-slate-300">{r.vulnerabilityName}</p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Added {r.dateAddedDisplay} · Due {r.dueDateDisplay}</span>
              <button type="button" onClick={() => inspect(r.cveDisplay)} className="shrink-0 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-100">Inspect Dossier</button>
            </div>
          </li>
        ))}
        {kevRows.length === 0 && <li className="ocean-inset rounded-2xl px-4 py-8 text-center text-slate-400">{kevLoading ? "Loading live CISA KEV feed" : "No KEV entries match this filter"}</li>}
      </ul>
      <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-sky-300/15 md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-[#040C1C]/80 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3">CVE</th>
              <th className="px-4 py-3">Vendor and product</th>
              <th className="px-4 py-3">Vulnerability</th>
              <th className="px-4 py-3">Added</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Ransomware</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {kevRows.map((r) => (
              <tr key={r.cveId} className="border-t border-sky-300/10 transition hover:bg-sky-400/5">
                <td className="font-mono-code whitespace-nowrap px-4 py-3 text-xs font-semibold text-cyan-100">{r.cveDisplay}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-100">{r.vendorProject}</div>
                  <div className="text-xs text-slate-400">{r.product}</div>
                </td>
                <td className="max-w-[320px] px-4 py-3 text-slate-300">{r.vulnerabilityName}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-300">{r.dateAddedDisplay}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-300">{r.dueDateDisplay}</td>
                <td className="px-4 py-3">
                  <span className={"rounded-full px-2 py-0.5 text-xs font-semibold " + (r.ransomwareLinked ? "bg-amber-400/20 text-amber-200" : "bg-sky-400/10 text-sky-200")}>{r.knownRansomwareCampaignUse}</span>
                </td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => inspect(r.cveDisplay)} className="whitespace-nowrap rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/20">
                    Inspect Dossier
                  </button>
                </td>
              </tr>
            ))}
            {kevRows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{kevLoading ? "Loading live CISA KEV feed" : "No KEV entries match this filter"}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {kevRows.length < kevTotal && (
        <button type="button" onClick={() => setKevLimit(kevLimit + 20)} className="mt-4 rounded-xl border border-sky-300/25 bg-sky-400/10 px-4 py-2 text-sm font-semibold text-sky-100 hover:bg-sky-400/20">
          Show more entries
        </button>
      )}
    </div>
  );
}

function AuditPanel(props: {
  paste: string;
  setPaste: (v: string) => void;
  verifyResult: { valid: boolean; reason: string; checks: Record<string, boolean> } | null;
  runVerify: (text: string) => void;
  ledger: LedgerEntry[];
  latest: SignedPatchclaspReceipt | null;
}) {
  const { paste, setPaste, verifyResult, runVerify, ledger, latest } = props;
  const [sample, setSample] = useState<SignedPatchclaspReceipt | null>(latest);
  useEffect(() => { if (latest) setSample(latest); }, [latest]);
  useEffect(() => {
    if (sample || ledger.length === 0) return;
    fetch("/api/receipts/" + ledger[0].id, { cache: "no-store" }).then((r) => r.json()).then((j) => j.receipt && setSample(j.receipt)).catch(() => undefined);
  }, [ledger, sample]);

  return (
    <div className="ocean-glass rounded-3xl p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <span className="font-mono-code text-sm text-amber-300">04</span>
        <h3 className="font-display text-2xl font-bold text-slate-50 sm:text-3xl">Audit and Citations</h3>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="min-w-0">
          <p className="text-sm text-slate-300">Paste any Patchclasp receipt JSON to run cryptographic integrity and tamper detection.</p>
          <textarea
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            placeholder="Paste receipt JSON here"
            aria-label="Receipt JSON"
            className="ocean-inset font-mono-code mt-3 h-48 w-full resize-y rounded-xl p-3 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => runVerify(paste)} className="btn-primary rounded-xl px-4 py-2 text-sm">Verify receipt</button>
            {sample && (
              <button type="button" onClick={() => setPaste(JSON.stringify(sample, null, 2))} className="rounded-xl border border-sky-300/25 bg-sky-400/10 px-4 py-2 text-sm font-semibold text-sky-100">Load latest receipt</button>
            )}
            {sample && (
              <button
                type="button"
                onClick={() => {
                  const t = JSON.parse(JSON.stringify(sample)) as SignedPatchclaspReceipt;
                  t.payload.actorLabel = "Altered actor";
                  setPaste(JSON.stringify(t, null, 2));
                  runVerify(JSON.stringify(t));
                }}
                className="rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-2 text-sm font-semibold text-amber-100"
              >
                Simulate tampering
              </button>
            )}
          </div>
          {verifyResult && (
            <div className={"fade-up mt-4 rounded-xl border px-4 py-3 " + (verifyResult.valid ? "border-cyan-300/40 bg-cyan-400/10" : "border-amber-300/50 bg-amber-400/10")}>
              <div className="flex items-center gap-2 font-semibold text-slate-50">
                {verifyResult.valid ? <ShieldCheck className="h-5 w-5 text-cyan-300" /> : <ShieldAlert className="h-5 w-5 text-amber-300" />}
                {verifyResult.valid ? "Receipt integrity verified" : "Verification failed"}
              </div>
              <p className="mt-1 text-sm text-slate-200">{clean(verifyResult.reason)}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {Object.entries(verifyResult.checks ?? {}).map(([k, v]) => (
                  <span key={k} className={"rounded-full px-2 py-0.5 " + (v ? "bg-cyan-400/15 text-cyan-100" : "bg-amber-400/15 text-amber-100")}>
                    {clean(k.replace(/([A-Z])/g, " $1"))}: {v ? "passed" : "not passed"}
                  </span>
                ))}
              </div>
            </div>
          )}
          {sample && (
            <div className="mt-4 flex flex-wrap gap-2">
              <CopyButton label="Copy citation" getText={() => {
                const s = sample.payload.subject as AdvisorySubject & Partial<ComparisonSubject>;
                const title = sample.payload.kind === "advisory" ? s.cveDisplay + " " + s.title : (s.left?.cveDisplay ?? "") + " vs " + (s.right?.cveDisplay ?? "");
                return "Patchclasp receipt " + sample.payload.id + ". " + title + ". Issued " + sample.payload.issuedAtDisplay + ". SHA256 " + sample.digestSha256 + ". Verify at /r/" + sample.payload.id;
              }} />
              <CopyButton label="Copy receipt JSON" getText={() => JSON.stringify(sample, null, 2)} />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-lg font-bold text-slate-100">Receipt Ledger</h4>
            <span className="text-xs text-slate-400">{ledger.length} recent</span>
          </div>
          <ul className="mt-3 space-y-2">
            {ledger.length === 0 && <li className="ocean-inset rounded-xl px-4 py-6 text-center text-sm text-slate-400">No receipts sealed yet. Seal an advisory to start the ledger.</li>}
            {ledger.map((e) => (
              <li key={e.id}>
                <Link href={"/r/" + e.id} className="ocean-inset flex items-center justify-between gap-3 rounded-xl px-4 py-3 transition hover:border-cyan-300/40">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-100">{clean(e.title)}</div>
                    <div className="mt-0.5 text-xs text-slate-400">{e.subtitle} · {e.issuedAtDisplay}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono-code text-xs text-cyan-200">{e.id}</div>
                    <div className="text-[11px] text-amber-200">{e.mode === "live" ? "Primus attested" : "Preview Mode"}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
