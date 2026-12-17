class StoreModel {
  final String id;
  final bool isVerified;
  final double rating;
  final int reviewsCount;
  final DateTime? createdAt;
  final double? latitude;
  final double? longitude;
  final String vendorId;
  final String name;
  final String logo;
  final String coverImage;
  final String phone;
  final String city;
  final String address;
  final bool isActive;

  const StoreModel({
    this.id = '',
    this.isVerified = false,
    this.rating = 0,
    this.reviewsCount = 0,
    this.createdAt,
    this.latitude,
    this.longitude,
    this.vendorId = '',
    required this.name,
    this.logo = '',
    this.coverImage = '',
    this.phone = '',
    this.city = '',
    this.address = '',
    this.isActive = true,
  });

  factory StoreModel.fromFirestore(Map<String, dynamic> data) =>
      StoreModel.fromMap(data);

  factory StoreModel.fromMap(Map<String, dynamic> data, [String? id]) {
    final geo = data['geoPoint'] as Map?;
    final created = data['createdAt'];
    return StoreModel(
      latitude: ((geo?['latitude'] ?? data['latitude']) as num?)?.toDouble(),
      longitude: ((geo?['longitude'] ?? data['longitude']) as num?)?.toDouble(),
      createdAt: created is DateTime ? created : DateTime.tryParse('$created'),
      isVerified: data['isVerified'] as bool? ?? false,
      rating: (data['rating'] as num?)?.toDouble() ?? 0,
      reviewsCount: (data['reviewsCount'] as num?)?.toInt() ?? 0,
      id: id ?? data['id']?.toString() ?? '',
      vendorId: (data['vendorId'] ?? '').toString(),
      name: (data['name'] ?? '').toString().trim(),
      logo: (data['logo'] ?? '').toString().trim(),
      coverImage: (data['coverImage'] ?? '').toString().trim(),
      phone: (data['phone'] ?? '').toString().trim(),
      city: (data['city'] ?? 'المكلا').toString().trim(),
      address: (data['address'] ?? '').toString().trim(),
      isActive: data['isActive'] ?? true,
    );
  }

  /// JSON representation of SDK GeoPoint and Timestamp values.
  Map<String, dynamic> toFirestore() {
    return {
      'id': id,
      if (vendorId.isNotEmpty) 'vendorId': vendorId,
      if (latitude != null && longitude != null)
        'geoPoint': {'latitude': latitude, 'longitude': longitude},
      if (createdAt != null) 'createdAt': createdAt!.toUtc().toIso8601String(),
      'isVerified': isVerified,
      'rating': rating,
      'reviewsCount': reviewsCount,
      'name': name,
      'logo': logo,
      'coverImage': coverImage,
      'phone': phone,
      'city': city,
      'address': address,
      'isActive': isActive,
    };
  }

  /// Alias for toFirestore
  Map<String, dynamic> toMap() => toFirestore();

  /// Create an empty instance for fallbacks
  factory StoreModel.empty() {
    return const StoreModel(
      vendorId: '',
      name: '',
    );
  }

  /// CopyWith helper for immutable state updates
  StoreModel copyWith({
    String? id,
    bool? isVerified,
    double? rating,
    int? reviewsCount,
    DateTime? createdAt,
    double? latitude,
    double? longitude,
    String? vendorId,
    String? name,
    String? logo,
    String? coverImage,
    String? phone,
    String? city,
    String? address,
    bool? isActive,
  }) {
    return StoreModel(
      id: id ?? this.id,
      isVerified: isVerified ?? this.isVerified,
      rating: rating ?? this.rating,
      reviewsCount: reviewsCount ?? this.reviewsCount,
      createdAt: createdAt ?? this.createdAt,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      vendorId: vendorId ?? this.vendorId,
      name: name ?? this.name,
      logo: logo ?? this.logo,
      coverImage: coverImage ?? this.coverImage,
      phone: phone ?? this.phone,
      city: city ?? this.city,
      address: address ?? this.address,
      isActive: isActive ?? this.isActive,
    );
  }
}
