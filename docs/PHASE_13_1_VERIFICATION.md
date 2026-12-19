# Phase 13.1 · Targeted verification and search recommendation

**Verification scope PASS · Global price search PARTIAL · Production NO-GO**

The owner approved tests and a recommendation only. The [original transaction report](../PHASE_13_1_TRANSACTION_AND_TESTING_REPORT.md) remains historical. This follow-up used `demo-lipsak-97e24` and loopback endpoints. No product implementation, dependency, schema, index or rules change was made. No Phase 14 work was started.

## Checkout · PASS

The [focused branch of the existing harness](../test/contract_alignment.js) calls the actual compiled customer `placeOrder` with an Auth Emulator identity. [Firestore evidence](../phase_13_1_verification/positive-parent.json) records positive aggregate 15, regular 100, sale 90, Black/M stock 10 and Black/L stock 5. Quantity 1, expected price 90, store, attributes and request ID remain fixed.

- Omitting the ID and passing an empty string hit the mandatory selection check. An unknown ID hit the authoritative row check. Each returned `FAILED_PRECONDITION` with the expected message. The product data and update time stayed identical. Movements, parents, children, customer copies and request records each remained at zero.
- Reusing that request with `black-m` succeeded at 90, pending COD. The quantities became 9 and 5, total 14. Each record count became one. The single sale linked the correct parent and child with a delta of −1. This closes the prior zero-parent coverage gap.
- Both local checkout gates were restored to false. A [fresh authenticated probe](../phase_13_1_verification/checkout-disabled.json) hit the disabled order gate. This proves local enforcement only.

## Flutter search · PASS for characterization, PARTIAL for complete global results

The [Flutter test](../scripts/search_boundaries_test.dart.template) runs the unchanged customer repository, ShopSearchController, ProductModel and AllProductsController in a scratch checkout. It substitutes the VM's native Firebase host with a test-only channel that sends the repository's query parameters to local Firestore via `runQuery`. Fixture writes use the emulator owner credential. Reads use public catalog rules. Sorting, filtering, cursor construction and error handling run in customer code. No device, native SDK transport, rendered UI, production index or billing behavior was tested.

[Observed query sizes and results](../phase_13_1_verification/search.json) count documents returned by the emulator. No billing measurement was made. One Flutter test exercises a growing catalog with 15 recorded checkpoints.

- **499 products** — A 50–100 range returned 23 matches across nine full pages and 49 documents.
- **500 products** — The same 23 matches returned after ten pages of 50 and an empty one-document probe.
- **501 products** — With 23 matches in the first 500, the probe found a further document. The controller cleared prior results, ended loading and asked for category or brand selection. The last item actually qualified at 82. Either scope found it. A text-only substring also found it after receiving 501 documents.
- **24th match at position 500** — The controller returned 24 results at 90, skipped the probe and omitted the cheaper 82. Sorting those results by price cannot recover the omitted item. A broader 50–400 band filled 24 slots from the first 50 documents. A large brand returned 497 documents before the 24-result cut.
- **Legacy data** — An uppercase-only brand query fell back successfully. When canonical and legacy entries shared a brand ID, only the canonical entry returned. A separate ID lookup confirmed the missing legacy document parses correctly. The fallback runs only when the canonical query returns nothing. Mixed coverage needs explicit reconciliation.
- **Price and availability** — An empty 5 offer did not reduce a stocked 90 offer. Inactive or exhausted variable products had no catalog price. An invalid sale of 130 on regular 120 fell back to 120. A zero-stock simple product at 40 still matched the low band with purchasing disabled. Both local sort directions placed missing offers last and broke ties by document ID.

## Engineering recommendation · pending a separate decision

1. Do not increase the scan threshold. It cannot deliver global price ordering. For price-only searches, propose a single server-maintained integer amount in minor units, tentatively `catalogPriceCents`, computed alongside the current projection on every trusted price or inventory change. Keep selected variation pricing and checkout independent. Exclude variable non-offers from numeric queries. Preserve current simple catalog pricing, including sold-out display, unless an availability-only policy is explicitly approved.
2. Apply the price range and price order before taking 24 results. Use document ID ascending as the stable second key and cursor over both values. Verify both directions and tie boundaries against a fixed fixture. Restart pagination on filter changes. Validate actual index needs per approved query before any index deployment. Avoid promising a consistent cross-page snapshot across concurrent price changes.
3. Define text and scope semantics separately. A numeric key cannot implement arbitrary substring matching. Category membership may depend on ProductCategory edges. A single primary category equality predicate would lose secondary links. Test mixed aliases and links before changing queries. Keep bounded reads, explicit partial results or a narrowing prompt where exact search cannot be provided.
4. Before cutover, obtain approval for a read-only coverage audit of missing, stale and malformed data. New ordered queries can exclude documents missing a key. Require separate approval for any backfill, rules work or deployment, with revision checks, before-images, rollback and verification across all writers. Direct admin writes remain a bypass risk.

## Run record

Ran from the dashboard checkout. The [test launcher](../scripts/verify_13_1_boundaries.py) uses the existing isolated dashboard stage, installed customer dependencies, TypeScript compilation, Firebase CLI 15.30.0, Node 26.15.0 (declared 20) and Flutter 3.47.1. The search run copied customer sources and assets, used offline dependencies, verified lockfile and Dart source equality, and used only Firestore. Checkout used Auth, Firestore and Functions.

```powershell
rtk proxy node --check test/contract_alignment.js
rtk proxy python scripts/verify_13_1_boundaries.py C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk orders
rtk proxy python scripts/verify_13_1_boundaries.py C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk disabled
rtk proxy python scripts/verify_13_1_boundaries.py C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk search
rtk proxy git --no-optional-locks diff --check
```

The first orders invocation completed the four assertions and restored both flags, then its immediate restart failed on a retained Firestore port. The separate disabled probe passed after stopping that isolated Java child. On this Windows host check for an orphaned emulator after the CLI exits before reusing its port. The first search test had a nullable logging type error. The next run exposed an incorrect test expectation for inactive variations. After checking the availability guard, the test now asserts their exclusion and uses slider-compatible bounds. The final run passed. No customer code was changed to obtain a pass.

The initial dashboard baseline was `b26736c` and customer was `4c6ea77` with local edits. The observed heads advanced during this work to `cb0f177` and `bc55ed1` on local main branches. The former includes the order probe and runner, the latter tracks the shared projection. The customer tree finished clean. Remaining dashboard changes are the Flutter template, verification evidence and coordination documents. No commit, push or rollout was performed by the agent. Prior browser and regression counts remain inherited. Unchanged web UI, Android runtime, unrelated checkout journeys, Storage, production and remote indexes were NOT TESTED.
