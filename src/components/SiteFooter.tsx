import Link from "next/link";

export function SiteFooter() {
  const socials = [
    { href: "https://medium.com/@primuslabs", icon: "/social/medium.svg", label: "Primus Labs on Medium", alt: "Medium" },
    { href: "https://discord.com/invite/pdrNxRrApX", icon: "/social/discord.svg", label: "Primus Labs on Discord", alt: "Discord" },
    { href: "https://x.com/primus_labs", icon: "/social/x.svg", label: "Primus Labs on X", alt: "X" },
  ];
  return (
    <footer className="mt-auto border-t border-sky-300/15 bg-[#040A18]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-5 px-4 py-8 sm:flex-row sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/brand/logo.svg" alt="Patchclasp" width={30} height={30} className="h-8 w-8" />
            <span className="font-display text-lg font-bold text-slate-100">Patchclasp</span>
          </Link>
          <span className="text-xs text-slate-400">Powered by</span>
          <img src="/brand/primus-logo.svg" alt="Primus Labs" width={82} height={22} className="h-5 w-auto object-contain" />
        </div>
        <div className="flex items-center gap-3">
          {socials.map((s) => (
            <a
              key={s.href}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-300/20 bg-sky-400/5 transition hover:border-amber-300/50 hover:bg-amber-400/10"
            >
              <img src={s.icon} alt={s.alt} width={18} height={18} className="h-4 w-4 opacity-85 brightness-0 invert" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
