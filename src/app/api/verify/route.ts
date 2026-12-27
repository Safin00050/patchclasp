import { NextRequest, NextResponse } from "next/server";
import { verifyPrimusRecord } from "@/lib/primus";
import { verifySignedReceipt } from "@/lib/receipt";
import type { SignedPatchclaspReceipt } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { receipt?: unknown };
    let candidate: unknown = body.receipt ?? body;
    if (typeof candidate === "string") candidate = JSON.parse(candidate);
    const result = verifySignedReceipt(candidate);
    let primusSignatureValid = result.checks.primusVerified;
    let live = false;
    if (result.checks.structureValid) {
      const receipt = candidate as SignedPatchclaspReceipt;
      const proof = receipt.payload.sourceProof;
      live = proof.mode === "live";
      if (live && proof.attestation) {
        primusSignatureValid = proof.verified && (await verifyPrimusRecord(proof.attestation));
      }
    }
    return NextResponse.json({
      ...result,
      checks: { ...result.checks, primusVerified: primusSignatureValid },
      valid: result.valid && (primusSignatureValid || !live),
    });
  } catch {
    return NextResponse.json(
      {
        valid: false,
        checks: { structureValid: false, digestMatches: false, signatureValid: false, primusVerified: false },
        computedDigest: null,
        reason: "Invalid JSON payload supplied for verification.",
      },
      { status: 400 }
    );
  }
}
