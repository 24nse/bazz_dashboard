# Phase 12.3 readiness

**The isolated read-only authentication and ownership foundation is verified. Catalog writers remain blocked. Phase 12.3 has not started.**

## What is available for review

The [role matrix](ROLE_PERMISSION_MATRIX.md), [ownership contract](VENDOR_OWNERSHIP_DATA_CONTRACT.md), [authorization results](FIREBASE_AUTHORIZATION_SECURITY_REPORT.md) and [Chrome evidence](DASHBOARD_AUTH_BROWSER_VERIFICATION.md) establish a current identity and a single enforceable owner scope. They do not grant authority to publish or change stock. Customer checkout remains disabled in production. No membership data was placed in public catalog documents.

## Decisions required before expanding access

1. Approve production Web registration, environment separation, trusted administrator bootstrap, membership lifecycle and audit requirements. The current callable refuses production and is staged only for the local emulator. Review deployed rules separately before any rollout.
2. Approve who may create, edit, publish, unpublish or transfer a product, permitted fields, active-store behavior and administrative exceptions. Decide draft privacy first. Public Products reads cannot provide confidentiality for unpublished records.
3. Define trusted validation and concurrency for simple and variable products. Stock edits must respect the existing transactional customer inventory and idempotent order processing. No blanket owner writes or client-side stock overrides are approved.
4. Decide ownership, access, allowed file types, limits and cleanup before image storage changes. Existing publicly readable object paths are unsuitable for private uploads.
5. Keep parent orders, other stores' children and order mutations unavailable to vendors. Any future store-specific fulfillment view requires a separately approved projection. Staff roles and delegated permissions remain deferred.

## Verification limits

The emulator uses host Node 26 while customer Functions target Node 20. The CLI reported dependency and Java runtime warnings. Production token verification, live credentials, deployed indexes, production bucket behavior and hosted browser caching were not tested. Recheck runtime parity before production use. Regression tests did not execute a new end-to-end order transaction or replay.

Await explicit approval before starting another phase.
