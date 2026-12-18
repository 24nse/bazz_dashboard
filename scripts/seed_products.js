// node scripts/seed_products.js --emulator <customer-root>
// The existing Functions SDK is used only against a fresh loopback emulator.
const path = require('node:path');
if (process.argv[2] !== '--emulator' || !process.argv[3]) throw Error('Expected --emulator <customer-root>');
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
const admin = require(path.resolve(process.argv[3], 'functions/node_modules/firebase-admin'));
const app = admin.initializeApp({projectId: 'demo-lipsak-97e24'});
const db = app.firestore();
const images = 'http://127.0.0.1:19442/fixtures/';
const shirt = images + 'products/product_men_shirt_white.jpg';
const dress = images + 'products/product_women_dress_burgundy.jpg';
const brand = {id: 'nabdh', name: 'نبض', image: images + 'brands/brand_lipsak_logo.png'};
const createdAt = new Date('2026-12-01T10:00:00Z');
const common = {brand, createdAt, rating: 4.5, reviewsCount: 2, isActive: true,
  isFeatured: true, productAttributes: [], productVariations: []};
const fixtures = {
  'Stores/store_01': {name: 'متجر النور', logo: brand.image, city: 'المكلا', isActive: true,
    isVerified: true, rating: 4.5, reviewsCount: 2, createdAt,
    geoPoint: new admin.firestore.GeoPoint(14.532, 49.128)},
  'Stores/store_02': {name: 'متجر الندى', isActive: true, createdAt},
  'Stores/store_empty': {name: 'متجر جديد', isActive: true, createdAt},
  'Categories/fashion': {name: 'الأزياء', parentId: '', image: brand.image, isFeatured: true},
  'Categories/men_shirts': {name: 'قمصان', parentId: 'fashion', image: shirt, isFeatured: false},
  'Categories/women_dresses': {name: 'فساتين', parentId: 'fashion', image: dress, isFeatured: true},
  'Brands/nabdh': {...brand, isFeatured: true, productsCount: 2},
  'BrandCategory/nabdh-dress': {categoryId: 'women_dresses', brandId: 'nabdh'},
  'ProductCategory/shirt': {categoryId: 'men_shirts', productId: 'simple-01'},
  'ProductCategory/dress': {categoryId: 'women_dresses', productId: 'variable-02'},
  'Products/simple-01': {...common, storeId: 'store_01', categoryId: 'men_shirts',
    title: 'قميص أبيض', description: 'قميص قطني', sku: 'SHIRT-01', productType: 'simple',
    thumbnail: shirt, images: [shirt], searchKeywords: ['cotton'], price: 100, salePrice: 0, stock: 14},
  'Products/variable-02': {...common, storeId: 'store_02', categoryId: 'women_dresses',
    title: 'فستان سهرة', description: 'فستان بتفاصيل ناعمة', sku: 'DRESS-02', productType: 'variable',
    thumbnail: dress, images: [dress], searchKeywords: ['dress'], price: 200, salePrice: 170, stock: 4,
    productAttributes: [{name: 'Color', values: ['Red', 'Blue']}, {name: 'Size', values: ['M', 'L']}],
    productVariations: [
      {id: 'red-m', sku: 'DRESS-RM', image: dress, price: 200, salePrice: 170, stock: 4,
        attributeValues: {Color: 'Red', Size: 'M'}},
      {id: 'blue-l', sku: 'DRESS-BL', image: dress, price: 220.5, salePrice: 0, stock: 0,
        attributeValues: {Color: 'Blue', Size: 'L'}},
    ]},
};

async function seed() {
  const batch = db.batch();
  for (const [name, data] of Object.entries(fixtures)) batch.create(db.doc(name), data);
  const result = await batch.commit();
  console.log('Local documents created:', result.length);
}
seed().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => app.delete());
