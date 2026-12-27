import { NextRequest, NextResponse } from "next/server";
import { fetchAdvisory } from "@/lib/cve";
import { matchVendorQuery, vendorSummaries } from "@/lib/kev";
import { normalizeCveQuery } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "CVE-2024-3094").trim();
  try {
    let target = normalizeCveQuery(q);
    let vendor: string | null = null;
    if (!target) {
      const v = matchVendorQuery(q);
      if (v) {
        const summaries = await vendorSummaries();
        target = summaries.find((s) => s.slug === v.slug)?.flagshipCve ?? v.fallbackCve;
        vendor = v.name;
      }
    }
    if (!target) {
      return NextResponse.json({ error: "Enter a CVE identifier such as CVE 2024 3094, or a featured vendor name." }, { status: 400 });
    }
    const dossier = await fetchAdvisory(target);
    return NextResponse.json({ dossier, vendor });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unable to load advisory." }, { status: 404 });
  }
}
