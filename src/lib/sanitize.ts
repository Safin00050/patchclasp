const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function cleanDisplayText(input: string | null | undefined, fallback = "Not listed"): string {
  if (!input) return fallback;
  const cleaned = input
    .replace(/[\u2010-\u2015\u2212\-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

export function displayCveId(id: string | null | undefined): string {
  if (!id) return "CVE";
  return cleanDisplayText(id.toUpperCase(), "CVE");
}

export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return "Not dated";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
    return Number(m[3]) + " " + MONTHS[monthIdx] + " " + m[1];
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return cleanDisplayText(iso, "Not dated");
  return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

export function formatIsoTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Not recorded";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return cleanDisplayText(iso, "Not recorded");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() + " at " + hh + ":" + mm + " UTC";
}

export function normalizeCveQuery(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.toUpperCase().match(/CVE[\s\-_]*?(\d{4})[\s\-_]+(\d{4,8})/);
  if (m) return "CVE-" + m[1] + "-" + m[2];
  const bare = raw.trim().match(/^(\d{4})[\s\-_]+(\d{4,8})$/);
  if (bare) return "CVE-" + bare[1] + "-" + bare[2];
  return null;
}
