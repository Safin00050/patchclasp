import { NextRequest, NextResponse } from "next/server";
import { getKevCatalog } from "@/lib/kev";
import { normalizeCveQuery } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const ransomware = sp.get("ransomware") === "1";
  const sort = sp.get("sort") ?? "newest";
  const limit = Math.min(60, Math.max(1, Number(sp.get("limit") ?? 24)));
  const offset = Math.max(0, Number(sp.get("offset") ?? 0));
  try {
    const cat = await getKevCatalog();
    let rows = cat.entries;
    if (ransomware) rows = rows.filter((r) => r.ransomwareLinked);
    if (q) {
      const cve = normalizeCveQuery(q);
      rows = rows.filter((r) =>
        cve
          ? r.cveId === cve
          : [r.vendorProject, r.product, r.vulnerabilityName, r.shortDescription, r.cveDisplay]
              .join(" ")
              .toLowerCase()
              .includes(q)
      );
    }
    rows = [...rows].sort((a, b) =>
      sort === "due"
        ? a.dueDate.localeCompare(b.dueDate)
        : sort === "oldest"
          ? a.dateAdded.localeCompare(b.dateAdded)
          : b.dateAdded.localeCompare(a.dateAdded) || b.cveId.localeCompare(a.cveId)
    );
    return NextResponse.json({
      total: rows.length,
      catalogTotal: cat.entries.length,
      catalogVersion: cat.catalogVersion,
      rows: rows.slice(offset, offset + limit),
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "KEV feed unavailable", rows: [], total: 0 }, { status: 502 });
  }
}
