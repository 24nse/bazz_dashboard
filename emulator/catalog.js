'use strict';

const {createHash} = require('node:crypto');
const {GeoPoint, FieldValue} = require('firebase-admin/firestore');

const profileKeys = ['name', 'phone', 'city', 'address', 'logo', 'coverImage', 'latitude', 'longitude'];
const definitions = {
  Stores: [...profileKeys, 'isActive', 'isVerified'],
  Categories: ['name', 'image', 'parentId', 'isFeatured'],
  Brands: ['name', 'image', 'isFeatured'],
};

function preferred(data, key, type, fallback) {
  const alias = key[0].toUpperCase() + key.slice(1);
  if (typeof data[key] === type) return data[key];
  return typeof data[alias] === type ? data[alias] : fallback;
}

function project(doc) {
  const d = doc.data();
  const row = {id: doc.id, revision: doc.updateTime.valueOf()};
  if (doc.ref.parent.id === 'Stores') {
    return {...row, name: d.name ?? '', logo: d.logo ?? '', coverImage: d.coverImage ?? '',
      phone: d.phone ?? '', city: d.city ?? '', address: d.address ?? '',
      latitude: d.geoPoint?.latitude ?? d.latitude ?? null,
      longitude: d.geoPoint?.longitude ?? d.longitude ?? null,
      isActive: d.isActive ?? true, isVerified: d.isVerified ?? false,
      rating: d.rating ?? 0, reviewsCount: d.reviewsCount ?? 0,
      createdAt: d.createdAt?.toDate?.().toISOString() ?? d.createdAt ?? null};
  }
  const display = {...row, name: preferred(d, 'name', 'string', ''), image: preferred(d, 'image', 'string', ''),
    isFeatured: preferred(d, 'isFeatured', 'boolean', false)};
  return doc.ref.parent.id === 'Categories'
    ? {...display, parentId: preferred(d, 'parentId', 'string', '')}
    : {...display, productsCount: preferred(d, 'productsCount', 'number', null)};
}

async function manage(db, actor, data, {fail, deny, docId, fields, valid}) {
  const {collection, action} = data;
  if (typeof collection !== 'string' || !Object.hasOwn(definitions, collection)) {
    fail('invalid-argument', 'Unknown catalog collection');
  }
  const base = ['operation', 'collection', 'action'];
  const stores = collection === 'Stores';
  const brands = collection === 'Brands';
  const categories = db.collection('Categories');
  const target = db.collection(collection);
  const requireOwner = async (tx, storeId) => {
    if (actor.admin) return;
    const id = docId(storeId);
    const [profile, membership] = await tx.getAll(db.doc('Users/' + actor.uid),
      db.doc('StoreMemberships/' + actor.uid + '/Stores/' + id));
    if (!profile.exists || !valid(membership) || !membership.get('isActive')) deny();
  };

  if (action === 'list') {
    fields(data, [...base, 'storeId']);
    const id = data.storeId === undefined ? null : docId(data.storeId);
    if (!actor.admin && id === null) deny();
    return db.runTransaction(async tx => {
      if (id !== null) {
        await requireOwner(tx, id);
        if (!(await tx.get(db.doc('Stores/' + id))).exists) deny();
      }
      const docs = stores && id !== null
        ? [await tx.get(target.doc(id))]
        : (await tx.get(target)).docs;
      const rows = docs.map(project);
      if (brands) {
        const relations = (await tx.get(db.collection('BrandCategory'))).docs;
        const byBrand = new Map();
        for (const relation of relations) {
          const d = relation.data();
          const key = preferred(d, 'brandId', 'string', '');
          const category = preferred(d, 'categoryId', 'string', '');
          if (!byBrand.has(key)) byBrand.set(key, new Set());
          if (category) byBrand.get(key).add(category);
        }
        for (const row of rows) row.categories = [...(byBrand.get(row.id) ?? [])].sort();
      }
      return rows;
    }, {readOnly: true});
  }

  if (!['create', 'update'].includes(action)) deny();
  const create = action === 'create';
  if (!actor.admin && (!stores || create)) deny();
  fields(data, [...base, 'id', 'patch', ...(create ? [] : ['revision']), ...(brands ? ['categoryId'] : [])]);
  const id = docId(data.id);
  const input = data.patch;
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      (!Object.keys(input).length && data.categoryId === undefined)) {
    fail('invalid-argument', 'Missing fields');
  }
  if (!actor.admin && Object.keys(input).some(key => !profileKeys.includes(key))) deny();
  fields(input, definitions[collection]);
  if (create && !Object.hasOwn(input, 'name')) fail('invalid-argument', 'Name required');
  if (!create && (typeof data.revision !== 'string' || !data.revision || data.revision.length > 64)) {
    fail('invalid-argument', 'Revision required');
  }

  const patch = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === 'latitude' || key === 'longitude') continue;
    if (['isActive', 'isVerified', 'isFeatured'].includes(key)) {
      if (typeof value !== 'boolean') fail('invalid-argument', 'Expected boolean');
      patch[key] = value;
      continue;
    }
    if (typeof value !== 'string' || value.length > (['logo', 'coverImage', 'image'].includes(key) ? 2048 : 300)) {
      fail('invalid-argument', 'Invalid field value');
    }
    const normalized = value.trim();
    if (key === 'name' && !normalized) fail('invalid-argument', 'Name required');
    if (['logo', 'coverImage', 'image'].includes(key) && normalized) {
      let url;
      try { url = new URL(normalized); } catch { fail('invalid-argument', 'Invalid image URL'); }
      if (url.username || url.password ||
          (url.protocol !== 'https:' && !(url.origin === 'http://127.0.0.1:19442' && url.pathname.startsWith('/fixtures/')))) {
        fail('invalid-argument', 'Unsupported image URL');
      }
    }
    patch[key] = normalized;
  }
  if ('latitude' in input || 'longitude' in input) {
    const {latitude, longitude} = input;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) fail('invalid-argument', 'Invalid coordinates');
    patch.geoPoint = new GeoPoint(latitude, longitude);
  }

  const ref = target.doc(id);
  return db.runTransaction(async tx => {
    if (stores) await requireOwner(tx, id);
    const existing = await tx.get(ref);
    if (create && existing.exists) fail('already-exists', 'ID already exists');
    if (!create && !existing.exists) fail('not-found', 'Record missing');
    if (!create && existing.updateTime.valueOf() !== data.revision) fail('aborted', 'Record was updated');
    const prior = existing.data() ?? {};
    if (collection === 'Categories' && (create || 'parentId' in patch)) {
      let parent = patch.parentId ?? '';
      const visited = new Set([id]);
      while (parent !== '') {
        docId(parent);
        if (visited.has(parent)) fail('failed-precondition', 'Circular category hierarchy');
        visited.add(parent);
        const ancestor = await tx.get(categories.doc(parent));
        if (!ancestor.exists) fail('failed-precondition', 'Unknown parent category');
        parent = preferred(ancestor.data(), 'parentId', 'string', '');
      }
    }
    let relation;
    if (data.categoryId !== undefined) {
      const categoryId = docId(data.categoryId);
      const edge = db.collection('BrandCategory');
      const [category, lower, upper] = await Promise.all([
        tx.get(categories.doc(categoryId)),
        tx.get(edge.where('brandId', '==', id)),
        tx.get(edge.where('BrandId', '==', id)),
      ]);
      if (!category.exists) fail('failed-precondition', 'Unknown brand category');
      if ([...lower.docs, ...upper.docs].some(d =>
        preferred(d.data(), 'brandId', 'string', '') === id &&
        preferred(d.data(), 'categoryId', 'string', '') === categoryId)) {
        fail('already-exists', 'Category association already exists');
      }
      const hash = createHash('sha256').update(JSON.stringify([id, categoryId])).digest('hex');
      relation = {ref: edge.doc(hash), data: {brandId: id, categoryId}};
    }

    const values = stores ? {...patch} : {};
    if (create && stores) Object.assign(values, {id, rating: 0, reviewsCount: 0,
      isActive: patch.isActive ?? true, isVerified: patch.isVerified ?? false, createdAt: FieldValue.serverTimestamp()});
    if (create && brands) values.Id = id;
    if (create && collection === 'Categories') Object.assign(values, {id, parentId: '', image: '', isFeatured: false});
    if (!stores) {
      for (const [key, value] of Object.entries(patch)) {
        const alias = key[0].toUpperCase() + key.slice(1);
        values[brands ? alias : key] = value;
        if (brands && (key === 'isFeatured' || Object.hasOwn(prior, key))) values[key] = value;
        if (!brands && Object.hasOwn(prior, alias)) values[alias] = value;
      }
    }
    if (create && brands && !('Image' in values)) values.Image = '';
    if (create) tx.create(ref, values);
    else if (Object.keys(values).length) tx.update(ref, values);
    // A deterministic ID also prevents concurrent identical link creation.
    if (relation) tx.create(relation.ref, relation.data);
    return {id};
  });
}

module.exports = {manage};
