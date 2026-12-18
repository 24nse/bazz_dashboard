# Catalog management security

## Trusted boundaries

**PASS.** The existing `dashboardOperator` callable remains the only dashboard authorization boundary. It runs in the demo suite and verifies the Firebase token, account and live administrator claim. The new management branch whitelists the three canonical collections, rejects unknown actions and fields, and keeps all hard deletion unavailable. Owner updates read authoritative membership in the same Firestore transaction as the document and exact revision. A stale form cannot overwrite another edit. A repeated create uses the same immutable document ID and receives an already-exists response.

- **Stores.** Owners are limited to the documented profile fields of an actively assigned store. Creation, activation, verification and the original grant or revoke operation require an administrator. Aggregate values, creation timestamp and document identity are server-owned.
- **Categories.** Administrators alone edit the category fields. The ancestor chain is read transactionally and cannot include a missing ancestor or cycle. ProductCategory rows and direct product references retain their existing IDs.
- **Brands.** Administrators alone edit definitions and add category associations. The transaction validates the target category and checks both supported legacy spellings for duplicate edges. A canonical deterministic relationship ID protects concurrent duplicate adds. The transaction leaves the brand untouched if the requested edge is invalid.
- **Images.** Writes accept references under the contract. There is no new Storage writer or policy. Existing administrator SDK privileges and storefront reads follow the original customer rules.

See the [field allowlists and serialization contract](CATALOG_MANAGEMENT_CONTRACT.md) and [callable implementation](emulator/catalog.js).

## Focused checks

**PASS — 41 of 41.** Real Auth, Functions and Firestore emulator tests exercised denied anonymous and customer sessions, admin creation, concurrent duplicate create, owner A and B, multi-store scope, forged store IDs, protected field changes, stale revision, revocation, invalid IDs and coordinates, invalid image references, invalid and circular parent relationships, duplicate canonical and legacy brand edges, atomic failure, hard delete denial and direct owner or customer SDK write denial. The same owner token and a fresh document revision failed after membership revocation. [Security results](phase_12_3_evidence/security.json)

## Remaining decisions

**BLOCKED for production.** The original local rules allow direct administrator SDK writes to Stores, Categories, Brands and relationship collections. Those writers can bypass the callable's validation, reference and revision checks. Production needs an explicit administrator write policy and deployed rules review before relying on these invariants outside the dashboard. Public documents remain public. Emulated tokens and SDK rule checks provide isolated evidence only. No rule change, vendor write grant or Storage policy change was required. [Phase 12.4 readiness](PHASE_12_4_READINESS_REPORT.md)
