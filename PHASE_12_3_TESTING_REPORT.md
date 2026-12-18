# Phase 12.3 testing

## Impact and results

The changed paths are the isolated dashboard callable, browser bridge, scoped Riverpod catalog page, sidebar and route recovery. Tests covered write authorization, timestamps, legacy casing, duplicate and stale writes, relationship validation, scope disposal and the loading and error states. Customer model factories and repository query shapes were affected as consumers. The customer source and security rules remained byte-for-byte unchanged.

- **PASS** — Dart analysis finished without issues, the existing dashboard assertion test passed, and the five JavaScript boundary tests passed. The Jaspr client release built and matched the bundle used in Chrome. [Dashboard build and tests](phase_12_3_evidence/dashboard-checks.txt)
- **PASS** — 41 new management security checks ran against the original customer rules and isolated callable. [Security log](phase_12_3_evidence/security.json) · [Emulator startup](phase_12_3_evidence/emulator-startup.txt)
- **PASS** — All 75 previous authorization and security checks passed on a fresh suite with the updated callable and original customer rules. The replay included relevant Storage and order access rule controls. [Baseline security replay](phase_12_3_evidence/security-baseline-replay.json)
- **PASS** — 13 focused browser checks passed in Chrome/159.0.8154.58. The final log recorded no uncaught exceptions or off-target requests. Browser-level validation included refresh, Back and Forward, management authorization, held responses from a prior store, duplicate submission and actual callable success and denial. [Browser evidence](phase_12_3_evidence/browser.json)
- **PASS** — Three focused cross-client checks parsed the browser-created stores, categories and brands against the running Firestore emulator. The test scaffold used copied customer files and the original dependency lock. [Customer contract tests](phase_12_3_evidence/customer-contract.txt)

## Chrome screenshots

- Stores and membership controls. [Store details and ownership](phase_12_3_evidence/store-membership.png) · [Store search](phase_12_3_evidence/stores-filter.png) · [Owner scope after edit](phase_12_3_evidence/owner-store.png)
- Global categories and brands. [Categories](phase_12_3_evidence/categories.png) · [Circular-parent validation](phase_12_3_evidence/category-cycle-denied.png) · [Brands and associations](phase_12_3_evidence/brands.png)
- Access and recovery. [Loading](phase_12_3_evidence/catalog-loading.png) · [Permission error](phase_12_3_evidence/catalog-error.png) · [Customer access denied](phase_12_3_evidence/customer-denied.png)
- RTL layouts with no header or page horizontal overflow. [900 px](phase_12_3_evidence/catalog-900.png) · [1024 px](phase_12_3_evidence/catalog-1024.png) · [1440 px](phase_12_3_evidence/catalog-1440.png)

An initial browser run found that late category options could reset fields in the brand editor. The page now retains typed values and selections while lookups resolve. The focused suite passed on the rebuilt release. The existing Tailwind CDN and local emulator runtime warnings remain. The Functions emulator uses host Node 26 while the customer's manifest targets Node 20.

## Inherited or outside the focused scope

- **NOT TESTED this phase** — The 40 Phase 12.2 Chrome scenarios were not replayed in full. The focused run independently exercised the shared route changes, access gate and responsive components.
- **NOT TESTED this phase** — The original 38 Flutter tests, three backend unit tests, original three cross-client tests and complete order, inventory, payment and checkout suites were not rerun. Customer models, rules and order logic were untouched. The new probes test the changed catalog inputs directly.
- **NOT TESTED this phase** — Android rendering was unnecessary under the revised focused testing policy. The prior turn requested a Pixel_7 launch, but the resumed ADB check found no running device. No APK was built or customer app launched.
