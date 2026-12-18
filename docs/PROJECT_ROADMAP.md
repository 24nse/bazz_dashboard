# BAZZ roadmap and release gates

**Production NO-GO.** This sequence is proposed. No future phase, deployment, migration or checkout enablement is approved. See [current phase](CURRENT_PHASE.md), [decision record](APPROVED_DECISIONS.md) and [history](PHASE_HISTORY.md).

## Dependencies

1. **13.1 · PARTIAL** — Retain the implemented shared inventory, price, checkout and sale corrections. Close the specified test gaps and agree how global search will handle effective price, unavailable products, legacy records and stable pagination. Preserve the customer and Functions work needed to reproduce the result.
2. **14 · Proposed, BLOCKED on approval** — [Vendor order integration](../PHASE_14_READINESS_REPORT.md) needs a store-scoped SubOrder projection, field and customer-data allowlist, live membership checks, actor/transition matrix, parent aggregation, concurrency, replay and audit rules. Test revoked access, multiple stores and forged direct IDs. Never disclose unrelated parent items, siblings or cross-store customer data. A movement reference grants no order rights. Keep fulfillment independent of COD collection, cancellation, refunds and stock restoration.
3. **15 · Proposed** — Replace presentation-only metrics with authorized scoped reads after defining KPI ownership, periods and reconciliation. Distinguish pending COD value from cash actually collected. Scope remaining catalog, marketing and settings independently.
4. **16 · Proposed** — Approve system acceptance across dashboard publication and media, customer selection and purchase, authorized child visibility, security and inventory reconciliation. Obtain separate staging and device approval.
5. **17 · Proposed** — Demonstrate linked, verified workflows with isolated fixtures, disclosed limitations and reproducible evidence. Demo acceptance confers no production authorization.

## Conditions for a separate release decision

- Establish staging, approved production Web registration, reviewed trusted backend deployment, least-privilege IAM and environment isolation. Validate real runtime parity. Prior reports used local Node 26 against declared Node 20 and referenced Tailwind CDN concerns. Recheck versions and assets before rollout.
- Review deployed Firestore and Storage rules and indexes, direct administrator SDK bypass, role lifecycle, live revocation, stale grants, data minimization and audit retention. Verify pending media privacy beyond the emulator overlay. Resolve publication visibility, upload request limits, replacement, retention and orphan cleanup. Persistent drafts remain deferred.
- Resolve legacy inventory and pricing discrepancies with an approved read-only reconciliation plan and a separately approved rollback-safe migration if needed. Decide delivery prices and assignments, order transitions, COD collection and settlement, coupon validity/redemption, returns, cancellation, refunds, restoration and review eligibility/moderation.
- Verify real notification writers and FCM delivery, approved business/legal/support content, final physical Android acceptance, signed builds and profile-mode performance. Historical emulator observations cannot establish release performance.
- Record staging acceptance, rollback and monitoring, authorize a controlled rollout separately and keep checkout disabled until its own explicit decision. Reassess every gate against fresh evidence before changing NO-GO.
