# BAZZ Phase 17.3.1 · Professional demo dataset

**PASS in isolation · 21 December 2026 · Production BLOCKED**

The private [handoff manifest](.build/phase_17_3_1/handoff/manifest.json) and [restore guide](.build/phase_17_3_1/handoff/RESTORE.md) are ready for a separately authorized Phase 17.3.2. No customer-side work was performed.

## Scope and method

Started on `main` at `a698c6f`, six commits ahead of `origin/main`, with no staged, unstaged or untracked changes. Phase 16, 17.1 and 17.2 results are inherited. This run used the existing Phase 17.1 Jaspr bundle after checking its SHA-256 against accepted browser evidence and checking the web entry files. No source, dependencies, contracts, rules, indexes or production settings changed.

Started empty Auth, Firestore, Storage and Functions emulators for `demo-lipsak-97e24` on 127.0.0.1 ports 9099, 8080, 9199 and 5001. Used bucket `lipsak-97e24.firebasestorage.app` and only `me-central1/dashboardOperator`. Both order placement and delivery pricing stayed disabled.

The isolated bootstrap created four synthetic Auth identities, one admin claim and three ordinary user profiles. Passwords remain Windows-protected outside the handoff. The administrator signed in through Chrome, created stores, categories and brands, linked categories and granted three owner memberships. Each owner signed in and published six products through rendered forms and native file inputs. The existing writers validated media, projected prices and recorded opening stock. Reconciliation used read-only SDK queries. No catalog fixtures were injected.

## Published merchandise · PASS

All names, descriptions, prices, quantities and images are synthetic demo content. Prices below are illustrative SAR. An arrow gives regular and sale prices. Variable prices reflect the cheapest available offer. Each store has two simple and four variable products. Each featured brand links to its featured root and three children. Products link to individual children through ProductCategory. The stores are active and unverified. No ratings, reviews, orders or sales were fabricated.

### BAZZ MEN · MADRAN · owner-a

رجال (men) groups قمصان / بناطيل / جاكيتات. The store has 102 units.

- `MEN-TEE-001` تيشيرت قطني بياقة دائرية · simple · 79 → 59 · 31 units
- `MEN-POL-002` قميص بولو عاجي بحواف كحلية · simple · 109 · 6 units
- `MEN-OXF-003` قميص أكسفورد بجيب صدر · variable · 149 → 119 · 13 units
- `MEN-DNM-004` جينز بقصّة ضيقة مستقيمة · variable · 189 · 27 units
- `MEN-CHN-005` بنطال تشينو بجيوب جانبية · variable · 159 → 139 · 9 units
- `MEN-JKT-006` جاكيت خفيف بياقة واقفة · variable · 239 → 199 · 16 units

### LUNA FASHION · VELUNA · owner-b

نساء (women) groups فساتين / بلوزات / عبايات. The store has 84 units.

- `WMN-BLS-001` بلوزة وردية بثنيات رفيعة · simple · 129 → 99 · 16 units
- `WMN-TEE-002` تيشيرت قطني بجيب صغير · simple · 69 · 5 units
- `WMN-DRS-003` فستان ماكسي بحزام من القماش · variable · 269 → 229 · 18 units
- `WMN-ABY-004` عباية مغلقة بتفاصيل على الأكمام · variable · 289 · 14 units
- `WMN-LIN-005` بلوزة كتان بياقة قميص · variable · 169 → 139 · 7 units
- `WMN-DRS-006` فستان ميدي بأكمام منفوخة · variable · 199 · 24 units

### LITTLE STYLE · NIMBLI · owner-c

أطفال (kids) groups أطقم / تيشيرتات / بناطيل. The store has 87 units.

- `KID-TEE-001` تيشيرت الحوت الصغير · simple · 55 → 39 · 24 units
- `KID-PNT-002` بنطال قطني بخصر مرن · simple · 79 · 0 units
- `KID-SET-003` طقم قطني من قطعتين · variable · 139 → 119 · 18 units
- `KID-SET-004` طقم صيفي بتيشيرت مخطط · variable · 109 · 18 units
- `KID-TEE-005` تيشيرت ملوّن بجيب صدر · variable · 59 → 49 · 5 units
- `KID-DNM-006` جينز مريح بحافة مطوية · variable · 119 → 99 · 22 units

The Oxford shirt has 8 sky-blue M and 5 pink M units. Pink L has zero units at SAR 109 and sky-blue L is absent, so the displayed start is SAR 119. The linen blouse starts at SAR 139 with beige L omitted and light-blue L sold out at SAR 129. The children's pocket tee starts at SAR 49 with red 8Y omitted and blue 8Y sold out at SAR 39. The simple children's trousers remain listed at zero stock. The manifest records every generated product and variation ID, price, quantity and omitted pair.

## Chrome and media acceptance

- **PASS · Admin.** Chrome 159.0.8154.110 rendered 3 stores, 12 categories, 3 brands and all 18 products after login. Inspected each metadata form, the tree, brand links, names, thumbnails, SKUs, prices, stock labels and actions. Refresh retained the session and all 18 products. Analytics and Orders showed zero orders and empty states.
- **PASS · Owners.** Separate sign-ins showed only the owner's store and six products, with editing and inventory access and no owner-grant controls. Checked all 18 editors and histories against 51 opening entries. Checked stable variation IDs, stock, regular and sale prices, available and unavailable rows, gallery and variation images. Reloaded a simple and a variable editor per store. Sign-outs cleared the prior UI.
- **PASS · Layout.** Reviewed RTL at 1440 and 1024 px. The dense variation table scrolls locally. A focused 900 px check reached the availability column without page overflow. See [overview](.build/phase_17_3_1/evidence/overview-1440.png), [catalog](.build/phase_17_3_1/evidence/products-1024.png), [simple gallery](.build/phase_17_3_1/evidence/editor-KID-TEE-001-1440.png), [variations](.build/phase_17_3_1/evidence/editor-MEN-OXF-003-1024.png), [openings](.build/phase_17_3_1/evidence/inventory-WMN-LIN-005-1440.png) and the [browser log](.build/phase_17_3_1/evidence/create-browser.json).
- **PASS · Media.** Built-in ImageGen produced original garment views for this demonstration. The local Sharp library split the masters into 60 distinct JPEGs. Simple products use front and back views. Variable products also use matching second-color views in the two variation slots. The first color uses the product thumbnail. Original wordmarks and covers plus twelve category images derived from the garments use the supported local reference fields. No external product photography or logos were downloaded. See [generation prompts](.build/phase_17_3_1/evidence/prompts.json), [contact sheet](.build/phase_17_3_1/evidence/contact.jpg) and [identities](.build/phase_17_3_1/evidence/identities.png).

## Reconciliation and restore

**PASS.** The [published](.build/phase_17_3_1/evidence/published.json) and [restored](.build/phase_17_3_1/evidence/restored.json) snapshots agree. The 123 Firestore documents comprise 3 profiles, 3 memberships, 3 stores, 3 roots, 9 children, 3 brands, 12 BrandCategory links, 18 products, 18 ProductCategory links and 51 openings. Four Auth identities and their roles matched. Six simple products plus 12 variable products with 45 variations account for 273 units. All 63 product and variation SKUs are unique. All links, owner IDs, opening quantities, stock sums and price projections matched. No order, payment or fulfillment records were created.

All 60 Storage objects and 21 local assets were fetched from persisted references, decoded and matched to their source hashes both times. The fresh import used a verified copy of all 127 export files after shutdown of the first suite. A [new Chrome session](.build/phase_17_3_1/evidence/restore-browser.json) signed in, rendered [all 18 products](.build/phase_17_3_1/evidence/restored-products-1440.png) and loaded a representative editor and gallery per store.

- Canonical Firestore SHA-256 before and after restore `0fdb37b5e47f53336adcf17a8ecd14a583edf9ab73be3fa829ed9361119ecf5a`.
- Dataset SHA-256 `2c56831d6b2bdb4aee645d9d6586bb2b8461c0bbc83e6cbb4e92f78ad594fce0` over the sorted compact JSON checksum map. See [checksums](.build/phase_17_3_1/handoff/checksums.json).
- **PASS · Phase 16.3 preservation.** Before and after the run, all 13 export files, two assets, manifest and checksums matched the private reference byte for byte. Its recorded Firestore SHA-256 remains `5ec3be1938c78df20ce9ad8a55125dedd716f75e8e2569ec38d0b1044031cd27`. The inherited 40 documents, four identities, three objects, delivered order and splits, seven movements and ten history events were preserved. The original was never imported or written during this run.

## Boundaries and handoff

Use a fresh copy of the ignored handoff with the documented port routing. Keep Storage URLs intact and run the included local asset server on 19442. No separate shopper account was provisioned. Banners remain unconfigured because the approved Dashboard has no banner editor. Keep the export, evidence and login material private.

**PARTIAL · Network trace only.** Three background order reads had no recorded response status during navigation. No captured HTTP failure, blocked request or runtime exception appeared in the Chrome logs. The settled empty states and persisted zero-order count were verified independently. The inherited local tooling warned about the Functions SDK, Node 26 versus configured Node 20, and Java deprecations.

**NOT TESTED.** Customer App, checkout, payment, fulfillment, new builds, full security regression and unrelated suites. **BLOCKED.** Production readiness. Phase 17.3.2 has not started.

Reproduction used `rtk proxy node .build/phase_17_1/stage.cjs check` and private Node helpers under `.build/phase_17_3_1/` for staging, photos, isolated identity bootstrap, Chrome creation and review, `verify.cjs published`, `suite.cjs export`, `handoff.cjs copy`, `suite.cjs restore`, `verify.cjs restored`, Chrome restore acceptance and `handoff.cjs check`. Both suites shut down. Remaining Firestore Java processes were verified against the task path and project before termination. All task ports closed.

**Final Git state.** Same branch and HEAD, six ahead. Only this new report and [current phase](docs/CURRENT_PHASE.md) changed outside ignored private artifacts. No application source changes, staging, commits, pushes or deployment.
