# Phase 14 · Vendor order integration

**PASS · Isolated vertical slice.** The original customer Functions build created all orders used by both integration and browser checks. Tests seeded only accounts, stores, products, address and settings before checkout. One negative consistency test temporarily changed the isolated copy and restored it in a finally block.

## Stored contract and readers

- Checkout takes the authenticated UID, reads products, their selected variations, store ownership, customer address and global settings, and computes authoritative charges. `Orders/{parentId}` owns the immutable snapshot of items, currency, totals, customer, arrays of store IDs and child IDs, and the aggregate status.
- Each `Orders/{parentId}/SubOrders/{subId}` contains only that store's item and monetary share, plus the original address. The reader uses the same store hash suffix as the trusted writer, validates the stored parent and nested path, and returns role-specific fields. No live product repricing occurs.
- Flutter reads `Users/{uid}/Orders/{parentId}`. The order factory prefers numeric `unitPrice` when present and keeps older `price` data readable. The history and details refresh through the existing session-aware GetX controller. The customer's order enum, shared cart decoder and checkout remain unchanged.
- `Users/{uid}/OrderRequests/{requestId}` remains the checkout receipt. `Products/{productId}/InventoryMovements/{movementId}` remains the sale audit. Status mutations write neither.

## Dashboard

The existing recent-orders card and the full list share a Riverpod reader in the authorized subtree. The orders route preserves selected store and detail reference across direct navigation. Use the module search for an exact complete reference. The status filter operates on canonical states, grouping all preparation steps under processing. The query reads four recent rows or ten full rows plus one lookahead, bounded at 25 requested rows. The next page starts after the scoped last document ordered by order date and full path. The previous-page stack and search state are local. Refresh restarts pagination.

The platform reads root Orders. Store-scoped reads use a SubOrders collection group with matching store ID, optional status, descending orderDate and document path. **NOT TESTED** on deployed indexes. Validate collection-group indexes for store and date, store plus status and date, and the parent status and date query before release. No production indexes were changed.

## Verified examples

[Backend order](phase_14_evidence/transactions.json) `xdcwg2VBuocmvoqW1ZGF` split SAR 270 into 100 and 170. Simple inventory changed from 14 to 13, and variable inventory from 4 to 3. The sale records and quantities then remained unchanged through delivery and checkout replay. Each captured parent matched its customer copy.

[Chrome fixture](phase_14_evidence/browser-fixtures.json) `aN6hCt9H3hHbkXohOKB8` was created separately by the same trusted checkout. Both store operators prepared their own split. The administrator confirmed shipment and delivery in the dashboard. [The final screen](phase_14_evidence/admin-delivered.png) retains pending COD. All contact information in this demo is synthetic.

**PARTIAL · Legacy coverage.** Missing copies, inconsistent splits or unsupported states are not auto-repaired. History refresh uses explicit reads. The module does not promise live push updates.
