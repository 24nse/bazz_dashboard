import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import '../services/operator_session.dart';
import '../features/inventory/data/repositories/inventory_repository.dart';
import '../services/firebase_service.dart';

/// Local preview only until the operator write contract is approved.
class AddProductPage extends StatefulComponent {
  const AddProductPage({this.productId, super.key});

  final String? productId;

  @override
  State<AddProductPage> createState() => _AddProductPageState();
}

class _AddProductPageState extends State<AddProductPage> {
  String storeId = '';
  String vendorId = '';
  String topTab = 'women';
  String categoryId = 'women_dresses';
  String title = '';
  String description = '';
  String thumbnail = '';
  String galleryImage1 = '';
  String price = '';
  String salePrice = '';
  String saleLabel = '';
  String stock = '';
  bool isFeatured = false;
  bool isActive = true;
  bool isLoading = false;
  String? loadError;
  static const targetCollection = FirebaseService.products;

  // --- Department Tabs & Sub-categories (Context-First) ---
  static const Map<String, String> departmentOptions = {
    'women': 'نساء (women)',
    'men': 'رجال (men)',
    'kids': 'أطفال (kids)',
  };

  static const Map<String, List<Map<String, String>>> subCategoriesByDept = {
    'women': [
      {'id': 'women_dresses', 'name': 'فساتين نسائية (women_dresses)'},
      {'id': 'women_abayas', 'name': 'عبايات وجلابيات (women_abayas)'},
      {'id': 'women_shoes', 'name': 'أحذية نسائية (women_shoes)'},
      {'id': 'women_bags', 'name': 'حقائب وإكسسوارات (women_bags)'},
      {'id': 'women_tops', 'name': 'بلايز وتنانير (women_tops)'},
    ],
    'men': [
      {'id': 'men_shirts', 'name': 'قمصان رجالية (men_shirts)'},
      {'id': 'men_thobes', 'name': 'أثواب وشماغ (men_thobes)'},
      {'id': 'men_shoes', 'name': 'أحذية وسنيكرز (men_shoes)'},
      {'id': 'men_pants', 'name': 'بنطلونات جينز وقماش (men_pants)'},
      {'id': 'men_accessories', 'name': 'ساعات وإكسسوارات (men_accessories)'},
    ],
    'kids': [
      {'id': 'kids_boys', 'name': 'ملابس أولاد (kids_boys)'},
      {'id': 'kids_girls', 'name': 'ملابس بنات (kids_girls)'},
      {'id': 'kids_shoes', 'name': 'أحذية أطفال (kids_shoes)'},
      {'id': 'kids_baby', 'name': 'مواليد ورضع (kids_baby)'},
    ],
  };

  @override
  void initState() {
    super.initState();
    final id = component.productId;
    if (id != null) {
      isLoading = true;
      _loadProduct(id);
    }
  }

  Future<void> _loadProduct(String id) async {
    try {
      final product = await context.read(inventoryRepositoryProvider).getProductById(id);
      if (!mounted) return;
      if (product == null) {
        loadError = 'المنتج غير موجود';
      } else {
        title = product.title;
        description = product.description;
        thumbnail = product.thumbnail;
        galleryImage1 = product.images.where((image) => image != thumbnail).firstOrNull ?? '';
        storeId = product.storeId;
        vendorId = product.vendorId;
        topTab = product.topTab;
        categoryId = product.categoryId;
        price = product.price.toString();
        salePrice = product.salePrice.toString();
        saleLabel = product.saleLabel;
        stock = product.stock.toString();
        isActive = product.isActive;
        isFeatured = product.isFeatured;
      }
    } on AccessFailure catch (error) {
      loadError = error.code == 'permission-denied' ? 'غير مصرح بعرض هذا المنتج' : 'تعذر تحميل المنتج';
    } catch (_) {
      loadError = 'تعذر تحميل المنتج';
    }
    if (mounted) setState(() => isLoading = false);
  }

  void _onDepartmentChanged(String newDept) {
    setState(() {
      topTab = newDept;
      final subCats = subCategoriesByDept[newDept] ?? [];
      if (subCats.isNotEmpty) {
        categoryId = subCats.first['id']!;
      }
    });
  }

  void _recalcSaleLabel() {
    final p = double.tryParse(price) ?? 0.0;
    final sp = double.tryParse(salePrice) ?? 0.0;
    if (p > 0 && sp > 0 && sp < p) {
      final pct = (((p - sp) / p) * 100).round();
      setState(() => saleLabel = 'خصم $pct%');
    } else if (sp == 0 || sp >= p) {
      setState(() => saleLabel = '');
    }
  }

  @override
  Component build(BuildContext context) {
    final operator = context.watch(operatorProvider);
    if (isLoading || loadError != null) {
      return main_(classes: 'p-space-xl', [
        p([Component.text(loadError ?? 'جارٍ تحميل المنتج...')]),
        a(href: operator.link('./products'), classes: 'text-primary', [Component.text('العودة للمنتجات')]),
      ]);
    }
    final pageTitle = component.productId == null ? 'إضافة منتج جديد' : 'معاينة المنتج · ${component.productId}';
    final currentSubCategories = subCategoriesByDept[topTab] ?? [];

    return main_(
      classes: 'flex-1 overflow-y-auto custom-scroll p-space-xl space-y-space-xl',
      [
        // Top Breadcrumb & Actions Bar
        div(classes: 'flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-surface-container-high/40', [
          div(classes: 'flex flex-col gap-1', [
            // Breadcrumbs
            div(classes: 'flex items-center gap-2 text-outline text-body-sm font-label-md', [
              a(
                classes: 'hover:text-primary transition-colors flex items-center gap-1',
                href: operator.link('./'),
                [
                  span(classes: 'material-symbols-outlined text-[16px]', [Component.text('home')]),
                  Component.text('الرئيسية'),
                ],
              ),
              span(classes: 'material-symbols-outlined text-[14px]', [Component.text('chevron_left')]),
              a(
                classes: 'hover:text-primary transition-colors',
                href: operator.link('./products'),
                [Component.text('المنتجات والمخزون')],
              ),
              span(classes: 'material-symbols-outlined text-[14px]', [Component.text('chevron_left')]),
              span(classes: 'text-primary font-bold', [Component.text(pageTitle)]),
            ]),
            h1(classes: 'font-headline-md text-headline-md font-bold text-on-surface flex items-center gap-2.5', [
              div(classes: 'w-9 h-9 rounded-xl bg-primary-fixed text-primary flex items-center justify-center', [
                span(classes: 'material-symbols-outlined text-[22px]', [Component.text('add_box')]),
              ]),
              Component.text('$pageTitle (Root Collection: $targetCollection)'),
            ]),
          ]),

          // Top Action Buttons
          div(classes: 'flex flex-wrap items-center gap-3', [
            a(
              classes:
                  'px-4 py-2 rounded-full border border-surface-container-high bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md text-label-md transition-all flex items-center gap-2',
              href: operator.link('./products'),
              [
                span(classes: 'material-symbols-outlined text-[18px]', [Component.text('arrow_forward')]),
                Component.text('العودة للمنتجات'),
              ],
            ),
            button(
              classes:
                  'px-4 py-2 rounded-full border border-surface-container-high bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md text-label-md transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer',
              disabled: true,
              [
                span(classes: 'material-symbols-outlined text-[18px]', [Component.text('drafts')]),
                Component.text('حفظ كمسودة غير نشطة'),
              ],
            ),
            button(
              classes:
                  'px-6 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-bold shadow-md shadow-primary/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-60 cursor-pointer',
              disabled: true,
              [
                span(classes: 'material-symbols-outlined text-[20px]', [Component.text('cloud_done')]),
                Component.text('حفظ ونشر المنتج في Firestore'),
              ],
            ),
          ]),
        ]),

        p(classes: 'text-outline text-body-sm', [
          Component.text('معاينة فقط · الحفظ والنشر غير متاحين. لا تُحفظ التغييرات بعد تحديث الصفحة.'),
        ]),

        // Main Two-Column Layout (Form Body)
        div(classes: 'grid grid-cols-1 lg:grid-cols-3 gap-space-xl items-start', [
          // Left Column (Wide, 2/3): Core Product Details & Media
          div(classes: 'lg:col-span-2 space-y-space-xl', [
            // 1. Basic Information Form Card
            div(
              classes:
                  'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
              [
                div(classes: 'flex items-center gap-2 pb-2 border-b border-surface-container-high/30', [
                  span(classes: 'material-symbols-outlined text-primary text-[22px]', [Component.text('edit_note')]),
                  h2(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface', [
                    Component.text('البيانات الأساسية للمنتج'),
                  ]),
                ]),

                div(classes: 'space-y-4', [
                  // Title (Required)
                  div([
                    label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                      Component.text('اسم المنتج (title) *'),
                    ]),
                    input(
                      id: 'input-title',
                      classes:
                          'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                      type: InputType.text,
                      value: title,
                      onInput: (String value) => title = value,
                      attributes: {'placeholder': 'أدخل اسم المنتج باللغة العربية'},
                    ),
                  ]),

                  // Description
                  div([
                    label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                      Component.text('الوصف التفصيلي (description)'),
                    ]),
                    textarea(
                      id: 'input-description',
                      classes:
                          'w-full p-3.5 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                      onInput: (String value) => description = value,
                      attributes: {
                        'rows': '3',
                        'placeholder': 'اكتب وصفاً جذاباً يشمل تفاصيل الخامة، مميزات الاستخدام...',
                      },
                      [Component.text(description)],
                    ),
                  ]),
                ]),
              ],
            ),

            // 2. Pricing, Sale & Discounts Form Card
            div(
              classes:
                  'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
              [
                div(classes: 'flex items-center justify-between pb-2 border-b border-surface-container-high/30', [
                  div(classes: 'flex items-center gap-2', [
                    span(classes: 'material-symbols-outlined text-primary text-[22px]', [Component.text('payments')]),
                    h2(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface', [
                      Component.text('التسعير والتخفيضات (price & salePrice)'),
                    ]),
                  ]),
                  span(classes: 'text-xs text-outline font-mono', [Component.text('Schema: price, salePrice, saleLabel')]),
                ]),

                div(classes: 'grid grid-cols-1 md:grid-cols-3 gap-4', [
                  // Base Price (price)
                  div([
                    label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                      Component.text('السعر الأساسي (price) *'),
                    ]),
                    div(classes: 'relative', [
                      input(
                        id: 'input-price',
                        classes:
                            'w-full h-11 pr-4 pl-14 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-price-sm text-price-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                        type: InputType.number,
                        value: price,
                        onInput: (num value) {
                          price = value.isFinite ? value.toString() : '';
                          _recalcSaleLabel();
                        },
                        attributes: {'placeholder': '299', 'step': '0.5'},
                      ),
                      span(
                        classes:
                            'absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-outline bg-surface-container px-2 py-0.5 rounded-md',
                        [Component.text('ر.س')],
                      ),
                    ]),
                  ]),

                  // Sale Price (salePrice)
                  div([
                    label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                      Component.text('سعر البيع المخفض (salePrice)'),
                    ]),
                    div(classes: 'relative', [
                      input(
                        id: 'input-sale-price',
                        classes:
                            'w-full h-11 pr-4 pl-14 rounded-xl border border-outline-variant/60 bg-surface text-emerald-700 font-price-sm text-price-sm font-bold focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                        type: InputType.number,
                        value: salePrice,
                        onInput: (num value) {
                          salePrice = value.isFinite ? value.toString() : '';
                          _recalcSaleLabel();
                        },
                        attributes: {'placeholder': '239', 'step': '0.5'},
                      ),
                      span(
                        classes:
                            'absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md',
                        [Component.text('ر.س')],
                      ),
                    ]),
                  ]),

                  // Sale Label (saleLabel)
                  div([
                    label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                      Component.text('ملصق التخفيض (saleLabel)'),
                    ]),
                    input(
                      id: 'input-sale-label',
                      classes:
                          'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                      type: InputType.text,
                      value: saleLabel,
                      onInput: (String value) => saleLabel = value,
                      attributes: {'placeholder': 'e.g. خصم 20%'},
                    ),
                  ]),
                ]),
              ],
            ),

            // 3. Media & Images Upload Box (thumbnail & images)
            div(
              classes:
                  'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
              [
                div(classes: 'flex items-center justify-between pb-2 border-b border-surface-container-high/30', [
                  div(classes: 'flex items-center gap-2', [
                    span(classes: 'material-symbols-outlined text-primary text-[22px]', [Component.text('photo_library')]),
                    h2(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface', [
                      Component.text('صور المنتج (thumbnail & images)'),
                    ]),
                  ]),
                  span(classes: 'text-xs text-outline font-mono', [Component.text('List<String> images')]),
                ]),

                // Thumbnail URL
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('رابط الصورة الرئيسية للمنتج (thumbnail) *'),
                  ]),
                  input(
                    id: 'input-thumbnail',
                    classes:
                        'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-mono text-xs focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                    type: InputType.text,
                    value: thumbnail,
                    onInput: (String value) => setState(() => thumbnail = value),
                    attributes: {
                      'dir': 'ltr',
                      'placeholder': 'https://example.com/thumbnail.png',
                    },
                  ),
                ]),

                // Gallery Extra Image
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('صورة إضافية لمعرض الصور (gallery image)'),
                  ]),
                  input(
                    id: 'input-gallery-1',
                    classes:
                        'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-mono text-xs focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                    type: InputType.text,
                    value: galleryImage1,
                    onInput: (String value) => setState(() => galleryImage1 = value),
                    attributes: {
                      'dir': 'ltr',
                      'placeholder': 'https://example.com/gallery1.png',
                    },
                  ),
                ]),

                // Thumbnails Gallery Preview
                div(classes: 'flex flex-wrap items-center gap-4 pt-2', [
                  if (thumbnail.isNotEmpty)
                    div(classes: 'relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-primary shadow-sm bg-surface-container', [
                      img(classes: 'w-full h-full object-cover', src: thumbnail, alt: 'صورة الغلاف'),
                      span(classes: 'absolute top-1.5 right-1.5 bg-primary text-on-primary text-[10px] px-1.5 py-0.5 rounded-full font-bold shadow-sm', [
                        Component.text('thumbnail'),
                      ]),
                    ]),
                  if (galleryImage1.isNotEmpty)
                    div(classes: 'relative w-24 h-24 rounded-2xl overflow-hidden border border-outline-variant/60 shadow-sm bg-surface-container', [
                      img(classes: 'w-full h-full object-cover', src: galleryImage1, alt: 'صورة إضافية'),
                      span(classes: 'absolute top-1.5 right-1.5 bg-black/70 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold', [
                        Component.text('معرض'),
                      ]),
                    ]),
                ]),
              ],
            ),
          ]),

          // Right Column (Sidebar style, 1/3): Categorization, Stock, Store & Vendor
          div(classes: 'space-y-space-xl', [
            // 1. Context-First Categorization (topTab & categoryId)
            div(
              classes:
                  'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
              [
                h3(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface flex items-center gap-2 pb-2 border-b border-surface-container-high/30', [
                  span(classes: 'material-symbols-outlined text-primary text-[20px]', [Component.text('category')]),
                  Component.text('التصنيف والأقسام (topTab & categoryId)'),
                ]),

                // TopTab Dropdown (Main Department)
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('القسم الرئيسي (topTab) *'),
                  ]),
                  div(classes: 'relative', [
                    select(
                      id: 'input-top-tab',
                      classes:
                          'w-full h-11 pr-3 pl-9 rounded-xl border border-outline-variant/60 bg-surface text-on-surface text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none cursor-pointer appearance-none font-bold',
                      onChange: (values) {
                        if (values.isNotEmpty) _onDepartmentChanged(values.first);
                      },
                      [
                        if (!departmentOptions.containsKey(topTab))
                          option(value: topTab, selected: true, [Component.text(topTab.isEmpty ? '—' : topTab)]),
                        for (final entry in departmentOptions.entries)
                          option(
                            value: entry.key,
                            selected: topTab == entry.key,
                            [Component.text(entry.value)],
                          ),
                      ],
                    ),
                    span(
                      classes:
                          'material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none text-[20px]',
                      [Component.text('expand_more')],
                    ),
                  ]),
                  p(classes: 'text-[11px] text-outline mt-1', [
                    Component.text('القسم الأساسي (Context-First): women, men, kids'),
                  ]),
                ]),

                // CategoryId Dropdown (Sub-category dynamically linked to topTab)
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('التصنيف الفرعي (categoryId) *'),
                  ]),
                  div(classes: 'relative', [
                    select(
                      id: 'input-category-id',
                      classes:
                          'w-full h-11 pr-3 pl-9 rounded-xl border border-outline-variant/60 bg-surface text-on-surface text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none cursor-pointer appearance-none',
                      onChange: (values) {
                        if (values.isNotEmpty) setState(() => categoryId = values.first);
                      },
                      [
                        if (!currentSubCategories.any((c) => c['id'] == categoryId))
                          option(value: categoryId, selected: true, [Component.text(categoryId.isEmpty ? '—' : categoryId)]),
                        for (final c in currentSubCategories)
                          option(
                            value: c['id']!,
                            selected: categoryId == c['id'],
                            [Component.text(c['name']!)],
                          ),
                      ],
                    ),
                    span(
                      classes:
                          'material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none text-[20px]',
                      [Component.text('expand_more')],
                    ),
                  ]),
                  p(classes: 'text-[11px] text-outline mt-1', [
                    Component.text('معرف التصنيف الدقيق للفلترة، مثل women_dresses أو men_shirts'),
                  ]),
                ]),
              ],
            ),

            // 2. Inventory Management (stock)
            div(
              classes:
                  'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
              [
                h3(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface flex items-center gap-2 pb-2 border-b border-surface-container-high/30', [
                  span(classes: 'material-symbols-outlined text-primary text-[20px]', [Component.text('inventory')]),
                  Component.text('المخزون والحالة (stock & status)'),
                ]),

                // Stock input
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('الكمية المتوفرة بالمخزون (stock) *'),
                  ]),
                  input(
                    id: 'input-stock',
                    classes:
                        'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                    type: InputType.number,
                    value: stock,
                    onInput: (num value) => stock = value.isFinite ? value.toString() : '',
                    attributes: {'placeholder': '25'},
                  ),
                ]),

                // Active Switch
                div(classes: 'flex items-center justify-between pt-2 border-t border-surface-container-high/30', [
                  div([
                    p(classes: 'font-label-md text-label-md font-bold text-on-surface', [
                      Component.text('منتج نشط بالمتجر (isActive)'),
                    ]),
                    p(classes: 'text-xs text-outline', [Component.text('تُعرض الحالة المسجّلة فقط')]),
                  ]),
                  input(
                    classes: 'w-5 h-5 rounded text-primary focus:ring-primary cursor-pointer',
                    type: InputType.checkbox,
                    checked: isActive,
                    onChange: (bool value) => setState(() => isActive = value),
                  ),
                ]),

                // Featured Switch
                div(classes: 'flex items-center justify-between pt-2 border-t border-surface-container-high/30', [
                  div([
                    p(classes: 'font-label-md text-label-md font-bold text-on-surface', [
                      Component.text('منتج مميز (isFeatured)'),
                    ]),
                    p(classes: 'text-xs text-outline', [Component.text('يظهر في أقسام المنتجات المميزة بالصفحة الرئيسية')]),
                  ]),
                  input(
                    classes: 'w-5 h-5 rounded text-primary focus:ring-primary cursor-pointer',
                    type: InputType.checkbox,
                    checked: isFeatured,
                    onChange: (bool value) => setState(() => isFeatured = value),
                  ),
                ]),
              ],
            ),

            // 3. Store & Vendor Identity
            div(
              classes:
                  'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
              [
                h3(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface flex items-center gap-2 pb-2 border-b border-surface-container-high/30', [
                  span(classes: 'material-symbols-outlined text-primary text-[20px]', [Component.text('store')]),
                  Component.text('بيانات المتجر والتاجر (storeId & vendorId)'),
                ]),

                // StoreId
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('معرف المتجر (storeId) *'),
                  ]),
                  input(
                    id: 'input-store-id',
                    disabled: true,
                    classes:
                        'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface font-mono text-xs focus:border-primary outline-none',
                    type: InputType.text,
                    value: storeId,
                    attributes: {'dir': 'ltr'},
                  ),
                ]),

                // VendorId
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('معرف التاجر (vendorId) *'),
                  ]),
                  input(
                    id: 'input-vendor-id',
                    disabled: true,
                    classes:
                        'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface font-mono text-xs focus:border-primary outline-none',
                    type: InputType.text,
                    value: vendorId,
                    attributes: {'dir': 'ltr'},
                  ),
                ]),

                // Target collection indicator
                div(classes: 'pt-2 border-t border-surface-container-high/30 flex items-center justify-between text-xs text-outline', [
                  Component.text('المجموعة المستهدفة:'),
                  span(classes: 'font-mono text-primary font-bold bg-primary-fixed/40 px-2 py-0.5 rounded', [
                    Component.text('/$targetCollection'),
                  ]),
                ]),
              ],
            ),
          ]),
        ]),
      ],
    );
  }
}
