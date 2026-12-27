"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogIn, ShieldCheck, Menu, X } from "lucide-react";

const NAV = [
  { href: "/#workbench", label: "Workbench" },
  { href: "/#kevfeed", label: "Live KEV Feed" },
  { href: "/#architecture", label: "Architecture" },
];

export function SiteHeader() {
  const [sessionLabel, setSessionLabel] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [primusLive, setPrimusLive] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("patchclaspSessionLabel");
      if (saved) setSessionLabel(saved);
    } catch {
      // ignore storage errors
    }
    fetch("/api/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setPrimusLive(j?.mode === "live"))
      .catch(() => undefined);
  }, []);

  const statusLabel = primusLive ? "Live on Primus" : "Preview Mode";

  return (
    <header className="sticky top-0 z-40 border-b border-sky-300/15 bg-[#040A18]/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-1.5 px-2 py-3 min-[400px]:gap-2 min-[400px]:px-3 sm:gap-3 sm:px-6 lg:px-10">
        <Link href="/" className="group flex min-w-0 shrink items-center gap-2 min-[400px]:gap-2.5 sm:gap-3">
          <img src="/brand/logo.svg" alt="Patchclasp mark" width={40} height={40} className="h-8 w-8 shrink-0 transition-transform duration-300 group-hover:rotate-6 min-[420px]:h-9 min-[420px]:w-9 sm:h-10 sm:w-10" />
          <div className="flex min-w-0 flex-col leading-none">
            <span className="font-display text-base font-extrabold text-slate-50 min-[420px]:text-lg sm:text-2xl">Patchclasp</span>
            <span className="mt-1 hidden text-[11px] font-medium tracking-wide text-sky-300/85 sm:block">Advisory Provenance Workbench</span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-sky-300/15 bg-[#071329]/70 p-1 lg:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="rounded-full px-4 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-sky-400/10 hover:text-cyan-200">
              {n.label}
            </a>
          ))}
          <Link href="/login" className="rounded-full px-4 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-sky-400/10 hover:text-cyan-200">
            Sign In
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1 min-[400px]:gap-1.5 sm:gap-2">
          <div
            title={statusLabel}
            aria-label={statusLabel}
            className={"inline-flex items-center gap-1 rounded-full border px-1.5 py-1 min-[400px]:gap-1.5 min-[400px]:px-2 sm:gap-2 sm:px-3 sm:py-1.5 " + (primusLive ? "border-cyan-300/35 bg-[#0C1D3A]/85" : "border-amber-300/30 bg-[#0C1D3A]/85")}
          >
            <img src="/brand/primus-logo.svg" alt="Primus Labs" width={66} height={18} className="hidden h-3 w-auto object-contain min-[400px]:block sm:h-4" />
            <span className={"pulse-dot h-2 w-2 rounded-full " + (primusLive ? "bg-cyan-300" : "bg-amber-400")} />
            <span className="hidden whitespace-nowrap text-[10px] font-semibold text-slate-100 min-[400px]:inline sm:text-xs">{statusLabel}</span>
          </div>
          <Link
            href="/login"
            aria-label={sessionLabel ?? "Sign In"}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/30 bg-sky-400/10 px-2 py-1 text-[11px] font-semibold text-sky-100 transition hover:bg-sky-400/20 min-[400px]:px-2.5 lg:hidden"
          >
            {sessionLabel ? <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" /> : <LogIn className="h-3.5 w-3.5 text-cyan-300" />}
            <span className="hidden max-w-[90px] truncate min-[420px]:inline">{sessionLabel ?? "Sign In"}</span>
          </Link>
          {sessionLabel && (
            <Link href="/login" className="hidden items-center gap-1.5 rounded-full border border-sky-300/30 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-100 lg:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
              <span className="max-w-[140px] truncate">{sessionLabel}</span>
            </Link>
          )}
          <button
            type="button"
            aria-label="Toggle navigation"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-300/20 bg-[#071329]/80 text-sky-100 lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-sky-300/10 px-4 pb-3 pt-2 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-xl border border-sky-300/15 bg-[#071329]/70 px-3 py-2 text-sm font-medium text-slate-200">
                {n.label}
              </a>
            ))}
            <Link href="/login" className="rounded-xl border border-sky-300/15 bg-[#071329]/70 px-3 py-2 text-sm font-medium text-slate-200">
              Sign In
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
