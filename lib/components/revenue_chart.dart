import 'dart:math' as math;

import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';

import '../services/order_metrics.dart';

class RevenueChart extends StatelessComponent {
  const RevenueChart(this.metrics, {super.key});
  final OrderMetrics metrics;

  String _label(DateTime date) => switch (metrics.period) {
    OrderPeriod.today => '${date.hour.toString().padLeft(2, '0')}:00',
    OrderPeriod.year => const [
      'يناير',
      'فبراير',
      'مارس',
      'أبريل',
      'مايو',
      'يونيو',
      'يوليو',
      'أغسطس',
      'سبتمبر',
      'أكتوبر',
      'نوفمبر',
      'ديسمبر',
    ][date.month - 1],
    _ => '${date.day}/${date.month}',
  };

  @override
  Component build(BuildContext context) {
    final series = metrics.trend;
    final peak = series.map((point) => point.count).reduce(math.max);
    final tick = (peak / 4).ceil();
    final labels = math.min(5, series.length);
    final highest = series.firstWhere((point) => point.count == peak);
    double x(int i) => series.length == 1 ? 350 : 700 * i / (series.length - 1);
    double y(int value) => 180 - 180 * value / (tick * 4);
    final line = [
      for (var i = 0; i < series.length; i++)
        '${i == 0 ? "M" : "L"} ${x(i)},${y(series[i].count)}',
    ].join(' ');
    final unit = switch (metrics.period) {
      OrderPeriod.today => 'الساعة',
      OrderPeriod.year => 'الشهر',
      _ => 'اليوم',
    };
    return div(
      id: 'order-trend',
      classes:
          'lg:col-span-2 min-w-0 bg-surface-container-lowest p-space-xl rounded-2xl shadow-[0_4px_20px_-2px_rgba(15,23,42,0.06)] border border-surface-container-high/40 flex flex-col justify-between',
      [
        div(classes: 'flex flex-wrap items-center justify-between gap-4 mb-6', [
          div([
            h2(
              classes:
                  'font-headline-sm text-headline-sm font-bold text-on-surface flex items-center gap-2',
              [
                span(classes: 'w-2.5 h-2.5 rounded-full bg-primary', []),
                Component.text('تطور عدد الطلبات'),
              ],
            ),
            p(classes: 'font-body-sm text-body-sm text-outline mt-1', [
              Component.text(
                'الطلبات غير الملغاة حسب $unit · ${metrics.period.label}',
              ),
            ]),
          ]),
        ]),
        div(
          classes: 'flex gap-3 pt-4',
          attributes: {'dir': 'ltr'},
          [
            div(
              classes:
                  'h-52 flex flex-col justify-between text-label-sm text-outline font-price-sm',
              [
                for (var i = 4; i >= 0; i--)
                  span(classes: 'leading-none', [
                    Component.text('${i * tick}'),
                  ]),
              ],
            ),
            div(classes: 'grow min-w-0', [
              div(classes: 'relative w-full h-52', [
                div(
                  classes:
                      'absolute inset-0 flex flex-col justify-between opacity-60 pointer-events-none',
                  [
                    for (var i = 0; i <= 4; i++)
                      div(
                        classes:
                            'w-full border-b border-dashed border-surface-container-high',
                        [],
                      ),
                  ],
                ),
                svg(
                  classes: 'relative w-full h-full overflow-visible',
                  viewBox: '0 0 700 180',
                  attributes: {
                    'preserveAspectRatio': 'none',
                    'role': 'img',
                    'aria-label': 'عدد الطلبات حسب $unit',
                  },
                  [
                    Component.element(
                      tag: 'defs',
                      children: [
                        Component.element(
                          tag: 'linearGradient',
                          attributes: {
                            'id': 'primaryGradient',
                            'x1': '0',
                            'x2': '0',
                            'y1': '0',
                            'y2': '1',
                          },
                          children: [
                            Component.element(
                              tag: 'stop',
                              attributes: {
                                'offset': '0%',
                                'stop-color': '#4f46e5',
                                'stop-opacity': '0.32',
                              },
                            ),
                            Component.element(
                              tag: 'stop',
                              attributes: {
                                'offset': '100%',
                                'stop-color': '#4f46e5',
                                'stop-opacity': '0',
                              },
                            ),
                          ],
                        ),
                      ],
                    ),
                    if (series.length > 1) ...[
                      path(
                        d: '$line L 700,180 L 0,180 Z',
                        attributes: {'fill': 'url(#primaryGradient)'},
                        [],
                      ),
                      path(
                        d: line,
                        attributes: {
                          'fill': 'none',
                          'stroke': '#4f46e5',
                          'stroke-linejoin': 'round',
                          'stroke-width': '3.5',
                        },
                        [],
                      ),
                    ],
                    for (var i = 0; i < series.length; i++)
                      circle(
                        cx: '${x(i)}',
                        cy: '${y(series[i].count)}',
                        r: '4.5',
                        attributes: {
                          'fill': 'white',
                          'stroke': '#4f46e5',
                          'stroke-width': '3',
                          'data-count': '${series[i].count}',
                        },
                        [
                          Component.element(
                            tag: 'title',
                            children: [
                              Component.text(
                                '${_label(series[i].start)} · ${series[i].count} طلب',
                              ),
                            ],
                          ),
                        ],
                      ),
                  ],
                ),
              ]),
              div(
                classes:
                    'flex ${labels == 1 ? "justify-center" : "justify-between"} text-outline font-label-md text-label-sm pt-3',
                [
                  for (var i = 0; i < labels; i++)
                    span([
                      Component.text(
                        _label(
                          series[labels == 1
                                  ? 0
                                  : (i * (series.length - 1) / (labels - 1))
                                        .round()]
                              .start,
                        ),
                      ),
                    ]),
                ],
              ),
            ]),
          ],
        ),
        div(
          classes:
              'grid grid-cols-3 gap-3 pt-5 mt-4 border-t border-surface-container-high/40 text-center',
          [
            for (final (label, value) in [
              ('إجمالي الطلبات', '${metrics.total}'),
              ('أعلى عدد', '$peak'),
              ('أول ذروة', _label(highest.start)),
            ])
              div([
                span(classes: 'font-body-sm text-body-sm text-outline block', [
                  Component.text(label),
                ]),
                span(
                  classes:
                      'font-headline-sm text-headline-sm font-bold text-primary',
                  [Component.text(value)],
                ),
              ]),
          ],
        ),
      ],
    );
  }
}
