# Chrome verification for dashboard authentication

**21/21 existing checks and 19/19 authentication and isolation checks passed** on Chrome/159.0.8154.58. The [browser log](phase_12_2_evidence/browser.json) contains the exact cases, 74 callable operation records without credentials, console output and viewport metrics. No uncaught browser exception or off-target request was recorded. The existing Tailwind CDN warning remains.

The [Chrome harness](scripts/verify_browser.js) served the compiled Jaspr client under the existing hosting base on loopback with a disposable profile, real Web SDK logins and the isolated callable. It permits presentation CDNs and local fixture images. The final bundle SHA-256 was `526071ab2e16e07945294a55443eb7b8c1106a6751a44ffbe478d8b32bbfad5f`. See the [build log](phase_12_2_evidence/dashboard-verification.txt).

## Access and session behavior

- [Sign-in](phase_12_2_evidence/login.png) mounted without management requests. [Invalid password](phase_12_2_evidence/invalid-credentials.png) and disabled login had distinct Arabic feedback. The first visual pass exposed right alignment of the gate within the flex body. The final page fills the width and a geometry assertion verifies centering.
- The [admin overview](phase_12_2_evidence/dashboard-1440.png) showed the operator identity. Platform selection and three store options were verified. The [authenticated customer](phase_12_2_evidence/customer-denied.png) and [revoked owner](phase_12_2_evidence/revoked-denied.png) never received a management view.
- [Owner A](phase_12_2_evidence/owner-a.png) restored its one assigned store after refresh. The [forged store](phase_12_2_evidence/forged-store.png) stopped after session resolution. A [cross-store preview](phase_12_2_evidence/cross-store-preview.png) was denied. A permitted preview survived Back and Forward. The unimplemented owner creation route was denied.
- The list for [owner B](phase_12_2_evidence/owner-b.png) stayed isolated after releasing a delayed owner A response. The [multi-store gate](phase_12_2_evidence/choose-store.png) required a selection. [Store switching](phase_12_2_evidence/multi-store-switched.png) cleared the prior search and rejected an already completed, deliberately delayed response.
- [Live membership removal](phase_12_2_evidence/live-revocation.png) removed the protected shell. [Token revocation](phase_12_2_evidence/expired-session.png) returned to login with session-expiry feedback. Explicit logout also survived a browser reload.

## Desktop and baseline regression

The original header action remained clickable with zero horizontal header overflow at [900 px](phase_12_2_evidence/products-900.png), [1024 px](phase_12_2_evidence/products-1024.png), [1152 px](phase_12_2_evidence/products-1152.png), [1280 px](phase_12_2_evidence/products-1280.png), [1366 px](phase_12_2_evidence/products-1366.png), [1440 px](phase_12_2_evidence/products-1440.png). Direction was RTL with a right-aligned sidebar. Narrow views keep horizontal overflow inside the table.

The baseline also covered the [store and SKU filter](phase_12_2_evidence/store-search.png), refresh, Arabic search, [no match](phase_12_2_evidence/no-match.png), [empty store](phase_12_2_evidence/empty-store.png), [stable preview](phase_12_2_evidence/product-preview.png), [1024 px local form](phase_12_2_evidence/form-1024.png), history navigation, missing documents and unknown routes. The public [catalog snapshot](phase_12_2_evidence/catalog.json) used the original SDK compatibility probe.

For the [loading case](phase_12_2_evidence/loading.png) the harness held a real request. For [permission error and retry](phase_12_2_evidence/permission-error.png) it temporarily routed the product call to a protected OrderRequests document in the emulator. The original Users-only probe would be readable to a signed-in administrator. The revised probe obtained a real rules denial and the restored management call recovered. Independent backend and rules checks are documented [separately](FIREBASE_AUTHORIZATION_SECURITY_REPORT.md).

These results cover the local Chrome release only. No hosted deployment or other browser was tested.
