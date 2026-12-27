import { NextRequest, NextResponse } from "next/server";
import { fetchAdvisory } from "@/lib/cve";
import { sealComparisonReceipt } from "@/lib/receipt";
import { saveReceipt } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { left?: string; right?: string; actorLabel?: string; seal?: boolean };
    const [left, right] = await Promise.all([
      fetchAdvisory(body.left || "CVE-2024-3094"),
      fetchAdvisory(body.right || "CVE-2021-44228"),
    ]);
    if (body.seal === false) {
      return NextResponse.json({ left, right });
    }
    const receipt = await sealComparisonReceipt(left, right, body.actorLabel);
    await saveReceipt(receipt);
    return NextResponse.json({ receiptId: receipt.payload.id, receipt, left, right });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unable to compare advisories." }, { status: 400 });
  }
}
