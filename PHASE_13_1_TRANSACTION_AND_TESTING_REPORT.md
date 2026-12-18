# Phase 13.1 transaction and testing report

## PASS — Actual trusted order and inventory

The TypeScript build loaded the real `placeOrder` and `dashboardOperator` functions in `demo-lipsak-97e24`. The 30 isolated integration checks covered simple checkout, required and mismatched variation identity, invalid stock and prices, authoritative attributes, multi-variation lines, transaction rollback, competing orders, replay, price changes, private sale movement writes, Parent Order and Split Orders, and COD pending state. [Firestore documents and movements](phase_13_1_evidence/order-inventory.json)

- A purchase of 2 and Stock In of 5 took the same variation from 6 to 9.
- A purchase of 2 and Stock Out of 2 then took it from 9 to 5.
- Competing purchases of 3 from a stock of 4 committed one order, leaving 1.
- Duplicate checkout and adjustment requests applied each original change once. Reusing a successful adjustment ID with a different delta failed.
- When the cheapest stocked offer was exhausted, the product projected the next available row. Restocking a cheaper variation changed the pair again. Exhaustion of all rows yielded `stock: 0`, `price: 0`, and `salePrice: 0`.

## PASS — Chrome and cross-client verification

Six actual Chrome workflows passed. The browser published a sparse variable product with private opening records and downloadable main and variation images. The product started with 11 units and the 32.00 / 27.50 offer. A variation price edit changed it to 35.25 / 29.50. Stock In and Stock Out brought it to 12 units. A real checkout of 9 exhausted that row, leaving 3 units and the 31.00 / 0 offer. The reloaded panel displayed the authorized SubOrder reference and denied the other store’s direct route. [Browser logs](phase_13_1_evidence/browser.json) · [Product and media evidence](phase_13_1_evidence/documents.json)

RTL inventory layout passed at all three widths with zero header or main overflow, zero JavaScript exceptions and zero blocked network requests on the final run. [Sale movement screenshot](phase_13_1_evidence/customer-sale-movement.png) · [900 px](phase_13_1_evidence/inventory-900.png) · [1024 px](phase_13_1_evidence/inventory-1024.png) · [1440 px](phase_13_1_evidence/inventory-1440.png)

Six cross-client checks used the Chrome-created product, the existing Flutter factories and controllers, the category query shape, the card and Details widgets, and the Flutter image decoder. They proved starting price, price range, selected sale and regular prices, distinct variation cart lines, unavailable display, and existing image compatibility. [Flutter contract runner output](phase_13_1_evidence/customer-contract.txt)

## PASS — Affected regression checks

- Authorization 75/75, product and Storage 43/43, variation and inventory 48/48. The amended publication assertion checks the approved stock and matching price pair. Existing denial checks were preserved. [Authorization](phase_13_1_evidence/authorization.json) · [Product and media](phase_13_1_evidence/product-media-security.json) · [Variation and inventory](phase_13_1_evidence/variation-inventory-security.json)
- Focused Flutter product, cart and order suite 29/29. An additional 8 catalog and model checks passed after the bounded-price-search correction. Dashboard Dart analysis and assertions, Flutter scoped analysis, TypeScript build, backend monetary unit checks 3/3, JS boundary tests 8/8, and Jaspr build passed. The tracked browser bundle SHA-256 is `9030530397860783132c19fadb2b8dd94d41b53e0eba27551a87eb8fae29f04b`. [Flutter tests](phase_13_1_evidence/flutter-tests.txt) · [Catalog and model checks](phase_13_1_evidence/catalog-tests.txt) · [Flutter analysis](phase_13_1_evidence/flutter-analysis.txt)
- Initial environment and implementation failures were corrected before the passing runs. This included the SDK timestamp import, GetStorage test file contention, the Flutter Details range formatting, and loopback image fixtures for browser network verification.

## NOT TESTED — Deliberately excluded

No Android Emulator was needed. Widget and cross-client tests rendered and decoded the affected details without a mobile runtime. Unrelated customer journeys and full legacy checkout suites were outside the focused scope. The global search candidate-limit branch did not receive a dedicated high-volume emulator fixture. The emulator session was stopped, and both isolated checkout flags were restored to `false` and read back. [Checkout flag evidence](phase_13_1_evidence/checkout-disabled.txt)

Production, rollout, and backfill were outside test scope. Full catalog server-side price search remains a contract blocker.

