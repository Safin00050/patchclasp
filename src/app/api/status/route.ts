import { NextResponse } from "next/server";
import { getKevCatalog } from "@/lib/kev";
import { primusCredentials } from "@/lib/secrets";
import { listLedger } from "@/lib/store";
import { cleanDisplayText, formatIsoDate } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function GET() {
  let kevCount = 0;
  let ransomwareCount = 0;
  let catalogVersion = "";
  let dateReleased = "";
  let kevOk = false;
  try {
    const cat = await getKevCatalog();
    kevCount = cat.entries.length;
    ransomwareCount = cat.entries.filter((e) => e.ransomwareLinked).length;
    catalogVersion = cat.catalogVersion;
    dateReleased = formatIsoDate(cat.dateReleased);
    kevOk = true;
  } catch {
    kevOk = false;
  }
  let mitreOk = false;
  try {
    const res = await fetch("https://cveawg.mitre.org/api/cve/CVE-2024-3094", { cache: "no-store" });
    mitreOk = res.ok;
  } catch {
    mitreOk = false;
  }
  const ledger = await listLedger(100);
  return NextResponse.json({
    previewMode: !primusCredentials().live,
    primusConfigured: primusCredentials().live,
    mode: primusCredentials().live ? "live" : "preview",
    label: primusCredentials().live ? "Live on Primus" : "Preview Mode",
    attestationSource: "OSV.dev official vulnerability API",
    engine: "proxytls",
    kevOk,
    kevCount,
    ransomwareCount,
    catalogVersion: cleanDisplayText(catalogVersion, ""),
    dateReleased,
    mitreOk,
    receiptCount: ledger.length,
  });
}
