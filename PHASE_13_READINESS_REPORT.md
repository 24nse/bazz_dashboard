# Phase 13 readiness

**PASS — Isolated product foundation.** The existing Jaspr product page can publish simple products and save supported edits through the same authenticated callable. Existing variable products can receive allowed metadata updates with their variation data intact. Product documents and required ProductCategory links commit together after image validation.

## Decisions required for variable products

- **BLOCKED — Attribute combinations.** The customer reads `productAttributes` as labeled options and `productVariations` by stable variation ID with a map of selected attribute values. Approve how size and color are named, normalized and combined, how to handle partial combinations, and how archived variations remain available to existing carts and historical orders.
- **BLOCKED — Pricing.** Approve the source of the displayed base and sale price for variable products, rules for variation-level sale prices, rounding, and the transition when existing variation pricing changes. Phase 12.4 leaves existing price fields intact on variable metadata edits.
- **BLOCKED — Inventory adjustments.** Approve movement types, permissions, reason codes, audit history and how adjustments interact with transactional checkout. The existing order transaction uses both the product and variation stock and depends on their stable IDs. Include concurrent order and adjustment scenarios, idempotent retries and conservation tests when a trusted writer is designed.
- **BLOCKED — Production controls.** Review administrator direct-rule privileges, published media token exposure, safe orphan inventory and retention, and approved Web registration. Product unpublishing requires a defined visibility contract because public product reads are independent of the active flag.
- **NOT TESTED — Phase 13 workflows.** Variable creation, size and color combination edits, advanced pricing, inventory adjustment, orders and production checkout remain outside the delivered slice.

Phase 13 awaits explicit approval. [Product publication contract](PRODUCT_PUBLICATION_CONTRACT.md) · [Media security report](FIREBASE_STORAGE_AND_MEDIA_SECURITY_REPORT.md)
