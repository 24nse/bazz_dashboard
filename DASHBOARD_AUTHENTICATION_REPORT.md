# Dashboard authentication

## Changes from Phase 12.1

The Jaspr shell previously mounted public catalog providers and displayed a fixed profile at startup. The [Web SDK bridge](web/firebase.js) now configures Firebase Auth before subscribing to ID token changes. The [Dart service](lib/services/firebase_service.dart) wraps sign-in, sign-out, session resolution and product reads. Only the original customer catalog compatibility probe still uses direct public reads. Management has no REST or public-catalog fallback.

The shipped configuration keeps the authoritative project identifier `lipsak-97e24`, bucket `lipsak-97e24.firebasestorage.app`, region `me-central1`, existing Auth domain and Web SDK version. The only runnable environment binds all four services to loopback under `demo-lipsak-97e24`. The demo prefix is an emulator safety measure. Web app ID and API key remain blank in the base configuration. Only dummy SDK identifiers are used locally. Non-loopback startup fails closed. No Android registration was copied.

## Session lifecycle

1. The [gate](lib/pages/operator_gate.dart) initially shows Arabic loading feedback. No management router, sidebar count, order, chart or inventory component is mounted yet.
2. Firebase email/password login uses per-tab session persistence. The SDK restores a session across refresh. No passwords or ID tokens are passed in URLs. The app exposes no registration or password administration screen.
3. The [Riverpod controller](lib/services/operator_session.dart) asks the callable for a current operator projection. It requires a matching UID, a recognized role and an authorized scope. Membership and current claims are checked server-side. Profile fields, client flags, URLs and local storage never confer authority.
4. Invalid credentials receive generic feedback. Disabled accounts, expired sessions, authenticated users without access and transient service failures have distinct handling. A failed authorization check never falls back to a customer catalog read. The unavailable view offers a fresh load or sign-out.
5. Logout removes the management subtree, cancels validation, clears the current route and filters, and signs out of Firebase. A restored browser snapshot is hidden and reloaded before protected UI is reused.

## Routes and identity

The [entry gate](lib/app.dart) protects the overview, product list and direct preview. The current route is retained during a normal sign-in. A new sign-in discards old search text. The store parameter is checked against the fresh server projection. Duplicate, blank and unknown selections cannot authorize a store. Invalid selections offer only authorized choices. A direct product ID also needs backend resource authorization.

The sidebar displays the authenticated email and role. The header shows the current scope. Owners have read-only product previews and no new-product route. The administrator's existing local form remains available for the original preview checks, with all publishing and persistence disabled. Existing charts, order samples and other presentation-only values remain examples, with no new order or analytics reader.

[Chrome evidence](DASHBOARD_AUTH_BROWSER_VERIFICATION.md) · [Session isolation](DASHBOARD_SESSION_ISOLATION_REPORT.md) · [Backend controls](FIREBASE_AUTHORIZATION_SECURITY_REPORT.md)
