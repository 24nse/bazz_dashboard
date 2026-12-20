import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../services/operator_session.dart';
import '../services/order_metrics.dart';

class HeaderBar extends StatelessComponent {
  const HeaderBar({super.key});

  @override
  Component build(BuildContext context) {
    final operator = context.watch(operatorProvider);
    final period = context.watch(orderPeriodProvider);
    return header(
      classes:
          'bg-surface-container-lowest px-space-xl py-3.5 shadow-sm flex items-center justify-between flex-wrap gap-3 z-20 flex-shrink-0',
      [
        div(classes: 'min-w-0 flex-1', [
          h1(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface', [
            Component.text(operator.roleLabel),
          ]),
          p(
            id: 'operator-scope',
            classes: 'font-body-sm text-body-sm text-outline truncate',
            attributes: {'title': operator.scopeLabel},
            [Component.text(operator.scopeLabel)],
          ),
        ]),

        // Actions & Date Range Controls
        div(classes: 'flex items-center gap-3', [
          // Date Selector Filter
          div(
            classes:
                'hidden sm:flex items-center gap-1 bg-surface-container-low p-1 rounded-full border border-surface-container',
            [
              for (final choice in OrderPeriod.values)
                button(
                  id: 'period-${choice.name}',
                  attributes: {
                    'aria-pressed': '${period == choice}',
                    'title': 'فترة مؤشرات الطلبات في الرئيسية',
                  },
                  classes:
                      'px-2 lg:px-3 py-1.5 rounded-full font-label-sm text-label-sm font-bold transition-all '
                      '${period == choice ? "bg-primary text-on-primary shadow-sm" : "text-outline hover:text-on-surface"}',
                  onClick: () =>
                      context.read(orderPeriodProvider.notifier).select(choice),
                  [Component.text(choice.label)],
                ),
            ],
          ),

          a(
            classes:
                'h-11 px-3 lg:px-5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-bold flex items-center gap-2 shadow-md shadow-primary/20 transition-all duration-150 active:scale-95',
            href: operator.link('./add-product'),
            [
              span(
                classes: 'material-symbols-outlined text-[20px]',
                attributes: {'data-icon': 'add'},
                [Component.text('add')],
              ),
              span([Component.text('إضافة منتج')]),
            ],
          ),
        ]),
      ],
    );
  }
}
