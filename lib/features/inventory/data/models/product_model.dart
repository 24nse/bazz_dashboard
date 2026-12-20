// Plain Dart catalog values follow the customer ProductModel JSON contract.
// Keep the Firestore SDK and browser interop outside these value types.
class ProductAttributeModel {
  const ProductAttributeModel({required this.name, this.values = const []});

  final String name;
  final List<String> values;

  factory ProductAttributeModel.fromJson(Map<String, dynamic> json) {
    final rawValues =
        json['values'] ?? json['Values'] ?? json['options'] ?? json['Options'];
    final values = rawValues is List
        ? rawValues.whereType<String>().toList()
        : rawValues is String
        ? [rawValues]
        : const <String>[];
    return ProductAttributeModel(
      name: _readString(json, const [
        'name',
        'Name',
        'attributeName',
        'AttributeName',
      ]),
      values: values,
    );
  }

  Map<String, dynamic> toJson() => {'name': name, 'values': values};

  static String _readString(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is String) return value;
    }
    return '';
  }
}

class ProductVariationModel {
  const ProductVariationModel({
    required this.id,
    this.sku = '',
    this.image = '',
    this.description = '',
    this.price = 0,
    this.salePrice = 0,
    this.stock = 0,
    this.attributeValues = const {},
  });

  static ProductVariationModel empty() => const ProductVariationModel(id: '');

  final String id;
  final String sku;
  final String image;
  final String description;
  final double price;
  final double salePrice;
  final int stock;
  final Map<String, String> attributeValues;

  factory ProductVariationModel.fromJson(Map<String, dynamic> json) {
    final rawAttributes =
        json['attributeValues'] ??
        json['AttributeValues'] ??
        json['attributes'] ??
        json['Attributes'];
    return ProductVariationModel(
      id: _readString(json, const ['id', 'Id', 'variationId', 'VariationId']),
      sku: _readString(json, const ['sku', 'SKU', 'Sku']),
      image: _readString(json, const ['image', 'Image']),
      description: _readString(json, const ['description', 'Description']),
      price: _readDouble(json, const ['price', 'Price']),
      salePrice: _readDouble(json, const ['salePrice', 'SalePrice']),
      stock: _readInt(json, const ['stock', 'Stock']),
      attributeValues: rawAttributes is Map
          ? rawAttributes.map((key, value) => MapEntry('$key', '$value'))
          : const {},
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'sku': sku,
    'image': image,
    'description': description,
    'price': price,
    'salePrice': salePrice,
    'stock': stock,
    'attributeValues': attributeValues,
  };

  static String _readString(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is String) return value;
    }
    return '';
  }

  static double _readDouble(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is num) return value.toDouble();
      if (value is String) {
        final parsed = double.tryParse(value);
        if (parsed != null) return parsed;
      }
    }
    return 0;
  }

  static int _readInt(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is num) return value.toInt();
      if (value is String) {
        final parsed = int.tryParse(value);
        if (parsed != null) return parsed;
      }
    }
    return 0;
  }
}

class ProductBrand {
  const ProductBrand({this.id = '', this.name = '', this.image = ''});

  final String id;
  final String name;
  final String image;

  factory ProductBrand.fromJson(Map<String, dynamic> json) {
    return ProductBrand(
      id: _readString(json, const ['id', 'Id']),
      name: _readString(json, const ['name', 'Name']),
      image: _readString(json, const ['image', 'Image']),
    );
  }

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'image': image};

  static String _readString(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is String) return value;
    }
    return '';
  }
}

class ProductModel {
  final String id;
  final String? revision;
  final String sku;
  final String productType;
  final List<String> searchKeywords;
  final ProductBrand brand;
  final List<ProductAttributeModel> productAttributes;
  final List<ProductVariationModel> productVariations;
  final String storeId;
  final String vendorId;
  final String categoryId;
  final String topTab;
  final String title;
  final String description;
  final String thumbnail;
  final List<String> images;
  final double price;
  final double salePrice;
  final String saleLabel;
  final int stock;
  final double rating;
  final int reviewsCount;
  final bool isFeatured;
  final bool isActive;
  final DateTime? createdAt;

  const ProductModel({
    this.revision,
    this.id = '',
    this.sku = '',
    this.productType = '',
    this.searchKeywords = const [],
    this.brand = const ProductBrand(),
    this.productAttributes = const [],
    this.productVariations = const [],
    required this.storeId,
    this.vendorId = '',
    required this.categoryId,
    this.topTab = '',
    required this.title,
    this.description = '',
    required this.thumbnail,
    this.images = const [],
    required this.price,
    this.salePrice = 0.0,
    this.saleLabel = '',
    this.stock = 0,
    this.rating = 0.0,
    this.reviewsCount = 0,
    this.isFeatured = false,
    this.isActive = true,
    this.createdAt,
  });

  factory ProductModel.fromFirestore(Map<String, dynamic> data) =>
      ProductModel.fromMap(data);

  factory ProductModel.fromMap(Map<String, dynamic> json, [String? documentId]) {
    final id = documentId ?? json['id'] as String? ?? '';
    final created = json['createdAt'] ?? json['CreatedAt'];
    final rawImages = json['images'] ?? json['Images'];
    final rawAttributes =
        json['productAttributes'] ??
        json['ProductAttributes'] ??
        json['attributes'] ??
        json['Attributes'];
    final rawVariations =
        json['productVariations'] ??
        json['ProductVariations'] ??
        json['variations'] ??
        json['Variations'];
    final rawBrand = json['brand'] ?? json['Brand'];

    return ProductModel(
      id: id,
      revision: json['revision'] as String?,
      vendorId: json['vendorId'] as String? ?? '',
      topTab: json['topTab'] as String? ?? '',
      saleLabel: json['saleLabel'] as String? ?? '',
      isActive: (json['isActive'] ?? json['available']) != false && json['isAvailable'] != false,
      createdAt: created is DateTime ? created : DateTime.tryParse('$created'),
      title: _readString(json, const ['title', 'Title']),
      thumbnail: _readString(json, const ['thumbnail', 'Thumbnail']),
      images: rawImages is List
          ? rawImages.whereType<String>().toList()
          : const [],
      description: _readString(json, const ['description', 'Description']),
      sku: _readString(json, const ['sku', 'SKU', 'Sku']),
      productType: _readString(json, const [
        'productType',
        'ProductType',
        'type',
        'Type',
      ]),
      categoryId: _readString(json, const ['categoryId', 'CategoryId']),
      storeId: _readString(json, const ['storeId', 'StoreId']),
      rating: _readDouble(json, const ['rating', 'Rating']),
      reviewsCount: _readInt(json, const [
        'reviewsCount',
        'ReviewsCount',
        'ratingCount',
        'RatingCount',
      ]),
      searchKeywords: (json['searchKeywords'] ?? json['SearchKeywords']) is List
          ? ((json['searchKeywords'] ?? json['SearchKeywords']) as List)
                .whereType<String>()
                .toList()
          : const [],
      price: _readDouble(json, const ['price', 'Price']),
      salePrice: _readDouble(json, const ['salePrice', 'SalePrice']),
      stock: _readInt(json, const ['stock', 'Stock']),
      isFeatured: _readBool(json, const ['isFeatured', 'IsFeatured']),
      brand: rawBrand is Map
          ? ProductBrand.fromJson(Map<String, dynamic>.from(rawBrand))
          : const ProductBrand(),
      productAttributes: rawAttributes is List
          ? rawAttributes
                .whereType<Map>()
                .map(
                  (item) => ProductAttributeModel.fromJson(
                    Map<String, dynamic>.from(item),
                  ),
                )
                .toList()
          : const [],
      productVariations: rawVariations is List
          ? rawVariations
                .whereType<Map>()
                .map(
                  (item) => ProductVariationModel.fromJson(
                    Map<String, dynamic>.from(item),
                  ),
                )
                .toList()
          : const [],
    );
  }

  // JSON boundary, not a write payload. Server timestamps belong to the writer.
  Map<String, dynamic> toFirestore() => {
    'id': id,
    if (vendorId.isNotEmpty) 'vendorId': vendorId,
    if (topTab.isNotEmpty) 'topTab': topTab,
    if (saleLabel.isNotEmpty) 'saleLabel': saleLabel,
    'isActive': isActive,
    if (createdAt != null) 'createdAt': createdAt!.toUtc().toIso8601String(),
    'title': title,
    'thumbnail': thumbnail,
    'images': images,
    'description': description,
    'sku': sku,
    'productType': productType,
    'categoryId': categoryId,
    'storeId': storeId,
    'rating': rating,
    'reviewsCount': reviewsCount,
    'searchKeywords': searchKeywords,
    'price': price,
    'salePrice': salePrice,
    'stock': stock,
    'isFeatured': isFeatured,
    'brand': brand.toJson(),
    'productAttributes': productAttributes
        .map((item) => item.toJson())
        .toList(),
    'productVariations': productVariations
        .map((item) => item.toJson())
        .toList(),
  };

  static String _readString(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is String) return value;
    }
    return '';
  }

  static double _readDouble(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is num) return value.toDouble();
      if (value is String) {
        final parsed = double.tryParse(value);
        if (parsed != null) return parsed;
      }
    }
    return 0;
  }

  static int _readInt(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is num) return value.toInt();
      if (value is String) {
        final parsed = int.tryParse(value);
        if (parsed != null) return parsed;
      }
    }
    return 0;
  }

  static bool _readBool(Map<String, dynamic> json, List<String> keys) {
    for (final key in keys) {
      final value = json[key];
      if (value is bool) return value;
    }
    return false;
  }

  Map<String, dynamic> toMap() => toFirestore();

  factory ProductModel.empty() {
    return const ProductModel(
      storeId: '',
      categoryId: '',
      topTab: '',
      title: '',
      thumbnail: '',
      price: 0.0,
    );
  }

  /// CopyWith helper for immutable state updates
  ProductModel copyWith({
    String? id,
    String? sku,
    String? productType,
    List<String>? searchKeywords,
    ProductBrand? brand,
    List<ProductAttributeModel>? productAttributes,
    List<ProductVariationModel>? productVariations,
    String? storeId,
    String? vendorId,
    String? categoryId,
    String? topTab,
    String? title,
    String? description,
    String? thumbnail,
    List<String>? images,
    double? price,
    double? salePrice,
    String? saleLabel,
    int? stock,
    double? rating,
    int? reviewsCount,
    bool? isFeatured,
    bool? isActive,
    DateTime? createdAt,
  }) {
    return ProductModel(
      id: id ?? this.id,
      revision: revision,
      sku: sku ?? this.sku,
      productType: productType ?? this.productType,
      searchKeywords: searchKeywords ?? this.searchKeywords,
      brand: brand ?? this.brand,
      productAttributes: productAttributes ?? this.productAttributes,
      productVariations: productVariations ?? this.productVariations,
      storeId: storeId ?? this.storeId,
      vendorId: vendorId ?? this.vendorId,
      categoryId: categoryId ?? this.categoryId,
      topTab: topTab ?? this.topTab,
      title: title ?? this.title,
      description: description ?? this.description,
      thumbnail: thumbnail ?? this.thumbnail,
      images: images ?? this.images,
      price: price ?? this.price,
      salePrice: salePrice ?? this.salePrice,
      saleLabel: saleLabel ?? this.saleLabel,
      stock: stock ?? this.stock,
      rating: rating ?? this.rating,
      reviewsCount: reviewsCount ?? this.reviewsCount,
      isFeatured: isFeatured ?? this.isFeatured,
      isActive: isActive ?? this.isActive,
      createdAt: createdAt ?? this.createdAt,
    );
  }

  // --- Display & Compatibility Helpers ---
  String get displayName => title.isNotEmpty ? title : 'منتج بدون اسم';
  String get imageUrl => thumbnail;
  String get category => categoryId;
  double? get discountPrice => (salePrice > 0 && salePrice < price) ? salePrice : null;
  bool get isPublished => isActive;

  bool get isVariable => productVariations.isNotEmpty || productType.toLowerCase() == 'variable';
  int get inventoryStock => isVariable ? productVariations.fold(0, (total, row) => total + row.stock) : stock;
  bool get isOutOfStock => inventoryStock <= 0;
  bool get isLowStock => inventoryStock > 0 && inventoryStock <= 10;
  double get effectivePrice => (salePrice > 0 && salePrice < price) ? salePrice : price;
  String get regularPriceLabel => _priceLabel(price);

  static String _priceLabel(double value) {
    if (!value.isFinite || value < 0) return '—';
    final formatted = value.toStringAsFixed(2);
    return '${double.parse(formatted) == value ? formatted : value} ر.س';
  }

  String get displayPrice {
    if (isVariable && isOutOfStock) return 'غير متاح';
    final label = _priceLabel(effectivePrice);
    return isVariable && label != '—' ? 'يبدأ من $label' : label;
  }

  bool get hasDiscount => salePrice > 0 && salePrice < price;
}
