import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../services/firebase_service.dart';
import '../services/operator_session.dart';
import '../services/order_metrics.dart';

import '../components/category_sales.dart';
import '../components/kpi_cards.dart';
import '../components/quick_actions.dart';
import '../components/recent_orders.dart';
import '../components/revenue_chart.dart';
import '../components/top_products.dart';

class DashboardPage extends StatelessComponent {
  const DashboardPage({super.key});

  @override
  Component build(BuildContext context) {
    final operator = context.watch(operatorProvider);
    final period = context.watch(orderPeriodProvider);
    final response = context.watch(orderMetricsProvider);
    final data = response.isLoading || response.hasError
        ? null
        : response.asData?.value;
    final failure = switch (response.error) {
      AccessFailure(
        code: 'permission-denied' || 'unauthenticated' || 'user-disabled',
      ) =>
        ('metrics-denied', 'لا تملك صلاحية عرض مؤشرات الطلبات لهذا النطاق.'),
      AccessFailure(code: 'data-loss') || FormatException() => (
        'metrics-incomplete',
        'بيانات الطلبات غير مكتملة. تعذر تأكيد الإجماليات.',
      ),
      _ => ('metrics-error', 'تعذر تحميل مؤشرات الطلبات. أعد المحاولة.'),
    };
    return main_(
      id: 'dashboard',
      classes:
          'flex-1 min-w-0 overflow-y-auto custom-scroll p-space-xl space-y-space-xl',
      [
        div(classes: 'flex items-center flex-wrap justify-between gap-3', [
          div([
            h2(classes: 'font-headline-sm text-headline-sm font-bold', [
              Component.text(
                '${operator.storeId == null ? "طلبات المنصة" : "طلبات المتجر"} · ${period.label}',
              ),
            ]),
            p(classes: 'text-outline text-label-sm', [
              Component.text('حسب تاريخ إنشاء الطلب · UTC+3'),
              if (data != null)
                Component.text(
                  ' · آخر تحديث ${data.asOf.toString().substring(11, 16)}',
                ),
            ]),
          ]),
          div(classes: 'flex max-w-full flex-wrap items-center gap-3', [
            if (operator.admin || operator.stores.length > 1)
              select(
                id: 'metrics-store',
                attributes: {'aria-label': 'نطاق لوحة التحكم'},
                classes:
                    'h-10 max-w-full rounded-xl border-surface-container-high bg-surface-container-lowest',
                onChange: (values) {
                  final value = values.firstOrNull;
                  if (value != null && value != (operator.storeId ?? '')) {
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
                  for (final store in operator.stores)
                    option(
                      value: store.id,
                      selected: operator.storeId == store.id,
                      [Component.text(store.name)],
                    ),
                ],
              ),
            button(
              id: 'metrics-refresh',
              classes: 'font-bold text-primary disabled:opacity-50',
              disabled: response.isLoading,
              onClick: () => ProviderScope.containerOf(
                context,
                listen: false,
              ).invalidate(orderMetricsProvider),
              [
                Component.text(
                  response.hasError ? 'إعادة المحاولة' : 'تحديث المؤشرات',
                ),
              ],
            ),
          ]),
        ]),
        if (response.isLoading)
          p(
            id: 'metrics-loading',
            attributes: {'role': 'status'},
            [Component.text('جارٍ تحميل مؤشرات الطلبات…')],
          )
        else if (response.hasError)
          p(
            id: failure.$1,
            classes: 'text-error',
            attributes: {'role': 'alert'},
            [Component.text(failure.$2)],
          )
        else if (data?.total == 0)
          p(id: 'metrics-empty', classes: 'text-outline', [
            Component.text('لا توجد طلبات غير ملغاة في هذه الفترة.'),
          ]),
        KpiCards(data),
        if (data != null && data.total > 0)
          section(
            classes: 'grid grid-cols-1 lg:grid-cols-3 gap-space-xl',
            attributes: {'data-period': period.name},
            [RevenueChart(data), CategorySales(data)],
          ),

        // 3. Recent Orders Table & Top Products / Shortcuts
        section(
          classes: 'grid grid-cols-1 lg:grid-cols-3 gap-space-xl items-start',
          [
            const RecentOrders(),
            div(classes: 'min-w-0 space-y-space-xl', [
              const TopProducts(),
              const QuickActions(),
            ]),
          ],
        ),
      ],
    );
  }
}
