export interface AffectedProduct {
  vendor: string;
  product: string;
  versions: string[];
}

export interface WeaknessRef {
  id: string;
  idDisplay: string;
  name: string;
}

export interface ReferenceLink {
  url: string;
  label: string;
  host: string;
}

export interface CvssMetric {
  version: string;
  score: number;
  severity: string;
  vector: string;
  vectorDisplay: string;
  breakdown: { label: string; value: string }[];
}

export interface KevEntry {
  cveId: string;
  cveDisplay: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  shortDescription: string;
  dateAdded: string;
  dateAddedDisplay: string;
  dueDate: string;
  dueDateDisplay: string;
  knownRansomwareCampaignUse: string;
  ransomwareLinked: boolean;
  requiredAction: string;
  cwes: string[];
}

export interface AdvisoryDossier {
  cveId: string;
  cveDisplay: string;
  title: string;
  description: string;
  state: string;
  assigner: string;
  datePublished: string;
  datePublishedDisplay: string;
  dateUpdated: string;
  dateUpdatedDisplay: string;
  cvss: CvssMetric | null;
  weaknesses: WeaknessRef[];
  affected: AffectedProduct[];
  references: ReferenceLink[];
  sourceUrl: string;
  kev: KevEntry | null;
  kevListed: boolean;
}

export interface VendorSummary {
  slug: string;
  name: string;
  logo: string;
  kevVendor: string;
  kevCount: number;
  ransomwareCount: number;
  flagshipCve: string;
  flagshipDisplay: string;
  flagshipProduct: string;
}

export interface PrimusAttestationRecord {
  recipient: string;
  timestamp: number;
  data: string;
  request: { url: string; method: string; header: string; body: string };
  reponseResolve: { keyName: string; parseType: string; parsePath: string }[];
  attestors: { attestorAddr: string; url: string }[];
  signatures: string[];
  attConditions: string;
  additionParams: string;
}

export interface SourceProofRecord {
  mode: "live" | "preview";
  verified: boolean;
  algorithm: "proxytls";
  sourceLabel: string;
  sourceUrl: string;
  attestedCveIds: string[];
  attestorAddress: string | null;
  attestationTimestamp: number | null;
  responseDigestSha256: string;
  attestation: PrimusAttestationRecord | null;
  note: string;
}

export interface AdvisorySubject {
  cveId: string;
  cveDisplay: string;
  title: string;
  assigner: string;
  datePublished: string;
  dateUpdated: string;
  cvssScore: number | null;
  cvssSeverity: string;
  cvssVersion: string;
  cvssVector: string;
  weaknesses: string[];
  affectedSummary: string[];
  kevListed: boolean;
  kevDateAdded: string | null;
  kevDueDate: string | null;
  ransomwareUse: string;
  requiredAction: string;
  vendorProject: string;
  product: string;
}

export interface ComparisonSubject {
  left: AdvisorySubject;
  right: AdvisorySubject;
  severityDelta: number | null;
  higherSeverityCve: string;
  moreUrgentCve: string;
  urgencyNote: string;
}

export interface PatchclaspReceiptPayload {
  id: string;
  kind: "advisory" | "comparison";
  issuedAt: string;
  issuedAtDisplay: string;
  issuer: string;
  actorLabel: string;
  sourceProof: SourceProofRecord;
  subject: AdvisorySubject | ComparisonSubject;
  snapshotHashSha256: string;
}

export interface SignedPatchclaspReceipt {
  payload: PatchclaspReceiptPayload;
  digestSha256: string;
  signatureHmac: string;
}

export interface LedgerEntry {
  id: string;
  kind: "advisory" | "comparison";
  title: string;
  subtitle: string;
  issuedAt: string;
  issuedAtDisplay: string;
  mode: "live" | "preview";
  digestShort: string;
}
