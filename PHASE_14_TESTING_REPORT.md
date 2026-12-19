# Phase 14 · Focused verification

**PASS · Approved local order workflows.** These runs used loopback project `demo-lipsak-97e24`, Auth 9099, Firestore 8080, Functions 5001 in me-central1, and Storage 9199 for the access regression. Browser assets used the existing harness on port 19442. The local environment reported Node 26.15.0, Dart 3.13.1, Flutter 3.47.1, Jaspr 0.23.5 and Firebase CLI 15.30.0. Production runtime parity is **NOT TESTED**.

## New results

- **PASS** — [43 order checks](phase_14_evidence/transactions.json) including real placeOrder grouping, scope, hidden fields, forged references and fields, stale revisions, concurrent acceptance replay, concurrent store changes, event protection, invalid transitions, copy mismatch rollback, unmodified pricing, COD and inventory. These checks cover 43 named scenarios, including grouped assertions.
- **PASS** — [75 access checks](phase_14_evidence/authorization.json) including membership, account status, direct rules and Storage. [30 order/inventory checks](phase_14_evidence/inventory-regression.json) include concurrency, oversell, projection, replay and movement integrity.
- **PASS** — [Dashboard analysis, 9 JS checks and Jaspr build](phase_14_evidence/dashboard-checks.txt). The generated tracked client was synchronized with the Chrome-tested build. The earlier build exposed a missing route allowlist during source review. Both hosting entry files were corrected before browser acceptance.
- **PASS** — [Affected Flutter analysis and 6 tests](phase_14_evidence/flutter-checks.txt) across the fulfillment, order controller and order success suites. Model tests use in-memory maps through the same factory used by Firestore. Browser and integration tests separately check actual customer-copy documents. The GetStorage files changed by existing tests were returned to their verified clean starting bytes.
- **PASS** — [TypeScript build and 3 order math tests](phase_14_evidence/backend-unit.txt). No trusted purchase logic was changed.
- **PASS** — [10 Chrome scenarios and browser log](phase_14_evidence/browser.json), [11 real checkout fixtures](phase_14_evidence/browser-fixtures.json) and [disabled-gate denial](phase_14_evidence/checkout-disabled.json). The list and details checks used Chrome headless with the compiled Jaspr client and actual callable. No browser exceptions or unexpected network targets were recorded. The existing Tailwind CDN production warning remains open.

## Browser evidence

- [Admin listing at 1440](phase_14_evidence/admin-list-1440.png) and [split detail at 1024](phase_14_evidence/admin-details-1024.png) cover filtering, paging, exact search and navigation.
- The store view was checked in RTL at [900](phase_14_evidence/owner-details-900.png), [1024](phase_14_evidence/owner-details-1024.png) and [1440](phase_14_evidence/owner-details-1440.png) with no page-level horizontal overflow.
- [Acceptance](phase_14_evidence/owner-accepted.png), [stale form](phase_14_evidence/stale-refresh.png), [foreign reference rejection](phase_14_evidence/foreign-reference-denied.png), [held genuine response](phase_14_evidence/orders-loading.png) and [masked inventory reference](phase_14_evidence/sale-reference.png) cover operator safety.
- [Administrator confirmation](phase_14_evidence/admin-delivered.png) shows the pending payment after delivery. All persons, contact details and orders in the screenshots are isolated test data.

## Reproduction and cleanup

Run from the dashboard root with the customer checkout path substituted for `<customer>`. The scripts use the preinstalled dependencies. Keep the specified ports private and free.

```powershell
rtk dart analyze
rtk node --test test/firebase_service_test.js
rtk jaspr build
rtk python scripts/verify_orders.py "<customer>" backend
rtk python scripts/verify_orders.py "<customer>" browser
rtk git diff --check
```

From the customer checkout run the affected source analysis and tests. Run `rtk npm test` in its functions directory.

```powershell
rtk dart analyze lib/features/shop/models/order_model.dart lib/features/shop/screens/order/order.dart lib/features/shop/screens/order/order_details.dart test/features/shop/screens/order_fulfillment_test.dart
rtk flutter test --no-pub --reporter expanded test/features/shop/screens/order_fulfillment_test.dart test/features/shop/controllers/order_controller_test.dart test/features/shop/screens/order_success_test.dart
rtk git diff --check
```

**PARTIAL · Windows runner teardown.** The first security run completed its assertions and restored both flags. A Firestore Java worker outlived Firebase CLI shutdown and prevented the first fresh probe from binding port 8080. A retry also encountered this worker. The runner now waits for release and fails closed. After checking the PID, isolated project and exact local rules path, only the workers started by this task were stopped. A separate `rtk python scripts/verify_orders.py "<customer>" probe` passed. The final Chrome run also completed its fresh disabled probe successfully after worker cleanup. The runner does not kill unrelated processes. If a worker persists on Windows, verify its ownership before stopping it and rerun the probe. The earlier rules-tool shutdown warning did not invalidate any HTTP assertions. Both generated checkout flags were checked false. Production checkout was never enabled.

**NOT TESTED** — Android runtime, live deployment, production indexes, migration and unrelated journeys. Focused Flutter model, GetX and widget coverage addressed customer rendering without an AVD. No previous full-suite totals are counted as new results. The existing product publication browser journey was not rerun. Its revised sale-reference assertion was exercised in the focused orders browser suite.
