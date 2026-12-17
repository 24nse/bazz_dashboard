import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../../data/models/product_model.dart';
import '../../data/models/store_model.dart';
import '../../data/repositories/inventory_repository.dart';

/// A display filter over the public catalog. Never an ownership credential.
class SelectedStoreIdNotifier extends Notifier<String?> {
  @override
  String? build() => Uri.base.queryParameters['store'];

  void selectStore(String? storeId) => state = storeId;
}

final selectedStoreIdProvider =
    NotifierProvider<SelectedStoreIdNotifier, String?>(SelectedStoreIdNotifier.new);

// Surface failed reads immediately. The toolbar provides an explicit retry.
final storesProvider = FutureProvider<List<StoreModel>>((ref) {
  return ref.watch(inventoryRepositoryProvider).fetchStores();
}, retry: (_, _) => null);

class ProductsNotifier extends AsyncNotifier<List<ProductModel>> {
  @override
  Future<List<ProductModel>> build() {
    final storeId = ref.watch(selectedStoreIdProvider);
    return ref.watch(inventoryRepositoryProvider).fetchProducts(storeId: storeId);
  }

  void refresh() {
    ref.invalidate(storesProvider);
    ref.invalidateSelf();
  }
}

final productsNotifierProvider =
    AsyncNotifierProvider<ProductsNotifier, List<ProductModel>>(ProductsNotifier.new, retry: (_, _) => null);

class ProductSearch extends Notifier<String> {
  @override
  String build() => Uri.base.queryParameters['q'] ?? '';

  void search(String value) => state = value;
}

final productSearchQueryProvider = NotifierProvider<ProductSearch, String>(ProductSearch.new);

final filteredProductsProvider = Provider<List<ProductModel>>((ref) {
  final rows = ref.watch(productsNotifierProvider).asData?.value ?? const <ProductModel>[];
  final query = ref.watch(productSearchQueryProvider).trim().toLowerCase();
  if (query.isEmpty) return rows;
  return rows.where((p) => [
    p.title, p.id, p.sku, p.categoryId, p.topTab, p.brand.name, ...p.searchKeywords,
  ].any((v) => v.toLowerCase().contains(query))).toList();
});

// --- KPI Selectors (Zero business logic inside UI components) ---

/// Number of loaded products within the selected filter.
final totalProductsCountProvider = Provider<int?>((ref) {
  final asyncState = ref.watch(productsNotifierProvider);
  return asyncState.maybeWhen(
    data: (list) => list.length,
    orElse: () => null,
  );
});

/// Number of active (published) products.
final activeProductsCountProvider = Provider<int?>((ref) {
  final asyncState = ref.watch(productsNotifierProvider);
  return asyncState.maybeWhen(
    data: (list) => list.where((p) => p.isActive).length,
    orElse: () => null,
  );
});

/// Number of products with low stock (<= 10) or out of stock (0).
final lowStockProductsCountProvider = Provider<int?>((ref) {
  final asyncState = ref.watch(productsNotifierProvider);
  return asyncState.maybeWhen(
    data: (list) => list.where((p) => p.isLowStock || p.isOutOfStock).length,
    orElse: () => null,
  );
});
