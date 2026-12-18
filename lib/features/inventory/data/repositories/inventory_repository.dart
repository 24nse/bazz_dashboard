import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../../../../services/firebase_service.dart';
import '../../../../services/operator_session.dart';
import '../models/product_model.dart';

abstract class InventoryRepository {
  Future<List<ProductModel>> fetchProducts();
  Future<ProductModel?> getProductById(String id);
}

class FirebaseInventoryRepository implements InventoryRepository {
  FirebaseInventoryRepository(this.access, this.onDenied);

  final OperatorAccess access;
  final void Function() onDenied;

  Future<List<ProductModel>> _read({String? id}) async {
    if (access.storeId == null && !access.admin) throw const AccessFailure('permission-denied');
    try {
      final docs = await FirebaseService.readProducts(access.storeId, id: id);
      return docs.map(ProductModel.fromMap).toList();
    } on AccessFailure catch (error) {
      if (['permission-denied', 'unauthenticated', 'user-disabled'].contains(error.code)) onDenied();
      rethrow;
    }
  }

  @override
  Future<List<ProductModel>> fetchProducts() => _read();

  @override
  Future<ProductModel?> getProductById(String id) async {
    final docs = await _read(id: id);
    return docs.isEmpty ? null : docs.single;
  }
}

final inventoryRepositoryProvider = Provider<InventoryRepository>((ref) {
  final access = ref.watch(operatorProvider);
  return FirebaseInventoryRepository(access, () {
    if (ref.mounted) ref.read(sessionProvider.notifier).refresh();
  });
}, dependencies: [operatorProvider]);
