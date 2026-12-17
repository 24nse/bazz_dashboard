# Phase 12.2 readiness

**Decision — ready for review of the read-only foundation. Phase 12.2 has not started.** Production operator access, publishing and fulfillment remain blocked.

## Evidence available

- Jaspr remains a separate browser application. The [configuration review](DASHBOARD_FIREBASE_ALIGNMENT_REPORT.md) reconciles exact paths and the customer bucket without transferring native credentials.
- A local catalog slice passed [model comparisons](phase_12_1_evidence/contract-tests.txt), [browser checks](phase_12_1_evidence/browser.json), [38 Flutter tests](phase_12_1_evidence/customer-flutter.txt) and [three backend unit tests](phase_12_1_evidence/customer-backend.txt).
- The customer checkout retains its previous two local commits and clean working tree. No deployment, migration or production checkout enablement occurred.

## Approval decisions still open

1. **Operator identity.** Supply the approved Firebase Web registration, environments and sign-in lifecycle. Existing local rules recognize a trusted role=admin token. An approved backend mapping must resolve UID to store membership, capabilities, staff scope and revocation. A store selector, vendorId or user-editable profile role is never proof of ownership.
2. **Permissions and visibility.** Decide permitted catalog fields, store activation, draft privacy, publication and administrative overrides. Public product reads and customer catalog queries cannot guarantee draft privacy. Define audit, concurrency and idempotency requirements around the existing checkout transaction. Do not allow a stale inventory edit to overwrite a sale.
3. **Media.** Confirm bucket access in an approved environment. Specify store-bound paths, file limits, type validation, unpublished media handling and replacement cleanup. Verify cross-store denial. URL previews do not constitute an upload workflow.
4. **Orders.** Preserve one parent, one child per store and the customer compatibility copy. The owner needs a trusted projection limited to its own SubOrders. The existing customer/admin rules do not grant vendor access. Approve explicit transitions, fulfillment fields and audit controls before any operator action. No payment confirmation or direct order write belongs in the browser.
5. **Business gates.** COD starts pending. Delivery pricing, cash collection authority, settlement, commission, cancellation, refunds and inventory restoration remain unresolved. Keep the existing trusted checkout and pricing gates closed by default.
6. **Release controls.** Verify deployed rules, indexes, hosting fallback, asset packaging, authentication and rollback in an approved staging environment. Verify store A/B isolation, direct-ID access, role changes during requests, denied reads/writes, stale cached views and media ownership. Pagination and search semantics need an agreed scope before high-volume use.

The review authorizes no additional phase, infrastructure change or production rollout. Await explicit approval.
