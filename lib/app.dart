import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';
import 'package:jaspr_router/jaspr_router.dart';

import 'components/header_bar.dart';
import 'pages/operator_gate.dart';
import 'services/operator_session.dart';
import 'components/sidebar.dart';
import 'pages/add_product_page.dart';
import 'pages/dashboard_page.dart';
import 'pages/catalog_page.dart';
import 'pages/products_page.dart';
import 'pages/orders_page.dart';

class App extends StatelessComponent {
  const App({super.key});

  @override
  Component build(BuildContext context) {
    return const ProviderScope(child: _SessionGate());
  }
}

class _SessionGate extends StatelessComponent {
  const _SessionGate();

  @override
  Component build(BuildContext context) {
    final session = context.watch(sessionProvider);
    if (session.phase != SessionPhase.ready) return OperatorGate(session);
    final operator = session.access!;
    return ProviderScope(
      // Store creation or renaming refreshes the admin's store list. Keep
      // drafts mounted while the authenticated admin and scope are unchanged.
      key: ValueKey(operator.admin ? (operator.uid, operator.storeId) : operator),
      overrides: [operatorProvider.overrideWithValue(operator)],
      child: div(
        classes:
            'w-full h-full flex overflow-hidden bg-background text-on-surface font-body-md text-body-md antialiased selection:bg-primary selection:text-on-primary',
        [
          // 1. Right Sidebar (RTL Navigation)
          const Sidebar(),

          // 2. Main Content Area (Header + Dashboard Body)
          div(classes: 'flex-1 flex flex-col h-full overflow-hidden bg-background', [
            const HeaderBar(),
            Router(
              errorBuilder: (context, state) => main_([
                a(href: './', [Component.text('الصفحة غير موجودة · العودة للرئيسية')]),
              ]),
              routes: [
                Route(
                  path: '/orders',
                  title: 'الطلبات والشحنات | متجر نبض',
                  builder: (context, state) {
                    final ref = state.queryParams['id'];
                    return OrdersPage(key: ValueKey(ref), reference: ref);
                  },
                ),
                for (final catalog in CatalogModule.values)
                  Route(
                    path: '/${catalog.route}',
                    title: catalog.title,
                    builder: (context, state) => CatalogPage(key: ValueKey(catalog), module: catalog),
                  ),
                Route(
                  path: '/',
                  title: 'لوحة التحكم الإدارية | متجر نبض',
                  builder: (context, state) => const DashboardPage(),
                ),
                Route(
                  path: '/products',
                  title: 'إدارة المنتجات والمخزون | متجر نبض',
                  builder: (context, state) => ProductsPage(inventoryId: state.queryParams['inventory']),
                ),
                Route(
                  path: '/add-product',
                  title: 'إضافة منتج جديد | متجر نبض',
                  builder: (context, state) {
                    final id = state.queryParams['id'];
                    if (id != null && id.trim().isEmpty) {
                      return main_(id: 'route-denied', classes: 'p-space-xl', [
                        Component.text('معرّف المنتج مطلوب'),
                      ]);
                    }
                    return AddProductPage(key: ValueKey(id), productId: id);
                  },
                ),
              ],
            ),
          ]),
        ],
      ),
    );
  }
}
