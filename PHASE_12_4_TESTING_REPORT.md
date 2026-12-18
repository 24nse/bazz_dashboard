# Phase 12.4 testing

## Focus and results

The change affects product routes, the existing editor, its Riverpod scope, the trusted product write transaction, and an isolated Storage rule overlay. Verification covered those surfaces and replayed the authorization baseline because Storage rules changed.

- **PASS** — Dart analysis returned no issues, the existing dashboard check passed, and Jaspr built the client release used in Chrome. [Build and analysis](phase_12_4_evidence/dashboard-checks.txt)
- **PASS** — Seven JavaScript boundary tests passed, including the five previous cases and new cases for signed-out upload and non-loopback upload. [JavaScript tests](phase_12_4_evidence/javascript-checks.txt)
- **PASS** — 43 focused product and media tests and 75 unchanged authorization, Firestore and Storage assertions passed. The new checks covered administrator and owner writes, cross-store denial, revision and concurrent stock changes, legacy relationships, malformed images, unauthorized direct Storage, private pending media, revocation before commit and failed-attempt cleanup. [Product tests](phase_12_4_evidence/security.json) · [Baseline replay](phase_12_4_evidence/security-baseline.json) · [Emulator startup](phase_12_4_evidence/emulator-startup.txt)
- **PASS** — 10 focused scenarios passed in Chrome 159. They covered draft refresh and confirmation, required fields and rejected images, real upload and duplicate clicks, list refresh, stable edit and replacement, slow product loading, unauthorized and missing deep links, empty state, store switching and a delayed save response released after logout. The final trace recorded zero uncaught exceptions or off-target requests. [Chrome log](phase_12_4_evidence/browser.json)
- **PASS** — Three customer compatibility checks queried the actual product and associations from the isolated Firestore emulator using the current reader shapes and unchanged model sources. The Flutter image decoder opened the replacement JPEG and retained WebP through the recorded Storage URLs. The initial probe used a widget binding that intercepted HTTP. The final probe used normal loopback networking and verified the real response bytes. [Customer probe](phase_12_4_evidence/customer-contract.txt) · [Document and object evidence](phase_12_4_evidence/documents.json)

## Chrome screenshots

- [Local draft](phase_12_4_evidence/local-draft.png) · [Rejected image](phase_12_4_evidence/image-rejected.png) · [Upload and verification progress](phase_12_4_evidence/upload-progress.png)
- [Published product](phase_12_4_evidence/product-published.png) · [Replacement saved](phase_12_4_evidence/image-replaced.png) · [Media previews after replacement](phase_12_4_evidence/product-media.png) · [Loading](phase_12_4_evidence/product-loading.png)
- Products layout had no header or page horizontal overflow. [900 px](phase_12_4_evidence/products-900.png) · [1024 px](phase_12_4_evidence/products-1024.png) · [1440 px](phase_12_4_evidence/products-1440.png)

## Outside the focused run

- **NOT TESTED** — Android runtime. The customer model, repository queries and image decoder were verifiable without an APK or emulator. No Pixel_7 session was started.
- **NOT TESTED** — Unrelated dashboard journeys, full customer Flutter suite, backend order and checkout integration, and production hosting. Their prior test results are inherited. The order stock field was exercised in the focused stale-revision test, while trusted order logic and checkout flags were untouched.
- **PARTIAL** — Cloud Storage and Firestore have separate commit boundaries. The final suite verified cleanup of known failed attempts. It did not model a process crash, ambiguous production transport failure or a shared old-image deletion policy. [Media failure boundaries](FIREBASE_STORAGE_AND_MEDIA_SECURITY_REPORT.md)

The emulator ran with the installed local toolchain. Existing tool and Tailwind CDN warnings do not establish production runtime parity.
