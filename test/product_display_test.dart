import 'package:bazz_dashboard/features/inventory/data/models/product_model.dart';

// Standalone checks run with dart run test/product_display_test.dart.
void main() {
  void expectLabel(String actual, String expected) {
    if (actual != expected) throw StateError('Expected $expected, got $actual');
  }

  final simple = ProductModel.empty().copyWith(price: 120, salePrice: 100);
  expectLabel(simple.displayPrice, '100.00 ر.س');
  expectLabel(simple.regularPriceLabel, '120.00 ر.س');
  expectLabel(simple.copyWith(salePrice: 125).displayPrice, '120.00 ر.س');
  expectLabel(simple.copyWith(salePrice: 29.5).displayPrice, '29.50 ر.س');
  expectLabel(simple.copyWith(salePrice: 29.125).displayPrice, '29.125 ر.س');
  expectLabel(simple.copyWith(price: 0, salePrice: 0).displayPrice, '0.00 ر.س');
  expectLabel(simple.copyWith(price: double.nan).displayPrice, '—');

  final variable = simple.copyWith(
    productType: 'variable',
    price: 200,
    salePrice: 170,
    productVariations: const [
      ProductVariationModel(id: 'available', price: 200, salePrice: 170, stock: 4),
      ProductVariationModel(id: 'sold-out', price: 90),
    ],
  );
  expectLabel(variable.displayPrice, 'يبدأ من 170.00 ر.س');
  final unavailable = variable.copyWith(
    productVariations: [variable.productVariations.last],
    price: 0,
    salePrice: 0,
  );
  expectLabel(unavailable.displayPrice, 'غير متاح');
  print('PASS 9 product price display checks');
}
