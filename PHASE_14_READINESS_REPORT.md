# Phase 14 readiness

- **PASS — Isolated inventory foundation.** Products can be published and edited with stable variations. Store-scoped inventory adjustments and protected opening and manual movements are available. Concurrency with the current customer purchase path has isolated verification.
- **BLOCKED — Vendor order authorization.** The parent order remains customer/platform data. Vendor read access must resolve each nested SubOrder's authoritative store and active StoreMemberships grant. Agree which fields a vendor can see and how to redact parent and other store details before exposing any order list.
- **BLOCKED — Order status policy.** Approve allowed transitions, role permissions, concurrency, retry identities and audit requirements. Decide how a per-store transition affects the parent view. The current dashboard adds no vendor order reads or writes.
- **BLOCKED — Inventory and payment dependencies.** Customer orders deduct from variation stock and do not create manual movement records. Approve the requested aggregate correction before treating product-level variable stock as authoritative. Cancellation, return, refund and restoration require separate idempotency and inventory decisions. COD status and collection authority must remain separate from fulfillment transitions.
- **BLOCKED — Production rollout.** Production checkout remains disabled. Delivery pricing, collection authority, approved Web registration, administrator direct-SDK privileges, membership lifecycle and rules review still require approval. Test-only checkout flags were scoped to the isolated runtime.

Phase 14 awaits explicit approval. [Inventory and concurrency report](INVENTORY_MANAGEMENT_AND_CONCURRENCY_REPORT.md) · [Phase 13 contract](VARIATION_AND_INVENTORY_CONTRACT.md)
