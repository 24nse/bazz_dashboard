import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../../../../services/operator_session.dart';
import '../../data/models/product_model.dart';
import '../../data/models/store_model.dart';
import '../../data/repositories/inventory_repository.dart';

final selectedStoreIdProvider = Provider<String?>(
  (ref) => ref.watch(operatorProvider).storeId,
  dependencies: [operatorProvider],
);

final storesProvider = Provider<List<StoreModel>>(
  (ref) => ref.watch(operatorProvider).stores,
  dependencies: [operatorProvider],
);

class ProductsNotifier extends AsyncNotifier<List<ProductModel>> {
  @override
  Future<List<ProductModel>> build() {
    return ref.watch(inventoryRepositoryProvider).fetchProducts();
  }

  void refresh() {
    ref.invalidateSelf();
  }
}

final productsNotifierProvider = AsyncNotifierProvider<ProductsNotifier, List<ProductModel>>(
  ProductsNotifier.new,
  retry: (_, _) => null,
  dependencies: [inventoryRepositoryProvider],
);

class ProductSearch extends Notifier<String> {
  @override
  String build() => Uri.base.queryParameters['q'] ?? '';

  void search(String value) => state = value;
}

final productSearchQueryProvider = NotifierProvider<ProductSearch, String>(
  ProductSearch.new,
  dependencies: [operatorProvider],
);

final filteredProductsProvider = Provider<List<ProductModel>>((ref) {
  final rows = ref.watch(productsNotifierProvider).asData?.value ?? const <ProductModel>[];
  final query = ref.watch(productSearchQueryProvider).trim().toLowerCase();
  if (query.isEmpty) return rows;
  return rows
      .where(
        (p) => [
          p.title,
          p.id,
          p.sku,
          p.categoryId,
          p.topTab,
          p.brand.name,
          ...p.searchKeywords,
        ].any((v) => v.toLowerCase().contains(query)),
      )
      .toList();
}, dependencies: [productsNotifierProvider, productSearchQueryProvider]);

// --- KPI Selectors (Zero business logic inside UI components) ---

/// Number of loaded products within the selected filter.
final totalProductsCountProvider = Provider<int?>((ref) {
  final asyncState = ref.watch(productsNotifierProvider);
  return asyncState.maybeWhen(
    skipLoadingOnRefresh: false,
    data: (list) => list.length,
    orElse: () => null,
  );
}, dependencies: [productsNotifierProvider]);

/// Number of active (published) products.
final activeProductsCountProvider = Provider<int?>((ref) {
  final asyncState = ref.watch(productsNotifierProvider);
  return asyncState.maybeWhen(
    skipLoadingOnRefresh: false,
    data: (list) => list.where((p) => p.isActive).length,
    orElse: () => null,
  );
}, dependencies: [productsNotifierProvider]);

/// Number of products with low stock (<= 10) or out of stock (0).
final lowStockProductsCountProvider = Provider<int?>((ref) {
  final asyncState = ref.watch(productsNotifierProvider);
  return asyncState.maybeWhen(
    skipLoadingOnRefresh: false,
    data: (list) => list.where((p) => p.isLowStock || p.isOutOfStock).length,
    orElse: () => null,
  );
}, dependencies: [productsNotifierProvider]);
