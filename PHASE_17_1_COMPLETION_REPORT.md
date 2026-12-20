# BAZZ · Phase 17.1 Dashboard commercial readiness

**PASS in isolation · 20 December 2026 · Production BLOCKED**

## Starting point and scope

Dashboard only, `main` at `fe507b8`, five commits ahead of `origin/main`. Clean index and working tree at entry. Phase 16 end-to-end acceptance is inherited. This run used the final Dashboard-local 16.3 handoff, the existing compiled baseline and the approved read-only Chrome journey. No other checkout was accessed.

## Findings and changes

- **Identity and navigation** — [app.dart](lib/app.dart), [index.html](web/index.html), [404.html](web/404.html), [operator_gate.dart](lib/pages/operator_gate.dart), [sidebar.dart](lib/components/sidebar.dart) and [header_bar.dart](lib/components/header_bar.dart) replace legacy marketplace branding with BAZZ. Removed the static four-notification badge, inert global search and shortcut hint, placeholder preview and unsupported PRO badge. Kept the real role, store name, period controls, product count, creation and logout. The sidebar now reports product loading or failure without implying continuous sync.
- **Overview** — [dashboard_page.dart](lib/pages/dashboard_page.dart), [kpi_cards.dart](lib/components/kpi_cards.dart), [top_products.dart](lib/components/top_products.dart) and [quick_actions.dart](lib/components/quick_actions.dart) clarify stock alerts, avoid ranking an unordered product sample as newest and keep the working shortcut. Existing scoped order counts, charts, recent orders and search are connected. No invented sales or collection metric.
- **Products** — [products_page.dart](lib/pages/products_page.dart), [inventory_providers.dart](lib/features/inventory/presentation/providers/inventory_providers.dart) and [product_model.dart](lib/features/inventory/data/models/product_model.dart) replace field names, empty vendor labels and abbreviated IDs with authorized names and SKUs. Removed the duplicate document count, real-time claim, stock-photo fallback and inert selection, deletion and activation controls. Counts show a dash while refreshing. The product status remains visible. Variable prices use the stored starting offer or show unavailable when sold out. Narrow tables group store and category under the product.
- **Forms and stock** — [add_product_page.dart](lib/pages/add_product_page.dart), [product_variation_editor.dart](lib/pages/product_variation_editor.dart), [catalog_page.dart](lib/pages/catalog_page.dart) and [inventory_panel.dart](lib/pages/inventory_panel.dart) use business labels, named edit headings, local discount previews, explicit draft state, permission messages and readable movement times. Chrome inspection prompted a second build to correct RTL select arrows and the 900 px ledger date column.
- **Orders** — [recent_orders.dart](lib/components/recent_orders.dart) and [orders_page.dart](lib/pages/orders_page.dart) distinguish fulfillment, payment method, payment status and store totals. Preserved opaque owner references, restricted responses and all server checks. No schema, serializer, rules, backend, flags or dependencies changed.

## Fresh focused verification

- **PASS** — Targeted `dart analyze` on 17 modified Dart files and [product_display_test.dart](test/product_display_test.dart) found no issues. `dart run test/product_display_test.dart` passed 9 price-label checks. `node --test test/order_metrics_test.js` passed 5 period checks. `jaspr build` succeeded. [Analysis](.build/phase_17_1/evidence/analysis-final.txt) · [Prices](.build/phase_17_1/evidence/prices.txt) · [Periods](.build/phase_17_1/evidence/metrics.txt) · [Build](.build/phase_17_1/evidence/build-final.txt)
- **Inherited warnings** — Removed builder options were ignored and Jaspr warned about the unset styles option. Both messages also appear in the earlier local 16.1 build log. No unrelated configuration changes.
- **PASS** — Chrome 159 used the compiled Jaspr bundle, isolated profile and real form input. The final run recorded 48 checks, 49 viewport observations and 57 screenshots with zero browser exceptions. [Summary](.build/phase_17_1/evidence/summary.json) · [Browser log](.build/phase_17_1/evidence/final-browser.json)
- **Administrator** — Verified analytics and recent orders, both products and images, scoped store switching, unsaved form preview and discard, Stores, Categories, Brands, Orders and exact lookup. [Order detail](.build/phase_17_1/evidence/after-order-detail-1440.png) showed the delivered parent, two delivered groups of SAR 100 and SAR 170, SAR 270 total and COD pending. Reload restored the same session and order.
- **Owners** — Signed out between accounts. A saw only the shirt, 11 units and [three movements](.build/phase_17_1/evidence/after-owner-a-inventory-900.png). B saw only the hoodie, 7 units, [four movements](.build/phase_17_1/evidence/after-owner-b-inventory-900.png) and [Red/M 4, Blue/L 3, Red/L 0](.build/phase_17_1/evidence/after-owner-b-edit-1440.png). Each saw one delivered split, no transition, no other store, parent details, customer fields or financial data. Amounts were reconciled in the admin UI and persisted splits. Both foreign references returned 403. Global category and brand records were read-only. Delayed product requests did not leak across store or account changes.
- **Desktop and states** — Verified RTL, header controls, long text, navigation and page overflow at 900, 1024 and 1440 px. Tested a real [empty search](.build/phase_17_1/evidence/after-empty-search-900.png), [permission denial](.build/phase_17_1/evidence/after-denied-900.png), a deliberately [delayed refresh](.build/phase_17_1/evidence/after-products-loading.png), a browser-level [network failure](.build/phase_17_1/evidence/after-products-error.png) and successful retry. The wide variation editor retains its own horizontal scroll.

## Private before and after screenshots

Keep the entire ignored `.build/phase_17_1/` directory local. These links open the actual Chrome captures.

- Login — [Before](.build/phase_17_1/evidence/before-login.png) · [After](.build/phase_17_1/evidence/after-login-1440.png)
- Overview and header — [Before](.build/phase_17_1/evidence/before-overview.png) · [After](.build/phase_17_1/evidence/after-overview-today.png)
- Products at 900 px — [Before](.build/phase_17_1/evidence/before-products-900.png) · [After](.build/phase_17_1/evidence/after-products-900.png)
- Products at 1440 px — [Before](.build/phase_17_1/evidence/before-products.png) · [After](.build/phase_17_1/evidence/after-products-1440.png)
- Product form — [Before](.build/phase_17_1/evidence/before-form.png) · [After](.build/phase_17_1/evidence/after-form-1440.png)

## Data integrity and cleanup

**PASS** — A private copy of the 16.3 export ran on `127.0.0.1` with Auth, Firestore, Storage and Functions for `demo-lipsak-97e24`, bucket `lipsak-97e24.firebasestorage.app`, region `me-central1`. Only `dashboardOperator` was loaded. Both order-placement and delivery-pricing gates remained false. No session injection, credential resets or business writes.

[Before](.build/phase_17_1/evidence/before.json) and [after](.build/phase_17_1/evidence/after.json) agreed on all 40 documents. Canonical Firestore SHA-256 was `5ec3be1938c78df20ce9ad8a55125dedd716f75e8e2569ec38d0b1044031cd27` both times. Parent `grlSO7tptMCNm44xrR3x` matched its customer copy exactly. One parent, two splits, seven movements and ten history events remained. Catalog, prices, stock, delivery and pending COD were unchanged. Rechecked four accounts, three Storage objects, original media hashes and all 13 export file checksums. The private browser profile was removed. After normal shutdown, the remaining Windows Firestore process was matched to this task's import and stopped. [All ports closed](.build/phase_17_1/evidence/shutdown.json).

## Boundary and handoff

- **PASS** — `git diff --check` and changed-file review. Same branch, HEAD and five-commit lead. Twenty tracked files modified including [CURRENT_PHASE.md](docs/CURRENT_PHASE.md), plus this report and the new price test untracked. Nothing staged, committed, pushed or deployed.
- **PARTIAL** — Commercial presentation covers the approved operational screens. Original test names and images remain. Professional demo content is deferred.
- **NOT TESTED** — Save, upload, inventory mutation, checkout, fulfillment transitions, customer runtime, full historical suites, staging and production. Prior write-path results remain inherited.
- **BLOCKED** — Production readiness. Phase 17.2 is ready for a separate decision and has not started.
