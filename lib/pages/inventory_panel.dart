import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';
import 'package:web/web.dart' as web;

import '../features/inventory/presentation/providers/inventory_providers.dart';
import '../services/firebase_service.dart';
import '../services/operator_session.dart';

final _inventoryDetails = FutureProvider.family<Map<String, dynamic>, String>(
  (ref, id) => FirebaseService.inventoryRequest(
    'read',
    id,
    storeId: ref.watch(operatorProvider).storeId,
  ),
  dependencies: [operatorProvider],
  retry: (_, _) => null,
);

String _movementTime(Object? value) {
  final date = DateTime.tryParse('$value')?.toLocal();
  return date == null ? '—' : date.toString().substring(0, 19).replaceFirst(' ', '\n');
}

class InventoryPanel extends StatefulComponent {
  const InventoryPanel(this.productId, {super.key});
  final String productId;

  @override
  State<InventoryPanel> createState() => _InventoryPanelState();
}

class _InventoryPanelState extends State<InventoryPanel> {
  String variationId = '';
  String type = 'stock-in';
  String quantity = '';
  String reason = '';
  bool busy = false;
  bool failed = false;
  String message = '';
  Map<String, Object?>? pending;

  static const _field =
      'h-11 w-full rounded-xl border-outline-variant/60 bg-surface';
  static const _action =
      'h-10 px-5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-50';
  static const _types = {
    'sale': 'بيع للعميل',
    'stock-in': 'إضافة مخزون',
    'stock-out': 'سحب مخزون',
    'correction-in': 'تصحيح بالزيادة',
    'correction-out': 'تصحيح بالنقص',
  };

  Future<void> _adjust(Map<String, dynamic> details) async {
    if (busy) return;
    final amount = int.tryParse(quantity.trim());
    if (pending == null &&
        (amount == null ||
            amount <= 0 ||
            reason.trim().length < 4 ||
            (details['variable'] == true && variationId.isEmpty))) {
      setState(() {
        failed = true;
        message = 'اختر المخزون وأدخل كمية صحيحة وسبب التعديل';
      });
      return;
    }
    if (pending == null && !web.window.confirm('هل تريد تأكيد تعديل المخزون؟')) {
      return;
    }
    final id = component.productId;
    pending ??= {
      'variationId': variationId,
      'type': type,
      'quantity': amount,
      'reason': reason.trim(),
      'requestId': web.window.crypto.randomUUID(),
    };
    setState(() {
      busy = true;
      message = '';
    });
    try {
      final result = await FirebaseService.inventoryRequest(
        'adjust',
        id,
        storeId: details['storeId'] as String,
        movement: pending,
      );
      if (!mounted) return;
      final container = ProviderScope.containerOf(context, listen: false);
      container.invalidate(_inventoryDetails(id));
      context.read(productsNotifierProvider.notifier).refresh();
      setState(() {
        failed = false;
        message = 'تم تسجيل التعديل. الكمية الناتجة: ${result['resulting']}';
        quantity = '';
        reason = '';
        pending = null;
      });
    } catch (error) {
      if (!mounted) return;
      final code = error is AccessFailure ? error.code : '';
      setState(() {
        failed = true;
        if ([
          'permission-denied',
          'invalid-argument',
          'failed-precondition',
          'not-found',
          'already-exists',
          'unauthenticated',
        ].contains(code)) {
          pending = null;
        }
        message = switch (code) {
          'permission-denied' ||
          'unauthenticated' => 'لا تملك صلاحية تعديل هذا المخزون',
          'invalid-argument' => 'تحقق من الكمية والسبب والتركيبة المختارة',
          'failed-precondition' =>
            'الكمية غير كافية أو بيانات التركيبة غير صالحة',
          'already-exists' => 'معرّف الطلب مستخدم في حركة أخرى',
          'not-found' => 'المنتج غير موجود',
          _ => 'تعذر تأكيد النتيجة. أعد المحاولة بنفس الطلب',
        };
      });
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Component build(BuildContext context) {
    final scope = context.watch(operatorProvider);
    final result = context.watch(_inventoryDetails(component.productId));
    final details = result.asData?.value;
    final locked = busy || pending != null;
    final skuById = {
      for (final row in details?['variations'] as List? ?? const [])
        row['id']: row['sku'],
    };
    return section(
      id: 'inventory-panel',
      classes:
          'p-5 rounded-2xl bg-surface-container-lowest border border-surface-container-high/40 space-y-4',
      [
        div(classes: 'flex flex-wrap gap-4 items-center justify-between', [
          h2(classes: 'font-headline-sm font-bold [overflow-wrap:anywhere]', [
            Component.text(details?['title'] as String? ?? 'مخزون المنتج'),
          ]),
          a(href: scope.link('./products'), classes: 'text-primary', [
            Component.text('إغلاق'),
          ]),
        ]),
        if (message.isNotEmpty)
          p(
            id: 'inventory-feedback',
            attributes: {'role': failed ? 'alert' : 'status'},
            classes: failed ? 'text-error' : 'text-primary',
            [Component.text(message)],
          ),
        if (result.isLoading)
          p(
            attributes: {'role': 'status'},
            [Component.text('جارٍ تحميل المخزون والحركات…')],
          )
        else if (details == null)
          div([
            p(
              id: 'inventory-load-error',
              attributes: {'role': 'alert'},
              [Component.text(switch (result.error) {
                AccessFailure(code: 'permission-denied' || 'unauthenticated' || 'user-disabled') =>
                  'لا تملك صلاحية عرض مخزون هذا المنتج.',
                _ => 'تعذر تحميل مخزون هذا المنتج.',
              })],
            ),
            button(
              classes: _action,
              onClick: () => ProviderScope.containerOf(
                context,
                listen: false,
              ).invalidate(_inventoryDetails(component.productId)),
              [Component.text('إعادة المحاولة')],
            ),
          ])
        else ...[
          p(id: 'inventory-total', [
            Component.text('المخزون الحالي: ${details['total'] ?? '—'}'),
          ]),
          div(classes: 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4', [
            if (details['variable'] == true)
              label([
                Component.text('التركيبة'),
                select(
                  id: 'inventory-variant',
                  classes: _field,
                  disabled: locked,
                  onChange: (values) =>
                      setState(() => variationId = values.firstOrNull ?? ''),
                  [
                    option(value: '', selected: variationId.isEmpty, [
                      Component.text('اختر'),
                    ]),
                    for (final row in details['variations'] as List)
                      option(
                        value: row['id'] as String,
                        selected: variationId == row['id'],
                        [Component.text('${row['sku']} · ${row['stock']}')],
                      ),
                  ],
                ),
              ]),
            label([
              Component.text('نوع الحركة'),
              select(
                id: 'inventory-type',
                classes: _field,
                disabled: locked,
                onChange: (values) =>
                    setState(() => type = values.firstOrNull ?? 'stock-in'),
                [
                  for (final entry in _types.entries.where(
                    (entry) => entry.key != 'sale',
                  ))
                    option(value: entry.key, selected: type == entry.key, [
                      Component.text(entry.value),
                    ]),
                ],
              ),
            ]),
            label([
              Component.text('الكمية'),
              input(
                id: 'inventory-quantity',
                type: InputType.text,
                classes: _field,
                disabled: locked,
                value: quantity,
                attributes: {'inputmode': 'numeric'},
                onInput: (String value) => quantity = value,
              ),
            ]),
            label([
              Component.text('سبب الحركة'),
              input(
                id: 'inventory-reason',
                type: InputType.text,
                classes: _field,
                disabled: locked,
                value: reason,
                onInput: (String value) => reason = value,
              ),
            ]),
          ]),
          button(
            id: 'inventory-adjust',
            classes: _action,
            disabled: busy,
            onClick: () => _adjust(details),
            [
              Component.text(
                busy
                    ? 'جارٍ التسجيل…'
                    : pending != null
                    ? 'إعادة نفس الطلب'
                    : 'تسجيل الحركة',
              ),
            ],
          ),
          h3(classes: 'font-bold', [
            Component.text(
              'حركات المخزون · آخر 50 حركة كحد أقصى',
            ),
          ]),
          if ((details['movements'] as List).isEmpty)
            p([Component.text('لا توجد حركات لهذا المنتج')])
          else
            div(classes: 'overflow-x-auto', [
              table(classes: 'w-full text-right text-body-sm xl:text-body-md', [
                thead(classes: 'bg-surface-container-low', [
                  tr([
                    for (final h in [
                      'الحركة',
                      'التركيبة',
                      'التغيير',
                      'السابق',
                      'الناتج',
                      'السبب',
                      'التاريخ والوقت المحلي',
                    ])
                      th(classes: 'px-1 xl:px-2 py-2', [Component.text(h)]),
                  ]),
                ]),
                tbody(id: 'inventory-history', [
                  for (final row in details['movements'] as List)
                    tr(classes: 'border-b border-surface-container-high/40', [
                      td(classes: 'px-1 xl:px-2 py-2 [overflow-wrap:anywhere]', [
                        Component.text(
                          row['type'] == 'opening'
                              ? 'مخزون افتتاحي'
                              : (_types[row['type']] ?? '${row['type']}'),
                        ),
                      ]),
                      td(classes: 'px-1 xl:px-2 py-2 [overflow-wrap:anywhere]', [
                        Component.text(
                          '${skuById[row['variationId']] ?? (row['variationId'] == '' ? '—' : row['variationId'])}',
                        ),
                      ]),
                      for (final key in [
                        'delta',
                        'previous',
                        'resulting',
                        'reason',
                        'createdAt',
                      ])
                        td(
                          classes: 'px-1 xl:px-2 py-2 ${key == "createdAt" ? "whitespace-pre" : "[overflow-wrap:anywhere]"}',
                          attributes: {'dir': key == 'reason' ? 'auto' : 'ltr'},
                          [
                            Component.text(
                              key == 'reason' && row['type'] == 'opening'
                                  ? 'من النشر'
                                  : key == 'reason' && row['type'] == 'sale'
                                  ? '${row['orderRef'] ?? row['subOrderId'] ?? "بيع للعميل"}'
                                  : key == 'createdAt'
                                  ? _movementTime(row[key])
                                  : '${row[key]}',
                            ),
                          ],
                        ),
                    ]),
                ]),
              ]),
            ]),
        ],
      ],
    );
  }
}
