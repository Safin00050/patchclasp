# Patchclasp

Patchclasp is a verifiable vulnerability advisory workbench built on the MITRE CVE Program, the U.S. CISA Known Exploited Vulnerabilities catalog, and Primus zkTLS. It reads the live MITRE CVE record for a CVE identifier together with its CISA KEV entry, then seals that advisory snapshot into a tamper evident receipt that anyone can check later.

Security engineers, auditors, and response teams can open an advisory dossier, compare two advisories side by side, follow the live KEV feed with its remediation deadlines, and confirm that a sealed receipt has not been altered.

## What it does

* **Advisory dossiers.** Search a CVE identifier and read the title, description, assigner, publication dates, CVSS score and vector, CWE weakness mapping, affected products and versions, references, and the CISA KEV listing with its due date, required action, and known ransomware use.
* **Side by side comparison.** Place two advisories next to each other and see the severity difference, which one scores higher, and which one ranks higher for remediation urgency.
* **Live KEV threat feed.** Browse and filter the current CISA Known Exploited Vulnerabilities catalog by vendor, product, or keyword, and open any entry as a dossier.
* **Vendor directory.** See live KEV advisory counts for eight widely deployed vendors and jump straight to a vendor's newest exploited advisory.
* **Primus zkTLS receipts.** Each sealed snapshot carries a Primus proxytls attestation for the same CVE identifier, including the attestor address, the attestation signature, and the attested timestamp.
* **Independent verification.** A receipt page recomputes the SHA256 digest, checks the HMAC signature, and rechecks the Primus attestation signature. A changed payload is rejected.
* **Sign in.** Connect one of sixteen Web3 wallets, or continue with a Discord ID, Gmail address, or X handle. The session label is attached to receipts you seal.

## How the proof works

The dossier itself is read from the official MITRE CVE Services v5 record and the CISA KEV catalog. The MITRE record endpoint does not complete inside the Primus proxytls engine, so the live attestation targets the official OSV.dev vulnerability API for the same CVE identifier. OSV.dev is the Open Source Vulnerabilities service operated by Google. The attested request carries that CVE identifier, and the revealed identifier ties the signed response back to the advisory shown in the dossier. The receipt also stores a SHA256 digest of the sealed advisory snapshot.

When the Primus application credentials are not configured, Patchclasp runs in Preview Mode and seals receipts with the SHA256 digest and HMAC signature only.

## HTTP API

* `GET /api/status` reports whether live Primus zkTLS mode is active, along with KEV catalog and MITRE service health.
* `GET /api/health` reports the service health.
* `GET /api/advisory` loads a live advisory dossier for a CVE identifier.
* `GET /api/kev` lists entries from the live CISA KEV catalog.
* `GET /api/vendors` lists KEV advisory counts for the vendor directory.
* `POST /api/attest` seals an advisory receipt for one CVE.
* `POST /api/compare` seals a comparison receipt for two CVEs.
* `GET /api/receipts` followed by a receipt identifier loads a stored receipt with its verification result.
* `POST /api/verify` checks a receipt and reports whether it is authentic or tampered.
* `GET /api/ledger` lists recent sealed receipts.

## Configuration

Live Primus zkTLS attestation uses the Patchclasp Primus application ID and application secret, supplied as server environment variables named `PATCHCLASP_PRIMUS_APP_ID` and `PATCHCLASP_PRIMUS_APP_SECRET`. An optional Vercel Blob read and write token, `BLOB_READ_WRITE_TOKEN`, stores receipts in Vercel Blob in production. Without that token, receipts are kept in a local file for development and preview. Never commit credential values to the repository.

## Running locally

```bash
npm install
npm run build
npm run start
```
