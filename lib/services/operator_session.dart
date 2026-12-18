import 'dart:async';
import 'dart:convert';

import 'package:jaspr_riverpod/jaspr_riverpod.dart';
import 'package:web/web.dart' as web;

import '../features/inventory/data/models/store_model.dart';
import 'firebase_service.dart';

enum SessionPhase { checking, login, denied, unavailable, choose, ready }

class OperatorAccess {
  final String uid;
  final String email;
  final bool admin;
  final List<StoreModel> stores;
  final String? storeId;

  const OperatorAccess(this.uid, this.email, this.admin, this.stores, this.storeId);

  String get roleLabel => admin ? 'مدير المنصة' : 'مالك متجر';
  String get scopeLabel => storeId == null ? 'جميع المتاجر' : stores.firstWhere((s) => s.id == storeId).name;

  String link(String path, {String? id}) {
    final params = {if (storeId != null) 'store': storeId!, if (id != null) 'id': id};
    return Uri(path: path, queryParameters: params.isEmpty ? null : params).toString();
  }
}

class SessionState {
  final SessionPhase phase;
  final OperatorAccess? access;
  final String? message;
  const SessionState(this.phase, {this.access, this.message});
}

final sessionProvider = NotifierProvider<SessionController, SessionState>(SessionController.new);

// Overridden only inside a fresh, authorized management subtree.
final operatorProvider = Provider<OperatorAccess>((_) => throw StateError('Unauthorized'), dependencies: []);

class SessionController extends Notifier<SessionState> {
  int _generation = 0;
  String? _uid;
  String? _projection;
  Timer? _timer;
  bool _closed = false;

  @override
  SessionState build() {
    final cancel = FirebaseService.observe(_identityChanged);
    ref.onDispose(() {
      _closed = true;
      _timer?.cancel();
      cancel();
    });
    return const SessionState(SessionPhase.checking);
  }

  void _identityChanged(String uid) {
    if (_closed) return;
    _timer?.cancel();
    _generation++;
    _projection = null;
    if (uid == '!error') {
      state = const SessionState(SessionPhase.unavailable);
      return;
    }
    if (_uid != null && _uid != uid) _resetUrl();
    _uid = uid.isEmpty ? null : uid;
    if (_uid == null) {
      state = const SessionState(SessionPhase.login);
    } else {
      state = const SessionState(SessionPhase.checking);
      unawaited(refresh());
    }
  }

  Future<void> login(String email, String password) async {
    // A new sign-in may retain a deep link, never the previous user's search.
    final uri = Uri.base;
    if (uri.queryParameters.containsKey('q')) {
      final params = Map.of(uri.queryParametersAll)..remove('q');
      web.window.history.replaceState(
        null,
        '',
        Uri(path: uri.path, queryParameters: params.isEmpty ? null : params).toString(),
      );
    }
    final attempt = ++_generation;
    state = const SessionState(SessionPhase.checking);
    try {
      await FirebaseService.login(email, password);
      // onIdTokenChanged is the only source of authenticated identity.
    } catch (e) {
      if (_closed || attempt != _generation) return;
      final code = e is AccessFailure ? e.code : '';
      state = SessionState(
        SessionPhase.login,
        message: switch (code) {
          'user-disabled' => 'تم تعطيل الحساب',
          'invalid-credential' ||
          'invalid-login-credentials' ||
          'wrong-password' ||
          'invalid-email' ||
          'user-not-found' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
          _ => 'تعذر تسجيل الدخول. حاول مرة أخرى',
        },
      );
    }
  }

  Future<void> refresh() async {
    _timer?.cancel();
    final generation = ++_generation;
    try {
      final result = await FirebaseService.session();
      if (_closed || generation != _generation) return;
      if (result['uid'] != _uid || !['admin', 'owner'].contains(result['role'])) {
        throw const AccessFailure('permission-denied');
      }
      final signature = jsonEncode(result);
      if (signature != _projection) {
        final stores = (result['stores'] as List)
            .cast<Map<String, dynamic>>()
            .map(StoreModel.fromMap)
            .toList(growable: false);
        final admin = result['role'] == 'admin';
        final requested = Uri.base.queryParametersAll['store'];
        final selected = requested == null
            ? (!admin && stores.length == 1 ? stores.single.id : null)
            : (requested.length == 1 ? requested.single : '');
        final valid = selected == null ? admin : stores.any((s) => s.id == selected);
        final access = OperatorAccess(
          _uid!,
          result['email'] as String,
          admin,
          stores,
          valid ? selected : null,
        );
        _projection = signature;
        state = SessionState(
          valid ? SessionPhase.ready : SessionPhase.choose,
          access: access,
          message: !valid && requested != null ? 'غير مصرح لك بالوصول إلى هذا المتجر' : null,
        );
      }
      _timer = Timer(const Duration(seconds: 10), refresh);
    } catch (e) {
      if (_closed || generation != _generation) return;
      _projection = null;
      final code = e is AccessFailure ? e.code : '';
      if (['unauthenticated', 'user-disabled', 'user-token-expired', 'invalid-user-token'].contains(code)) {
        await logout(
          message: code == 'user-disabled' ? 'تم تعطيل الحساب' : 'انتهت الجلسة. سجّل الدخول من جديد',
        );
      } else {
        state = SessionState(code == 'permission-denied' ? SessionPhase.denied : SessionPhase.unavailable);
      }
    }
  }

  void selectStore(String? id) {
    final access = state.access;
    if (access == null || (id == null ? !access.admin : !access.stores.any((s) => s.id == id))) return;
    _timer?.cancel();
    _generation++;
    _projection = null;
    final path = Uri.base.path;
    final route = path.endsWith('/add-product')
        ? path.replaceFirst(RegExp(r'add-product$'), 'products')
        : path;
    final uri = Uri(path: route, queryParameters: id == null ? null : {'store': id});
    web.window.history.replaceState(null, '', uri.toString());
    state = const SessionState(SessionPhase.checking);
    unawaited(refresh());
  }

  void _resetUrl() {
    web.window.history.replaceState(null, '', Uri.parse(web.document.baseURI).path);
  }

  Future<void> logout({String? message}) async {
    _timer?.cancel();
    _generation++;
    _uid = null;
    _projection = null;
    _resetUrl();
    state = const SessionState(SessionPhase.checking);
    try {
      await FirebaseService.logout();
      if (!_closed && _uid == null) state = SessionState(SessionPhase.login, message: message);
    } catch (_) {
      if (!_closed) state = const SessionState(SessionPhase.unavailable);
    }
  }
}
