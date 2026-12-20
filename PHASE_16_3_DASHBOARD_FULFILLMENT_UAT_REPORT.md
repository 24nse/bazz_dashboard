# Phase 16.3 · Vendor and administrator fulfillment UAT

**PASS in isolation · 20 December 2026.** The existing Android checkout reached delivered status in the dashboard and its customer copy. COD remains pending. The [private handoff manifest](.build/phase_16_3/handoff/manifest.json) identifies the same order for the next read-only customer check.

## Baseline and method

Dashboard `main` was clean at `60a6770`, four commits ahead of `origin/main`. Only the authorized 16.2 handoff inputs were read externally. All 13 Firebase export checksums, two catalog images, manifest and checksum file matched the private input copy before and after the run. Phase 16.1 provided local rules, compiled dependencies and protected login material. Neither source export was changed.

[Baseline](.build/phase_16_3/evidence/baseline.json) and [initial reconciliation](.build/phase_16_3/evidence/state-0.json) matched 30 Firestore documents, four Auth accounts, two active owners, three Storage objects, two products and seven movements. Canonical SHA-256 matched `492e16fc35307b206cad23d58136cae8ffcd076482f06bac5999c121495084c2`. The verifier recursively sorted the Node SDK document map and retained timestamp precision and GeoPoint fields.

- Parent `grlSO7tptMCNm44xrR3x` · customer `uat16-customer` · SAR 270.
- Store A `grlSO7tptMCNm44xrR3x_f678a4567806` · one Test Cotton Shirt · SAR 100.
- Store B `grlSO7tptMCNm44xrR3x_1dc34c389a4d` · one Test Fashion Hoodie, Red/M · SAR 170.

Chrome 159 loaded the compiled Jaspr app. The driver entered credentials, clicked navigation, searched order references, accepted or cancelled real dialogs, refreshed and signed out between accounts. All mutations came from the rendered UI. Server reads verified persistence after each action. No order, product or user was seeded.

## Browser journey and analytics

1. **PASS · Admin** — [Searched the parent](.build/phase_16_3/evidence/admin-initial.png) and verified both item IDs, quantity, selected variation, store totals and pending payment. [Initial year view](.build/phase_16_3/evidence/analytics-initial.png) counted one processing order.
2. **PASS · Owner A** — [Shirt only](.build/phase_16_3/evidence/owner-a-order.png). Cancelling sent no transition. [Accepted](.build/phase_16_3/evidence/owner-a-accepted.png), [preparing](.build/phase_16_3/evidence/owner-a-preparing.png), then [ready](.build/phase_16_3/evidence/owner-a-ready.png). B stayed untouched.
3. **PASS · Owner B** — [Hoodie only](.build/phase_16_3/evidence/owner-b-order.png). [Accepted](.build/phase_16_3/evidence/owner-b-accepted.png), [preparing](.build/phase_16_3/evidence/owner-b-preparing.png), then [ready](.build/phase_16_3/evidence/owner-b-ready.png). Both ready states survived reload. [Parent remained processing](.build/phase_16_3/evidence/both-ready.png).
4. **PASS · Admin** — [Shipped A](.build/phase_16_3/evidence/partial-shipment.png) while B stayed ready. [Parent remained processing](.build/phase_16_3/evidence/analytics-ship-a.png). [Shipping B](.build/phase_16_3/evidence/both-shipped.png) moved the [parent to shipped](.build/phase_16_3/evidence/analytics-both-shipped.png).
5. **PASS · Admin** — [Delivered A](.build/phase_16_3/evidence/partial-delivery.png) while B and the [parent stayed shipped](.build/phase_16_3/evidence/analytics-deliver-a.png). [Delivering B](.build/phase_16_3/evidence/fully-delivered.png) completed both splits and the parent. Reload showed no further action.
6. **PASS · Analytics** — [18 reconciliations](.build/phase_16_3/evidence/browser.json) checked the current year, one December order, the status legend, all four cards and independent low stock. Platform total stayed one. Each store counted its own split. Final views show one delivered, zero processing and zero shipped on the [platform](.build/phase_16_3/evidence/analytics-final.png), [A](.build/phase_16_3/evidence/analytics-final-a.png) and [B](.build/phase_16_3/evidence/analytics-final-b.png). Low stock was one, zero and one respectively.

## Isolation, replay and conservation

Both foreign owner links returned server HTTP 403 ([A](.build/phase_16_3/evidence/foreign-denied-a.png), [B](.build/phase_16_3/evidence/foreign-denied-b.png)). Thirty owner list/detail responses passed field and store checks. Masked references matched each owner's sales history. No stale product from the other account appeared. Only the next permitted action was shown. Owners had no shipment or delivery controls. The [server authorization and sequence guards](emulator/orders.js#L171-L186) were inspected. Forged transition payloads were **not sent** outside the UI.

For A shipment, the browser deliberately [lost the successful response](.build/phase_16_3/evidence/lost-response.png). Clicking retry reused the request ID and returned the existing receipt. [Before](.build/phase_16_3/evidence/state-7.json) and [after](.build/phase_16_3/evidence/repeat-7.json) hashes matched. Eleven successful requests produced exactly ten events, five per split. Each event is its replay record.

[Final reconciliation](.build/phase_16_3/evidence/state-10.json) confirmed the parent and customer copy stayed identical, checkout receipt stayed succeeded and unchanged, cart stayed absent and all monetary fields remained intact. All seven original movement paths, timestamps, quantities and references matched at every checkpoint, including two sales. [Shirt](.build/phase_16_3/evidence/inventory-a.png) stayed at 11. [Hoodie](.build/phase_16_3/evidence/inventory-b.png) stayed at 7, with Red/M 4, Blue/L 3, Red/L 0 and projected effective price 170. No cash was collected.

## Verification and handoff

[Scoped Dart analysis](.build/phase_16_3/evidence/analyze.txt), [14 JS checks](.build/phase_16_3/evidence/unit.txt) and [Jaspr build](.build/phase_16_3/evidence/build.txt) passed. The browser recorded 26 checks and no uncaught exceptions. No product defect or source fix was required.

The new [export](.build/phase_16_3/handoff/dataset/firebase-export-metadata.json) and [checksums](.build/phase_16_3/handoff/checksums.json) live in the ignored `.build/phase_16_3/handoff` directory. Preserve the full private phase directory and keep Auth data, tokenized media and screenshots out of Git. After shutdown, a [fresh import](.build/phase_16_3/evidence/restore-10.json) matched all 40 documents, ten receipts, four identities and [three image downloads](.build/phase_16_3/evidence/restored-media.json). SHA-256 was `5ec3be1938c78df20ce9ad8a55125dedd716f75e8e2569ec38d0b1044031cd27`. Admin and both owners [reopened the delivered order](.build/phase_16_3/evidence/restore-browser.json) with no transitions.

Only loopback `demo-lipsak-97e24` ran, with Auth 9099, Firestore 8080, Storage 9199, Functions 5001 in me-central1 and assets 19442. Both checkout gates stayed disabled. The Windows Firestore JVM lingered after each CLI shutdown. Only the matching PID was stopped after verifying the project and rules path. All test ports closed. No Customer App source, Android runtime, production access, deployment, commit or push. Phase 16.4 has not started. Android loopback media routing remains untested.

Final tree on the same branch and commit contains this new report and the [current-phase update](docs/CURRENT_PHASE.md), both unstaged.
