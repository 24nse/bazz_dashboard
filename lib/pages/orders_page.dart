import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';
import 'package:web/web.dart' as web;

import '../components/recent_orders.dart';
import '../services/firebase_service.dart';
import '../services/operator_session.dart';

final _detail = FutureProvider.autoDispose.family<Map<String, dynamic>, String>(
  (ref, id) => FirebaseService.orderRequest(
    'detail',
    ref.watch(operatorProvider).storeId,
    {'ref': id},
  ),
  dependencies: [operatorProvider],
  retry: (_, _) => null,
);

const _card =
    'rounded-2xl bg-surface-container-lowest border border-surface-container-high/40 p-5 shadow-sm space-y-3 [overflow-wrap:anywhere]';
const _next = {
  'processing': 'accepted',
  'accepted': 'preparing',
  'preparing': 'readyForDelivery',
  'readyForDelivery': 'shipped',
  'shipped': 'delivered',
};
const _actions = {
  'accepted': 'قبول الطلب',
  'preparing': 'بدء التجهيز',
  'readyForDelivery': 'تأكيد الجاهزية للتسليم',
  'shipped': 'تأكيد الشحن الفعلي',
  'delivered': 'تأكيد التوصيل الفعلي',
};

class OrdersPage extends StatefulComponent {
  const OrdersPage({this.reference, super.key});
  final String? reference;
  @override
  State<OrdersPage> createState() => _OrdersPageState();
}

class _OrdersPageState extends State<OrdersPage> {
  bool busy = false, failed = false;
  String feedback = '';
  Map<String, Object?>? pending;

  void _reload() {
    final container = ProviderScope.containerOf(context, listen: false);
    container.invalidate(_detail(component.reference!));
    container.invalidate(ordersProvider);
  }

  Future<void> _transition(Map row, String next) async {
    if (busy) return;
    if (pending == null &&
        !web.window.confirm(
          '${_actions[next]}؟ لن تتغير حالة الدفع أو المخزون.',
        )) {
      return;
    }
    pending ??= {
      'ref': row['ref'],
      'next': next,
      'revision': row['revision'],
      'requestId': web.window.crypto.randomUUID(),
      'storeId': row['storeId'],
    };
    final store = pending!['storeId'] as String;
    final parameters = Map<String, Object?>.of(pending!)..remove('storeId');
    setState(() {
      busy = true;
      feedback = '';
    });
    try {
      final result = await FirebaseService.orderRequest(
        'transition',
        store,
        parameters,
      );
      if (!mounted) return;
      pending = null;
      failed = false;
      feedback = 'تم تسجيل الحالة «${orderStates[result['stage']]}»';
      _reload();
    } catch (e) {
      if (!mounted) return;
      failed = true;
      final code = e is AccessFailure ? e.code : '';
      if ([
        'aborted',
        'permission-denied',
        'failed-precondition',
        'invalid-argument',
        'unauthenticated',
        'already-exists',
        'not-found',
      ].contains(code)) {
        pending = null;
        feedback = switch (code) {
          'aborted' => 'تغيّر الطلب. راجع الحالة المحدّثة قبل المتابعة.',
          'permission-denied' ||
          'unauthenticated' => 'لم تعد لديك صلاحية إدارة هذا الطلب.',
          _ => 'تعذر تنفيذ الانتقال. تحقق من حالة الطلب وبياناته.',
        };
        _reload();
      } else {
        feedback = 'تعذر تأكيد النتيجة. أعد المحاولة بنفس الطلب.';
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Component build(BuildContext context) {
    final access = context.watch(operatorProvider);
    final id = component.reference;
    final data = id == null ? null : context.watch(_detail(id));
    return main_(
      id: 'orders-page',
      classes:
          'flex-1 min-w-0 overflow-y-auto custom-scroll p-space-xl space-y-5',
      [
        div(classes: 'flex items-center flex-wrap gap-3 justify-between', [
          h1(classes: 'font-headline-md text-headline-md font-bold', [
            Component.text(id == null ? 'الطلبات والشحنات' : 'تفاصيل الطلب'),
          ]),
          if (id != null) ...[
            a(
              classes: 'text-primary font-bold',
              href: access.link('./orders'),
              [Component.text('جميع الطلبات')],
            ),
            button(
              id: 'order-refresh',
              disabled: busy,
              classes: 'text-primary font-bold',
              onClick: () {
                setState(() {
                  pending = null;
                  feedback = '';
                });
                _reload();
              },
              [Component.text('تحديث')],
            ),
          ],
        ]),
        if (feedback.isNotEmpty)
          p(
            id: 'order-feedback',
            attributes: {'role': failed ? 'alert' : 'status'},
            classes: '$_card ${failed ? "text-error" : "text-primary"}',
            [Component.text(feedback)],
          ),
        if (data == null)
          const RecentOrders(full: true)
        else if (data.isLoading)
          p(id: 'order-loading', classes: _card, [
            Component.text('جارٍ تحميل الطلب…'),
          ])
        else if (data.hasError)
          p(
            id: 'order-error',
            classes: '$_card text-error',
            attributes: {'role': 'alert'},
            [
              Component.text(
                'الطلب غير متاح. تحقق من المرجع وصلاحية المتجر ثم أعد المحاولة.',
              ),
            ],
          )
        else if (data.asData?.value case final details?) ...[
          _summary(details['order']),
          if (access.storeId == null)
            for (final child in details['children']) _split(child, access)
          else
            _split(details['order'], access),
        ],
      ],
    );
  }

  Component _summary(Map order) {
    final address = order['address'] as Map?;
    return div(id: 'order-summary', classes: _card, [
      p(
        classes: 'text-primary font-bold break-all',
        attributes: {'dir': 'ltr'},
        [Component.text(order['ref'])],
      ),
      p([
        Component.text(
          '${orderTime(order['orderDate'])} · حالة الطلب · ${orderStates[order['stage']] ?? "حالة غير معروفة"}',
        ),
      ]),
      if (order.containsKey('totalAmount')) ...[
        p([
          Component.text(
            'الإجمالي ${order['totalAmount']} ${order['currency']}',
          ),
        ]),
        p([
          Component.text(
            'طريقة الدفع · ${order['paymentMethod'] == 'COD' ? 'الدفع عند الاستلام (COD)' : order['paymentMethod']}',
          ),
        ]),
        p([
          Component.text(
            'حالة الدفع · ${order['paymentStatus'] == 'pending' ? 'بانتظار الدفع' : order['paymentStatus']}',
          ),
        ]),
        if (address != null) ...[
          p([
            Component.text(
              'المنتجات ${order['subtotal']} · الخصم ${order['discountAmount']} · الضريبة ${order['taxAmount']} · الشحن ${order['shippingCost']}',
            ),
          ]),
          p([
            Component.text(
              address.values
                  .whereType<String>()
                  .where((v) => v.isNotEmpty)
                  .join(' · '),
            ),
          ]),
        ],
      ],
    ]);
  }

  Component _split(Map row, OperatorAccess access) {
    final store = access.stores
        .where((store) => store.id == row['storeId'])
        .firstOrNull;
    final next = _next[row['stage']];
    final retry = pending?['storeId'] == row['storeId'];
    return div(
      classes: _card,
      attributes: {'data-order-store': row['storeId'] as String},
      [
        div(classes: 'flex flex-wrap items-center justify-between gap-3', [
          h2(classes: 'font-headline-sm text-headline-sm font-bold', [
            Component.text(store?.name ?? row['storeId']),
          ]),
          span(
            classes: 'font-bold text-primary',
            attributes: {'data-stage': row['stage'] ?? 'unknown'},
            [Component.text(orderStates[row['stage']] ?? 'غير متاح')],
          ),
        ]),
        if (access.admin && access.storeId == null)
          p([
            Component.text(
              'إجمالي طلب المتجر ${row['totalAmount']} ${row['currency']}',
            ),
          ]),
        for (final item in row['items'])
          div(
            classes:
                'flex flex-wrap items-center gap-3 py-3 border-t border-surface-container-high/40',
            [
              if (RegExp(
                r'^http://127\.0\.0\.1:(9199|19442)/',
              ).hasMatch(item['image'] as String? ?? ''))
                img(
                  src: item['image'],
                  alt: item['title'],
                  classes: 'w-12 h-12 rounded-xl object-cover',
                ),
              div(classes: 'grow min-w-0 break-all', [
                p(classes: 'font-bold', [Component.text(item['title'])]),
                p(classes: 'text-outline text-sm', [
                  Component.text(
                    [
                          item['productId'],
                          item['variationId'],
                          for (final entry
                              in (item['selectedAttributes'] as Map).entries)
                            '${entry.key} · ${entry.value}',
                        ]
                        .whereType<String>()
                        .where((v) => v.isNotEmpty)
                        .join(' / '),
                  ),
                ]),
              ]),
              span([Component.text('الكمية ${item['quantity']}')]),
              if (access.admin)
                span([
                  Component.text('${item['unitPrice']} ${row['currency']}'),
                ]),
            ],
          ),
        if ((row['history'] as List).isNotEmpty) ...[
          h3(classes: 'font-bold', [Component.text('سجل حالات الطلب')]),
          for (final event in row['history'])
            p(classes: 'text-sm text-outline', [
              Component.text(
                '${orderTime(event['at'])} · من ${orderStates[event['from']]} إلى ${orderStates[event['to']]}',
              ),
            ]),
        ],
        if (next != null &&
            (access.admin || !['shipped', 'delivered'].contains(next)))
          button(
            classes: orderAction,
            attributes: {'data-next': next},
            disabled: busy || pending != null && !retry,
            onClick: () => _transition(row, next),
            [
              Component.text(
                busy
                    ? 'جارٍ الحفظ…'
                    : retry
                    ? 'إعادة المحاولة'
                    : _actions[next]!,
              ),
            ],
          ),
      ],
    );
  }
}
