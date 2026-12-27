"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, CheckCircle2, Wallet } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

type WalletDef = { id: string; name: string; logo: string; download: string; wide?: boolean };

const WALLETS: WalletDef[] = [
  { id: "metamask", name: "MetaMask", logo: "/wallets/metamask.svg", download: "https://metamask.io/download" },
  { id: "rabby", name: "Rabby Wallet", logo: "/wallets/rabby.svg", download: "https://rabby.io" },
  { id: "coinbase", name: "Coinbase Wallet", logo: "/wallets/coinbase.png", download: "https://www.coinbase.com/wallet/downloads" },
  { id: "bitget", name: "Bitget Wallet", logo: "/wallets/bitget.png", download: "https://web3.bitget.com/en/wallet-download" },
  { id: "trust", name: "Trust Wallet", logo: "/wallets/trust.png", download: "https://trustwallet.com/download" },
  { id: "okx", name: "OKX Wallet", logo: "/wallets/okx.svg", download: "https://www.okx.com/web3" },
  { id: "phantom", name: "Phantom", logo: "/wallets/phantom.svg", download: "https://phantom.app/download" },
  { id: "rainbow", name: "Rainbow", logo: "/wallets/rainbow.svg", download: "https://rainbow.me/download" },
  { id: "brave", name: "Brave Wallet", logo: "/wallets/brave.svg", download: "https://brave.com/wallet" },
  { id: "zerion", name: "Zerion", logo: "/wallets/zerion.svg", download: "https://zerion.io/download", wide: true },
  { id: "ledger", name: "Ledger Live", logo: "/wallets/ledger.svg", download: "https://www.ledger.com/ledger-live", wide: true },
  { id: "walletconnect", name: "WalletConnect", logo: "/wallets/walletconnect.svg", download: "https://walletconnect.network" },
  { id: "solflare", name: "Solflare", logo: "/wallets/solflare.svg", download: "https://solflare.com/download" },
  { id: "sui", name: "Sui Wallet", logo: "/wallets/sui.svg", download: "https://suiwallet.com" },
  { id: "backpack", name: "Backpack", logo: "/wallets/backpack.svg", download: "https://backpack.app/downloads" },
  { id: "keplr", name: "Keplr", logo: "/wallets/keplr.svg", download: "https://www.keplr.app/download" },
];

type EthProvider = {
  isMetaMask?: boolean;
  isRabby?: boolean;
  isCoinbaseWallet?: boolean;
  isBitKeep?: boolean;
  isTrust?: boolean;
  isOkxWallet?: boolean;
  isPhantom?: boolean;
  isRainbow?: boolean;
  isBraveWallet?: boolean;
  isZerion?: boolean;
  isLedgerConnect?: boolean;
  providers?: EthProvider[];
  request?: (args: { method: string }) => Promise<unknown>;
};

function detect(id: string): EthProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    ethereum?: EthProvider;
    okxwallet?: EthProvider;
    bitkeep?: { ethereum?: EthProvider };
    phantom?: { ethereum?: EthProvider; solana?: SolanaProvider };
    trustwallet?: EthProvider;
    solflare?: SolanaProvider;
    backpack?: { solana?: SolanaProvider; ethereum?: EthProvider };
    suiWallet?: unknown;
    keplr?: { enable?: (chainId: string) => Promise<void>; getKey?: (chainId: string) => Promise<{ bech32Address?: string }> };
  };
  const eth = w.ethereum;
  const list = eth?.providers?.length ? eth.providers : eth ? [eth] : [];
  const find = (fn: (p: EthProvider) => boolean | undefined) => list.find((p) => fn(p)) ?? null;
  switch (id) {
    case "metamask": return find((p) => p.isMetaMask && !p.isBraveWallet);
    case "rabby": return find((p) => p.isRabby);
    case "coinbase": return find((p) => p.isCoinbaseWallet);
    case "bitget": return w.bitkeep?.ethereum ?? find((p) => p.isBitKeep);
    case "trust": return w.trustwallet ?? find((p) => p.isTrust);
    case "okx": return w.okxwallet ?? find((p) => p.isOkxWallet);
    case "phantom": return w.phantom?.ethereum ?? find((p) => p.isPhantom);
    case "rainbow": return find((p) => p.isRainbow);
    case "brave": return find((p) => p.isBraveWallet);
    case "zerion": return find((p) => p.isZerion);
    case "ledger": return find((p) => p.isLedgerConnect);
    default: return null;
  }
}

type SolanaProvider = {
  isSolflare?: boolean;
  isBackpack?: boolean;
  connect?: () => Promise<unknown>;
  publicKey?: { toString: () => string } | null;
};

async function connectMultiChain(id: string): Promise<{ installed: boolean; address: string }> {
  const w = window as unknown as {
    solflare?: SolanaProvider;
    backpack?: { solana?: SolanaProvider };
    suiWallet?: { requestPermissions?: () => Promise<unknown>; getAccounts?: () => Promise<unknown> };
    keplr?: { enable?: (chainId: string) => Promise<void>; getKey?: (chainId: string) => Promise<{ bech32Address?: string }> };
  };
  const readAddress = (value: unknown): string => {
    if (typeof value === "string") return value;
    if (value && typeof value === "object") {
      const rec = value as Record<string, unknown>;
      if (typeof rec.address === "string") return rec.address;
      if (typeof rec.toString === "function" && rec.toString !== Object.prototype.toString) return String(rec.toString());
    }
    return "";
  };
  if (id === "solflare") {
    if (!w.solflare) return { installed: false, address: "" };
    await w.solflare.connect?.();
    return { installed: true, address: readAddress(w.solflare.publicKey) };
  }
  if (id === "backpack") {
    const provider = w.backpack?.solana;
    if (!provider) return { installed: false, address: "" };
    const res = await provider.connect?.();
    return { installed: true, address: readAddress(provider.publicKey) || readAddress(res) };
  }
  if (id === "sui") {
    if (!w.suiWallet) return { installed: false, address: "" };
    await w.suiWallet.requestPermissions?.();
    const accounts = await w.suiWallet.getAccounts?.();
    const first = Array.isArray(accounts) ? accounts[0] : "";
    return { installed: true, address: readAddress(first) };
  }
  if (id === "keplr") {
    if (!w.keplr) return { installed: false, address: "" };
    await w.keplr.enable?.("cosmoshub-4");
    const key = await w.keplr.getKey?.("cosmoshub-4");
    return { installed: true, address: key?.bech32Address ?? "" };
  }
  return { installed: false, address: "" };
}

function isMultiChain(id: string): boolean {
  return id === "solflare" || id === "backpack" || id === "sui" || id === "keplr";
}

function multiChainInstalled(id: string): boolean {
  const w = window as unknown as { solflare?: unknown; backpack?: { solana?: unknown }; suiWallet?: unknown; keplr?: unknown };
  if (id === "solflare") return Boolean(w.solflare);
  if (id === "backpack") return Boolean(w.backpack?.solana);
  if (id === "sui") return Boolean(w.suiWallet);
  if (id === "keplr") return Boolean(w.keplr);
  return false;
}

function shortAddress(a: string) {
  return a.length > 12 ? a.slice(0, 6) + "..." + a.slice(-4) : a;
}

export default function LoginPage() {
  const [installed, setInstalled] = useState<Record<string, boolean>>({});
  const [session, setSession] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ wallet: WalletDef; text: string } | null>(null);
  const [discord, setDiscord] = useState("");
  const [gmail, setGmail] = useState("");
  const [x, setX] = useState("");
  const [socialError, setSocialError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setSession(window.localStorage.getItem("patchclaspSessionLabel"));
    } catch {
      // ignore
    }
    const map: Record<string, boolean> = {};
    for (const w of WALLETS) map[w.id] = isMultiChain(w.id) ? multiChainInstalled(w.id) : Boolean(detect(w.id));
    setInstalled(map);
  }, []);

  const save = (label: string) => {
    const safe = label.replace(/[\u2010-\u2015\u2212\-_]+/g, " ").trim();
    setSession(safe);
    try {
      window.localStorage.setItem("patchclaspSessionLabel", safe);
    } catch {
      // ignore
    }
  };

  const connect = async (wallet: WalletDef) => {
    if (isMultiChain(wallet.id)) {
      if (!multiChainInstalled(wallet.id)) {
        setNotice({ wallet, text: wallet.name + " is not installed in this browser. Download the official app for phone or desktop, then return to connect." });
        return;
      }
      try {
        const result = await connectMultiChain(wallet.id);
        const addr = result.address;
        save(wallet.name + (addr ? " " + shortAddress(addr) : " connected"));
        setNotice({ wallet, text: wallet.name + " connected for this preview session." });
      } catch {
        setNotice({ wallet, text: wallet.name + " connection was not completed." });
      }
      return;
    }
    const provider = detect(wallet.id);
    if (!provider?.request) {
      setNotice({ wallet, text: wallet.name + " is not installed in this browser. Download the official app for phone or desktop, then return to connect." });
      return;
    }
    try {
      const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
      const addr = Array.isArray(accounts) && accounts[0] ? accounts[0] : "";
      save(wallet.name + (addr ? " " + shortAddress(addr) : " connected"));
      setNotice({ wallet, text: wallet.name + " connected for this preview session." });
    } catch {
      setNotice({ wallet, text: wallet.name + " connection was not completed." });
    }
  };

  const social = (kind: "discord" | "gmail" | "x") => {
    setSocialError(null);
    if (kind === "discord") {
      const v = discord.trim();
      if (v.length < 2) return setSocialError("Enter your Discord ID to continue.");
      save("Discord " + v);
    } else if (kind === "gmail") {
      const v = gmail.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setSocialError("Enter a valid Gmail address to continue.");
      save("Gmail " + v);
    } else {
      const v = x.trim().replace(/^@/, "");
      if (v.length < 1) return setSocialError("Enter your X handle to continue.");
      save("X @" + v);
    }
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-10 sm:px-6 lg:px-10">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-sky-200 hover:text-amber-200">
          <ArrowLeft className="h-4 w-4" /> Back to workbench
        </Link>
        <div className="mt-6 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h1 className="font-display text-4xl font-extrabold leading-tight text-slate-50 sm:text-6xl" style={{ perspective: "800px" }}>
              {["Sign", "in", "to"].map((w, i) => (
                <span key={w} className="kinetic-word mr-[0.24em]" style={{ animationDelay: 0.1 + i * 0.1 + "s" }}>{w}</span>
              ))}
              <span className="kinetic-word shimmer-text" style={{ animationDelay: "0.45s" }}>Patchclasp</span>
            </h1>
            <p className="fade-up mt-5 text-lg leading-relaxed text-slate-300" style={{ animationDelay: "0.6s" }}>
              Connect any of sixteen Web3 wallets, or continue with your Discord ID, Gmail address, or X handle. Your session label is attached to receipts you seal.
            </p>
            <div className="ocean-glass fade-up mt-6 rounded-2xl p-5" style={{ animationDelay: "0.75s" }}>
              <div className="text-xs uppercase tracking-wider text-slate-400">Current session</div>
              <div className="mt-2 flex items-center gap-2">
                <CheckCircle2 className={"h-5 w-5 " + (session ? "text-cyan-300" : "text-slate-500")} />
                <span className="font-display text-xl font-bold text-slate-50">{session ?? "Guest analyst"}</span>
              </div>
              {session && (
                <button
                  type="button"
                  onClick={() => {
                    setSession(null);
                    try { window.localStorage.removeItem("patchclaspSessionLabel"); } catch { /* ignore */ }
                  }}
                  className="mt-3 rounded-full border border-sky-300/25 px-3 py-1 text-xs font-semibold text-sky-100"
                >
                  Sign out
                </button>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <section className="ocean-glass rounded-3xl p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-cyan-300" />
                <h2 className="font-display text-2xl font-bold text-slate-50">Web3 wallets</h2>
                <span className="ml-auto rounded-full border border-sky-300/20 px-2.5 py-0.5 text-xs text-sky-100">16 supported</span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {WALLETS.map((w, i) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => connect(w)}
                    className="vendor-card ocean-inset fade-up flex flex-col items-center rounded-2xl px-3 py-4 text-center"
                    style={{ animationDelay: 0.05 * i + "s" }}
                  >
                    <span className="flex h-14 w-full items-center justify-center">
                      <img src={w.logo} alt={w.name + " logo"} width={48} height={48} className={(w.wide ? "max-w-[110px]" : "max-w-[48px]") + " max-h-12 rounded-xl object-contain"} />
                    </span>
                    <span className="mt-2 text-sm font-semibold text-slate-100">{w.name}</span>
                    <span className={"mt-1 text-[11px] " + (installed[w.id] ? "text-cyan-200" : "text-slate-400")}>{installed[w.id] ? "Detected" : "Connect or install"}</span>
                  </button>
                ))}
              </div>
              {notice && (
                <div className="fade-up mt-4 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-50">
                  <p>{notice.text}</p>
                  {!installed[notice.wallet.id] && (
                    <a href={notice.wallet.download} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 font-semibold text-amber-200 underline-offset-2 hover:underline">
                      <Download className="h-4 w-4" /> Get {notice.wallet.name}
                    </a>
                  )}
                </div>
              )}
            </section>

            <section className="ocean-glass rounded-3xl p-5 sm:p-6">
              <h2 className="font-display text-2xl font-bold text-slate-50">Social sign in</h2>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {[
                  { kind: "discord" as const, label: "Discord ID", icon: "/social/discord.svg", value: discord, set: setDiscord, ph: "your Discord ID" },
                  { kind: "gmail" as const, label: "Gmail", icon: "/social/gmail.svg", value: gmail, set: setGmail, ph: "name@gmail.com" },
                  { kind: "x" as const, label: "X handle", icon: "/social/x.svg", value: x, set: setX, ph: "@handle" },
                ].map((s) => (
                  <form key={s.kind} onSubmit={(e) => { e.preventDefault(); social(s.kind); }} className="ocean-inset rounded-2xl p-4">
                    <div className="flex items-center gap-2">
                      <img src={s.icon} alt={s.label} width={20} height={20} className={"h-5 w-5 " + (s.kind === "gmail" ? "" : "brightness-0 invert")} />
                      <span className="text-sm font-semibold text-slate-100">{s.label}</span>
                    </div>
                    <input value={s.value} onChange={(e) => s.set(e.target.value)} placeholder={s.ph} aria-label={s.label} className="mt-3 w-full rounded-xl border border-sky-300/20 bg-[#040C1C]/70 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-500" />
                    <button type="submit" className="btn-primary mt-3 w-full rounded-xl px-3 py-2 text-sm">Continue</button>
                  </form>
                ))}
              </div>
              {socialError && <p className="mt-3 text-sm text-amber-200">{socialError}</p>}
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
