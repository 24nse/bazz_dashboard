# Phase 14 · Vendor orders and fulfillment

**PASS for the approved isolated slice. Production BLOCKED.** The owner approved the store-scoped proposal after read-only review. Work started on clean dashboard `main` at `3a4df67` (ahead one) and customer `main` at `bc55ed1`. No branch, commit, push, deployment or customer data migration was performed.

## Outcome

The dashboard had four hard-coded rows, a disabled sidebar entry and no active Jaspr order route. It now reads actual checkout snapshots, paginates, filters and searches by exact reference, displays scoped details, and records authorized preparation and delivery confirmations. The RTL card, table, sidebar and navigation patterns are retained. The customer copy and parent progress together. The customer details screen reads the price stored by the trusted writer.

A store owner can prepare only their own selected split. Two owners independently prepared their store orders in Chrome. The administrator confirmed shipping and delivery. COD remained pending. The [integration report](VENDOR_ORDER_INTEGRATION_REPORT.md) describes the records, [status contract](ORDER_STATUS_AND_AGGREGATION_CONTRACT.md) the transaction, [privacy report](ORDER_AUTHORIZATION_AND_PRIVACY_REPORT.md) the response boundaries and [testing report](PHASE_14_TESTING_REPORT.md) the verified outcomes and limitations.

## Changes by repository

**Dashboard**

- `emulator/dashboard.js`, `emulator/orders.js`, `emulator/inventory.js` dispatch authenticated requests, restrict data, validate membership and perform audited transitions.
- `lib/app.dart`, `lib/components/sidebar.dart`, `lib/core/config/feature_flags.dart`, `web/404.html` and `web/index.html` enable the orders route, direct links and refresh under the current hosting base.
- `lib/components/recent_orders.dart`, `lib/pages/orders_page.dart`, `lib/pages/inventory_panel.dart`, `lib/services/firebase_service.dart` and `web/firebase.js` share scoped data, show actual order states and submit confirmed operations. `web/main.client.dart.js` is the generated bundle verified in Chrome.
- `scripts/dashboard_emulators.js`, `scripts/verify_orders.py`, `scripts/verify_browser.js`, `scripts/verify_orders_browser.js`, `scripts/verify_variation_browser.js`, `test/orders_security.js`, `test/contract_alignment.js` and `test/firebase_service_test.js` cover isolated staging, scopes, direct rules, replay, concurrency, movement reference privacy and browser behavior. Prior expectations of a raw seller-visible split ID were replaced with exact stored movement, split revision and opaque-reference checks.
- Six Phase 14 reports, [evidence](phase_14_evidence/) and five shared documents record status, context, decisions, history and dependencies.

**Customer**

- `lib/features/shop/models/order_model.dart` handles trusted and older line-price names while preserving snapshot identity.
- `lib/features/shop/screens/order/order.dart` and `lib/features/shop/screens/order/order_details.dart` refresh existing GetX data, scoped by customer and order.
- `test/features/shop/screens/order_fulfillment_test.dart` verifies parsing, refresh, status presentation and pending COD. The shared cart model, trusted TypeScript source, rules and Storage remain unchanged.

## Boundary

**PARTIAL** for historical data coverage and production operational readiness. Older inconsistent records are blocked from transition. The global catalog price-query decision is separate. The isolated reference key is disposable. Physical shipment, receipt and collection were not performed. No restoration, cancellation, refunds, settlements, delivery pricing, customer contact disclosure to vendors or analytics work was introduced. [Next-phase readiness](PHASE_15_READINESS_REPORT.md) is informational only.
