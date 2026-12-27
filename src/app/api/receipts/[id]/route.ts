import { NextRequest, NextResponse } from "next/server";
import { getReceipt } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const receipt = await getReceipt(id);
  if (!receipt) return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  return NextResponse.json({ receipt });
}
