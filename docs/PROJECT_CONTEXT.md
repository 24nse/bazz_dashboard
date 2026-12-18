# BAZZ project context

BAZZ (historically Lipsak or lipsk) connects customers to multiple local fashion stores. Operators publish a catalog through one role-based dashboard. The mobile app reads the same catalog and requests trusted checkout. A credible demo requires real linked workflows in isolation.

## How to use this set

The owner adopted [BAZZ_PROJECT_CONTEXT_HANDOVER.md](../../../Downloads/BAZZ_PROJECT_CONTEXT_HANDOVER.md) on 19 December 2026 as the engineering baseline. Its SHA-256 was `d2c42b86c301e79599b2d6c2231d7e064a4e3a5cecdb324bd3ce6c1422b4092d`. This set carries that baseline forward without requiring the Downloads copy. The latest explicit user instruction governs approval. Use dated decisions for intent, current code and Git for implementation, and saved artifacts for historical results. Record discrepancies and resolve material conflicts with the owner.

Start with [current state](CURRENT_PHASE.md) and [engineering rules](ENGINEERING_RULES.md). See [decisions](APPROVED_DECISIONS.md), [history](PHASE_HISTORY.md) and [proposed roadmap](PROJECT_ROADMAP.md). Keep this single coordination set in the dashboard. Both repositories have local instructions. Cross-repository links reflect the workstation layout below. Re-locate both checkouts if moved.

## Repository boundaries

- **Dashboard** at `C:/Users/TYC/AndroidStudioProjects/bazz_dashboard`. [Jaspr Web](../pubspec.yaml), Dart, Riverpod and [browser interop](../web/firebase.js) maintain the existing RTL desktop UI. Preserve the Flutter backup. The [dashboardOperator callable](../emulator/dashboard.js) is staged only in the isolated environment by the [launcher](../scripts/dashboard_emulators.js).
- **Customer** at `C:/Users/TYC/Documents/Codex/2026-08-21/antigravity-2/lipsk`. Flutter and GetX own storefront UX, [models](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/lib/features/shop/models/product_model.dart), [queries](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/lib/data/repositories/products/product_repository.dart), [trusted checkout](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/functions/src/index.ts), [inventory projection](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/functions/src/inventory_projection.ts), [Firestore rules](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/firestore.rules) and [Storage rules](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/storage.rules). The launcher builds the shared TypeScript for the dashboard emulator. A reproducible checkout needs both source trees.
- The customer [Firebase contract](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/FIREBASE_DATA_CONTRACT.md) and [multi-vendor order contract](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/MULTI_VENDOR_ORDER_DATA_CONTRACT.md) document the baseline. Check current readers, serializers and trusted writers for each slice, including the [approved 13.1 amendments](../INVENTORY_AND_PRICING_CONTRACT_ALIGNMENT_REPORT.md). Preserve exact IDs, case, field types, timestamps, GeoPoints and nested maps. Legacy read aliases do not authorize alternate collections or arbitrary write payloads.

## Shared path index

- `Users/{uid}` contains customer profile data. Under it use `Addresses/{id}`, `Favorites/{productId}`, `Cart/current`, `Notifications/{id}`, `Orders/{parentId}` for the customer copy and `OrderRequests/{requestId}` for checkout idempotency.
- `Stores/{storeId}`, `Products/{productId}`, `Categories/{id}`, `ProductCategory/{id}`, `Brands/{id}`, `BrandCategory/{id}`. Attributes and variations stay nested in products.
- `Banners/{id}`, `Coupons/{id}`, `AppSettings/global`, `Products/{productId}/Reviews/{reviewId}` and `Invoices/{id}` retain their individual contracts.
- `Orders/{parentId}/SubOrders/{subId}` keeps each store's child under its parent.
- `StoreMemberships/{uid}/Stores/{storeId}` and `Products/{productId}/InventoryMovements/{movementId}` are protected. Public storefront reads confer no management permission.

## Environment boundaries

- Reference identifiers from [customer options](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/lib/firebase_options.dart) and [dashboard alignment](../DASHBOARD_FIREBASE_ALIGNMENT_REPORT.md) are `lipsak-97e24`, `lipsak-97e24.firebasestorage.app`, default Firestore and Functions in `me-central1`. No production verification or authorization follows from those names. Production Web app ID and API key await approval. Keep non-loopback access blocked and native credentials separate.
- Integrated dashboard tests use `demo-lipsak-97e24` on loopback with Auth 9099, Firestore 8080, Storage 9199 and Functions 5001. Match the exact project and emulator target across SDKs, callable, seeds, media URLs and assertions. Check the [Flutter startup](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/lib/main.dart) and [emulator routing](../../../Documents/Codex/2026-08-21/antigravity-2/lipsk/lib/data/services/firebase_emulator_config.dart) first. `USE_FIREBASE_EMULATORS` defaults off. Historical Android fixtures used the native ID locally. Older standalone customer tests also use `demo-lipsk` and a separate Storage port 9201. Never mix these profiles.
- Chrome uses `127.0.0.1`. The Android Emulator reaches its host at `10.0.2.2`. Physical testing requires approved routing such as ADB reverse. Keep services private. Real FCM delivery needs separate validation.
- Default checkout gates are `ORDER_PLACEMENT_ENABLED=false`, `DELIVERY_PRICING_CONFIGURED=false` and Flutter `TRUSTED_ORDER_FLOW_ENABLED=false`. Only explicitly scoped isolated checkout tests may temporarily enable the needed gates. Check reset and cleanup under [engineering rules](ENGINEERING_RULES.md).
