import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../services/firebase_service.dart';
import '../services/operator_session.dart';

const orderStates = {
  'processing': 'قيد المعالجة',
  'accepted': 'تم القبول',
  'preparing': 'قيد التجهيز',
  'readyForDelivery': 'جاهز للتسليم',
  'shipped': 'تم الشحن',
  'delivered': 'تم التوصيل',
  'cancelled': 'ملغي',
};

String orderTime(String value) =>
    DateTime.parse(value).toLocal().toString().substring(0, 16);

typedef _Query = ({String status, String search, String? after, int limit});
final ordersProvider = FutureProvider.autoDispose
    .family<Map<String, dynamic>, _Query>(
      (ref, q) => FirebaseService.orderRequest(
        'list',
        ref.watch(operatorProvider).storeId,
        {
          if (q.status.isNotEmpty) 'status': q.status,
          if (q.search.isNotEmpty) 'search': q.search,
          if (q.after != null) 'after': q.after,
          'limit': q.limit,
        },
      ),
      dependencies: [operatorProvider],
      retry: (_, _) => null,
    );

const orderAction =
    'h-10 px-5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-50';
const _field =
    'max-w-full h-11 rounded-xl border-surface-container-high bg-surface-container-low focus:ring-primary';
const _cell = 'py-3.5 px-space-md';

class RecentOrders extends StatefulComponent {
  const RecentOrders({this.full = false, super.key});
  final bool full;

  @override
  State<RecentOrders> createState() => _RecentOrdersState();
}

class _RecentOrdersState extends State<RecentOrders> {
  final List<String?> _cursors = [null];
  String _status = '', _input = '', _search = '';

  void _reset() {
    _cursors
      ..clear()
      ..add(null);
  }

  @override
  Component build(BuildContext context) {
    final operator = context.watch(operatorProvider);
    final full = component.full;
    final provider = ordersProvider((
      status: _status,
      search: _search,
      after: _cursors.last,
      limit: full ? 10 : 4,
    ));
    final data = context.watch(provider);
    final rows = (data.asData?.value['rows'] as List?) ?? const [];
    final next = data.asData?.value['after'] as String?;
    void refresh() {
      setState(_reset);
      ProviderScope.containerOf(
        context,
        listen: false,
      ).invalidate(ordersProvider);
    }

    return div(
      classes:
          'lg:col-span-2 min-w-0 bg-surface-container-lowest rounded-2xl shadow-[0_4px_20px_-2px_rgba(15,23,42,0.06)] border border-surface-container-high/40 overflow-hidden',
      [
        div(
          classes:
              'p-space-lg border-b border-surface-container-high/40 flex flex-wrap items-center justify-between gap-4',
          [
            div([
              h2(
                classes:
                    'font-headline-sm text-headline-sm font-bold text-on-surface',
                [
                  Component.text(
                    full ? 'قائمة الطلبات' : 'أحدث الطلبات',
                  ),
                ],
              ),
              p(classes: 'font-body-sm text-body-sm text-outline [overflow-wrap:anywhere]', [
                Component.text(operator.scopeLabel),
              ]),
            ]),
            div(classes: 'flex max-w-full flex-wrap items-center gap-2', [
              if (full && (operator.admin || operator.stores.length > 1))
                select(
                  id: 'order-store',
                  classes: _field,
                  attributes: {'aria-label': 'نطاق المتجر'},
                  onChange: (values) {
                    final value = values.firstOrNull;
                    if (value != null) {
                      context
                          .read(sessionProvider.notifier)
                          .selectStore(value.isEmpty ? null : value);
                    }
                  },
                  [
                    if (operator.admin)
                      option(value: '', selected: operator.storeId == null, [
                        Component.text('جميع المتاجر'),
                      ]),
                    for (final s in operator.stores)
                      option(value: s.id, selected: s.id == operator.storeId, [
                        Component.text(s.name),
                      ]),
                  ],
                ),
              select(
                id: 'order-status',
                classes: _field,
                attributes: {'aria-label': 'حالة الطلب'},
                onChange: (values) => setState(() {
                  _status = values.firstOrNull ?? '';
                  _reset();
                }),
                [
                  option(value: '', selected: _status.isEmpty, [
                    Component.text('جميع الحالات'),
                  ]),
                  for (final key in [
                    'processing',
                    'shipped',
                    'delivered',
                    'cancelled',
                  ])
                    option(value: key, selected: _status == key, [
                      Component.text(orderStates[key]!),
                    ]),
                ],
              ),
              if (!full)
                a(
                  classes:
                      'font-label-md text-label-md text-primary font-bold hover:underline px-2 py-1',
                  href: operator.link('./orders'),
                  [Component.text('عرض جميع الطلبات')],
                ),
              button(
                id: 'order-refresh',
                classes: 'text-primary font-bold p-2',
                onClick: refresh,
                [Component.text('تحديث')],
              ),
            ]),
            if (full)
              div(classes: 'flex flex-wrap gap-2 items-center w-full', [
                input(
                  id: 'order-search',
                  type: InputType.search,
                  classes: '$_field grow min-w-0',
                  value: _input,
                  attributes: {
                    'placeholder': 'ابحث بمرجع الطلب الكامل',
                    'aria-label': 'مرجع الطلب الكامل',
                  },
                  onInput: (String value) => _input = value,
                ),
                button(
                  id: 'order-find',
                  classes: orderAction,
                  onClick: () => setState(() {
                    _search = _input.trim();
                    _reset();
                  }),
                  [Component.text('بحث')],
                ),
                if (_search.isNotEmpty)
                  button(
                    id: 'order-clear',
                    classes: 'text-primary p-2',
                    onClick: () => setState(() {
                      _input = _search = '';
                      _reset();
                    }),
                    [Component.text('مسح البحث')],
                  ),
              ]),
          ],
        ),
        if (data.isLoading)
          p(id: 'orders-loading', classes: 'p-space-lg', [
            Component.text('جارٍ تحميل الطلبات…'),
          ])
        else if (data.hasError)
          p(
            id: 'orders-error',
            classes: 'p-space-lg text-error',
            attributes: {'role': 'alert'},
            [
              Component.text(
                'تعذر تحميل الطلبات. تحقق من الصلاحية ومرجع الطلب ثم أعد المحاولة.',
              ),
            ],
          )
        else if (rows.isEmpty)
          p(id: 'orders-empty', classes: 'p-space-lg', [
            Component.text('لا توجد طلبات مطابقة'),
          ])
        else
          div(classes: 'overflow-x-auto', [
            table(id: 'orders-table', classes: 'w-full text-right border-collapse', [
              thead([
                tr(
                  classes:
                      'bg-surface-container-low/50 border-b border-surface-container-high/40 text-outline font-label-sm text-label-sm uppercase',
                  [
                    for (final name in [
                      'مرجع الطلب',
                      'التاريخ والوقت',
                      'القطع',
                      if (operator.admin) 'الإجمالي',
                      'حالة الطلب',
                      'الإجراءات',
                    ])
                      th(classes: _cell, [Component.text(name)]),
                  ],
                ),
              ]),
              tbody(
                classes:
                    'divide-y divide-surface-container-high/30 font-body-sm text-body-sm',
                [
                  for (final row in rows)
                    tr(
                      classes:
                          'hover:bg-surface-container-low/40 transition-colors',
                      [
                        td(
                          classes:
                              '$_cell font-bold font-price-sm text-primary break-all',
                          attributes: {'dir': 'ltr'},
                          [Component.text(row['ref'])],
                        ),
                        td(classes: _cell, attributes: {'dir': 'ltr'}, [
                          Component.text(orderTime(row['orderDate'])),
                        ]),
                        td(classes: _cell, [
                          Component.text('${row['quantity']}'),
                        ]),
                        if (operator.admin)
                          td(classes: _cell, attributes: {'dir': 'ltr'}, [
                            Component.text(
                              '${row['totalAmount']} ${row['currency']}',
                            ),
                          ]),
                        td(classes: _cell, [
                          span(classes: 'text-primary font-bold', [
                            Component.text(
                              orderStates[row['stage']] ?? 'غير متاح',
                            ),
                          ]),
                        ]),
                        td(classes: _cell, [
                          a(
                            classes: 'text-primary font-bold hover:underline',
                            href: operator.link('./orders', id: row['ref']),
                            [Component.text('التفاصيل')],
                          ),
                        ]),
                      ],
                    ),
                ],
              ),
            ]),
          ]),
        if (full && !data.isLoading && !data.hasError)
          div(
            classes:
                'p-space-md flex items-center gap-4 border-t border-surface-container-high/40',
            [
              button(
                id: 'order-prev',
                disabled: _cursors.length == 1,
                classes: 'text-primary disabled:opacity-50',
                onClick: () => setState(() {
                  _cursors.removeLast();
                }),
                [Component.text('السابق')],
              ),
              Component.text('الصفحة ${_cursors.length}'),
              button(
                id: 'order-next',
                disabled: next == null,
                classes: 'text-primary disabled:opacity-50',
                onClick: () => setState(() => _cursors.add(next)),
                [Component.text('التالي')],
              ),
            ],
          ),
      ],
    );
  }
}
