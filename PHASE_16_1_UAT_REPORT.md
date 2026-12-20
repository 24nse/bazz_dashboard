# Phase 16.1 · Dashboard acceptance and integration handoff

**20 December 2026 · PASS in isolation.** The dashboard-created dataset survived a full stop and import. Customer runtime and production remain outside this test.

## Baseline and method

Started on dashboard `main` at `5d2fae4`, ahead two, with 14 modified and five new Phase 15 files. Preserved them. During UAT an external commit `4ac48c6` recorded those 19 files. The served build and staged dashboard modules were checked against the tested versions.

Chrome 159 ran the compiled Jaspr app with disposable profiles. The browser driver used mouse and keyboard events, native file chooser interception, confirmations, navigation, reload and logout. It observed the rendered DOM and HTTP statuses. Only four Auth identities and three non-admin user profiles were bootstrapped. All catalog, membership, product and stock actions used the UI. Backend checks read their results.

## Acceptance results

- **A · PASS** — Admin signed in, verified [empty home](.build/phase_16_1/evidence/admin-home.png), zero KPIs and period selection. Charts correctly stayed hidden with no orders. Populated chart accuracy is [inherited from Phase 15](build/phase_15/evidence/browser.json). Created and activated [both stores](.build/phase_16_1/evidence/admin-stores.png), configured contact, address, coordinates, logo and cover, assigned separate owners and verified persistence. Created [Fashion → Tops](.build/phase_16_1/evidence/admin-categories.png) and [linked BAZZ UAT](.build/phase_16_1/evidence/admin-brand.png). Verified parent, brand and product links.
- **B · PASS** — Owner A published [Test Cotton Shirt](.build/phase_16_1/evidence/published-shirt.png) through the file picker and form. [Refreshed list](.build/phase_16_1/evidence/owner-a-products.png) retained the image and ID. Opening 10 plus a stock receipt of 2 left **12**. [History](.build/phase_16_1/evidence/inventory-a.png) showed both movements.
- **C · PASS** — Owner B published [Test Fashion Hoodie](.build/phase_16_1/evidence/published-hoodie.png) with a main PNG and a Red/M WebP. [Saved variations](.build/phase_16_1/evidence/published-variations.png) and [refreshed list](.build/phase_16_1/evidence/owner-b-products.png) retained the IDs and prices. Three opening movements totalled **8**. The zero-stock offer at 150 did not lower the available price of 170.
- **D · PASS** — [A opening B](.build/phase_16_1/evidence/denied-a.png) and [B opening A](.build/phase_16_1/evidence/denied-b.png) each produced HTTP 403 from the product read. A forged store route was rejected. The [customer](.build/phase_16_1/evidence/customer-denied.png) received 403 on session access. A separate admin session revoked A while the editor was open. [Save returned 403](.build/phase_16_1/evidence/save-revoked.png), the form showed denial, then the protected UI unmounted. Admin [restored the grant](.build/phase_16_1/evidence/restored-membership.png). A signed in again. Both products and ledgers matched their pre-denial values.
- **E · PASS** — Missing fields, [sale above regular price](.build/phase_16_1/evidence/invalid-sale.png), [duplicate Color option](.build/phase_16_1/evidence/duplicate-option.png), invalid PNG bytes, [withdrawal of 11 from 10](.build/phase_16_1/evidence/invalid-withdrawal.png) and revoked save showed errors. No false success or unintended writes. Corrected inputs could be submitted. Confirmed refresh discarded an unpublished local draft without uploading it.

## Defect and regression

After creating A, the periodic store-list refresh discarded the next store form. A rename reproduced the [reset](.build/phase_16_1/evidence/catalog-before-fix.png). [The session gate](lib/app.dart) keyed the entire subtree by a newly allocated operator object. The admin key now follows UID and selected store. Owner handling is unchanged. The [focused test](test/admin_catalog_draft.js) is wired into the [catalog browser suite](scripts/verify_catalog_browser.js). The selector refreshed and the [second draft survived](.build/phase_16_1/evidence/catalog-after-fix.png) in the repeated flow. Changing scope still removed the draft and previous product data. Restored the exact store name.

## Integration baseline

- `uat16-store-a` · BAZZ Test Store A · `uat16-owner-a` · `UAT-A-001` · `ef593dae-1a5d-4d1f-b84c-50e19f17afbe` · regular 120, effective 100, stock 12.
- `uat16-store-b` · BAZZ Test Store B · `uat16-owner-b` · `UAT-B-001` · `8621036e-52a9-4881-b4eb-5dcc9c1296a0` · projected 200 / 170, stock 8.
- Red/M `1ff42820-34bc-4c22-b69c-3f8dff5d5b42` · 200 / 170 · 5 available. Blue/L `6689316b-03f7-4e31-ab62-e3b8deaaaefa` · 220 / 190 · 3 available. Red/L `687b2aa6-9864-44ab-90e1-359f9d5b2119` · 180 / 150 · 0 unavailable. Blue/M was intentionally omitted.
- [Private local manifest](.build/phase_16_1/manifest.json) and [Firebase export](.build/phase_16_1/dataset/firebase-export-metadata.json). Preserve the **whole ignored** `.build/phase_16_1` directory on this workstation. Git does not contain the export. The test login material is protected for the current Windows user. Keep Auth hashes and Storage token metadata private.
- **Backend verification** — [20 documents, five movements and three Storage objects](.build/phase_16_1/evidence/documents.json). Original image bytes matched both the object downloads and stored HTTP URLs. The [restored document digest](.build/phase_16_1/evidence/restored.json) and image bytes matched the originals. [Chrome replay](.build/phase_16_1/evidence/restore-browser.json) verified four restored accounts and [variation IDs](.build/phase_16_1/evidence/restored-variations.png).

## Commands and boundaries

[Analyzer](.build/phase_16_1/evidence/analyze.txt), [focused reanalysis](.build/phase_16_1/evidence/analyze-fix.txt), [Jaspr build](.build/phase_16_1/evidence/build.txt) and [rebuild](.build/phase_16_1/evidence/build-fix.txt) passed. [22 browser checks](.build/phase_16_1/evidence/browser.json) and four after import had zero uncaught exceptions or blocked destinations. The original run used these local commands with the Chrome driver receiving the UI steps incrementally. Do not reseed the handoff.

```powershell
rtk proxy jaspr build
rtk proxy node build/phase_16_1/suite.cjs start
rtk proxy node build/phase_16_1/actors.cjs
rtk proxy node build/phase_16_1/chrome.cjs
rtk proxy node build/phase_16_1/verify.cjs before
rtk proxy node build/phase_16_1/suite.cjs export
```

**Verified restore** from the dashboard root. Start the first command, wait for `UAT READY`, then use a second terminal for the checks and shutdown.

```powershell
rtk proxy node .build/phase_16_1/suite.cjs restore
rtk proxy node .build/phase_16_1/verify.cjs restore
rtk proxy node .build/phase_16_1/restore-browser.cjs
rtk proxy node .build/phase_16_1/suite.cjs stop
```

Only loopback `demo-lipsak-97e24` ran. Auth 9099, Firestore 8080, Storage 9199, dashboardOperator in me-central1 on 5001. Catalog fixtures use 19442. Product URLs use bucket `lipsak-97e24.firebasestorage.app` on the local Storage emulator. Windows left a Firestore JVM after shutdown in both runs. Stopped only the matching PID after checking its project and rules path. All test listeners closed.

**NOT TESTED** — Android connectivity and customer checkout. Absolute HTTP URLs use 127.0.0.1. Android needs approved reverse routing for 9199 and 19442 plus debug HTTP access. SDK routing alone will not rewrite URLs. The next integration needs its own authorized customer runtime and compatible checkout callable. No customer checkout source, production Firebase, rules, indexes, release flags or deployment changed. Both order and delivery gates stayed disabled.

Final dashboard Git state at verification was `main` ahead three, no staged files, modified [app.dart](lib/app.dart), [catalog harness](scripts/verify_catalog_browser.js) and [current phase](docs/CURRENT_PHASE.md), plus this report and the new regression test. No commit or push was performed by this task.
