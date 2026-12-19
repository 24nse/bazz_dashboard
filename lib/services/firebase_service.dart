import 'dart:convert';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

@JS('observeOperator')
external JSFunction _observeOperator(JSFunction callback);

@JS('dashboardRequest')
external JSPromise<JSString> _dashboardRequest(JSString json);

@JS('sendDashboardProduct')
external JSFunction _sendProduct(
  JSString json,
  JSArray<web.File> files,
  JSFunction progress,
  JSFunction done,
);

class AccessFailure implements Exception {
  final String code;
  const AccessFailure(this.code);

  @override
  String toString() => code;
}

class FirebaseService {
  static const products = 'Products';

  static void Function() observe(void Function(String) changed) {
    final cancel = _observeOperator(((JSString uid) => changed(uid.toDart)).toJS);
    return () => cancel.callAsFunction();
  }

  static Future<dynamic> _request(Map<String, Object?> data) async {
    final response = await _dashboardRequest(
      jsonEncode(data).toJS,
    ).toDart.timeout(const Duration(seconds: 20));
    final value = jsonDecode(response.toDart) as Map<String, dynamic>;
    if (value['error'] != null) throw AccessFailure(value['error'] as String);
    return value['result'];
  }

  static Future<void> login(String email, String password) async {
    await _request({'operation': 'login', 'email': email.trim(), 'password': password});
  }

  static Future<void> logout() async {
    await _request({'operation': 'logout'});
  }

  static Future<Map<String, dynamic>> session() async =>
      await _request({'operation': 'session'}) as Map<String, dynamic>;

  static Future<List<Map<String, dynamic>>> listCatalog(String collection, String? storeId) async {
    final result = await _request({
      'operation': 'catalog',
      'action': 'list',
      'collection': collection,
      if (storeId != null) 'storeId': storeId,
    });
    return (result as List).cast<Map<String, dynamic>>();
  }

  static Future<void> saveCatalog(
    String collection,
    String id,
    Map<String, Object?> patch, {
    String? revision,
    String? categoryId,
  }) async {
    await _request({
      'operation': 'catalog',
      'action': revision == null ? 'create' : 'update',
      'collection': collection,
      'id': id,
      'patch': patch,
      if (revision != null) 'revision': revision,
      if (categoryId != null) 'categoryId': categoryId,
    });
  }

  static Future<void> setMembership(String uid, String storeId, {required bool grant}) async {
    await _request({
      'operation': 'membership',
      'action': grant ? 'grant' : 'revoke',
      'uid': uid,
      'storeId': storeId,
    });
  }

  static void Function() saveProduct(
    Map<String, Object?> data,
    List<web.File> files,
    void Function(double) progress,
    void Function(String?) done,
  ) {
    final cancel = _sendProduct(
      jsonEncode(data).toJS,
      files.toJS,
      ((JSNumber value) => progress(value.toDartDouble)).toJS,
      ((JSString value) => done((jsonDecode(value.toDart) as Map)['error'] as String?)).toJS,
    );
    return () => cancel.callAsFunction();
  }

  static Future<Map<String, dynamic>> orderRequest(
    String action, String? storeId, Map<String, Object?> parameters,
  ) async => await _request({
    ...parameters,
    'operation': 'orders.$action',
    if (storeId != null) 'storeId': storeId else 'allStores': true,
  }) as Map<String, dynamic>;

  static Future<Map<String, dynamic>> inventoryRequest(
    String action,
    String id, {
    String? storeId,
    Map<String, Object?>? movement,
  }) async =>
      await _request({
            'operation': 'inventory',
            'action': action,
            'id': id,
            if (storeId != null) 'storeId': storeId,
            ...?movement,
          })
          as Map<String, dynamic>;

  static Future<List<Map<String, dynamic>>> readProducts(String? storeId, {String? id}) async {
    final result = await _request({
      'operation': 'products',
      if (storeId != null) 'storeId': storeId else 'allStores': true,
      if (id != null) 'id': id,
    });
    return (result as List).cast<Map<String, dynamic>>();
  }
}
