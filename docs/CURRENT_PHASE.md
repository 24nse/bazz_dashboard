# Current state · Phase 13.1

**PARTIAL · Targeted verification PASS · Production NO-GO**

The owner approved focused verification and a search recommendation. That scope is complete. Product changes, Firebase fields, indexes, data repair and Phase 14 require separate approval. See the [verification report](PHASE_13_1_VERIFICATION.md) and [roadmap](PROJECT_ROADMAP.md).

## Current checkout and evidence

- During verification the observed local branches advanced to dashboard `main` at `cb0f177` and customer `main` at `bc55ed1`. The dashboard commit subject says Phase 13.2 and includes coordination documents and tests. This does not establish a new product scope. The earlier untracked TypeScript projection is now included in the customer commit. Recheck both working trees before further work.
- **PASS** — With positive parent price and quantity, missing, empty and unknown variation IDs produced no writes. A valid ID committed one pending COD order and one linked sale. Both local gates were restored and a fresh authenticated disabled probe passed.
- **PASS for characterization** — One Flutter test with 15 checkpoints reproduced 499, 500 and 501 candidate behavior using Firestore Emulator. A full page at document 500 hid an offer of 82 behind 24 results at 90. Sparse results instead triggered a narrowing message. Large scopes can overread and mixed legacy brand paths can omit records.
- **PARTIAL** — Global price ordering and stable pagination remain unresolved. The proposed indexed amount in minor units, scope coverage, substring behavior, treatment of sold-out simple items and legacy rollout require a separate decision. No field, index or migration was implemented.
- **BLOCKED for release** — Production registration, deployment, direct admin write privileges, legacy reconciliation, media rules and physical acceptance remain open. The inventory UI displays the store's split reference while the callable still returns both order IDs. Inventory access grants no order-management permission.

## Earlier isolated results · inherited

- **PASS in isolation** — The [product writer](../emulator/product_writer.js) and [inventory transactions](../emulator/inventory.js) use the shared projection. Checkout requires the selected variation, recomputes aggregate and cheapest stocked offer, and records sales with the trusted order. [30 transaction checks](../phase_13_1_evidence/order-inventory.json) include concurrent purchase and adjustment results of 6 − 2 + 5 = 9 and 9 − 2 − 2 = 5, replay and rollback.
- **PASS in isolation** — [Six Chrome scenarios](../phase_13_1_evidence/browser.json) and [saved product evidence](../phase_13_1_evidence/documents.json) show 11 units at regular/sale 32.00/27.50, edit to 35.25/29.50, adjustments to 12 units and sale of 9 leaving 3 at 31.00/0. The tracked bundle matches the recorded SHA-256. [Sale history](../phase_13_1_evidence/customer-sale-movement.png) displays the store's split reference.
- **PASS in isolation** — [Six cross-client checks](../phase_13_1_evidence/customer-contract.txt), [29 focused Flutter tests](../phase_13_1_evidence/flutter-tests.txt), [eight catalog/model checks](../phase_13_1_evidence/catalog-tests.txt) and [Flutter analysis](../phase_13_1_evidence/flutter-analysis.txt). The narrower run overlaps the broader one. Security artifacts show [75 authorization](../phase_13_1_evidence/authorization.json), [43 product/media](../phase_13_1_evidence/product-media-security.json) and [48 variation/inventory](../phase_13_1_evidence/variation-inventory-security.json) checks. JS 8, backend 3, dashboard analysis, Jaspr and TypeScript builds are reported in the prior transaction report. No new passes are claimed.

## Next decision

Review the [search recommendation](PHASE_13_1_VERIFICATION.md) before approving any implementation. Preserve the current checkout and inventory behavior. Vendor order access still requires its own approved field and transition contract. A request for a prompt grants no implementation authority.
