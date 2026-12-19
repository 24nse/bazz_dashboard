# Phase 14 · Fulfillment contract

**PASS · Isolated implementation.** The approved transitions apply to an individual store split. Checkout creates a parent, a customer copy and one split per store with `status=processing`, `paymentMethod=COD` and `paymentStatus=pending`. No checkout serializer changed.

## Split lifecycle

- The initial split has no `fulfillmentStage`. Operators see an order awaiting acceptance.
- An active owner of that store or an administrator may advance exactly one step at a time through `accepted`, `preparing`, then `readyForDelivery`. These values occupy the optional split-only string `fulfillmentStage`. The canonical status remains `processing`.
- Only an administrator confirming actual shipment can advance a ready split to `shipped`. This clears the optional field. Only an administrator confirming receipt can advance a shipped split to `delivered`.
- Delivered is terminal. Cancelled records are read-only. No reopening, skipped steps, standalone out-for-delivery state, collection, stock reversal or automatic logistics action exists.
- The Flutter enum is unchanged. The aggregate status remains the user's order-history status. Customer direct reads of their own split can include the stage under existing rules.

## Parent and compatibility copy

The transaction reads the exact current split set, including siblings internally. It checks the canonical paths, order types, store mapping, customer identity, split membership, pending COD and parity of the parent and its customer copy. It rejects missing, inconsistent or unsupported states rather than repairing old documents.

- Any processing split keeps the parent processing, including mixed preparation, shipment and delivery.
- Once all splits are shipped or delivered, at least one shipped split keeps the parent shipped.
- Only all delivered makes the parent delivered.

If the aggregate changes, update `status` and the server's `updatedAt` on both parent and copy in the same transaction. Otherwise only the target split and its event change. No counters, extra root order collections, monetary updates, notifications or movements are involved.

## Concurrency and audit

[orders.js](emulator/orders.js) uses the selected document's update time as the revision. A different store can progress during a Firestore retry without invalidating this split. Recompute the parent from the complete state on each attempt. Concurrent writes to the same split must pass the revision check.

One backend-only event and replay receipt is created at `Orders/{parentId}/SubOrders/{subId}/StatusHistory/{requestId}`. The path identifies the split and request. Fields are `actorUid`, `storeId`, `fromStatus`, `toStatus`, `fromStage`, `toStage`, `payloadHash` and server timestamp `createdAt`. The initial logical stage uses the processing label. The hash binds actor, parent, store, revision and target. The five legal forward transitions bound the history.

After reauthorization, identical replay returns the recorded stage without updates. Conflict from another payload returns `already-exists`, stale revision returns `aborted`, and invalid transitions return `failed-precondition`. The browser disables submissions in progress, retains the request identity on uncertain transport and reloads the authoritative state after confirmation or conflict.

[Transaction snapshots and checks](phase_14_evidence/transactions.json) cover concurrent progress, duplicate submission, stale edits, inconsistent-copy rollback, replay and final states. Historical reconciliation is **BLOCKED** without separate approval.
