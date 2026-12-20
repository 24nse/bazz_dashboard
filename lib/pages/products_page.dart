import 'package:web/web.dart' as web;
import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../services/operator_session.dart';
import '../services/firebase_service.dart';
import 'catalog_page.dart';
import 'inventory_panel.dart';

import '../features/inventory/data/models/product_model.dart';
import '../features/inventory/presentation/providers/inventory_providers.dart';

/// Products and inventory for the authorized scope.
class ProductsPage extends StatelessComponent {
  const ProductsPage({this.inventoryId, super.key});
  final String? inventoryId;

  @override
  Component build(BuildContext context) {
    final operator = context.watch(operatorProvider);
    final productsAsync = context.watch(productsNotifierProvider);
    final totalProducts = context.watch(totalProductsCountProvider);
    final activeProducts = context.watch(activeProductsCountProvider);
    final lowStockProducts = context.watch(lowStockProductsCountProvider);
    final selectedStoreId = context.watch(selectedStoreIdProvider);
    final isLoading = productsAsync.isLoading;
    final availableStores = context.watch(storesProvider);
    final categories = context.watch(catalogListProvider(CatalogModule.categories));
    final categoryNames = {
      for (final row in categories.asData?.value ?? const <Map<String, dynamic>>[])
        row['id'] as String: row['name'] as String,
    };
    final storeNames = {for (final store in availableStores) store.id: store.name};
    final query = context.watch(productSearchQueryProvider);
    final rows = context.watch(filteredProductsProvider);

    void rememberFilters() {
      final store = context.read(selectedStoreIdProvider);
      final search = context.read(productSearchQueryProvider);
      final location = Uri(path: Uri.base.path, queryParameters: {
        if (store != null) 'store': store,
        if (search.isNotEmpty) 'q': search,
      });
      web.window.history.replaceState(null, '', location.toString());
    }

    return main_(
      classes: 'flex-1 overflow-y-auto custom-scroll p-space-xl space-y-6',
      [
        if (inventoryId case final id?)
          InventoryPanel(id, key: ValueKey(id)),

        // Top Breadcrumb & Page Title Bar
        div(classes: 'flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-surface-container-high/40', [
          div(classes: 'flex flex-col gap-1', [
            div(classes: 'flex items-center gap-2 text-outline text-body-sm font-label-md', [
              a(
                classes: 'hover:text-primary transition-colors flex items-center gap-1',
                href: operator.link('./'),
                [
                  span(classes: 'material-symbols-outlined text-[16px]', [Component.text('home')]),
                  Component.text('لوحة الإدارة'),
                ],
              ),
              span(classes: 'material-symbols-outlined text-[14px]', [Component.text('chevron_left')]),
              span(classes: 'text-primary font-bold', [Component.text('المنتجات والمخزون')]),
            ]),
            h1(classes: 'font-headline-md text-headline-md font-bold text-on-surface flex items-center gap-2.5', [
              div(classes: 'w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-on-primary shadow-sm', [
                span(classes: 'material-symbols-outlined text-[20px]', [Component.text('inventory_2')]),
              ]),
              Component.text('إدارة المنتجات والمخزون'),
            ]),
          ]),

          div(classes: 'flex items-center gap-3', [
            button(
              classes:
                  'h-11 px-4 rounded-full border border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10 text-primary font-label-md text-label-md font-bold flex items-center gap-2 transition-all cursor-pointer',
              id: 'products-refresh',
              disabled: isLoading,
              events: {'click': (e) => context.read(productsNotifierProvider.notifier).refresh()},
              [
                span(classes: 'material-symbols-outlined text-[18px] ${isLoading ? "animate-spin" : ""}', [
                  Component.text('sync'),
                ]),
                span([Component.text(isLoading ? 'جارٍ التحديث…' : 'تحديث المنتجات')]),
              ],
            ),
            a(
              classes:
                  'h-11 px-5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-bold flex items-center gap-2 shadow-md shadow-primary/20 active:scale-95 transition-all',
              href: operator.link('./add-product'),
              [
                span(classes: 'material-symbols-outlined text-[20px]', [Component.text('add')]),
                span([Component.text('إضافة منتج جديد')]),
              ],
            ),
          ]),
        ]),

        // Counts for the selected store scope, independent of text search.
        div(classes: 'grid grid-cols-1 sm:grid-cols-3 gap-4', [
          // Total Products
          div(
            classes:
                'bg-surface-container-lowest p-5 rounded-2xl border border-surface-container-high/40 shadow-sm flex items-center justify-between',
            [
              div([
                p(classes: 'font-body-sm text-body-sm text-outline', [Component.text('إجمالي المنتجات')]),
                h3(classes: 'font-price-lg text-price-lg text-on-surface mt-1 font-bold', [
                  Component.text(totalProducts?.toString() ?? '—'),
                ]),
              ]),
              div(
                classes:
                    'w-12 h-12 rounded-xl bg-primary-fixed/50 text-primary flex items-center justify-center shadow-sm',
                [
                  span(classes: 'material-symbols-outlined text-2xl', [Component.text('inventory_2')]),
                ],
              ),
            ],
          ),

          // Active Products
          div(
            classes:
                'bg-surface-container-lowest p-5 rounded-2xl border border-surface-container-high/40 shadow-sm flex items-center justify-between',
            [
              div([
                p(classes: 'font-body-sm text-body-sm text-outline', [Component.text('المنتجات النشطة')]),
                h3(classes: 'font-price-lg text-price-lg text-on-surface mt-1 font-bold', [
                  Component.text(activeProducts?.toString() ?? '—'),
                ]),
              ]),
              div(
                classes: 'w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-sm',
                [
                  span(classes: 'material-symbols-outlined text-2xl', [Component.text('visibility')]),
                ],
              ),
            ],
          ),

          // Stock Alert
          div(
            classes:
                'bg-surface-container-lowest p-5 rounded-2xl border border-surface-container-high/40 shadow-sm flex items-center justify-between',
            [
              div([
                p(classes: 'font-body-sm text-body-sm text-outline', [Component.text('مخزون منخفض أو نافد')]),
                h3(classes: 'font-price-lg text-price-lg text-on-surface mt-1 font-bold', [
                  Component.text(lowStockProducts?.toString() ?? '—'),
                ]),
              ]),
              div(
                classes: 'w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shadow-sm',
                [
                  span(classes: 'material-symbols-outlined text-2xl', [Component.text('production_quantity_limits')]),
                ],
              ),
            ],
          ),
        ]),

        // Search & Filters Toolbar (With Department and Store Filter)
        div(
          classes:
              'bg-surface-container-lowest p-4 rounded-2xl border border-surface-container-high/40 shadow-sm flex flex-wrap items-center justify-between gap-4',
          [
            div(classes: 'flex flex-wrap items-center gap-3 flex-1 min-w-[320px]', [
              // Search Input
              div(classes: 'relative flex-1 min-w-[240px]', [
                span(
                  classes:
                      'material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline text-[18px]',
                  [Component.text('search')],
                ),
                input(
                  classes:
                      'w-full h-11 pr-10 pl-4 rounded-full border border-surface-container-high bg-surface-container-low/50 text-on-surface text-body-sm placeholder:text-outline focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                  id: 'product-search',
                  type: InputType.text,
                  value: query,
                  onInput: (String value) {
                    context.read(productSearchQueryProvider.notifier).search(value);
                    rememberFilters();
                  },
                  attributes: {'aria-label': 'البحث في المنتجات', 'placeholder': 'ابحث باسم المنتج أو رمزه'},
                ),
              ]),

              // Store filter
              div(classes: 'relative max-w-full', [
                select(
                  classes:
                      'max-w-full h-11 pr-3 pl-8 rounded-full border border-surface-container-high bg-surface-container-low/50 text-on-surface text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 appearance-none cursor-pointer',
                  id: 'store-filter',
                  attributes: {'aria-label': 'المتجر'},
                  onChange: (values) {
                    final value = values.firstOrNull;
                    if (value == null) return;
                    context.read(sessionProvider.notifier).selectStore(value.isEmpty ? null : value);
                  },
                  [
                    if (operator.admin)
                      option(value: '', selected: selectedStoreId == null, [
                        Component.text('جميع المتاجر'),
                      ]),
                    for (final store in availableStores)
                      option(value: store.id, selected: selectedStoreId == store.id, [
                        Component.text(store.name.isEmpty ? store.id : store.name),
                      ]),
                  ],
                ),
                span(
                  classes:
                      'material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-outline pointer-events-none text-[18px]',
                  [Component.text('store')],
                ),
              ]),
            ]),
          ],
        ),

        // Products Table
        div(
          classes:
              'bg-surface-container-lowest rounded-2xl border border-surface-container-high/40 shadow-sm overflow-hidden',
          [
            div(classes: 'overflow-x-auto', [
              table(id: 'products-table', classes: 'w-full text-right border-collapse', [
                thead([
                  tr(classes: 'bg-surface-container-low/60 border-b border-surface-container-high/40 text-outline font-label-md text-label-md', [
                    th(classes: 'py-3.5 px-2 xl:px-4', [Component.text('اسم المنتج')]),
                    th(classes: 'hidden xl:table-cell py-3.5 px-2 xl:px-4', [Component.text('التصنيف')]),
                    th(classes: 'py-3.5 px-2 xl:px-4', [Component.text('السعر')]),
                    th(classes: 'py-3.5 px-2 xl:px-4', [Component.text('المخزون الحالي')]),
                    th(classes: 'hidden xl:table-cell py-3.5 px-2 xl:px-4', [Component.text('المتجر')]),
                    th(classes: 'py-3.5 px-2 xl:px-4 text-center', [Component.text('حالة المنتج')]),
                    th(classes: 'py-3.5 px-2 xl:px-4 text-center', [Component.text('الإجراءات')]),
                  ]),
                ]),
                tbody(classes: 'divide-y divide-surface-container-high/40 font-body-md text-body-md', [
                  // Loading state
                  if (productsAsync.isLoading)
                    tr([
                      td(
                        classes: 'py-16 text-center text-outline',
                        attributes: {'colspan': '7', 'role': 'status'},
                        [
                          div(classes: 'flex flex-col items-center justify-center gap-2', [
                            span(classes: 'material-symbols-outlined text-3xl text-primary animate-spin', [
                              Component.text('sync'),
                            ]),
                            p(classes: 'font-label-md text-label-md text-on-surface font-semibold', [
                              Component.text('جارٍ تحميل المنتجات…'),
                            ]),
                          ]),
                        ],
                      ),
                    ])
                  // Error state
                  else if (productsAsync.hasError)
                    tr([
                      td(
                        classes: 'py-12 text-center text-error',
                        attributes: {'colspan': '7', 'role': 'alert'},
                        [
                          div(classes: 'flex flex-col items-center justify-center gap-2', [
                            span(classes: 'material-symbols-outlined text-3xl', [Component.text('error')]),
                            p(classes: 'font-bold text-on-surface', [
                              Component.text(switch (productsAsync.error) {
                                AccessFailure(code: 'permission-denied' || 'unauthenticated' || 'user-disabled') =>
                                  'لا تملك صلاحية عرض منتجات هذا المتجر.',
                                _ => 'تعذر تحميل المنتجات. أعد المحاولة.',
                              }),
                            ]),
                            button(
                              classes:
                                  'mt-2 px-4 py-1.5 rounded-full bg-primary text-on-primary text-xs font-bold cursor-pointer hover:bg-primary-container transition-all',
                              events: {'click': (e) => context.read(productsNotifierProvider.notifier).refresh()},
                              [Component.text('إعادة المحاولة')],
                            ),
                          ]),
                        ],
                      ),
                    ])
                  // Empty state
                  else if (rows.isEmpty)
                    tr([
                      td(
                        classes: 'py-16 text-center text-outline',
                        attributes: {'colspan': '7'},
                        [
                          div(classes: 'flex flex-col items-center justify-center gap-3', [
                            div(classes: 'w-14 h-14 rounded-2xl bg-surface-container flex items-center justify-center text-outline', [
                              span(classes: 'material-symbols-outlined text-3xl', [Component.text('inventory_2')]),
                            ]),
                            div([
                              p(classes: 'font-bold text-on-surface text-base', [
                                Component.text(query.trim().isNotEmpty ? 'لا توجد نتائج مطابقة للبحث' : 'لا توجد منتجات في هذا النطاق'),
                              ]),
                            ]),
                          if (query.trim().isEmpty) a(
                              classes:
                                  'mt-1 px-5 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all',
                              href: operator.link('./add-product'),
                              [
                                span(classes: 'material-symbols-outlined text-base', [Component.text('add')]),
                                Component.text('إضافة أول منتج الآن'),
                              ],
                            ),
                          ]),
                        ],
                      ),
                    ])
                  // Live Dynamic Products
                  else
                    for (final product in rows)
                      _buildProductRow(context, product, storeNames[product.storeId], categoryNames[product.categoryId]),
                ]),
              ]),
            ]),
          ],
        ),
      ],
    );
  }

  static Component _buildProductRow(
    BuildContext context, ProductModel product, String? storeName, String? categoryName,
  ) {
    final operator = context.read(operatorProvider);
    final editUrl = operator.link('./add-product', id: product.id);
    final inventoryUrl = Uri(path:'./products', queryParameters:{'inventory':product.id,
      if (operator.storeId != null) 'store':operator.storeId!,
    }).toString();
    final store = storeName?.isNotEmpty == true ? storeName! : product.storeId;
    final category = categoryName?.isNotEmpty == true ? categoryName! : product.categoryId;
    final stockLabel = product.isOutOfStock
        ? 'نافد (0)'
        : (product.isLowStock
            ? 'منخفض (${product.inventoryStock})'
            : 'متوفر (${product.inventoryStock})');

    final stockColor = product.isOutOfStock
        ? 'red'
        : (product.isLowStock ? 'amber' : 'emerald');


    final colorClasses = switch (stockColor) {
      'emerald' => ('bg-emerald-500', 'text-emerald-700'),
      'amber' => ('bg-secondary-container', 'text-secondary'),
      _ => ('bg-error', 'text-error'),
    };

    return tr(classes: 'hover:bg-surface-container-low/40 transition-colors', [
      td(classes: 'py-4 px-2 xl:px-4', [
        div(classes: 'flex items-center gap-2 xl:gap-3', [
          if (product.thumbnail.isNotEmpty)
            img(
              classes: 'w-12 h-12 rounded-xl object-cover bg-surface-container border border-surface-container-high shrink-0',
              src: product.thumbnail,
              alt: product.displayName,
            ),
          div(classes: 'min-w-0 [overflow-wrap:anywhere]', [
            div(classes: 'flex items-center gap-2', [
              a(classes: 'font-bold text-on-surface hover:text-primary transition-colors', href: editUrl, [
                Component.text(product.displayName),
              ]),
              if (product.isFeatured)
                span(classes: 'bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full', [
                  Component.text('مميز ⭐'),
                ]),
            ]),
            div(classes: 'flex flex-wrap items-center gap-2 mt-0.5', [
              if (product.sku.isNotEmpty)
                span(classes: 'text-[11px] font-mono bg-surface-container px-1.5 py-0.5 rounded text-outline',
                  attributes: {'dir': 'ltr'}, [Component.text(product.sku)]),
              if (product.saleLabel.isNotEmpty)
                span(classes: 'text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded', [
                  Component.text(product.saleLabel),
                ]),
            ]),
            div(classes: 'xl:hidden text-xs text-outline mt-1', [
              Component.text([store, category, product.topTab].where((part) => part.isNotEmpty).join(' · ')),
            ]),
          ]),
        ]),
      ]),
      td(classes: 'hidden xl:table-cell py-4 px-2 xl:px-4 [overflow-wrap:anywhere]', [
        span(classes: 'bg-primary-fixed/60 text-primary px-2.5 py-0.5 rounded-full text-xs font-bold', [
          Component.text(category.isEmpty ? '—' : category),
        ]),
        if (product.topTab.isNotEmpty)
          div(classes: 'text-xs text-outline mt-1', [Component.text(product.topTab)]),
      ]),
      td(classes: 'py-4 px-2 xl:px-4', [
        div(classes: 'font-price-sm text-price-sm text-on-surface font-bold', [
          Component.text(product.displayPrice),
        ]),
        if (!product.isVariable && product.hasDiscount)
          div(classes: 'text-[11px] text-outline line-through', [
            Component.text(product.regularPriceLabel),
          ]),
      ]),
      td(classes: 'py-4 px-2 xl:px-4', [
        div(classes: 'flex items-center gap-1.5', [
          span(classes: 'w-2 h-2 shrink-0 rounded-full ${colorClasses.$1}', []),
          span(classes: 'font-semibold ${colorClasses.$2}', [Component.text(stockLabel)]),
        ]),
      ]),
      td(classes: 'hidden xl:table-cell py-4 px-2 xl:px-4 [overflow-wrap:anywhere]', [
        Component.text(store.isEmpty ? '—' : store),
      ]),
      td(classes: 'py-4 px-2 xl:px-4 text-center', [
        span(classes: product.isActive ? 'text-emerald-700 font-bold' : 'text-outline', [
          Component.text(product.isActive ? 'نشط' : 'غير نشط'),
        ]),
      ]),
      td(classes: 'py-4 px-2 xl:px-4 text-center', [
        div(classes: 'flex items-center justify-center gap-1 text-outline', [
          a(
            classes: 'p-1.5 rounded-lg hover:bg-surface-container hover:text-primary transition-colors',
            href: editUrl,
            attributes: {'title': 'تعديل المنتج', 'aria-label': 'تعديل ${product.displayName}'},
            [span(classes: 'material-symbols-outlined text-[18px]', [Component.text('edit')])],
          ),

          a(href: inventoryUrl, classes: 'p-1.5 rounded-lg hover:bg-primary/10 text-primary',
            attributes: {'title': 'إدارة المخزون', 'aria-label': 'مخزون ${product.displayName}', 'data-inventory': product.id},
            [span(classes:'material-symbols-outlined text-[18px]', [Component.text('inventory_2')])]),
        ]),
      ]),
    ]);
  }
}
