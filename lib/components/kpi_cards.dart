import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../features/inventory/presentation/providers/inventory_providers.dart';

import '../services/order_metrics.dart';
import 'recent_orders.dart';

class KpiCards extends StatelessComponent {
  const KpiCards(this.metrics, {super.key});
  final OrderMetrics? metrics;

  @override
  Component build(BuildContext context) {
    final lowStockCount = context.watch(lowStockProductsCountProvider);
    return section(
      id: 'order-kpis',
      classes: 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-space-md',
      [
        for (final (key, icon) in const [
          ('total', 'shopping_basket'),
          ('processing', 'pending_actions'),
          ('shipped', 'local_shipping'),
          ('delivered', 'task_alt'),
        ])
          div(
            classes:
                'bg-surface-container-lowest p-space-lg rounded-2xl shadow-[0_4px_20px_-2px_rgba(15,23,42,0.06)] border border-surface-container-high/40 flex flex-col justify-between hover:shadow-lg transition-shadow',
            [
              div(classes: 'flex items-center justify-between gap-1 mb-3', [
                span(classes: 'font-label-md text-label-md text-outline', [
                  Component.text(switch (key) {
                    'total' => 'إجمالي الطلبات',
                    'processing' => 'قيد المعالجة والتجهيز',
                    _ => orderStates[key]!,
                  }),
                ]),
                div(
                  classes:
                      'w-10 h-10 shrink-0 rounded-xl bg-primary-fixed/60 text-primary flex items-center justify-center',
                  [
                    span(
                      classes: 'material-symbols-outlined text-[22px]',
                      attributes: {'data-icon': icon},
                      [Component.text(icon)],
                    ),
                  ],
                ),
              ]),
              div([
                div(classes: 'flex items-baseline gap-1', [
                  span(
                    id: 'metric-$key',
                    classes:
                        'font-price-lg text-headline-md font-extrabold text-on-surface',
                    [
                      Component.text(
                        (key == 'total' ? metrics?.total : metrics?.counts[key])
                                ?.toString() ??
                            '—',
                      ),
                    ],
                  ),
                  span(classes: 'font-label-sm text-label-sm text-outline', [
                    Component.text('طلب'),
                  ]),
                ]),
                p(classes: 'font-body-sm text-[11px] text-outline mt-2', [
                  Component.text(
                    key == 'total'
                        ? 'باستثناء الطلبات الملغاة'
                        : 'الحالة الحالية للطلب',
                  ),
                ]),
              ]),
            ],
          ),
        // Metric 5: Low Stock Alert
        div(
          classes:
              'bg-surface-container-lowest p-space-lg rounded-2xl shadow-[0_4px_20px_-2px_rgba(15,23,42,0.06)] border border-secondary-container/40 flex flex-col justify-between hover:shadow-lg transition-shadow',
          [
            div(classes: 'flex items-center justify-between mb-3', [
              span(classes: 'font-label-md text-label-md text-secondary', [
                Component.text('تنبيه المخزون المنخفض'),
              ]),
              div(
                classes:
                    'w-10 h-10 rounded-xl bg-secondary-fixed/50 text-secondary flex items-center justify-center',
                [
                  span(
                    classes: 'material-symbols-outlined text-[22px]',
                    attributes: {'data-icon': 'warning'},
                    [Component.text('warning')],
                  ),
                ],
              ),
            ]),
            div([
              div(classes: 'flex items-baseline gap-1', [
                span(
                  id: 'metric-stock',
                  classes:
                      'font-price-lg text-headline-md font-extrabold text-secondary',
                  [Component.text(lowStockCount?.toString() ?? '—')],
                ),
                span(classes: 'font-label-sm text-label-sm text-outline', [
                  Component.text('منتجات'),
                ]),
              ]),
              div(classes: 'flex items-center gap-1.5 mt-2', [
                span(
                  classes:
                      'inline-flex items-center text-on-secondary-container bg-secondary-fixed px-1.5 py-0.5 rounded font-label-sm text-label-sm font-bold',
                  [Component.text('الآن')],
                ),
                span(classes: 'font-body-sm text-[11px] text-outline', [
                  Component.text('المخزون الحالي'),
                ]),
              ]),
            ]),
          ],
        ),
      ],
    );
  }
}
