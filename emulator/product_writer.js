'use strict';
const {createHash} = require('node:crypto');
const {FieldValue} = require('firebase-admin/firestore');
const {attributeKeys, isVariable, rowsOf, proposedVariations, writeAliases} = require('./variations');
const {inspectProduct, projectVariations, InvalidInventory} = require('./customer-order/inventory_projection');
const {recordOpening} = require('./inventory');
const {validateMedia, isolatedBucket, writeMedia, cleanMedia} = require('./product_media');

const metadata = ['title', 'description', 'sku', 'categoryId', 'brandId', 'searchKeywords'];
const saleFields = ['price', 'salePrice'];
const alias = {
  title:['Title'], description:['Description'], sku:['SKU','Sku'], categoryId:['CategoryId'],
  searchKeywords:['SearchKeywords'], price:['Price'], salePrice:['SalePrice'], brand:['Brand'],
  thumbnail:['Thumbnail'], images:['Images'],
};

function value(data, key, aliases = alias[key] ?? []) {
  return data[key] ?? aliases.map(k => data[k]).find(v => v != null);
}

function patchAliases(before, patch) {
  for (const [name, data] of Object.entries(patch)) {
    for (const field of alias[name] ?? []) {
      if (!Object.hasOwn(before, field)) continue;
      patch[field] = field === 'Brand' ? {Id:data.id, Name:data.name, Image:data.image} : data;
    }
  }
}

function durableReference(reference) {
  if (typeof reference !== 'string') return false;
  try {
    const url = new URL(reference);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

async function writeProduct({db, app, actor, data, authenticate, fail, deny, docId, fields, valid}) {
  fields(data, ['operation', 'id', 'storeId', 'revision', 'patch', 'media', 'productType', 'variations']);
  const id = docId(data.id), storeId = docId(data.storeId);
  const create = data.revision === undefined;
  const newType = data.productType ?? 'simple';
  if ((create && !['simple','variable'].includes(newType)) || (!create && Object.hasOwn(data,'productType'))) {
    fail('invalid-argument', 'Product-type conversion is unavailable');
  }
  if (!create && (typeof data.revision !== 'string' || !data.revision || data.revision.length > 64)) {
    fail('invalid-argument', 'Revision required');
  }
  const input = data.patch;
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('invalid-argument', 'Invalid patch');
  fields(input, [...metadata, ...saleFields, ...(create ? ['stock'] : [])]);

  const patch = {};
  for (const [key, v] of Object.entries(input)) {
    if (key === 'categoryId' || key === 'brandId') {
      patch[key] = docId(v);
    } else if (['title', 'description', 'sku'].includes(key)) {
      if (typeof v !== 'string' || v.length > (key === 'description' ? 4000 : 200) ||
          (key !== 'description' && !v.trim())) fail('invalid-argument', 'Invalid text');
      patch[key] = v.trim();
    } else if (saleFields.includes(key)) {
      if (!Number.isFinite(v) || v < 0) fail('invalid-argument', 'Invalid price');
      patch[key] = v;
    } else if (key === 'stock') {
      if (!Number.isSafeInteger(v) || v < 0) fail('invalid-argument', 'Invalid stock');
      patch.stock = v;
    } else if (key === 'searchKeywords') {
      if (!Array.isArray(v) || v.length > 30 || v.some(t => typeof t !== 'string' || !t.trim() || t.length > 100)) {
        fail('invalid-argument', 'Invalid keyword list');
      }
      patch.searchKeywords = [...new Set(v.map(t => t.trim()))];
    }
  }
  const required = ['title','sku','categoryId','brandId', ...(newType === 'simple' ? ['price','salePrice','stock'] : [])];
  if (create && required.some(k => patch[k] === undefined)) {
    fail('invalid-argument', 'Required product fields missing');
  }

  const ref = db.doc('Products/' + id);
  async function check(tx, operator) {
    const store = await tx.get(db.doc('Stores/' + storeId));
    if (!operator.admin) {
      const [profile, member] = await tx.getAll(db.doc('Users/' + operator.uid),
        db.doc('StoreMemberships/' + operator.uid + '/Stores/' + storeId));
      if (!profile.exists || !valid(member) || !member.get('isActive')) deny();
    }
    if (!store.exists || store.get('isActive') !== true) fail('failed-precondition', 'Active store required');
    const product = await tx.get(ref);
    if (create && product.exists) fail('already-exists', 'Product ID in use');
    if (!create && !product.exists) fail('not-found', 'Product missing');
    const before = product.data() ?? {};
    const type = create ? newType : isVariable(before) ? 'variable' :
      String(value(before, 'productType', ['ProductType','type','Type']) ?? '').toLowerCase();
    if (!create) {
      if (value(before, 'storeId', ['StoreId']) !== storeId) deny();
      if (product.updateTime.valueOf() !== data.revision) fail('aborted', 'Product was updated');
      if (!['simple','variable'].includes(type)) fail('failed-precondition', 'Unknown product type');
    }
    if (type === 'variable' && [...saleFields, 'stock'].some(k => Object.hasOwn(patch,k))) {
      fail('invalid-argument', 'Use variation prices and opening quantities');
    }
    if (type !== 'variable' && data.variations !== undefined) fail('invalid-argument', 'Simple product cannot have variations');
    if (type === 'variable' && create && data.variations === undefined) fail('invalid-argument', 'Variations required');
    const definition = data.variations === undefined ? null : proposedVariations(before,data.variations,fail,fields);
    if (type === 'variable') {
      try {
        if (!create) inspectProduct(before);
        projectVariations(before, definition?.rows ?? rowsOf(before));
      }
      catch (error) { if (error instanceof InvalidInventory) fail('failed-precondition', error.message); throw error; }
    }
    if (type !== 'variable' && (create || saleFields.some(k => Object.hasOwn(patch, k)))) {
      const price = patch.price ?? Number(value(before, 'price'));
      const sale = patch.salePrice ?? Number(value(before, 'salePrice') ?? 0);
      if (!Number.isFinite(price) || price < 0 || !Number.isFinite(sale) || sale < 0 ||
          (sale !== 0 && sale >= price)) fail('invalid-argument', 'Sale price must be below price');
    }
    const categoryId = docId(patch.categoryId ?? value(before, 'categoryId'));
    const brand = value(before, 'brand') ?? {};
    const brandId = docId(patch.brandId ?? value(brand, 'id', ['Id']));
    const [category, brandDoc] = await tx.getAll(db.doc('Categories/' + categoryId), db.doc('Brands/' + brandId));
    if (!category.exists || !brandDoc.exists) fail('failed-precondition', 'Category or brand is missing');
    const brandData = brandDoc.data();
    const brandName = value(brandData, 'name', ['Name']);
    const brandImage = value(brandData, 'image', ['Image']);
    return {before, categoryId, type, definition, brand: {id:brandId, name:typeof brandName === 'string' ? brandName : '',
      image:durableReference(brandImage) ? brandImage : ''}};
  }

  // Authorize the exact product and scope before allocating or decoding media.
  const validated = await db.runTransaction(tx => check(tx, actor), {readOnly:true});
  const media = await validateMedia(data.media ?? [], fail, fields);
  if (create && !media.some(file => file.slot === 'thumbnail')) fail('invalid-argument', 'Main image required');
  const variationSlots = media.filter(file => file.slot.startsWith('variation-'));
  if (variationSlots.some(file => !validated.definition?.rows[Number(file.slot.slice(10))])) {
    fail('invalid-argument', 'Variation image does not match a submitted row');
  }
  if (!media.length && !Object.keys(patch).length && !validated.definition) fail('invalid-argument', 'No changes');
  const attempted = [];
  let mightHaveCommitted = false;
  try {
    const urls = media.length
      ? await writeMedia(isolatedBucket(app, fail), storeId, id, media, attempted) : {};
    const liveActor = await authenticate();
    if (liveActor.uid !== actor.uid) deny();
    await db.runTransaction(async tx => {
      const {before, categoryId, brand, type, definition} = await check(tx, liveActor);
      const edges = db.collection('ProductCategory');
      const [lower, upper] = await Promise.all([
        tx.get(edges.where('productId', '==', id)), tx.get(edges.where('ProductId', '==', id)),
      ]);
      const existing = new Map([...lower.docs, ...upper.docs].map(doc => [doc.id, doc]));
      const previousCategory = value(before, 'categoryId');
      const primary = [...existing.values()].filter(doc =>
        value(doc.data(), 'productId', ['ProductId']) === id &&
        value(doc.data(), 'categoryId') === categoryId);
      const next = {...patch};
      delete next.brandId;
      if (create || Object.hasOwn(patch, 'brandId')) next.brand = brand;
      if (create) Object.assign(next, {id, storeId, productType:type, isActive:true,
        isFeatured:false, createdAt:FieldValue.serverTimestamp(), description:patch.description ?? '',
        searchKeywords:patch.searchKeywords ?? []});
      if (type === 'variable') {
        const rows = (definition?.rows ?? rowsOf(before)).map((row,index)=>{
          const url = urls['variation-' + index];
          return url ? {...row, image:url, ...(Object.hasOwn(row,'Image') ? {Image:url} : {})} : row;
        });
        if (definition) writeAliases(before,next,attributeKeys,definition.attributes);
        try { Object.assign(next, projectVariations(before, rows)); }
        catch (error) { if (error instanceof InvalidInventory) fail('failed-precondition', error.message); throw error; }
      }
      if (urls.thumbnail || Object.keys(urls).some(slot => slot.startsWith('gallery-'))) {
        const previousThumb = value(before, 'thumbnail') ?? '';
        const previousImages = value(before, 'images');
        const newGallery = Object.entries(urls).filter(([key]) => key.startsWith('gallery-')).map(([,url]) => url);
        const gallery = newGallery.length ? newGallery :
          (Array.isArray(previousImages) ? previousImages.filter(url => durableReference(url) && url !== previousThumb) : []);
        next.thumbnail = urls.thumbnail ?? previousThumb;
        if (!durableReference(next.thumbnail)) fail('invalid-argument', 'Durable main image required');
        next.images = [...new Set([next.thumbnail, ...gallery])];
      }
      patchAliases(before, next);
      if (!primary.length) {
        const edgeId = createHash('sha256').update(JSON.stringify([id, categoryId])).digest('hex');
        tx.create(edges.doc(edgeId), {productId:id, categoryId});
      } else if (primary[0].get('productId') !== id || primary[0].get('categoryId') !== categoryId) {
        // A legacy-only edge would be skipped once a category has any canonical edge.
        tx.update(primary[0].ref, {productId:id, categoryId});
      }
      for (const duplicate of primary.slice(1)) tx.delete(duplicate.ref);
      for (const edge of existing.values()) {
        if (previousCategory !== categoryId && value(edge.data(), 'productId', ['ProductId']) === id &&
            value(edge.data(), 'categoryId') === previousCategory) tx.delete(edge.ref);
      }
      if (create && type === 'simple') recordOpening(tx,ref,storeId,actor.uid,'',next.stock);
      for (const open of definition?.openings ?? []) recordOpening(tx,ref,storeId,actor.uid,open.variationId,open.quantity);
      if (create) tx.create(ref, next);
      else tx.update(ref, next);
      mightHaveCommitted = true;
    });
    return {id, images:media.length};
  } catch (error) {
    // A transport error after the write callback may mean the commit succeeded.
    if (!mightHaveCommitted) await cleanMedia(attempted);
    else if (attempted.length) console.warn('Check product media after ambiguous commit', attempted.map(file => file.name));
    throw error;
  }
}

module.exports = {writeProduct};
