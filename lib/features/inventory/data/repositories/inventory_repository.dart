import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../../../../services/firebase_service.dart';
import '../models/product_model.dart';
import '../models/store_model.dart';

abstract class InventoryRepository {
  Future<List<ProductModel>> fetchProducts({String? storeId});
  Future<ProductModel?> getProductById(String id);
  Future<List<StoreModel>> fetchStores();
}

class FirebaseInventoryRepository implements InventoryRepository {
  @override
  Future<List<ProductModel>> fetchProducts({String? storeId}) async {
    final docs = await FirebaseService.readCatalog(
      FirebaseService.products,
      storeId: storeId,
    );
    return docs.map(ProductModel.fromMap).toList();
  }

  @override
  Future<ProductModel?> getProductById(String id) async {
    final docs = await FirebaseService.readCatalog(FirebaseService.products, id: id);
    return docs.isEmpty ? null : ProductModel.fromMap(docs.single);
  }

  @override
  Future<List<StoreModel>> fetchStores() async {
    final docs = await FirebaseService.readCatalog(FirebaseService.stores);
    return docs.map(StoreModel.fromMap).toList();
  }
}

final inventoryRepositoryProvider = Provider<InventoryRepository>((ref) {
  return FirebaseInventoryRepository();
});
