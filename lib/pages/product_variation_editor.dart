import 'package:jaspr/dom.dart';
import 'package:jaspr/jaspr.dart';
import 'package:web/web.dart' as web;

import '../features/inventory/data/models/product_model.dart';

class AttributeDraft {
  AttributeDraft([this.name = '', this.options = '']);
  String name;
  String options;

  List<String> get values => options.split(RegExp(r'[,،\n]')).map((value) => value.trim()).toList();
}

class VariationRowDraft {
  VariationRowDraft(this.id, this.choices, {ProductVariationModel? existing})
    : published = existing != null,
      sku = existing?.sku ?? '',
      price = existing?.price.toString() ?? '',
      sale = existing?.salePrice.toString() ?? '',
      stock = existing?.stock.toString() ?? '',
      image = existing?.image ?? '';

  final String id;
  final Map<String, String> choices;
  final bool published;
  final String image;
  String sku;
  String price;
  String sale;
  String stock;
  bool offered = true;

  Map<String, Object?> toPayload() => {
    'id': id,
    'sku': sku.trim(),
    'price': double.tryParse(price),
    'salePrice': sale.trim().isEmpty ? 0 : double.tryParse(sale),
    'attributeValues': choices,
    if (!published) 'openingStock': int.tryParse(stock),
  };
}

class VariationDraft {
  VariationDraft([ProductModel? product]) {
    if (product == null) return;
    final definitions = <String, Set<String>>{};
    for (final attribute in product.productAttributes) {
      definitions[attribute.name] = attribute.values.toSet();
    }
    for (final row in product.productVariations) {
      for (final entry in row.attributeValues.entries) {
        definitions.putIfAbsent(entry.key, () => <String>{}).add(entry.value);
      }
      rows.add(VariationRowDraft(row.id, Map.of(row.attributeValues), existing: row));
    }
    for (final entry in definitions.entries) {
      attributes.add(AttributeDraft(entry.key, entry.value.join(', ')));
    }
  }

  final attributes = <AttributeDraft>[];
  final rows = <VariationRowDraft>[];
  bool changed = false;
  bool get hasPublishedRows => rows.any((row) => row.published);
  List<VariationRowDraft> get offered => rows.where((row) => row.offered).toList();

  void regenerate(String Function() nextId) {
    final options = _options();
    final combinations = <Map<String, String>>[{}];
    for (final option in options.entries) {
      final next = [
        for (final combination in combinations)
          for (final value in option.value) {...combination, option.key: value},
      ];
      combinations
        ..clear()
        ..addAll(next);
    }
    final existing = [...rows];
    final updated = <VariationRowDraft>[];
    for (final combination in combinations) {
      final known = existing.where((row) => _same(row.choices, combination)).firstOrNull;
      updated.add(known ?? VariationRowDraft(nextId(), combination));
    }
    if (existing.any((row) => row.published && !updated.contains(row))) {
      throw const FormatException('لا يمكن حذف خيار مستخدم في تركيبة منشورة');
    }
    rows
      ..clear()
      ..addAll(updated);
    changed = true;
  }

  bool _same(Map<String, String> a, Map<String, String> b) =>
      a.length == b.length && a.entries.every((entry) => b[entry.key] == entry.value);

  Map<String, List<String>> _options() {
    if (attributes.isEmpty || attributes.length > 4) {
      throw const FormatException('أضف من خاصية واحدة إلى أربع خصائص');
    }
    final options = <String, List<String>>{};
    var combinations = 1;
    for (final attribute in attributes) {
      final name = attribute.name.trim();
      final values = attribute.values;
      if (name.isEmpty ||
          name.length > 48 ||
          options.containsKey(name) ||
          values.isEmpty ||
          values.length > 12 ||
          values.any((value) => value.isEmpty || value.length > 48) ||
          values.toSet().length != values.length) {
        throw const FormatException('تحقق من أسماء الخصائص والخيارات واحذف القيم المكررة');
      }
      options[name] = values;
      combinations *= values.length;
      if (combinations > 48) throw const FormatException('الحد الأقصى 48 تركيبة');
    }
    return options;
  }

  Map<String, Object?> toPayload() {
    final options = _options();
    final active = offered;
    if (active.isEmpty) throw const FormatException('أنشئ تركيبة واحدة على الأقل');
    final skus = <String>{};
    for (final row in active) {
      final regular = double.tryParse(row.price);
      final sale = row.sale.trim().isEmpty ? 0.0 : double.tryParse(row.sale);
      final stock = int.tryParse(row.stock);
      if (row.sku.trim().isEmpty ||
          !skus.add(row.sku.trim()) ||
          regular == null ||
          !regular.isFinite ||
          regular < 0 ||
          sale == null ||
          !sale.isFinite ||
          sale < 0 ||
          (sale > 0 && sale >= regular) ||
          stock == null ||
          stock < 0 ||
          (stock > 0 && regular == 0)) {
        throw const FormatException('تحقق من رموز التركيبات والأسعار والكميات');
      }
      if (row.choices.length != options.length ||
          row.choices.entries.any((choice) => options[choice.key]?.contains(choice.value) != true)) {
        throw const FormatException('أعد توليد التركيبات بعد تعديل الخيارات');
      }
    }
    return {
      'attributes': [
        for (final option in options.entries) {'name': option.key, 'values': option.value},
      ],
      'rows': [for (final row in active) row.toPayload()],
    };
  }
}

class ProductVariationEditor extends StatelessComponent {
  const ProductVariationEditor({
    required this.draft,
    required this.disabled,
    required this.change,
    required this.generate,
    required this.preview,
    required this.chooseImage,
    required this.removeImage,
    super.key,
  });

  final VariationDraft draft;
  final bool disabled;
  final void Function(void Function()) change;
  final VoidCallback generate;
  final String? Function(String) preview;
  final void Function(String, web.File) chooseImage;
  final void Function(String) removeImage;
  static const field = 'w-full min-w-24 h-10 px-2 rounded-lg border-outline-variant/50 bg-surface';
  static const action = 'px-4 py-2 rounded-full bg-primary/10 text-primary font-bold disabled:opacity-50';

  @override
  Component build(BuildContext context) {
    return section(
      id: 'variation-editor',
      classes:
          'bg-surface-container-lowest p-space-lg rounded-2xl border border-surface-container-high/40 space-y-4',
      [
        h2(classes: 'font-headline-sm text-headline-sm font-bold', [
          Component.text('خصائص المنتج وتركيباته'),
        ]),
        for (final (i, attribute) in draft.attributes.indexed)
          div(classes: 'grid lg:grid-cols-2 gap-3', [
            label([
              Component.text('اسم الخاصية'),
              input(
                id: 'variation-name-$i',
                type: InputType.text,
                classes: field,
                value: attribute.name,
                disabled: disabled || draft.hasPublishedRows,
                onInput: (String text) => change(() => attribute.name = text),
              ),
            ]),
            label([
              Component.text('الخيارات مفصولة بفاصلة'),
              input(
                id: 'variation-options-$i',
                type: InputType.text,
                classes: field,
                value: attribute.options,
                disabled: disabled,
                onInput: (String text) => change(() => attribute.options = text),
              ),
            ]),
          ]),
        div(classes: 'flex flex-wrap gap-2', [
          button(
            id: 'variation-add-attribute',
            classes: action,
            disabled: disabled || draft.hasPublishedRows || draft.attributes.length >= 4,
            onClick: () => change(() => draft.attributes.add(AttributeDraft())),
            [Component.text('إضافة خاصية')],
          ),
          button(id: 'variation-generate', classes: action, disabled: disabled, onClick: generate, [
            Component.text('توليد التركيبات'),
          ]),
        ]),
        if (draft.rows.isNotEmpty)
          div(classes: 'overflow-x-auto', [
            table(classes: 'w-full min-w-[720px] text-right', [
              thead(classes: 'bg-surface-container-low', [
                tr([
                  for (final heading in [
                    'التركيبة',
                    'SKU',
                    'السعر (ر.س)',
                    'السعر المخفض (ر.س)',
                    'المخزون',
                    'صورة اختيارية',
                    'الإتاحة',
                  ])
                    th(classes: 'p-2', [Component.text(heading)]),
                ]),
              ]),
              tbody([
                for (final (index, row) in draft.rows.indexed)
                  tr(
                    key: ValueKey(row.id),
                    attributes: {'data-variation-id': row.id},
                    classes: 'border-b border-outline-variant/30',
                    [
                      td(classes: 'p-2 min-w-28 [overflow-wrap:anywhere]', attributes: {'dir': 'auto'}, [Component.text(row.choices.values.join(' / '))]),
                      td([_input('variation-sku-$index', 'رمز التركيبة', row.sku, (v) => row.sku = v, row)]),
                      td([_input('variation-price-$index', 'السعر', row.price, (v) => row.price = v, row)]),
                      td([
                        _input('variation-sale-$index', 'سعر التخفيض', row.sale, (v) => row.sale = v, row),
                      ]),
                      td([
                        _input(
                          'variation-stock-$index',
                          'المخزون',
                          row.stock,
                          (v) => row.stock = v,
                          row,
                          readOnly: row.published,
                        ),
                      ]),
                      td(classes: 'p-2 space-y-1', [
                        if ((preview(row.id) ?? row.image).isNotEmpty)
                          img(
                            src: preview(row.id) ?? row.image,
                            alt: 'صورة التركيبة',
                            classes: 'w-12 h-12 rounded object-cover',
                          ),
                        input(
                          id: 'variation-image-$index',
                          type: InputType.file,
                          disabled: disabled || !row.offered,
                          attributes: {
                            'accept': 'image/jpeg,image/png,image/webp',
                            'aria-label': 'صورة التركيبة',
                          },
                          events: {
                            'change': (event) {
                              final element = event.target as web.HTMLInputElement;
                              final file = element.files?.item(0);
                              if (file != null) chooseImage(row.id, file);
                              element.value = '';
                            },
                          },
                        ),
                        if (preview(row.id) != null)
                          button(onClick: () => removeImage(row.id), disabled: disabled, [
                            Component.text('إزالة الاختيار'),
                          ]),
                      ]),
                      td(classes: 'p-2', [
                        if (!row.published)
                          input(
                            id: 'variation-offered-$index',
                            type: InputType.checkbox,
                            checked: row.offered,
                            disabled: disabled,
                            attributes: {'aria-label': 'عرض التركيبة'},
                            onChange: (bool checked) => change(() => row.offered = checked),
                          )
                        else
                          Component.text((int.tryParse(row.stock) ?? 0) > 0 ? 'متوفر' : 'نفد المخزون'),
                      ]),
                    ],
                  ),
              ]),
            ]),
          ]),
      ],
    );
  }

  Component _input(
    String id,
    String label,
    String value,
    void Function(String) update,
    VariationRowDraft row, {
    bool readOnly = false,
  }) => input(
    id: id,
    type: InputType.text,
    value: value,
    classes: '$field min-w-24',
    disabled: disabled || readOnly || !row.offered,
    attributes: {'aria-label': label, 'dir': 'ltr'},
    onInput: (String text) => change(() => update(text)),
  );
}
