# Current state · Phase 17.3.1 — Professional demo dataset

**PASS in isolation · 21 December 2026 · Production BLOCKED**

[Completion report](../PHASE_17_3_1_COMPLETION_REPORT.md) · [Private manifest](../.build/phase_17_3_1/handoff/manifest.json) · [Restore guide](../.build/phase_17_3_1/handoff/RESTORE.md) · [Chrome evidence](../.build/phase_17_3_1/evidence/create-browser.json)

The compiled Dashboard published a separate synthetic catalog through Chrome. Three owners each manage six products. All 18 products, 45 variations, 273 units, 51 opening movements, 60 Storage images and 21 local assets survived a fresh isolated import. All 123 Firestore documents matched before and after restore. Orders remain empty. The Phase 16.3 reference is unchanged.

Keep the ignored handoff private. Use a copy and preserve loopback image routing on 9199 and 19442. All task services are stopped. Phase 17.2 is an inherited isolated PASS. Phase 17.3.2 awaits separate authorization. Checkout, delivery pricing, production access and deployment remain disabled or unauthorized.

## Phase 17.1 · inherited Dashboard commercial readiness

**PASS in isolation · 20 December 2026 · Production BLOCKED**

[Completion report](../PHASE_17_1_COMPLETION_REPORT.md) · [Private acceptance summary](../.build/phase_17_1/evidence/summary.json)

The compiled BAZZ dashboard passed focused Chrome acceptance for the administrator and both store owners at 900, 1024 and 1440 px. Updated Arabic presentation, real product loading states, draft feedback, scoped names, prices and order payment labels. No authorization or persistence contracts changed.

A private copy of the Phase 16.3 handoff retained all 40 documents and the expected canonical digest before and after acceptance. The parent and both store orders remained delivered, COD pending at SAR 270. Stock, seven movements, ten fulfillment events and original images were unchanged. Task services are stopped. Keep the ignored `.build/phase_17_1/` evidence and protected material private.

Phase 16 end-to-end acceptance is inherited. No production checkout, deployment or release is authorized.

## Phase 16.3 · inherited dashboard fulfillment acceptance

**PASS in isolation · 20 December 2026 · Production blocked**

[UAT report](../PHASE_16_3_DASHBOARD_FULFILLMENT_UAT_REPORT.md) and [private local handoff](../.build/phase_16_3/handoff/manifest.json). The original Phase 16.2 order `grlSO7tptMCNm44xrR3x`, both splits and the customer copy are delivered. COD remains pending at SAR 270. Stock is 11 shirts and 7 hoodies, with all seven original inventory movements unchanged.

The fresh import verified 40 documents and ten history receipts. Keep the entire ignored `.build/phase_16_3` directory private. Services are stopped. The next customer check must read the same order without checkout. Phase 16.4 has not started.

## Phase 16.1 · inherited dashboard user acceptance

**PASS in isolation · 20 December 2026 · Production blocked**

[Acceptance report](../PHASE_16_1_UAT_REPORT.md) and [private local handoff](../.build/phase_16_1/manifest.json). Both products were published in Chrome. Store A has 12 shirts and Store B has 8 hoodies. Restored the export and verified all four identities, 20 documents, five inventory movements and three Storage objects. The admin's next draft now survives a store-list refresh within the same scope.

Keep the ignored `.build/phase_16_1` directory intact. All services stopped. Customer testing has not started. Android image routing and the customer checkout backend remain separate dependencies.

## Phase 15 · inherited operational analytics

**PASS in isolation · Production BLOCKED · 20 December 2026**

Dashboard `main` at `5d2fae4` was two commits ahead of `origin/main`. Ten modified and three untracked files already contained the callable, bridge, scoped providers, dashboard components and initial tests. Preserved that work and Phase 14 order handling, recent orders, inventory and session isolation. Completed count reconciliation, response validation, distinct failure states, focused verification and the dashboard-only workflow. Final tree has 14 modified and five untracked files, all unstaged.

## Working files

- Callable and staging · [dashboard.js](../emulator/dashboard.js), [orders.js](../emulator/orders.js), [order_metrics.js](../emulator/order_metrics.js), [dashboard_emulators.js](../scripts/dashboard_emulators.js).
- Web · [firebase.js](../web/firebase.js), [order_metrics.dart](../lib/services/order_metrics.dart), [dashboard_page.dart](../lib/pages/dashboard_page.dart), [header_bar.dart](../lib/components/header_bar.dart), [kpi_cards.dart](../lib/components/kpi_cards.dart), [revenue_chart.dart](../lib/components/revenue_chart.dart), [category_sales.dart](../lib/components/category_sales.dart).
- Verification · [firebase_service_test.js](../test/firebase_service_test.js), [order_metrics_test.js](../test/order_metrics_test.js), [order_metrics_emulator.js](../test/order_metrics_emulator.js), [verify_browser.js](../scripts/verify_browser.js), [verify_metrics_browser.js](../scripts/verify_metrics_browser.js).
- Workflow · [AGENTS.md](../AGENTS.md), [ENGINEERING_RULES.md](ENGINEERING_RULES.md) and this status file.

## Reporting contract

- `dashboardOperator` serves `orders.metrics` after live account and scope checks. Explicit admin platform requests count root `Orders` parents once. Store requests count `SubOrders` by stored `storeId`, with current owner membership checked within the read-only transaction. Responses contain period, timestamp, counts and trend only.
- Use `orderDate` from UTC+3 midnight through the server clock. Today is hourly, the last 7 and 30 calendar dates include today, and the current year is monthly. Current `processing` includes accepted, preparing and ready splits. Add shipped and delivered for the non-cancelled total. Stock remains independent. No COD collection is inferred.
- At most 35 Firestore count queries per request, up to five concurrent trend queries. Empty scopes skip status and trend queries. Reconcile all dated records, cancellations, status totals and buckets. Reject incomplete counts or time axes. No order pagination or order documents enter the analytics response.

## Fresh verification

- **PASS** — [14 JS checks](../build/phase_15/evidence/unit.txt) and [isolated callable checks, Dart analysis and Jaspr build](../build/phase_15/evidence/verification.txt). Platform totals were 29, 31, 33 and 35. Today's two stores counted 28 and 2 with one shared parent. Checked all periods, customer-copy exclusion, forged scope, revoked membership, stale admin claims, malformed records and response allowlists.
- **PASS** — [10 Chrome checks](../build/phase_15/evidence/browser.json) including matching charts, stock, rapid scope/account/period changes, loading, empty, actual denial and injected failure/truncation. RTL screenshots at [900](../build/phase_15/evidence/metrics-900.png), [1024](../build/phase_15/evidence/metrics-1024.png) and [1440](../build/phase_15/evidence/metrics-1440.png) px. Evidence is local and ignored by Git.
- Only loopback Auth, Firestore and Functions ran for `demo-lipsak-97e24`. The standard launcher needs external rules, Functions packages and TypeScript sources. Used dashboard-local staged Firestore rules, compiled `order_math.js` and `inventory_projection.js`, and offline cached packages. Only the dashboard callable was loaded. Checkout stayed disabled. All test ports closed after targeted Firestore cleanup.
- **NOT TESTED** — Production indexes, load, staging or legacy records lacking a valid creation timestamp. Verify `Orders(orderType, status, orderDate)` and collection-group `SubOrders(storeId, orderType, status, orderDate)` plus the store/date scope index before release. No other checkout, production access, rule/index changes, migrations or deployment.

## Phase 14 · inherited

The approved store fulfillment slice is implemented locally on top of dashboard `3a4df67` and customer `bc55ed1`. See [completion](../PHASE_14_COMPLETION_REPORT.md), [integration](../VENDOR_ORDER_INTEGRATION_REPORT.md), [transition contract](../ORDER_STATUS_AND_AGGREGATION_CONTRACT.md), [privacy](../ORDER_AUTHORIZATION_AND_PRIVACY_REPORT.md) and [test evidence](../PHASE_14_TESTING_REPORT.md).

### Phase 14 results

- **PASS** — Scoped parent and split reads, preparation, administrator shipment and delivery, history, replay, conservative aggregation, copy refresh and unit-price compatibility. The owner-facing inventory response now uses the same masked store reference as orders.
- **PASS** — 43 order checks, 75 access regressions, 30 checkout and inventory checks, 10 Chrome scenarios, 9 JS tests, 6 Flutter tests and 3 backend unit tests. Both local gates restored and verified by a fresh authenticated denial. The Windows Firestore process needed targeted cleanup after emulator shutdown.
- **PARTIAL** — Global catalog price ordering and stable pagination still require a separate [search decision](PHASE_13_1_VERIFICATION.md). The positive-parent checkout tests and high-volume characterization are inherited. No catalog schema, search index or data migration changed here.
- **BLOCKED for release** — Staging, deployed indexes, IAM, durable key management, legacy reconciliation, existing direct admin product writes, media policies, production registration and physical acceptance remain open. COD collection and delivery pricing are unapproved.

### Earlier isolated results · inherited

- **PASS in isolation** — The [product writer](../emulator/product_writer.js) and [inventory transactions](../emulator/inventory.js) use the shared projection. Checkout requires the selected variation, recomputes aggregate and cheapest stocked offer, and records sales with the trusted order. [30 transaction checks](../phase_13_1_evidence/order-inventory.json) include concurrent purchase and adjustment results of 6 − 2 + 5 = 9 and 9 − 2 − 2 = 5, replay and rollback.
- **PASS in isolation** — [Six Chrome scenarios](../phase_13_1_evidence/browser.json) and [saved product evidence](../phase_13_1_evidence/documents.json) show 11 units at regular/sale 32.00/27.50, edit to 35.25/29.50, adjustments to 12 units and sale of 9 leaving 3 at 31.00/0. That earlier bundle was since superseded. [Sale history](../phase_13_1_evidence/customer-sale-movement.png) displays the store's split reference.
- **PASS in isolation** — [Six cross-client checks](../phase_13_1_evidence/customer-contract.txt), [29 focused Flutter tests](../phase_13_1_evidence/flutter-tests.txt), [eight catalog/model checks](../phase_13_1_evidence/catalog-tests.txt) and [Flutter analysis](../phase_13_1_evidence/flutter-analysis.txt). The narrower run overlaps the broader one. Security artifacts show [75 authorization](../phase_13_1_evidence/authorization.json), [43 product/media](../phase_13_1_evidence/product-media-security.json) and [48 variation/inventory](../phase_13_1_evidence/variation-inventory-security.json) checks. JS 8, backend 3, dashboard analysis, Jaspr and TypeScript builds are reported in the prior transaction report. No new passes are claimed.

## Boundary

Phase 15 ends with dashboard verification. Further implementation, checkout, migration and release actions require separate approval.
