import { cleanDisplayText, displayCveId, formatIsoDate } from "./sanitize";
import type { KevEntry, VendorSummary } from "./types";

export const KEV_FEED_URL =
  "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";

const TTL_MS = 10 * 60 * 1000;

interface RawKev {
  cveID: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  dateAdded: string;
  shortDescription: string;
  requiredAction: string;
  dueDate: string;
  knownRansomwareCampaignUse: string;
  cwes?: string[];
}

interface KevCache {
  fetchedAt: number;
  catalogVersion: string;
  dateReleased: string;
  entries: KevEntry[];
  byId: Map<string, KevEntry>;
}

let cache: KevCache | null = null;
let inflight: Promise<KevCache> | null = null;

function toEntry(raw: RawKev): KevEntry {
  const ransom = raw.knownRansomwareCampaignUse || "Unknown";
  return {
    cveId: raw.cveID,
    cveDisplay: displayCveId(raw.cveID),
    vendorProject: cleanDisplayText(raw.vendorProject),
    product: cleanDisplayText(raw.product),
    vulnerabilityName: cleanDisplayText(raw.vulnerabilityName),
    shortDescription: cleanDisplayText(raw.shortDescription, "No description published"),
    dateAdded: raw.dateAdded,
    dateAddedDisplay: formatIsoDate(raw.dateAdded),
    dueDate: raw.dueDate,
    dueDateDisplay: formatIsoDate(raw.dueDate),
    knownRansomwareCampaignUse: cleanDisplayText(ransom, "Unknown"),
    ransomwareLinked: ransom.toLowerCase() === "known",
    requiredAction: cleanDisplayText(raw.requiredAction, "Follow vendor guidance"),
    cwes: (raw.cwes ?? []).map((c) => cleanDisplayText(c)),
  };
}

async function load(): Promise<KevCache> {
  const res = await fetch(KEV_FEED_URL, {
    headers: { Accept: "application/json", "User-Agent": "Patchclasp provenance workbench" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("CISA KEV feed returned status " + res.status);
  const json = (await res.json()) as {
    catalogVersion?: string;
    dateReleased?: string;
    vulnerabilities?: RawKev[];
  };
  const entries = (json.vulnerabilities ?? []).map(toEntry);
  const byId = new Map<string, KevEntry>();
  for (const e of entries) byId.set(e.cveId.toUpperCase(), e);
  cache = {
    fetchedAt: Date.now(),
    catalogVersion: cleanDisplayText(json.catalogVersion ?? "", ""),
    dateReleased: json.dateReleased ?? "",
    entries,
    byId,
  };
  return cache;
}

export async function getKevCatalog(): Promise<KevCache> {
  if (cache && Date.now() - cache.fetchedAt < TTL_MS) return cache;
  if (!inflight) {
    inflight = load()
      .catch((err) => {
        if (cache) return cache;
        throw err;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export async function findKev(cveId: string): Promise<KevEntry | null> {
  try {
    const cat = await getKevCatalog();
    return cat.byId.get(cveId.toUpperCase()) ?? null;
  } catch {
    return null;
  }
}

export const FEATURED_VENDORS: {
  slug: string;
  name: string;
  logo: string;
  kevVendor: string;
  fallbackCve: string;
}[] = [
  { slug: "microsoft", name: "Microsoft", logo: "/vendors/microsoft.svg", kevVendor: "Microsoft", fallbackCve: "CVE-2024-38063" },
  { slug: "apple", name: "Apple", logo: "/vendors/apple.svg", kevVendor: "Apple", fallbackCve: "CVE-2023-41993" },
  { slug: "cloudflare", name: "Cloudflare", logo: "/vendors/cloudflare.svg", kevVendor: "Cloudflare", fallbackCve: "CVE-2025-4366" },
  { slug: "cisco", name: "Cisco", logo: "/vendors/cisco.svg", kevVendor: "Cisco", fallbackCve: "CVE-2023-20198" },
  { slug: "fortinet", name: "Fortinet", logo: "/vendors/fortinet.svg", kevVendor: "Fortinet", fallbackCve: "CVE-2024-21762" },
  { slug: "paloalto", name: "Palo Alto Networks", logo: "/vendors/paloaltonetworks.svg", kevVendor: "Palo Alto Networks", fallbackCve: "CVE-2024-3400" },
  { slug: "google", name: "Google", logo: "/vendors/google.svg", kevVendor: "Google", fallbackCve: "CVE-2024-0519" },
  { slug: "apache", name: "Apache", logo: "/vendors/apache.svg", kevVendor: "Apache", fallbackCve: "CVE-2021-41773" },
];

export async function vendorSummaries(): Promise<VendorSummary[]> {
  const cat = await getKevCatalog();
  return FEATURED_VENDORS.map((v) => {
    const rows = cat.entries.filter(
      (e) => e.vendorProject.toLowerCase() === v.kevVendor.toLowerCase()
    );
    const newest = [...rows].sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))[0];
    const flagship = newest?.cveId ?? v.fallbackCve;
    return {
      slug: v.slug,
      name: v.name,
      logo: v.logo,
      kevVendor: v.kevVendor,
      kevCount: rows.length,
      ransomwareCount: rows.filter((r) => r.ransomwareLinked).length,
      flagshipCve: flagship,
      flagshipDisplay: displayCveId(flagship),
      flagshipProduct: newest?.product ?? "Flagship advisory",
    };
  });
}

export function matchVendorQuery(q: string): (typeof FEATURED_VENDORS)[number] | null {
  const needle = q.trim().toLowerCase();
  if (!needle) return null;
  return (
    FEATURED_VENDORS.find(
      (v) =>
        v.slug === needle ||
        v.name.toLowerCase() === needle ||
        v.kevVendor.toLowerCase() === needle ||
        (needle.length >= 4 && v.name.toLowerCase().startsWith(needle))
    ) ?? null
  );
}
