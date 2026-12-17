# Dashboard Firebase alignment

**Phase 12.1 · Jaspr Web · 17 December 2026**

## Configuration decision

The customer checkout at commit `4c6ea77` is authoritative. Its `lib/firebase_options.dart` specifies project `lipsak-97e24` and bucket `lipsak-97e24.firebasestorage.app` for Android and iOS. The project and bucket in `android/app/google-services.json` independently agree. The web branch of the customer options throws an unsupported-platform error. No native identifier or credential was reused.

- **Project and database.** The dashboard already named `lipsak-97e24` but allowed browser storage and UI code to redirect it. [Web configuration](web/firebase.js) now fixes that project and uses the default Firestore database. The customer's Firebase data contract records Standard edition, Native mode in `me-central1`. No production configuration was queried.
- **Web and Auth.** Retained Firebase Web compat 10.12.0, the existing auth domain `lipsak-97e24.firebaseapp.com` and sender ID. The Web API key and Web app ID were empty. They remain unset. A non-loopback instance without approved Web options fails before opening a connection. The old browser config override is ignored. No customer Auth state, custom claims, accounts or grants were created.
- **Storage.** Replaced the unverified `.appspot.com` assumption with the customer-configured `.firebasestorage.app` bucket. This verifies configuration parity. It does not establish deployed access, file existence or successful uploads.
- **Functions.** Both the customer order repository and the trusted Functions entry point select `me-central1`. The Web emulator binding uses that region. No order or vendor function is called by the dashboard.
- **Isolation.** The customer bootstrap uses `USE_FIREBASE_EMULATORS` and an Android-emulator host default of `10.0.2.2`. A desktop browser on loopback uses `127.0.0.1`. Auth 9099, Firestore 8080, Storage 9199 and Functions 5001 mirror the customer runtime. An explicit isolated build refuses a non-loopback origin. Loopback never consults a saved production configuration. Only Firestore was started for the catalog test. The other bindings were checked by a negative adapter test, without exercising those services.

## Canonical paths

These paths come from the customer repositories under `lib/data/repositories`, the local rules, and the trusted backend in `functions/src/index.ts`. Listing a path gives no operator access.

- `Users/{uid}` owns `Addresses/{addressId}`, `Cart/current`, `Favorites/{productId}`, `Notifications/{notificationId}` and the compatibility copy `Orders/{parentId}`. The backend owns `Users/{uid}/OrderRequests/{requestId}`.
- `Stores/{storeId}` and `Products/{productId}` are root collections. Reviews are nested at `Products/{productId}/Reviews/{reviewId}`.
- `Categories/{categoryId}`, `ProductCategory/{relationId}`, `Brands/{brandId}` and `BrandCategory/{relationId}` are independent root collections. Relation fields and IDs are described in the [compatibility report](DASHBOARD_CUSTOMER_CONTRACT_COMPATIBILITY.md).
- `Banners/{bannerId}`, `Coupons/{couponId}` and `AppSettings/global` retain the customer paths.
- `Orders/{parentId}` owns `SubOrders/{subId}`. There is no dashboard root SubOrders collection. `Invoices/{invoiceId}` remains at the root.

## Access boundary

The former JS adapter could read lowercase `products`, switch to `Products` on an empty result and write back to the lowercase name. Its anonymous REST fallback also filtered only the first 200 documents locally. The [Dart service](lib/services/firebase_service.dart) now has one SDK bridge with an allowlist for Products, Stores, Categories and Brands. Product lists and single-document lookups share the same canonical path. The store condition runs in Firestore. Errors propagate to Riverpod. No client catalog mutations or fallback REST requests remain.

The isolated seed utility is separate from the dashboard. It fixes the destination to loopback, requires an explicit emulator argument and uses create-only operations in one batch. The test harness reads relation documents using the customer rules. No production documents were read, migrated, copied, deleted or written. No rules, indexes or Functions were deployed.

See [verification evidence](phase_12_1_evidence/browser.json) and [adapter tests](test/firebase_service_test.js).
