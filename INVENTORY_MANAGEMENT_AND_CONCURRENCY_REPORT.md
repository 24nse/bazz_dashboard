# Inventory management and concurrency

## Transactions and audit schema

**PASS — Store-scoped manual adjustments.** Product and variation quantities are read inside the existing dashboardOperator transaction. Membership and the authoritative store are checked on every access. Stock In, Stock Out and corrections take a positive integer and a reason. The server applies the signed delta to the latest quantity, rejects negative or invalid stock, and creates the movement atomically. Ordinary variation metadata cannot overwrite stock. The panel displays the current aggregate calculated from the nested row quantities, and history identifies the affected variation.

**PASS — Protected, idempotent movements.** `Products/{productId}/InventoryMovements/{movementId}` contains the operator UID, product/store/variation IDs, movement type, delta, previous and resulting quantities, reason, and server timestamp. Manual identities carry the payload hash. The same authorized actor and payload receive the original result, while changed data under the same ID is rejected. A retry after revocation is denied before replay. Opening rows are created in the publication transaction. The original customer rules deny direct collection access, including from browser administrators. [Exact schema](VARIATION_AND_INVENTORY_CONTRACT.md) · [Focused security cases](phase_13_evidence/security.json)

## Real orders and stock conservation

**PASS — Ten isolated integration scenarios with actual customer placeOrder.** The emulator built the original customer TypeScript, enabled the two existing checkout flags only in temporary loopback configuration, and exercised the Chrome-created product. The selected variation started with 11 units. A simultaneous purchase of 2 and Stock In of 5 ended at 14. Purchase of 1 with Stock Out of 3 ended at 10. Two adjustments moved it to 11, then a duplicate request added two units once, ending at 13. Two competing purchases of two units on the second variation left that row with one unit. A subsequent purchase invalidated a previously loaded editor revision. Real order replay and manual replay returned the original results without another deduction, and failed transactions left stock and movement counts intact. COD payment status stayed pending and the order created its existing store-scoped SubOrder. [Order and stock evidence](phase_13_evidence/order-inventory.json)

Firestore retries transactions after concurrent edits. The movement and stock writes are committed together, so a rejected transaction cannot leave only one of them applied. [Firestore transaction reference](https://firebase.google.com/docs/firestore/manage-data/transactions)

## Remaining limits

**BLOCKED — Stored variable aggregate.** The existing checkout updates the selected nested variation but does not update product stock for a variation line. Its blank-variation branch still uses product-level stock and price. A positive variable aggregate would be inconsistent and unsafe under that handler. New variable products keep a zero stock guard. The dashboard reads the exact live sum from the nested rows and the tested orders conserve that sum. Existing stored aggregates were left intact. The requested shared-backend correction requires explicit approval.

**PARTIAL — Audit coverage.** The movements record openings and manual adjustments. Customer sales change the same authoritative stock but do not create these movement rows. The UI presents manual history and the current snapshot. It does not claim a complete order or inventory ledger.
