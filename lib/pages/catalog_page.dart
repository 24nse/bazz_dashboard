import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:jaspr_riverpod/jaspr_riverpod.dart';
import 'package:web/web.dart' as web;

import '../features/inventory/data/models/store_model.dart';
import '../services/firebase_service.dart';
import '../services/operator_session.dart';

enum CatalogModule {
  stores('Stores', 'إدارة المتاجر', 'storefront'),
  categories('Categories', 'الأقسام والتصنيفات', 'category'),
  brands('Brands', 'العلامات التجارية', 'sell');

  const CatalogModule(this.collection, this.title, this.icon);
  final String collection;
  final String title;
  final String icon;
  String get route => collection.toLowerCase();
}

final catalogListProvider = FutureProvider.family<List<Map<String, dynamic>>, CatalogModule>(
  (ref, module) => FirebaseService.listCatalog(module.collection, ref.watch(operatorProvider).storeId),
  dependencies: [operatorProvider],
  retry: (_, _) => null,
);

const _card = 'rounded-2xl bg-surface-container-lowest border border-surface-container-high/40 p-5 shadow-sm';
const _field =
    'w-full h-11 rounded-xl border-surface-container-high bg-surface-container-low focus:ring-primary';
const _primary = 'h-10 px-5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-50';
const _secondary = 'h-10 px-5 rounded-full bg-primary/10 text-primary font-bold disabled:opacity-50';

class CatalogPage extends StatefulComponent {
  const CatalogPage({required this.module, super.key});
  final CatalogModule module;

  @override
  State<CatalogPage> createState() => _CatalogPageState();
}

class _CatalogPageState extends State<CatalogPage> {
  String _query = '';
  String _filter = '';
  Map<String, dynamic>? _edit;
  final _draft = <String, String>{};
  bool _busy = false;
  bool _failed = false;
  String _message = '';

  CatalogModule get module => component.module;
  bool get stores => module == CatalogModule.stores;
  bool get categories => module == CatalogModule.categories;
  bool get brands => module == CatalogModule.brands;
  String get _addLabel => stores ? 'إضافة متجر' : categories ? 'إضافة تصنيف' : 'إضافة علامة تجارية';

  void _open(Map<String, dynamic>? record) => setState(() {
    _draft.clear();
    _edit = record;
    _message = '';
  });

  String _error(Object error) => switch (error is AccessFailure ? error.code : '') {
    'permission-denied' => 'لا تملك صلاحية تنفيذ هذه العملية',
    'already-exists' => 'المعرّف أو الارتباط مستخدم بالفعل',
    'aborted' => 'تم تعديل السجل. أغلق النموذج وأعد تحميل البيانات قبل الحفظ',
    'invalid-argument' => 'تحقق من الحقول والمعرّف ورابط الصورة والإحداثيات',
    'failed-precondition' => 'المرجع غير صالح أو يؤدي إلى علاقة دائرية',
    'not-found' => 'السجل غير موجود',
    'unauthenticated' || 'user-disabled' => 'انتهت صلاحية الجلسة',
    _ => 'تعذر إكمال الطلب. أعد تحميل البيانات للتحقق من النتيجة',
  };

  Future<void> _perform(Future<void> Function() operation, String success, {bool close = false}) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _message = '';
    });
    try {
      await operation();
      if (!mounted) return;
      if (close) {
        ProviderScope.containerOf(context, listen: false).invalidate(catalogListProvider(module));
      }
      setState(() {
        _failed = false;
        _message = success;
        if (close) _edit = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _message = _error(error);
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _value(Map<String, dynamic> record, String name) => record[name]?.toString() ?? '';

  bool _matches(Map<String, dynamic> row) {
    final term = _query.trim().toLowerCase();
    if (term.isNotEmpty &&
        ![
          row['id'],
          row['name'],
          if (stores) row['city'],
        ].any((value) => '$value'.toLowerCase().contains(term))) {
      return false;
    }
    return switch (_filter) {
      'active' => row['isActive'] == true,
      'inactive' => row['isActive'] == false,
      'verified' => row['isVerified'] == true,
      'root' => row['parentId'] == '',
      'child' => row['parentId'] != '',
      'featured' => row['isFeatured'] == true,
      _ => true,
    };
  }

  @override
  Component build(BuildContext context) {
    final operator = context.watch(operatorProvider);
    final data = context.watch(catalogListProvider(module));
    final categoryData = brands && _edit != null && operator.admin
        ? context.watch(catalogListProvider(CatalogModule.categories))
        : null;
    final choices = stores
        ? const {'active': 'نشط', 'inactive': 'متوقف', 'verified': 'موثق'}
        : categories
        ? const {'root': 'أقسام رئيسية', 'child': 'أقسام فرعية'}
        : const {'featured': 'مميزة'};
    final rows = data.asData?.value ?? const <Map<String, dynamic>>[];

    return main_(
      id: 'catalog-${module.route}',
      classes: 'flex-1 overflow-y-auto custom-scroll p-space-xl space-y-5',
      [
        div(classes: 'flex flex-wrap items-center justify-between gap-3', [
          h1(classes: 'font-headline-md text-headline-md font-bold flex items-center gap-2', [
            span(classes: 'material-symbols-outlined text-primary', [Component.text(module.icon)]),
            Component.text(module.title),
          ]),
          if (operator.admin && (!stores || operator.storeId == null))
            button(
              id: 'catalog-create',
              classes: _primary,
              disabled: _busy || data.isLoading,
              onClick: () => _open(<String, dynamic>{}),
              [Component.text(_addLabel)],
            ),
        ]),
        if (_message.isNotEmpty)
          p(
            id: 'catalog-feedback',
            attributes: {'role': _failed ? 'alert' : 'status'},
            classes: '$_card ${_failed ? "text-error" : "text-primary"}',
            [Component.text(_message)],
          ),
        if (_edit case final record?)
          _editor(
            record,
            operator,
            brands ? categoryData?.asData?.value ?? const [] : rows,
            categoriesLoading: categoryData?.isLoading ?? false,
            categoriesError: categoryData?.hasError ?? false,
          ),
        div(classes: '$_card flex flex-wrap items-center gap-3', [
          label(classes: 'grow min-w-40', [
            span(classes: 'sr-only', [Component.text('البحث')]),
            input(
              id: 'catalog-search',
              type: InputType.search,
              classes: _field,
              value: _query,
              attributes: {'placeholder': 'ابحث بالاسم أو المعرّف'},
              onInput: (String v) => setState(() => _query = v),
            ),
          ]),
          label([
            span(classes: 'sr-only', [Component.text('تصفية النتائج')]),
            select(
              id: 'catalog-filter',
              classes: _field,
              onChange: (values) => setState(() => _filter = values.firstOrNull ?? ''),
              [
                option(value: '', selected: _filter == '', [Component.text('جميع النتائج')]),
                for (final e in choices.entries)
                  option(value: e.key, selected: _filter == e.key, [Component.text(e.value)]),
              ],
            ),
          ]),
          if (operator.stores.length > 1 || operator.admin)
            label([
              span(classes: 'sr-only', [Component.text('نطاق الإدارة')]),
              select(
                id: 'catalog-scope',
                classes: _field,
                disabled: _busy,
                onChange: (values) {
                  final value = values.firstOrNull;
                  if (value != null) {
                    context.read(sessionProvider.notifier).selectStore(value.isEmpty ? null : value);
                  }
                },
                [
                  if (operator.admin)
                    option(value: '', selected: operator.storeId == null, [Component.text('نطاق المنصة')]),
                  for (final store in operator.stores)
                    option(value: store.id, selected: operator.storeId == store.id, [
                      Component.text(store.name),
                    ]),
                ],
              ),
            ]),
        ]),
        if (data.isLoading)
          p(
            id: 'catalog-loading',
            classes: _card,
            attributes: {'role': 'status'},
            [Component.text('جارٍ تحميل السجلات…')],
          )
        else if (data.hasError)
          div(id: 'catalog-error', classes: _card, [
            p(attributes: {'role': 'alert'}, [Component.text(_error(data.error!))]),
            button(
              id: 'catalog-retry',
              classes: _secondary,
              onClick: () =>
                  ProviderScope.containerOf(context, listen: false).invalidate(catalogListProvider(module)),
              [Component.text('إعادة المحاولة')],
            ),
          ])
        else if (!rows.any(_matches))
          p(id: 'catalog-empty', classes: _card, [Component.text('لا توجد نتائج')])
        else
          div(classes: '$_card overflow-x-auto', [
            table(classes: 'w-full min-w-[420px] text-right', [
              thead(classes: 'bg-surface-container-low text-on-surface-variant', [
                tr([
                  for (final text in ['الاسم', 'المعرّف', stores ? 'الحالة' : 'الارتباطات', 'التفاصيل'])
                    th(classes: 'p-3', [Component.text(text)]),
                ]),
              ]),
              tbody([
                for (final row in rows.where(_matches))
                  tr(classes: 'border-b border-surface-container-high/40', [
                    td(classes: 'p-3 font-bold [overflow-wrap:anywhere]', [
                      div(classes: 'flex items-center gap-2', [
                        _thumbnail(_value(row, stores ? 'logo' : 'image')),
                        Component.text(_value(row, 'name')),
                      ]),
                    ]),
                    td(classes: 'p-3 break-all', [Component.text(_value(row, 'id'))]),
                    td(classes: 'p-3', [
                      Component.text(
                        stores
                            ? '${row['isActive'] == true ? 'نشط' : 'متوقف'} · ${row['isVerified'] == true ? 'موثق' : 'غير موثق'}'
                            : categories
                            ? (_value(row, 'parentId').isEmpty ? 'رئيسي' : _value(row, 'parentId'))
                            : (row['categories'] as List).join('، '),
                      ),
                    ]),
                    td(classes: 'p-3', [
                      button(
                        classes: _secondary,
                        disabled: _busy,
                        attributes: {'data-record': _value(row, 'id')},
                        onClick: () => _open(row),
                        [Component.text('عرض')],
                      ),
                    ]),
                  ]),
              ]),
            ]),
          ]),
      ],
    );
  }

  Component _editor(
    Map<String, dynamic> record,
    OperatorAccess operator,
    List<Map<String, dynamic>> parents, {
    required bool categoriesLoading,
    required bool categoriesError,
  }) {
    final create = record.isEmpty;
    final canWrite = operator.admin || stores;
    final id = _value(record, 'id');
    final store = stores && !create ? StoreModel.fromMap(record) : null;
    String value(String name, [String fallback = '']) => _draft[name] ?? fallback;

    final textFields = {
      'name': 'الاسم',
      if (stores) ...{
        'phone': 'الهاتف',
        'city': 'المدينة',
        'address': 'العنوان',
        'logo': 'رابط الشعار',
        'coverImage': 'رابط الغلاف',
        'latitude': 'خط العرض',
        'longitude': 'خط الطول',
      } else
        'image': 'رابط الصورة',
    };
    final flags = stores
        ? (operator.admin ? const {'isActive': 'نشط', 'isVerified': 'موثق'} : const <String, String>{})
        : const {'isFeatured': 'مميز'};

    Future<void> save() async {
      final patch = <String, Object?>{};
      for (final field in textFields.keys.where((key) => !['latitude', 'longitude'].contains(key))) {
        final next = value(field, _value(record, field)).trim();
        if (create || next != _value(record, field)) patch[field] = next;
      }
      if (stores) {
        final lat = value('latitude', _value(record, 'latitude')).trim();
        final lng = value('longitude', _value(record, 'longitude')).trim();
        if (lat != _value(record, 'latitude') || lng != _value(record, 'longitude')) {
          final latitude = double.tryParse(lat);
          final longitude = double.tryParse(lng);
          if (latitude == null || longitude == null) {
            throw const AccessFailure('invalid-argument');
          }
          patch.addAll({'latitude': latitude, 'longitude': longitude});
        }
      }
      for (final field in flags.keys) {
        final selected = value(field, (record[field] ?? (field == 'isActive')).toString()) == 'true';
        if (create || selected != record[field]) patch[field] = selected;
      }
      if (categories) {
        final parent = value('parentId', _value(record, 'parentId'));
        if (create || parent != record['parentId']) patch['parentId'] = parent;
      }
      final category = brands ? value('categoryId') : '';
      if (patch.isEmpty && category.isEmpty) throw const AccessFailure('invalid-argument');
      await FirebaseService.saveCatalog(
        module.collection,
        create ? value('id').trim() : id,
        patch,
        revision: record['revision'] as String?,
        categoryId: category.isEmpty ? null : category,
      );
    }

    return section(key: ValueKey(record), classes: '$_card space-y-4', [
      div(classes: 'flex items-center justify-between gap-2', [
        h2(classes: 'font-bold text-headline-sm [overflow-wrap:anywhere]', [Component.text(create ? _addLabel : _value(record, 'name'))]),
        button(id: 'catalog-close', classes: _secondary, disabled: _busy, onClick: () => _open(null), [
          Component.text('إغلاق'),
        ]),
      ]),
      if (!canWrite)
        p(classes: 'text-outline', [Component.text('للعرض فقط · يدير مسؤول المنصة هذه البيانات')]),
      if (store != null)
        p(classes: 'text-on-surface-variant', [
          Component.text(
            'التقييم ${store.rating} · المراجعات ${store.reviewsCount}'
            '${store.createdAt == null ? "" : " · ${store.createdAt!.toIso8601String().split('T').first}"}',
          ),
        ]),
      form(
        id: 'catalog-form',
        classes: 'space-y-4',
        events: {
          'submit': (event) {
            event.preventDefault();
            if (canWrite && !_busy) {
              _perform(save, 'تم حفظ التغييرات', close: true);
            }
          },
        },
        [
          div(classes: 'grid grid-cols-1 lg:grid-cols-2 gap-4', [
            if (create) _text('id', 'المعرّف', '', required: true, disabled: _busy),
            for (final field in textFields.entries)
              _text(
                field.key,
                field.value,
                _value(record, field.key),
                required: field.key == 'name',
                disabled: !canWrite || _busy,
              ),
            for (final flag in flags.entries)
              _select(flag.key, flag.value, (record[flag.key] ?? (flag.key == 'isActive')).toString(), const {
                'true': 'نعم',
                'false': 'لا',
              }, !canWrite || _busy),
            if (categories)
              _select('parentId', 'القسم الرئيسي', _value(record, 'parentId'), {
                '': 'قسم رئيسي',
                for (final row in parents.where((row) => row['id'] != id))
                  row['id'] as String: row['name'] as String,
              }, !canWrite || _busy),
            if (brands && operator.admin)
              _select('categoryId', 'ربط بتصنيف', '', {
                '': categoriesLoading
                    ? 'جارٍ تحميل الأقسام…'
                    : categoriesError
                    ? 'تعذر تحميل الأقسام'
                    : 'بدون ارتباط جديد',
                for (final row in parents.where(
                  (row) => !(record['categories'] as List? ?? []).contains(row['id']),
                ))
                  row['id'] as String: row['name'] as String,
              }, _busy || categoriesLoading || categoriesError),
          ]),
          if (brands && !create)
            p([Component.text('الأقسام المرتبطة: ${(record['categories'] as List).join('، ')}')]),
          if (canWrite)
            button(id: 'catalog-save', type: ButtonType.submit, classes: _primary, disabled: _busy, [
              Component.text(_busy ? 'جارٍ الحفظ…' : 'حفظ'),
            ]),
        ],
      ),
      if (stores && !create && operator.admin)
        div(classes: 'border-t border-surface-container-high pt-4 space-y-3', [
          h3(classes: 'font-bold', [Component.text('ملكية المتجر')]),
          _text('ownerUid', 'معرّف حساب المالك', '', disabled: _busy),
          div(classes: 'flex gap-3', [
            for (final grant in [true, false])
              button(
                id: grant ? 'grant-owner' : 'revoke-owner',
                classes: _secondary,
                disabled: _busy,
                onClick: () => _perform(() async {
                  final uid = value('ownerUid').trim();
                  if (uid.isEmpty) throw const AccessFailure('invalid-argument');
                  await FirebaseService.setMembership(uid, id, grant: grant);
                }, grant ? 'تم تعيين المالك' : 'تم إلغاء الملكية'),
                [Component.text(grant ? 'تعيين مالك' : 'إلغاء الملكية')],
              ),
          ]),
        ]),
    ]);
  }

  Component _thumbnail(String reference) {
    final url = Uri.tryParse(reference);
    final display =
        url != null &&
        url.host.isNotEmpty &&
        url.userInfo.isEmpty &&
        (url.scheme == 'https' ||
            (url.scheme == 'http' &&
                url.host == '127.0.0.1' &&
                url.port == 19442 &&
                url.path.startsWith('/fixtures/')));
    return div(classes: 'relative grid place-items-center w-9 h-9 shrink-0 rounded-lg bg-surface-container', [
      span(
        classes: 'material-symbols-outlined text-outline',
        attributes: {'aria-hidden': 'true'},
        [Component.text(module.icon)],
      ),
      if (display)
        img(
          classes: 'absolute inset-0 w-9 h-9 rounded-lg object-cover',
          src: reference,
          alt: '',
          events: {'error': (e) => (e.target as web.HTMLImageElement).setAttribute('hidden', '')},
        ),
    ]);
  }

  Component _text(String name, String title, String value, {bool required = false, bool disabled = false}) =>
      label(classes: 'block space-y-1', [
        span([Component.text(title)]),
        input(
          id: 'catalog-$name',
          type: InputType.text,
          classes: _field,
          value: _draft[name] ?? value,
          disabled: disabled,
          onInput: (String draft) => _draft[name] = draft,
          attributes: {'name': name, if (required) 'required': ''},
        ),
      ]);

  Component _select(String name, String title, String value, Map<String, String> items, bool disabled) =>
      label(classes: 'block space-y-1', [
        span([Component.text(title)]),
        select(
          id: 'catalog-$name',
          classes: _field,
          name: name,
          disabled: disabled,
          onChange: (values) => _draft[name] = values.firstOrNull ?? '',
          [
            if (!items.containsKey(value))
              option(value: value, selected: (_draft[name] ?? value) == value, [Component.text(value)]),
            for (final e in items.entries)
              option(value: e.key, selected: e.key == (_draft[name] ?? value), [Component.text(e.value)]),
          ],
        ),
      ]);
}
