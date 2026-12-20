import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';

import '../services/order_metrics.dart';
import 'recent_orders.dart';

class CategorySales extends StatelessComponent {
  const CategorySales(this.metrics, {super.key});
  final OrderMetrics metrics;

  static const colors = {
    'processing': '#4f46e5',
    'shipped': '#f59e0b',
    'delivered': '#059669',
  };

  @override
  Component build(BuildContext context) {
    final arcs = <Component>[];
    var offset = 0.0;
    for (final entry in colors.entries) {
      final share = 100 * metrics.counts[entry.key]! / metrics.total;
      if (share > 0) {
        arcs.add(
          circle(
            cx: '50',
            cy: '50',
            r: '44',
            attributes: {
              'pathLength': '100',
              'fill': 'none',
              'stroke': entry.value,
              'stroke-width': '9',
              'stroke-dasharray': '$share ${100 - share}',
              'stroke-dashoffset': '${-offset}',
              'transform': 'rotate(-90 50 50)',
            },
            [],
          ),
        );
      }
      offset += share;
    }
    return div(
      id: 'order-distribution',
      classes:
          'min-w-0 bg-surface-container-lowest p-space-lg xl:p-space-xl rounded-2xl shadow-[0_4px_20px_-2px_rgba(15,23,42,0.06)] border border-surface-container-high/40 flex flex-col justify-between',
      [
        div([
          h2(
            classes:
                'font-headline-sm text-headline-sm font-bold text-on-surface mb-2',
            [Component.text('توزيع حالات الطلبات')],
          ),
          p(classes: 'font-body-sm text-body-sm text-outline mb-4', [
            Component.text('الحالة الحالية للطلبات المنشأة خلال الفترة'),
          ]),
          div(classes: 'flex items-center justify-center py-2', [
            div(
              classes:
                  'w-40 h-40 max-w-full flex items-center justify-center relative',
              [
                svg(
                  classes: 'absolute inset-0 w-full h-full',
                  viewBox: '0 0 100 100',
                  attributes: {'aria-hidden': 'true'},
                  arcs,
                ),
                div(classes: 'flex flex-col items-center', [
                  span(classes: 'font-label-sm text-label-sm text-outline', [
                    Component.text('الإجمالي'),
                  ]),
                  span(
                    classes:
                        'font-price-lg text-headline-md font-extrabold text-on-surface',
                    [Component.text('${metrics.total}')],
                  ),
                ]),
              ],
            ),
          ]),
        ]),
        div(classes: 'space-y-3 pt-5 border-t border-surface-container-high/40', [
          for (final entry in colors.entries)
            div(
              classes: 'flex flex-wrap items-center justify-between gap-1',
              attributes: {'data-state': entry.key},
              [
                div(classes: 'flex items-center gap-2', [
                  span(
                    classes: 'w-3 h-3 rounded-full',
                    attributes: {'style': 'background-color:${entry.value}'},
                    [],
                  ),
                  span(classes: 'font-label-md text-label-md font-semibold', [
                    Component.text(
                      entry.key == 'processing'
                          ? 'قيد المعالجة والتجهيز'
                          : orderStates[entry.key]!,
                    ),
                  ]),
                ]),
                span(
                  classes: 'font-price-sm text-label-md font-bold',
                  attributes: {'dir': 'ltr'},
                  [
                    Component.text(
                      '${metrics.counts[entry.key]} · ${(100 * metrics.counts[entry.key]! / metrics.total).toStringAsFixed(1)}%',
                    ),
                  ],
                ),
              ],
            ),
        ]),
      ],
    );
  }
}
