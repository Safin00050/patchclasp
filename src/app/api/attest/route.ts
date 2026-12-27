import { NextRequest, NextResponse } from "next/server";
import { fetchAdvisory } from "@/lib/cve";
import { sealAdvisoryReceipt } from "@/lib/receipt";
import { saveReceipt } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { cveId?: string; actorLabel?: string };
    const dossier = await fetchAdvisory(body.cveId || "CVE-2024-3094");
    const receipt = await sealAdvisoryReceipt(dossier, body.actorLabel);
    await saveReceipt(receipt);
    return NextResponse.json({ receiptId: receipt.payload.id, receipt, dossier });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unable to seal advisory receipt." }, { status: 400 });
  }
}
