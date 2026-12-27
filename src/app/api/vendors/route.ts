import { NextResponse } from "next/server";
import { vendorSummaries } from "@/lib/kev";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ vendors: await vendorSummaries() });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Vendor directory unavailable", vendors: [] }, { status: 502 });
  }
}
