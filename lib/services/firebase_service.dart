import 'dart:convert';
import 'dart:js_interop';

@JS('readCatalog')
external JSPromise<JSString> _readCatalog(
  JSString collection,
  JSString? storeId,
  JSString? id,
  JSBoolean isolated,
);

/// Only public catalog reads are available until operator access is approved.
class FirebaseService {
  static const products = 'Products';
  static const stores = 'Stores';
  static const categories = 'Categories';
  static const brands = 'Brands';

  static Future<List<Map<String, dynamic>>> readCatalog(
    String collection, {
    String? storeId,
    String? id,
  }) async {
    final json = await _readCatalog(
      collection.toJS,
      storeId?.toJS,
      id?.toJS,
      const bool.fromEnvironment('USE_FIREBASE_EMULATORS').toJS,
    ).toDart.timeout(const Duration(seconds: 15));
    // A rejected SDK promise must reach Riverpod as an error, never as [].
    return (jsonDecode(json.toDart) as List).cast<Map<String, dynamic>>();
  }
}
