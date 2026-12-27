import { findKev } from "./kev";
import {
  cleanDisplayText,
  displayCveId,
  formatIsoDate,
  normalizeCveQuery,
} from "./sanitize";
import type {
  AdvisoryDossier,
  AffectedProduct,
  CvssMetric,
  ReferenceLink,
  WeaknessRef,
} from "./types";

export const MITRE_API_BASE = "https://cveawg.mitre.org/api/cve/";

type Obj = Record<string, unknown>;

function obj(v: unknown): Obj {
  return v && typeof v === "object" ? (v as Obj) : {};
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

const VECTOR_LABELS: Record<string, string> = {
  AV: "Attack Vector",
  AC: "Attack Complexity",
  AT: "Attack Requirements",
  PR: "Privileges Required",
  UI: "User Interaction",
  S: "Scope",
  C: "Confidentiality",
  I: "Integrity",
  A: "Availability",
  VC: "Vulnerable Confidentiality",
  VI: "Vulnerable Integrity",
  VA: "Vulnerable Availability",
  SC: "Subsequent Confidentiality",
  SI: "Subsequent Integrity",
  SA: "Subsequent Availability",
};

const VECTOR_VALUES: Record<string, string> = {
  N: "Network",
  A: "Adjacent",
  L: "Local",
  P: "Physical",
  H: "High",
  M: "Medium",
  C: "Changed",
  U: "Unchanged",
  R: "Required",
  X: "Not defined",
};

function parseVector(vector: string): { label: string; value: string }[] {
  return vector
    .split("/")
    .slice(1)
    .map((part) => {
      const [k, v] = part.split(":");
      const label = VECTOR_LABELS[k] ?? k;
      let value = VECTOR_VALUES[v] ?? v;
      if (k === "A" && v === "A") value = "Adjacent";
      if (["C", "I", "A", "VC", "VI", "VA", "SC", "SI", "SA"].includes(k)) {
        value = v === "H" ? "High" : v === "L" ? "Low" : v === "N" ? "None" : value;
      }
      if (k === "PR" || k === "UI") {
        value = v === "N" ? "None" : v === "L" ? "Low" : v === "H" ? "High" : v === "P" ? "Passive" : v === "A" ? "Active" : v === "R" ? "Required" : value;
      }
      if (k === "AC" || k === "AT") {
        value = v === "L" ? "Low" : v === "H" ? "High" : v === "P" ? "Present" : value;
      }
      return { label, value: cleanDisplayText(value) };
    });
}

function pickCvss(containers: Obj[]): CvssMetric | null {
  const candidates: { key: string; version: string; data: Obj }[] = [];
  for (const c of containers) {
    for (const m of arr(c.metrics)) {
      const mo = obj(m);
      for (const key of ["cvssV4_0", "cvssV3_1", "cvssV3_0", "cvssV2_0"]) {
        if (mo[key]) candidates.push({ key, version: key, data: obj(mo[key]) });
      }
    }
  }
  const order = ["cvssV4_0", "cvssV3_1", "cvssV3_0", "cvssV2_0"];
  candidates.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const best = candidates[0];
  if (!best) return null;
  const score = Number(best.data.baseScore ?? 0);
  const severity =
    str(best.data.baseSeverity) ||
    (score >= 9 ? "CRITICAL" : score >= 7 ? "HIGH" : score >= 4 ? "MEDIUM" : score > 0 ? "LOW" : "NONE");
  const vector = str(best.data.vectorString);
  const versionLabel =
    best.key === "cvssV4_0" ? "4.0" : best.key === "cvssV3_1" ? "3.1" : best.key === "cvssV3_0" ? "3.0" : "2.0";
  return {
    version: versionLabel,
    score,
    severity: severity.charAt(0) + severity.slice(1).toLowerCase(),
    vector,
    vectorDisplay: cleanDisplayText(vector.replace(/[:/]/g, " ")),
    breakdown: parseVector(vector),
  };
}

function englishDescription(cna: Obj): string {
  const list = arr(cna.descriptions).map(obj);
  const en = list.find((d) => str(d.lang).startsWith("en")) ?? list[0];
  return cleanDisplayText(str(en?.value), "No description published");
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "reference";
  }
}

export async function fetchAdvisory(input: string): Promise<AdvisoryDossier> {
  const cveId = normalizeCveQuery(input) ?? (/^CVE-\d{4}-\d{4,8}$/.test(input.toUpperCase()) ? input.toUpperCase() : null);
  if (!cveId) throw new Error("Enter a valid CVE identifier such as CVE 2024 3094.");
  const sourceUrl = MITRE_API_BASE + cveId;
  const res = await fetch(sourceUrl, {
    headers: { Accept: "application/json", "User-Agent": "Patchclasp provenance workbench" },
    cache: "no-store",
  });
  if (res.status === 404) throw new Error("MITRE CVE Services has no published record for " + displayCveId(cveId) + ".");
  if (!res.ok) throw new Error("MITRE CVE Services returned status " + res.status + ".");
  const record = obj(await res.json());
  const meta = obj(record.cveMetadata);
  const containers = obj(record.containers);
  const cna = obj(containers.cna);
  const adp = arr(containers.adp).map(obj);
  const all = [cna, ...adp];

  const weaknesses: WeaknessRef[] = [];
  for (const c of all) {
    for (const p of arr(c.problemTypes)) {
      for (const d of arr(obj(p).descriptions)) {
        const dd = obj(d);
        const id = str(dd.cweId);
        const name = cleanDisplayText(str(dd.description).replace(/^CWE-\d+:?\s*/i, ""), "Weakness");
        const key = id || name;
        if (!key || weaknesses.some((w) => (w.id || w.name) === key)) continue;
        weaknesses.push({ id, idDisplay: id ? displayCveId(id) : "Weakness", name });
      }
    }
  }

  const affected: AffectedProduct[] = [];
  for (const a of arr(cna.affected).map(obj)) {
    // Some CNA records list only a package name. Keep the vendor empty there so the
    // product or package name is shown on its own instead of a placeholder vendor.
    const vendor = cleanDisplayText(str(a.vendor), "");
    const product = cleanDisplayText(str(a.product) || str(a.packageName), "Unspecified product");
    if (vendor === "N a" && product === "N a") continue;
    const versions = arr(a.versions)
      .map(obj)
      .filter((v) => str(v.status) !== "unaffected")
      .map((v) => {
        const version = cleanDisplayText(str(v.version), "");
        const lessThan = cleanDisplayText(str(v.lessThan) || str(v.lessThanOrEqual), "");
        if (version && lessThan) return version + " through " + lessThan;
        return version;
      })
      .filter(Boolean);
    const existing = affected.find((x) => x.vendor === vendor && x.product === product);
    if (existing) {
      for (const v of versions) if (!existing.versions.includes(v)) existing.versions.push(v);
    } else {
      affected.push({ vendor, product, versions: versions.slice(0, 8) });
    }
  }

  const references: ReferenceLink[] = [];
  for (const c of all) {
    for (const r of arr(c.references).map(obj)) {
      const url = str(r.url);
      if (!/^https?:\/\//.test(url) || references.some((x) => x.url === url)) continue;
      const host = hostOf(url);
      references.push({ url, host, label: cleanDisplayText(str(r.name), "") || cleanDisplayText(host) });
    }
  }

  const kev = await findKev(cveId);
  const titleRaw = str(cna.title) || kev?.vulnerabilityName || "";
  const title = cleanDisplayText(titleRaw, displayCveId(cveId) + " advisory");

  return {
    cveId,
    cveDisplay: displayCveId(cveId),
    title,
    description: englishDescription(cna),
    state: cleanDisplayText(str(meta.state), "Published"),
    assigner: cleanDisplayText(str(meta.assignerShortName), "MITRE"),
    datePublished: str(meta.datePublished),
    datePublishedDisplay: formatIsoDate(str(meta.datePublished)),
    dateUpdated: str(meta.dateUpdated),
    dateUpdatedDisplay: formatIsoDate(str(meta.dateUpdated)),
    cvss: pickCvss(all),
    weaknesses: weaknesses.slice(0, 6),
    affected: affected.slice(0, 10),
    references: references.slice(0, 8),
    sourceUrl,
    kev,
    kevListed: Boolean(kev),
  };
}
