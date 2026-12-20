import 'dart:js_interop';

import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';
import 'package:web/web.dart' as web;

import '../features/inventory/data/models/product_model.dart';
import '../features/inventory/data/repositories/inventory_repository.dart';
import '../features/inventory/presentation/providers/inventory_providers.dart';
import '../services/firebase_service.dart';
import '../services/operator_session.dart';
import 'catalog_page.dart';
import 'product_variation_editor.dart';

class AddProductPage extends StatefulComponent {
  const AddProductPage({this.productId, super.key});
  final String? productId;

  @override
  State<AddProductPage> createState() => _AddProductPageState();
}

class _SelectedImage {
  _SelectedImage(this.file) : preview = web.URL.createObjectURL(file);
  final web.File file;
  final String preview;
  void dispose() => web.URL.revokeObjectURL(preview);
}

class _AddProductPageState extends State<AddProductPage> {
  String storeId = '';
  String categoryId = '';
  String brandId = '';
  String title = '';
  String description = '';
  String sku = '';
  String keywords = '';
  String thumbnail = '';
  List<String> gallery = [];
  String price = '';
  String salePrice = '';
  String stock = '';
  bool isActive = true;
  bool isLoading = false;
  String? loadError;
  String? message;
  bool failed = false;
  bool saving = false;
  bool dirty = false;
  double progress = 0;
  ProductModel? initial;
  bool variableDraft = false;
  VariationDraft variations = VariationDraft();
  final variationImages = <String, _SelectedImage>{};
  late String _productId;
  _SelectedImage? thumbnailFile;
  List<_SelectedImage> galleryFiles = [];
  void Function()? cancelUpload;
  late final JSFunction unload;
  late final JSFunction clickGuard;

  bool get creating => initial == null;
  bool get variable => initial?.isVariable ?? variableDraft;

  @override
  void initState() {
    super.initState();
    storeId = context.read(operatorProvider).storeId ?? '';
    _productId = component.productId ?? web.window.crypto.randomUUID();
    if (component.productId != null) {
      isLoading = true;
      _loadProduct(_productId);
    }
    unload = ((web.BeforeUnloadEvent event) {
      if (dirty || saving) {
        event.preventDefault();
        event.returnValue = '';
      }
    }).toJS;
    clickGuard = ((web.Event event) {
      if ((!dirty && !saving) || !(event.target?.isA<web.Element>() ?? false)) return;
      final link = (event.target as web.Element).closest('a[href]');
      if (link == null) return;
      if (!web.window.confirm('التغييرات غير المحفوظة ستفقد. هل تريد المغادرة؟')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else {
        dirty = false;
        cancelUpload?.call();
        saving = false;
      }
    }).toJS;
    web.window.addEventListener('beforeunload', unload);
    web.document.addEventListener('click', clickGuard, true.toJS);
  }

  @override
  void dispose() {
    web.window.removeEventListener('beforeunload', unload);
    web.document.removeEventListener('click', clickGuard, true.toJS);
    cancelUpload?.call();
    _clearPreviews();
    super.dispose();
  }

  Future<void> _loadProduct(String id) async {
    try {
      final product = await context.read(inventoryRepositoryProvider).getProductById(id);
      if (!mounted) return;
      if (product == null) {
        loadError = 'المنتج غير موجود';
      } else {
        initial = product;
        variations = VariationDraft(product);
        title = product.title;
        description = product.description;
        sku = product.sku;
        keywords = product.searchKeywords.join(', ');
        thumbnail = product.thumbnail;
        gallery = product.images.where((url) => url != thumbnail).toList();
        storeId = product.storeId;
        categoryId = product.categoryId;
        brandId = product.brand.id;
        price = product.price.toString();
        salePrice = product.salePrice.toString();
        stock = product.stock.toString();
        isActive = product.isActive;
      }
    } on AccessFailure catch (error) {
      loadError = error.code == 'permission-denied' ? 'غير مصرح بعرض هذا المنتج' : 'تعذر تحميل المنتج';
    } catch (_) {
      loadError = 'تعذر تحميل المنتج';
    }
    if (mounted) setState(() => isLoading = false);
  }

  void _clearPreviews() {
    thumbnailFile?.dispose();
    thumbnailFile = null;
    for (final image in galleryFiles) {
      image.dispose();
    }
    galleryFiles = [];
    for (final image in variationImages.values) {
      image.dispose();
    }
    variationImages.clear();
  }

  void _choose(List<web.File> files, {required bool main}) {
    if (files.isEmpty || saving) return;
    if (files.length > (main ? 1 : 3) ||
        files.any(
          (file) =>
              file.size < 1 ||
              file.size > 5 * 1024 * 1024 ||
              !['image/jpeg', 'image/png', 'image/webp'].contains(file.type),
        )) {
      setState(() {
        failed = true;
        message = 'اختر صور JPEG أو PNG أو WebP بحد أقصى 5 ميغابايت للصورة';
      });
      return;
    }
    setState(() {
      if (main) {
        thumbnailFile?.dispose();
        thumbnailFile = _SelectedImage(files.single);
      } else {
        for (final image in galleryFiles) {
          image.dispose();
        }
        galleryFiles = files.map(_SelectedImage.new).toList();
      }
      dirty = true;
      message = null;
    });
  }

  void _remove(_SelectedImage image, {bool main = false}) => setState(() {
    image.dispose();
    if (main) {
      thumbnailFile = null;
    } else {
      galleryFiles.remove(image);
    }
    dirty = true;
  });

  String _saleLabel() {
    final regular = double.tryParse(price) ?? 0;
    final sale = double.tryParse(salePrice) ?? 0;
    return regular > 0 && sale > 0 && sale < regular
        ? 'خصم ${((regular - sale) * 100 / regular).round()}%'
        : '';
  }

  void _showError(String text) => setState(() {
    failed = true;
    message = text;
  });

  void _chooseVariationImage(String id, web.File file) {
    if (saving) return;
    if (file.size < 1 ||
        file.size > 5 * 1024 * 1024 ||
        !['image/jpeg', 'image/png', 'image/webp'].contains(file.type)) {
      _showError('اختر صورة صالحة، بحد أقصى 5 ميغابايت');
      return;
    }
    setState(() {
      variationImages.remove(id)?.dispose();
      variationImages[id] = _SelectedImage(file);
      dirty = true;
      message = null;
    });
  }

  void _save(OperatorAccess operator) {
    if (saving) return;
    if (title.trim().isEmpty ||
        sku.trim().isEmpty ||
        categoryId.isEmpty ||
        brandId.isEmpty ||
        storeId.isEmpty ||
        !operator.stores.any((store) => store.id == storeId)) {
      _showError('أكمل الاسم والرمز والمتجر والتصنيف والعلامة التجارية');
      return;
    }
    if (creating && thumbnailFile == null) {
      _showError('اختر الصورة الرئيسية قبل النشر');
      return;
    }
    final regular = double.tryParse(price);
    final sale = salePrice.isEmpty ? 0.0 : double.tryParse(salePrice);
    final quantity = num.tryParse(stock);
    final previous = initial;
    if (!variable &&
        (regular == null ||
            !regular.isFinite ||
            regular < 0 ||
            sale == null ||
            !sale.isFinite ||
            sale < 0 ||
            (sale != 0 && sale >= regular))) {
      _showError('تحقق من السعر والسعر المخفض');
      return;
    }
    if (creating &&
        !variable &&
        (quantity == null ||
            !quantity.isFinite ||
            quantity < 0 ||
            quantity != quantity.roundToDouble() ||
            quantity > 9007199254740991)) {
      _showError('أدخل كمية أولية صحيحة وغير سالبة');
      return;
    }
    if (previous != null &&
        (previous.revision == null ||
            (!previous.isVariable && previous.productType.toLowerCase() != 'simple'))) {
      _showError('لا يمكن حفظ هذا السجل من النموذج الحالي');
      return;
    }
    Map<String, Object?>? definition;
    if (variable && (creating || variations.changed || variationImages.isNotEmpty)) {
      try {
        definition = variations.toPayload();
      } on FormatException catch (error) {
        _showError(error.message);
        return;
      }
    }
    final terms = keywords
        .split(RegExp('[,،]'))
        .map((v) => v.trim())
        .where((v) => v.isNotEmpty)
        .toSet()
        .toList();
    final patch = <String, Object?>{
      if (title != previous?.title) 'title': title,
      if (description != previous?.description) 'description': description,
      if (sku != previous?.sku) 'sku': sku,
      if (categoryId != previous?.categoryId) 'categoryId': categoryId,
      if (brandId != previous?.brand.id) 'brandId': brandId,
      if (terms.join(',') != previous?.searchKeywords.join(',')) 'searchKeywords': terms,
      if (!variable && regular != previous?.price) 'price': regular,
      if (!variable && sale != previous?.salePrice) 'salePrice': sale,
      if (creating && !variable) 'stock': quantity!.toInt(),
    };
    final files = [if (thumbnailFile case final main?) main.file, ...galleryFiles.map((image) => image.file)];
    final slots = [
      if (thumbnailFile != null) 'thumbnail',
      for (var i = 0; i < galleryFiles.length; i++) 'gallery-${i + 1}',
    ];
    if (definition != null) {
      for (final (index, row) in variations.offered.indexed) {
        final image = variationImages[row.id];
        if (image != null) {
          files.add(image.file);
          slots.add('variation-$index');
        }
      }
    }
    if (files.length > 4) {
      _showError('يمكن رفع أربع صور كحد أقصى في كل عملية حفظ');
      return;
    }
    if (patch.isEmpty && files.isEmpty && definition == null) {
      _showError('لا توجد تغييرات لحفظها');
      return;
    }
    final wasCreating = creating;
    setState(() {
      saving = true;
      progress = 0;
      message = null;
    });
    cancelUpload = FirebaseService.saveProduct(
      {
        'operation': 'saveProduct',
        'id': _productId,
        'storeId': storeId,
        'patch': patch,
        if (previous != null) 'revision': previous.revision,
        if (creating && variable) 'productType': 'variable',
        if (definition != null) 'variations': definition,
        'slots': slots,
      },
      files,
      (value) {
        if (mounted) setState(() => progress = value);
      },
      (error) {
        if (!mounted) return;
        cancelUpload = null;
        if (error == null) {
          _clearPreviews();
          dirty = false;
          context.read(productsNotifierProvider.notifier).refresh();
          setState(() {
            saving = false;
            failed = false;
            isLoading = true;
            message = wasCreating ? 'تم نشر المنتج ورفع الصور بنجاح' : 'تم حفظ المنتج بنجاح';
          });
          _loadProduct(_productId);
        } else {
          setState(() {
            saving = false;
            failed = true;
            message = switch (error) {
              'invalid-argument' => 'تحقق من قيم الحقول وصلاحية ملفات الصور',
              'permission-denied' || 'unauthenticated' => 'لا تملك صلاحية حفظ المنتج',
              'aborted' => 'تغير المنتج. أعد تحميله قبل الحفظ',
              'already-exists' => 'معرف المنتج مستخدم. تحقق من قائمة المنتجات قبل المحاولة',
              'failed-precondition' => 'تحقق من نشاط المتجر وصحة التصنيف والعلامة التجارية',
              _ => 'تعذر تأكيد الحفظ. تحقق من القائمة قبل إعادة المحاولة',
            };
          });
        }
      },
    );
  }

  @override
  Component build(BuildContext context) {
    final operator = context.watch(operatorProvider);
    final categories = context.watch(catalogListProvider(CatalogModule.categories));
    final brands = context.watch(catalogListProvider(CatalogModule.brands));
    if (isLoading || loadError != null) {
      return main_(classes: 'p-space-xl', [
        p(attributes: {'role': loadError == null ? 'status' : 'alert'}, [Component.text(loadError ?? 'جارٍ تحميل المنتج...')]),
        a(href: operator.link('./products'), classes: 'text-primary', [Component.text('العودة للمنتجات')]),
      ]);
    }
    final pageTitle = creating ? 'إضافة منتج جديد' : 'تعديل المنتج';

    return main_(id: 'product-editor', classes: 'flex-1 overflow-y-auto custom-scroll p-space-xl space-y-space-xl', [
      // Top Breadcrumb & Actions Bar
      div(
        classes:
            'flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-surface-container-high/40',
        [
          div(classes: 'min-w-0 max-w-full flex flex-col gap-1', [
            // Breadcrumbs
            div(classes: 'flex flex-wrap items-center gap-2 text-outline text-body-sm font-label-md', [
              a(
                classes: 'hover:text-primary transition-colors flex items-center gap-1',
                href: operator.link('./'),
                [
                  span(classes: 'material-symbols-outlined text-[16px]', [Component.text('home')]),
                  Component.text('الرئيسية'),
                ],
              ),
              span(classes: 'material-symbols-outlined text-[14px]', [Component.text('chevron_left')]),
              a(classes: 'hover:text-primary transition-colors', href: operator.link('./products'), [
                Component.text('المنتجات والمخزون'),
              ]),
              span(classes: 'material-symbols-outlined text-[14px]', [Component.text('chevron_left')]),
              span(classes: 'text-primary font-bold', [Component.text(pageTitle)]),
            ]),
            h1(
              classes:
                  'font-headline-md text-headline-md font-bold text-on-surface flex items-center gap-2.5 [overflow-wrap:anywhere]',
              [
                div(
                  classes:
                      'w-9 h-9 shrink-0 rounded-xl bg-primary-fixed text-primary flex items-center justify-center',
                  [
                    span(classes: 'material-symbols-outlined text-[22px]', [Component.text(creating ? 'add_box' : 'edit')]),
                  ],
                ),
                Component.text(creating ? pageTitle : '$pageTitle · ${initial!.displayName}'),
              ],
            ),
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
                  'px-6 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-bold shadow-md shadow-primary/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-60 cursor-pointer',
              id: 'product-save',
              disabled: saving || categories.asData == null || brands.asData == null,
              onClick: () => _save(operator),
              [
                span(classes: 'material-symbols-outlined text-[20px]', [Component.text('save')]),
                Component.text(
                  saving
                      ? 'جارٍ الحفظ…'
                      : creating
                      ? 'نشر المنتج'
                      : 'حفظ المنتج',
                ),
              ],
            ),
          ]),
        ],
      ),

      if (dirty && !saving && !failed)
        p(id: 'product-draft', classes: 'text-outline', [Component.text('تغييرات غير محفوظة')])
      else if (message != null)
        p(
          id: 'product-feedback',
          attributes: {'role': failed ? 'alert' : 'status'},
          classes: failed ? 'text-error' : 'text-primary',
          [Component.text(message!)],
        ),
      if (categories.hasError || brands.hasError)
        p(
          attributes: {'role': 'alert'},
          [Component.text('تعذر تحميل التصنيفات أو العلامات التجارية. أعد تحميل الصفحة.')],
        ),
      if (categories.isLoading || brands.isLoading)
        p(attributes: {'role': 'status'}, [Component.text('جارٍ تحميل التصنيفات والعلامات التجارية…')]),
      if (saving)
        div(
          id: 'product-upload-progress',
          attributes: {'role': 'progressbar', 'aria-valuenow': (progress * 100).round().toString()},
          [Component.text(progress < 1 ? 'رفع الصور ${(progress * 100).round()}٪' : 'جارٍ التحقق والحفظ…')],
        ),

      if (creating)
        label(classes: 'block space-y-2', [
          span([Component.text('نوع المنتج')]),
          select(
            id: 'variation-type',
            classes: _field,
            disabled: saving,
            onChange: (values) => setState(() {
              variableDraft = values.firstOrNull == 'variable';
              dirty = true;
            }),
            [
              option(value: 'simple', selected: !variable, [Component.text('منتج بسيط')]),
              option(value: 'variable', selected: variable, [Component.text('منتج متعدد الخيارات')]),
            ],
          ),
        ]),
      if (variable)
        ProductVariationEditor(
          draft: variations,
          disabled: saving,
          change: (update) => setState(() {
            update();
            variations.changed = true;
            dirty = true;
          }),
          generate: () {
            try {
              setState(() {
                variations.regenerate(() => web.window.crypto.randomUUID());
                dirty = true;
                message = null;
              });
            } on FormatException catch (error) {
              _showError(error.message);
            }
          },
          preview: (id) => variationImages[id]?.preview,
          chooseImage: _chooseVariationImage,
          removeImage: (id) => setState(() {
            variationImages.remove(id)?.dispose();
            dirty = true;
          }),
        ),

      // Main Two-Column Layout (Form Body)
      div(classes: 'grid grid-cols-1 xl:grid-cols-3 gap-space-xl items-start', [
        // Left Column (Wide, 2/3): Core Product Details & Media
        div(classes: 'xl:col-span-2 min-w-0 space-y-space-xl', [
          // 1. Basic Information Form Card
          div(
            classes:
                'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
            [
              div(classes: 'flex items-center gap-2 pb-2 border-b border-surface-container-high/30', [
                span(classes: 'material-symbols-outlined text-primary text-[22px]', [
                  Component.text('edit_note'),
                ]),
                h2(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface', [
                  Component.text('البيانات الأساسية للمنتج'),
                ]),
              ]),

              div(classes: 'space-y-4', [
                // Title (Required)
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('اسم المنتج *'),
                  ]),
                  input(
                    id: 'input-title',
                    classes:
                        'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                    type: InputType.text,
                    value: title,
                    disabled: saving,
                    onInput: (String value) {
                      title = value;
                      if (!dirty) setState(() => dirty = true);
                    },
                    attributes: {'placeholder': 'أدخل اسم المنتج'},
                  ),
                ]),

                // Description
                div([
                  label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                    Component.text('الوصف التفصيلي'),
                  ]),
                  textarea(
                    id: 'input-description',
                    classes:
                        'w-full p-3.5 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                    disabled: saving,
                    onInput: (String value) {
                      description = value;
                      if (!dirty) setState(() => dirty = true);
                    },
                    attributes: {
                      'rows': '3',
                      'placeholder': 'اكتب وصفاً جذاباً يشمل تفاصيل الخامة، مميزات الاستخدام...',
                    },
                    [Component.text(description)],
                  ),
                ]),
                _textField('input-sku', 'رمز المنتج (SKU) *', sku, (value) => sku = value),
                _textField(
                  'input-keywords',
                  'كلمات البحث (مفصولة بفاصلة)',
                  keywords,
                  (value) => keywords = value,
                ),
              ]),
            ],
          ),

          // Variable pricing is edited in the variation table.
          if (!variable)
            div(
              classes:
                  'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4',
              [
                div(
                  classes: 'flex items-center justify-between pb-2 border-b border-surface-container-high/30',
                  [
                    div(classes: 'flex items-center gap-2', [
                      span(classes: 'material-symbols-outlined text-primary text-[22px]', [
                        Component.text('payments'),
                      ]),
                      h2(classes: 'font-headline-sm text-headline-sm font-bold text-on-surface', [
                        Component.text('التسعير والتخفيضات'),
                      ]),
                    ]),
                  ],
                ),

                div(classes: 'grid grid-cols-1 md:grid-cols-3 gap-4', [
                  // Base Price (price)
                  div([
                    label(classes: 'block font-label-md text-label-md font-semibold text-on-surface mb-1.5', [
                      Component.text('السعر الأساسي *'),
                    ]),
                    div(classes: 'relative', [
                      input(
                        id: 'input-price',
                        disabled: saving || variable,
                        classes:
                            'w-full h-11 pr-4 pl-14 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-price-sm text-price-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                        type: InputType.number,
                        value: price,
                        onInput: (num value) {
                          price = value.isFinite ? value.toString() : '';
                          setState(() => dirty = true);
                        },
                        attributes: {'step': '0.01', 'min': '0'},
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
                      Component.text('السعر المخفض'),
                    ]),
                    div(classes: 'relative', [
                      input(
                        id: 'input-sale-price',
                        disabled: saving || variable,
                        classes:
                            'w-full h-11 pr-4 pl-14 rounded-xl border border-outline-variant/60 bg-surface text-emerald-700 font-price-sm text-price-sm font-bold focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                        type: InputType.number,
                        value: salePrice,
                        onInput: (num value) {
                          salePrice = value.isFinite ? value.toString() : '';
                          setState(() => dirty = true);
                        },
                        attributes: {'step': '0.01', 'min': '0'},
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
                      Component.text('معاينة الخصم'),
                    ]),
                    input(
                      id: 'input-sale-label',
                      classes:
                          'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface font-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all',
                      type: InputType.text,
                      value: _saleLabel(),
                      disabled: true,
                    ),
                  ]),
                ]),
              ],
            ),

          // Existing media card, backed by local files and object URLs.
          div(classes: _card, [
            _heading('image', 'صور المنتج'),
            _filePicker('product-thumbnail', 'الصورة الرئيسية *', false),
            _filePicker('product-gallery', 'استبدال صور المعرض (حتى ثلاث صور)', true),
            div(classes: 'flex flex-wrap gap-2', [
              if (thumbnailFile == null && thumbnail.isNotEmpty)
                img(classes: _previewStyle, src: thumbnail, alt: 'الصورة الحالية'),
              if (thumbnailFile case final image?) _selected(image, () => _remove(image, main: true)),
              if (galleryFiles.isEmpty)
                for (final url in gallery) img(classes: _previewStyle, src: url, alt: 'صورة المعرض الحالية'),
              for (final image in galleryFiles) _selected(image, () => _remove(image)),
            ]),
            p(classes: 'text-xs text-outline', [
              Component.text('JPEG أو PNG أو WebP، حتى 5 ميغابايت للصورة. يبدأ الرفع عند الحفظ.'),
            ]),
          ]),
        ]),
        div(classes: 'min-w-0 space-y-space-xl', [
          div(classes: _card, [
            _heading('category', 'التصنيف والعلامة التجارية'),
            _select(
              'input-category-id',
              'التصنيف *',
              categoryId,
              categories.asData?.value ?? [],
              (v) => categoryId = v,
            ),
            _select(
              'input-brand-id',
              'العلامة التجارية *',
              brandId,
              brands.asData?.value ?? [],
              (v) => brandId = v,
            ),
          ]),
          div(classes: _card, [
            _heading('inventory', 'المخزون والحالة'),
            if (!variable)
              _textField(
                'input-stock',
                creating ? 'المخزون الأولي *' : 'المخزون الحالي',
                stock,
                (value) => stock = value,
                number: true,
                disabled: !creating,
              ),
            p([
              Component.text(
                variable ? 'منتج متعدد الخيارات · التعديل من جدول التركيبات وصفحة المخزون' : 'منتج بسيط',
              ),
            ]),
            p([Component.text(creating
                ? 'مسودة غير منشورة'
                : isActive ? 'حالة المنتج · نشط' : 'حالة المنتج · غير نشط')]),
          ]),
          div(classes: _card, [
            _heading('store', 'المتجر'),
            _select(
              'input-store-id',
              'المتجر *',
              storeId,
              [
                for (final store in operator.stores) {'id': store.id, 'name': store.name},
              ],
              (v) => storeId = v,
              disabled: !creating || !operator.admin || operator.storeId != null,
            ),
            p(classes: 'text-xs text-outline', [Component.text(creating ? 'مرجع المسودة' : 'مرجع المنتج')]),
            p(classes: 'text-xs text-outline break-all', attributes: {'dir': 'ltr'}, [Component.text(_productId)]),
          ]),
        ]),
      ]),
    ]);
  }

  static const _card =
      'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 shadow-sm space-y-4';
  static const _field =
      'w-full h-11 px-4 rounded-xl border border-outline-variant/60 bg-surface text-on-surface';
  static const _previewStyle = 'w-24 h-24 object-cover rounded-xl bg-surface-container';

  Component _heading(String icon, String title) =>
      h3(classes: 'font-headline-sm text-headline-sm font-bold flex gap-2 items-center', [
        span(classes: 'material-symbols-outlined text-primary', [Component.text(icon)]),
        Component.text(title),
      ]);

  Component _textField(
    String id,
    String labelText,
    String text,
    void Function(String) update, {
    bool number = false,
    bool disabled = false,
  }) => label(classes: 'block space-y-2', [
    span([Component.text(labelText)]),
    if (number)
      input(
        id: id,
        type: InputType.number,
        value: text,
        classes: _field,
        disabled: disabled || saving,
        attributes: {'min': '0', 'step': '1'},
        onInput: (num v) {
          update(v.isFinite ? v.toString() : '');
          if (!dirty) setState(() => dirty = true);
        },
      )
    else
      input(
        id: id,
        type: InputType.text,
        value: text,
        classes: _field,
        disabled: disabled || saving,
        onInput: (String v) {
          update(v);
          if (!dirty) setState(() => dirty = true);
        },
      ),
  ]);

  Component _select(
    String id,
    String labelText,
    String selected,
    List<Map<String, dynamic>> rows,
    void Function(String) update, {
    bool disabled = false,
  }) => label(classes: 'block space-y-2', [
    span([Component.text(labelText)]),
    select(
      id: id,
      classes: _field,
      disabled: disabled || saving,
      onChange: (values) {
        setState(() {
          update(values.firstOrNull ?? '');
          dirty = true;
        });
      },
      [
        option(value: '', selected: selected.isEmpty, [Component.text('اختر')]),
        if (selected.isNotEmpty && !rows.any((row) => row['id'] == selected))
          option(value: selected, selected: true, [Component.text(selected)]),
        for (final row in rows)
          option(value: row['id'] as String, selected: row['id'] == selected, [
            Component.text('${row['name']}'),
          ]),
      ],
    ),
  ]);

  Component _filePicker(String id, String caption, bool multiple) => label(classes: 'block space-y-2', [
    span([Component.text(caption)]),
    input(
      id: id,
      type: InputType.file,
      disabled: saving,
      attributes: {'accept': 'image/jpeg,image/png,image/webp', if (multiple) 'multiple': ''},
      events: {
        'change': (event) {
          final element = event.target as web.HTMLInputElement;
          final files = element.files;
          if (files != null) {
            _choose([for (var i = 0; i < files.length; i++) files.item(i)!], main: !multiple);
          }
          element.value = '';
        },
      },
    ),
  ]);

  Component _selected(_SelectedImage image, VoidCallback remove) => div(classes: 'space-y-1', [
    img(classes: _previewStyle, src: image.preview, alt: 'صورة مختارة'),
    button(classes: 'text-error text-xs', disabled: saving, onClick: remove, [
      Component.text('إزالة الصورة'),
    ]),
  ]);
}
