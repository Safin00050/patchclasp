import type { Metadata } from "next";
import { Bricolage_Grotesque, Outfit, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { LiveLightStage } from "@/components/LiveLightStage";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Patchclasp | Verifiable Vulnerability Advisory Provenance",
  description:
    "Patchclasp reads live MITRE CVE records and the U.S. CISA Known Exploited Vulnerabilities catalog, then seals each advisory snapshot into a tamper evident Primus zkTLS receipt.",
  icons: { icon: "/brand/logo.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={bricolage.variable + " " + outfit.variable + " " + plex.variable}>
      <body className="min-h-screen antialiased selection:bg-cyan-400/30 selection:text-cyan-50">
        <LiveLightStage />
        <div className="relative z-10 flex min-h-screen flex-col">{children}</div>
      </body>
    </html>
  );
}
