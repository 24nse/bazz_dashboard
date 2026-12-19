# Phase 14 · Authorization and privacy

**PASS · Local callable and direct rules checks.** The password session and current Auth user are verified by [dashboardOperator](emulator/dashboard.js). The admin role must exist on both the token and the current account. Store calls check the stored store and, for non-admins, the user profile and exact active owner membership in the Firestore transaction. A missing selection cannot widen an owner scope. The order paths are resolved on the server. No browser-supplied role or child path is accepted.

## Data visible to each role

- Administrators may explicitly list platform parents, filter to a store, inspect a parent with its children, see the order address, monetary snapshot and pending COD, and perform the approved transitions. A transition always targets one store, never the parent itself.
- Owners receive one scoped reference, store ID, revision, date, status, stage, piece count, and only their own product IDs, titles, image references, variation IDs, selected attributes and quantities. The projected history contains only previous stage, resulting stage and timestamp. The response excludes the original parent and split IDs, siblings, customer identity, contact and location data, notes, coupons, prices, totals, payment information, actor UID and replay hash.
- The inventory response uses explicit fields and checks the movement's store. Owners receive the same opaque reference for sales. A movement grants no permission to read an order. Administrator inventory results retain the original identifiers.
- Customers retain personal order reads under existing rules. Anonymous, ordinary customer, unassigned and revoked identities cannot manage orders. Browser writes to parent, split, copy and event are denied even for administrators. Direct event reads are denied.

## Reference protection and remaining risks

The original child ID embeds its parent. The disposable launcher creates a private random 32-byte key in the ignored Functions stage. Node's built-in HKDF derives store-specific keys. AES-256 key wrap with padding makes a stable opaque reference within the suite. The server independently checks the membership and stored documents even after successfully decoding it. The browser, screenshots and checked-in evidence contain no server key. Recreating the suite rotates the key and expires previous vendor links.

**BLOCKED for production.** Decide durable key custody, rotation and link continuity. Review production IAM, direct admin claim-based reads and existing direct admin product writes, which bypass the callable. No production verification, security-rule changes, deployment, real customer disclosure or index creation occurred. Historical malformed records require a separate review. Status events cover new activity only.

[Security assertions](phase_14_evidence/transactions.json) and [shared regressions](phase_14_evidence/authorization.json) document denials, replay checks, direct Firestore rules and temporary membership revocation. The direct tests used authenticated emulator REST requests subject to client security rules, independently of dashboard visibility.
