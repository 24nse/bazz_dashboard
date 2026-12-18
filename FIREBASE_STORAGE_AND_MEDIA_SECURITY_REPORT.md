# Firebase Storage and media security

## Verified environment

**PASS — Isolated bucket and authorization.** The browser and callable use the customer-aligned bucket `lipsak-97e24.firebasestorage.app` in the local `demo-lipsak-97e24` suite. The callable remains in `me-central1`. New objects live under `ProductMedia/{storeId}/{productId}/{serverAttemptId}/{slot}.{ext}`. Firebase Auth obtains the operator's ID token. The same dashboardOperator endpoint accepts the upload payload over the callable protocol, with XHR reporting request progress to the existing Jaspr form. The backend resolves the store, current account and membership, and only the backend can construct the object path and authorize saving bytes.

The launcher copies the customer rules and excludes only `ProductMedia` from the broad direct read grant in the staged Storage rules. That prefix has no client upload, edit or delete permission. Other Storage and Firestore rule behavior was replayed against the original regression suite. The customer rule files were left in their repository. No production rule was deployed.

**PASS — Server validation.** The pinned Sharp decoder validates and fully decodes each selected JPEG, PNG or WebP. The extension, MIME type and detected format must agree. The server limits each image to 5 MiB and 16 million pixels and rejects repeated slots. Each request supports one thumbnail and up to three gallery images. Images and tokens are kept out of Firestore until the trusted writer has saved the files and the transaction succeeds. Full decoding and maximum pixel checks address truncated files and oversized decoded allocations.

## Privacy, replacement and cleanup

**PASS — Private pending reads.** Actual pending objects returned HTTP 403 for unauthenticated and cross-store requests without a token. The browser has no direct SDK access to that prefix, including when logged in as an administrator. The server creates a unique token for each object. At successful commit, only the customer-compatible URL goes into the public product. The URL is a bearer link. Anyone who obtains a published URL can retrieve its image, as intended for storefront media.

**PASS — Replacement and confirmed failure.** The writer validates all images before creating an object. It uploads replacements before the Firestore transaction and then rechecks Auth, membership, references and revision. The browser test verified that a published replacement loaded and the old URL and retained gallery remained available. A real Storage test revoked membership after objects existed but before commit. It confirmed no product document was written and that only the failed attempt's files were removed. A fault injected into the Storage helper exercised partial-write cleanup. Concurrent identical publications created one product and one primary relation.

**PARTIAL — Ambiguous failures and lifecycle.** Firestore and Storage do not share a transaction. When the callable cannot confirm the commit result, it retains attempted files and logs the exact paths for controlled review. A process crash may leave unreferenced objects under the isolated prefix. The current workflow retains replaced files even after a successful edit, since the customer may reference them in variation images, historical records or other catalog entries. No sweeping orphan job or unverified shared-image deletion is enabled.

## Results and remaining boundary

**PASS** — 43 focused product and media checks and all 75 original authorization, Firestore and Storage checks passed. The original administrator Firestore write rules allow existing clients with the administrator claim to bypass callable validation. A production rollout requires an explicit policy for those writes, approved bucket and retention settings, Web registration and rule review. No customer token, native app credential or privileged Firebase key is included in the dashboard.

[Focused security results](phase_12_4_evidence/security.json) · [Authorization and Storage replay](phase_12_4_evidence/security-baseline.json) · [Object and document evidence](phase_12_4_evidence/documents.json)

Firebase documents the permanent bearer behavior of Admin-generated download URLs and its use of Cloud Storage client libraries. [Admin Cloud Storage documentation](https://firebase.google.com/docs/storage/admin/start)
