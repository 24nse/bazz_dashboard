# Phase 12.2 completion

**Completed for isolated Jaspr Web authentication and read-only management.** Phase 12.3 remains unstarted. There was no production Firebase access, deployment, live account creation or checkout enablement.

## Starting point and scope

Dashboard main was clean at 596487c, one existing commit ahead of its remote. The customer Flutter/GetX repository was clean at 4c6ea77 on full_analyz, two existing commits ahead. The review covered the six Phase 12.1 reports, the Phase 11 security and architecture findings, both entry points, SDK setup, identity and inventory data flows, customer models, claims, rules and trusted order code. No user edits were replaced. Dashboard changes remain uncommitted for review. No customer project files, rules, order contracts or existing feature gates were modified.

Phase 12.1 exposed the public catalog to the dashboard before an operator had been resolved. The dashboard now requires Firebase Auth and a server-authorized management scope before constructing the protected shell. The original admin claim remains authoritative, with a live account check for the callable. The [ownership contract](VENDOR_OWNERSHIP_DATA_CONTRACT.md) was recorded before implementation. It introduces no public membership fields and no customer migration.

## Results

- [Dashboard checks](phase_12_2_evidence/dashboard-verification.txt) passed. Dart analysis reported no issues, the original assertion suite exited successfully, all five JavaScript boundary tests passed and the native Jaspr release built. The three prior JS tests were retained with the emulator project assertion updated to the exact demo namespace. The two new tests check production-host rejection and signed-out operation boundaries.
- [All 75 local security checks](phase_12_2_evidence/security.json) passed against the [four emulators](phase_12_2_evidence/emulators.txt). Independent checks covered Auth, callable permissions, unchanged Firestore and Storage rules, revocation, malformed relationships and escalation attempts.
- [Chrome](DASHBOARD_AUTH_BROWSER_VERIFICATION.md) passed all 21 prior checks plus 19 authentication and isolation checks at six representative desktop widths. The evidence includes 26 screenshots, the [operation and console log](phase_12_2_evidence/browser.json) and the [final SDK snapshot](phase_12_2_evidence/catalog.json).
- [Customer Flutter tests](phase_12_2_evidence/customer-flutter.txt) passed 38/38 with single-worker execution in an isolated source copy. Original Dart sources, tests, pubspec and resolved lockfile matched the checkout byte for byte before the extra probe. The customer Functions TypeScript build succeeded with scratch output. The original [backend math tests](phase_12_2_evidence/customer-backend.txt) passed 3/3. The existing [cross-client contract probe](phase_12_2_evidence/contract-probe.txt) passed 3/3 against the final demo snapshot.
- Customer cart separation, COD presentation and session isolation retain their regression baseline. Parent and split orders, transaction semantics, idempotency and disabled production checkout were left untouched. No new end-to-end checkout or replay was executed.

## Modified files and reasons

- [Web SDK bridge](web/firebase.js), [Firebase service](lib/services/firebase_service.dart) and [session controller](lib/services/operator_session.dart) integrate email/password Auth, restoration, logout, authorized projection, revalidation and scoped product reads.
- [Entry gate](lib/app.dart) and [login and selection states](lib/pages/operator_gate.dart) delay the protected router and providers until authorization. [Sidebar](lib/components/sidebar.dart) and [header](lib/components/header_bar.dart) display current identity, role, scope and sign-out. [Top products](lib/components/top_products.dart) and [quick actions](lib/components/quick_actions.dart) preserve selection and role-aware links.
- [Inventory repository](lib/features/inventory/data/repositories/inventory_repository.dart), [Riverpod providers](lib/features/inventory/presentation/providers/inventory_providers.dart), [product list](lib/pages/products_page.dart) and [preview](lib/pages/add_product_page.dart) share the protected scope and clear old state.
- [Emulator-only backend](emulator/dashboard.js) verifies tokens, checks live claims and grants, controls provisioning and filters management reads. [Suite launcher](scripts/dashboard_emulators.js) stages only this callable alongside unchanged customer rules and installed dependencies.
- [Catalog fixture](scripts/seed_products.js) and [compatibility probe](scripts/catalog_contract_test.dart.template) use the unified demo namespace. [Test identity bootstrap](scripts/seed_operators.js), [emulator helpers](test/emulator_support.js), [independent security checks](test/operator_security.js), [bridge tests](test/firebase_service_test.js) and [Chrome harness](scripts/verify_browser.js) supply reproducible regression evidence.
- [Tracked JavaScript bundle](web/main.client.dart.js) was refreshed from the verified Jaspr build. The reports and phase_12_2_evidence directory document the result. Generated emulator staging and customer scratch outputs stay under ignored build paths.

## Reproduction

Use the existing dashboard Dart dependencies, customer Functions dependencies, Java, Firebase CLI, Node and Chrome. Start a fresh loopback suite. Set the customer path in both terminals. Test fixtures are create-only and the verification scripts replace their own evidence.

```powershell
$customer = 'C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk'
rtk proxy node scripts/dashboard_emulators.js $customer
```

After the four services report ready, run these commands from the dashboard in the second terminal.

```powershell
$customer = 'C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk'
rtk proxy node scripts/seed_products.js --emulator $customer
rtk proxy node scripts/seed_operators.js $customer
rtk proxy node test/operator_security.js $customer
rtk proxy dart analyze lib test
rtk proxy dart --enable-asserts test/widget_test.dart
rtk proxy node --test test/firebase_service_test.js
rtk proxy jaspr build
rtk proxy node scripts/verify_browser.js $customer
```

The harness uses port 19442 for the local release and customer fixture images. Set CHROME_PATH if the installed Chrome path differs. Run the security tests and browser suite sequentially because both exercise revocation. The isolated customer run used a fresh copy of lib, test, assets and pubspec files, offline dependency resolution and `flutter test --no-pub --concurrency=1 --reporter=expanded`. The existing TypeScript compiler emitted to a temporary lib directory beside a copy of the original test directory, then Node ran test/order_math.test.mjs.

## Review and approval

[Authentication](DASHBOARD_AUTHENTICATION_REPORT.md) · [Role matrix](ROLE_PERMISSION_MATRIX.md) · [Firebase security](FIREBASE_AUTHORIZATION_SECURITY_REPORT.md) · [Session isolation](DASHBOARD_SESSION_ISOLATION_REPORT.md) · [Readiness and unresolved decisions](PHASE_12_3_READINESS_REPORT.md)

Production Web registration, production authorization and all catalog writers remain blocked. The emulator used the host Node 26 runtime rather than the declared Node 20 target. The CLI logged Java, Functions SDK and Jaspr configuration warnings. No production parity is assumed.
