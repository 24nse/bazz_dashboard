# Dashboard browser verification

**21 of 21 checks passed on the final release.** Chrome 159.0.8154.58 ran headlessly on Windows at 900 CSS px height, device scale 1, with a disposable browser profile. The harness served the active Jaspr client under `/bazz_dashboard/` on loopback and reproduced the static site's 404 fallback. It did not load a deployed dashboard.

[Browser results and console log](phase_12_1_evidence/browser.json) · [Final build and checks](phase_12_1_evidence/release-verification.txt) · [Harness](scripts/verify_browser.js)

The native output matched the tracked JavaScript, HTML, fallback and Firebase adapter. JavaScript SHA-256 was `35cc33579483ed53fc9708392b241149feb3204f7438316087c5c9d2a75326c7`.

## Desktop evidence

Each width had zero horizontal header overflow. The sidebar's right edge coincided with the viewport boundary. The Add Product link passed a browser hit test at every width and a mouse click at 1024 px. Below, coordinates and widths are CSS pixels. Table dimensions describe the table's own scroll area.

- [900 × 900](phase_12_1_evidence/products-900.png) — header action from x=24 to 144. Table content 819 in 556 available.
- [1024 × 900](phase_12_1_evidence/products-1024.png) — header action from x=24 to 164. Table content 819 in 680 available.
- [1152 × 900](phase_12_1_evidence/products-1152.png) — header action from x=24 to 187. Table content 819 in 814 available.
- [1280 × 900](phase_12_1_evidence/products-1280.png) — header action from x=24 to 158. Table content 942 in 942 available.
- [1366 × 900](phase_12_1_evidence/products-1366.png) — header action from x=24 to 170. Table content 1028 in 1028 available.
- [1440 × 900](phase_12_1_evidence/products-1440.png) — header action from x=24 to 181. Table content 1102 in 1102 available.

![Inventory at the previously failing 1024-pixel width](phase_12_1_evidence/products-1024.png)

## Journey and observability

- [Dashboard startup](phase_12_1_evidence/dashboard-1440.png) loaded both product fixtures. The browser's SDK separately read Stores, Products, Categories and Brands. The sidebar opened inventory and both product thumbnails decoded. Static charts, sample orders and non-inventory KPI values are presentation fixtures.
- [Store selection and SKU search](phase_12_1_evidence/store-search.png) selected store_02. Reload restored the store, search text and one matching product. A different Arabic title query isolated the other product after clearing the store. [No matches](phase_12_1_evidence/no-match.png) and [an empty store](phase_12_1_evidence/empty-store.png) had distinct outcomes.
- [Document preview](phase_12_1_evidence/product-preview.png) loaded simple-01. Back and Forward preserved location and filtered list state. A missing ID displayed a missing-record message. An unsupported route returned to the dashboard base.
- [The 1024 px form](phase_12_1_evidence/form-1024.png) received a real header click and title input. Numeric events changed the discount to 25% and department selection updated the category. Write controls remained disabled.
- [Loading](phase_12_1_evidence/loading.png) was captured by holding an actual Web SDK request at the bridge. For [the permission case](phase_12_1_evidence/permission-error.png), the harness temporarily substituted a protected Users document read for the product request. The local customer rules returned permission-denied. Restoring the real catalog call and clicking retry recovered the rows. This tests error propagation without changing public Products rules.
- No uncaught JavaScript exceptions or blocked off-target requests remained in the final log. The existing Tailwind CDN emitted a production-use warning. Browser presentation assets still require network access. No Firebase request was allowed outside loopback.

## Issues found during testing

A first denial test stayed in automatic retries. Disabling retries for the two read providers made the error visible. Two extended tests also reached the correct fallback URL but timed out waiting for local Firestore. Pausing the emulator connection on pagehide and enabling it on persisted pageshow resolved the observed sequence. A repeat using the fresh native build passed. These results cover local Chrome and the listed widths only. Hosted caching, other browsers, authenticated sessions and live Firebase remain unverified.

## Reproduction

Use the customer checkout with its installed Functions dependencies and image assets. From the dashboard root, run a fresh isolated emulator in one terminal. Set the customer path to the actual checkout, and keep the same variable available in the second terminal. The explicit Java locale avoids the project-ID regex initialization error observed on this host.

```powershell
$customer = 'C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk'
rtk proxy java '-Duser.language=en' '-Duser.country=US' -jar "$HOME/.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar" --host 127.0.0.1 --port 8080 --project_id lipsak-97e24 --single_project_mode --rules "$customer/firestore.rules"
```

In the second terminal, with ports 8080 and 19442 reserved for this test, run the following. Seeding is create-only and requires a fresh instance. The verifier replaces its PNG and JSON evidence. Set CHROME_PATH if Chrome is installed in another location.

```powershell
$customer = 'C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk'
rtk proxy dart pub get --offline
rtk proxy dart analyze lib test
rtk proxy dart --enable-asserts test/widget_test.dart
rtk proxy node --test test/firebase_service_test.js
rtk proxy jaspr build
rtk proxy node scripts/seed_products.js --emulator $customer
rtk proxy node scripts/verify_browser.js $customer
```

The [compatibility probe](scripts/catalog_contract_test.dart.template) runs in a scratch copy of the customer's lib, test, assets, pubspec.yaml and pubspec.lock. Resolve dependencies offline and run the original suite first. Copy the template into its test directory as catalog_contract_test.dart, the dashboard product and store model files beside it as web_product.dart and web_store.dart, and the [snapshot](phase_12_1_evidence/catalog.json) into the scratch root as catalog.json. With the same emulator running, use `rtk proxy flutter test --no-pub test/catalog_contract_test.dart`. No customer repository edits are required.
