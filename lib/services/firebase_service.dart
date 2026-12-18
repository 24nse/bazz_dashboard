import 'dart:convert';
import 'dart:js_interop';

@JS('observeOperator')
external JSFunction _observeOperator(JSFunction callback);

@JS('dashboardRequest')
external JSPromise<JSString> _dashboardRequest(JSString json);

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

  static Future<List<Map<String, dynamic>>> readProducts(String? storeId, {String? id}) async {
    final result = await _request({
      'operation': 'products',
      if (storeId != null) 'storeId': storeId else 'allStores': true,
      if (id != null) 'id': id,
    });
    return (result as List).cast<Map<String, dynamic>>();
  }
}
