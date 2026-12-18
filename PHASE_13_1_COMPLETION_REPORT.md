# Phase 13.1 completion report

**PARTIAL.** The inventory, checkout, product pricing and movement corrections passed in the isolated environment. Large global price searches remain blocked by the missing indexed offer projection. Scoped filters and available-offer comparisons continue to use the customer’s current product contract.

## Initial and final behavior

- **PASS — Checkout.** Phase 13 could leave a variable checkout without a mandatory variation ID. The trusted transaction now resolves product type and the exact selected row, rejects incompatible IDs, attributes, unavailable stock and malformed inventory, and calculates the price from the selected row.
- **PASS — Stock and price.** Variable products previously could retain a zero or stale top-level stock and price. Publication, edits, adjustments and checkout now write the aggregate and the cheapest available variation’s price pair in the same transaction as the nested state.
- **PASS — Customer display and cart.** Flutter cards, Product Details, sale presentation, availability, and cart selection use available offers and stable variation identity. Simple products and COD behavior passed the relevant regressions.
- **PASS — Transactional sale history.** The existing protected movement path records each consolidated customer sale with signed change, previous quantity, resulting quantity and order references. Duplicate requests preserve the first result.
- **PARTIAL — Catalog search.** The price band and visible sort use the same offer shown on cards. Global Firestore price scans are bounded. Searches that need a wider scan require category or brand scope. An indexed effective offer field, rollout for legacy records, and exact global pagination need approval.
- **NOT TESTED — Production.** Verification used only `demo-lipsak-97e24`. Checkout remains disabled in production. Legacy reconciliation and direct administrator product writes remain rollout dependencies.

## Modified files

### Dashboard repository

- `emulator/product_writer.js` and `emulator/inventory.js` call the shared trusted projection for product writes and inventory adjustments.
- `scripts/dashboard_emulators.js` compiles the shared Functions code into the isolated dashboard runtime, including when test checkout is disabled.
- `lib/pages/inventory_panel.dart` shows the Customer Sale label and the store’s split-order reference. `web/main.client.dart.js` matches the bundle exercised in Chrome.
- `test/contract_alignment.js` covers actual checkout, stock conservation, replay, rollback, and access controls. `test/variation_inventory_security.js` checks the amended aggregate and price pair using the original security assertions.
- `scripts/verify_browser.js`, `scripts/verify_variation_browser.js`, `scripts/verify_variation_contract.py` and its Dart test template run the focused UI and cross-client workflows. Evidence and the four reports are in this checkout. The legacy `test/order_inventory_integration.js` runner expects aggregate stock and successful sale movements under the new contract.

### Customer repository

- `functions/src/index.ts` resolves authoritative order inventory and records movements in the existing transaction. `functions/src/inventory_projection.ts` validates nested rows and produces the shared stock and pricing projection.
- `product_model.dart` supplies the existing customer models with shared offer, availability, range and sort logic. `product_controller.dart`, `all_products_controller.dart`, `variation_controller.dart` and `cart_controller.dart` consume it.
- `product_repository.dart` and `search_controller.dart` handle price filters and the bounded global search. `sortable_products.dart`, `advanced_search.dart`, `home_flash_deals.dart`, `store_directory.dart`, `category_tab.dart`, and `sub_category.dart` show projected prices or guard quick-add.
- `product_meta_data.dart`, `bottom_add_to_cart_widget.dart`, `product_reviews.dart`, `wishlist.dart` and `wishlist_product_card.dart` apply the display and availability contract. `product_model_test.dart` covers tied and unavailable offers, sale handling, sorting and price bands.

The isolated stock and order prerequisites for Phase 14 passed. The order scope, status transitions, delivery and COD collection decisions still require approval. See [Contract alignment](INVENTORY_AND_PRICING_CONTRACT_ALIGNMENT_REPORT.md), [testing](PHASE_13_1_TRANSACTION_AND_TESTING_REPORT.md), and [Phase 14 readiness](PHASE_14_READINESS_REPORT.md).
