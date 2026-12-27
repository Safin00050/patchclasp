import { NextResponse } from "next/server";
import { listLedger } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ entries: await listLedger(16) });
}
