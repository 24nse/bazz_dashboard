# Firebase authorization and security verification

## Trust boundary

The customer's local Firestore and Storage rules and Functions checkout at 4c6ea77 were inspected. The customer order callable authenticates the customer and implements its own transaction and checkout gates. It is not reused as a dashboard API. Existing claim-based administration is retained. The customer profile has no authoritative management role. The current rules grant no access to the new private membership path, so no rules edit or deployment was necessary. The emulator launcher copies both rule files from the customer repository.

The [isolated callable](emulator/dashboard.js) is the only new trusted operation. It requires the Functions emulator flag, exact demo project, local Auth and Firestore hosts, a callable identity and a verified, unexpired ID token with revocation checks. It checks the current Auth account and matches the UID, issuer, audience and password provider. Platform authority requires both the token claim and the current account claim. There are three operations.

- `session` returns the caller's verified UID, account email, role and authorized store names and IDs. Owners must have an existing profile and at least one valid active relationship to an existing store.
- `products` reads the authored scope and product in a read-only transaction. An owner requires a currently valid grant for one store. The backend filters lists by storeId and compares the actual document storeId for previews. Only a current administrator may explicitly request allStores. Missing IDs, unexpected fields, cross-store products and unknown operations are rejected as appropriate.
- `membership` accepts only administrator grant and revoke commands. It validates target references, rejects self-assignment and writes a transaction with a server timestamp. See the [private schema and lifecycle](VENDOR_OWNERSHIP_DATA_CONTRACT.md).

The [Web bridge](web/firebase.js) exposes no assignment or management mutation API. Direct calls to the callable must still pass every server check. No service account, trusted bootstrap or production credential is shipped in the browser.

## Independent outcomes

The [security runner](test/operator_security.js) recorded **75 passing checks** against real local emulators. [Machine-readable results](phase_12_2_evidence/security.json) and [emulator startup excerpt](phase_12_2_evidence/emulators.txt) are included.

- Auth covered missing, wrong, disabled and revoked credentials, ordinary identities, distinct owners, multiple memberships and a stale administrator token after claim removal.
- The callable rejected owner platform scope, forged stores, cross-store IDs even for a multi-store owner, injected role fields, malformed paths, unsupported mutations, self-grants, missing users or stores, disabled targets and invalid memberships. Same-token access failed after revocation. Re-grant preserved the first timestamp.
- Firestore returned 403 for direct membership reads and writes even with an admin client token, list enumeration, role escalation, vendor product writes and unrelated profile access. Anonymous and cross-store customer catalog reads returned 200 as intended.
- A customer's own parent order, child and invoice were readable. An owner with the matching store but another customer UID received 403 for both read and update. This operator endpoint exposes no order data.
- Storage returned 403 for owner and anonymous catalog writes, wrong profile content type and a cross-user profile write. An admin text probe and public metadata read returned 200. These were isolated rule probes with no application upload implementation.

## Residual risk

The emulator suite accepts local developer control and emulated tokens. It does not establish production cryptographic verification, deployed rule parity, live Storage behavior or resistance to a hostile emulator host. Keep loopback trusted and never expose emulator ports. Existing direct client admin privileges and public catalog reads remain unchanged. Revoking a live claim at the Auth source can leave a previously issued token usable under existing claim-only rules until refresh or expiry. The new callable independently checks the current account. Review this distinction before any production writer. The existing public Storage rule is broad. Do not store private material there.

No production Firebase access, user creation, deployment, checkout or catalog change was performed.
