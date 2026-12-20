// Isolated callable only. Never load these emulator credentials in a Web bundle.
'use strict';
const {inventory} = require('./inventory');
const {orders} = require('./orders');
const {writeProduct} = require('./product_writer');
const {manage} = require('./catalog');
const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {initializeApp} = require('firebase-admin/app');
const {getAuth} = require('firebase-admin/auth');
const {getFirestore, Timestamp, FieldValue} = require('firebase-admin/firestore');

const projectId = 'demo-lipsak-97e24';
const fail = (code, message) => { throw new HttpsError(code, message); };
const deny = () => fail('permission-denied', 'Operator or store access denied');
function docId(id) {
  if (typeof id !== 'string' || !id.trim() || id.includes('/') ||
      id === '.' || id === '..' || /^__.*__$/.test(id) || Buffer.byteLength(id) > 1500) {
    fail('invalid-argument', 'Invalid document ID');
  }
  return id;
}
function fields(data, allowed) {
  if (!Object.keys(data).every(key => allowed.includes(key))) {
    fail('invalid-argument', 'Unsupported field');
  }
}
function valid(record) {
  const data = record.data();
  return !!data && Object.keys(data).length === 3 && data.role === 'owner' &&
    typeof data.isActive === 'boolean' && data.createdAt instanceof Timestamp;
}

let app;
async function authenticate(request) {
  if (process.env.FUNCTIONS_EMULATOR !== 'true' || process.env.GCLOUD_PROJECT !== projectId ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
      process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') {
    fail('failed-precondition', 'Isolated emulator required');
  }
  app ??= initializeApp({projectId}, 'dashboard-operator');
  const token = request.rawRequest.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || !request.auth) fail('unauthenticated', 'Login required');
  const auth = getAuth(app);
  let claims, user;
  try {
    claims = await auth.verifyIdToken(token, true);
    user = await auth.getUser(claims.uid);
  } catch (error) {
    if (error.code === 'auth/user-disabled') fail('unauthenticated', 'Account disabled');
    fail('unauthenticated', 'Session expired');
  }
  if (user.disabled || claims.uid !== request.auth.uid || claims.exp <= Date.now() / 1000 ||
      claims.aud !== projectId || claims.iss !== 'https://securetoken.google.com/' + projectId) {
    fail('unauthenticated', 'Session expired');
  }
  if (claims.firebase?.sign_in_provider !== 'password' || !user.email) deny();
  return {uid: docId(user.uid), email: user.email,
    admin: claims.role === 'admin' && user.customClaims?.role === 'admin'};
}

async function provision(db, actor, data) {
  if (!actor.admin) deny();
  fields(data, ['operation', 'action', 'uid', 'storeId']);
  const uid = docId(data.uid), storeId = docId(data.storeId);
  if (actor.uid === uid) deny();
  if (!['grant', 'revoke'].includes(data.action)) fail('invalid-argument', 'Invalid assignment');
  const grant = data.action === 'grant';
  if (grant) {
    const target = await getAuth(app).getUser(uid).catch(() => null);
    if (!target || target.disabled) fail('failed-precondition', 'Invalid target account');
  }
  const ref = db.doc(`StoreMemberships/${uid}/Stores/${storeId}`);
  return db.runTransaction(async tx => {
    const membership = await tx.get(ref);
    if (grant) {
      const [profile, store] = await tx.getAll(db.doc('Users/' + uid), db.doc('Stores/' + storeId));
      if (!profile.exists || !store.exists) fail('failed-precondition', 'Unknown user or store');
    }
    if (membership.exists && !valid(membership)) fail('failed-precondition', 'Invalid membership');
    if (!membership.exists && grant) {
      tx.create(ref, {role: 'owner', isActive: true, createdAt: FieldValue.serverTimestamp()});
    } else if (membership.exists && membership.get('isActive') !== grant) {
      tx.update(ref, {isActive: grant});
    }
    return {uid, storeId, isActive: grant};
  });
}

async function read(db, actor, data) {
  const stores = db.collection('Stores');
  const memberships = db.collection('StoreMemberships/' + actor.uid + '/Stores');
  return db.runTransaction(async tx => {
    if (!actor.admin && !(await tx.get(db.doc('Users/' + actor.uid))).exists) deny();
    if (data.operation === 'session') {
      fields(data, ['operation']);
      let docs;
      if (actor.admin) {
        docs = (await tx.get(stores)).docs;
      } else {
        const active = (await tx.get(memberships)).docs.filter(m => valid(m) && m.get('isActive'));
        if (!active.length) deny();
        docs = (await tx.getAll(...active.map(m => stores.doc(m.id)))).filter(d => d.exists);
        if (!docs.length) deny();
      }
      return {uid: actor.uid, email: actor.email, role: actor.admin ? 'admin' : 'owner',
        stores: docs.map(d => ({id: d.id, name: String(d.get('name') || d.id)}))};
    }
    if (data.operation !== 'products') deny();
    fields(data, ['operation', 'storeId', 'allStores', 'id']);
    const all = data.allStores === true;
    if (all) {
      if (!actor.admin || data.storeId !== undefined) deny();
    } else {
      if (data.allStores !== undefined || !data.storeId) deny();
      const id = docId(data.storeId);
      if (!actor.admin) {
        const membership = await tx.get(memberships.doc(id));
        if (!valid(membership) || !membership.get('isActive')) deny();
      }
      if (!(await tx.get(stores.doc(id))).exists) deny();
    }
    const products = db.collection('Products');
    let docs;
    if (data.id !== undefined) {
      const doc = await tx.get(products.doc(docId(data.id)));
      if (!doc.exists) return [];
      if (!all && doc.get('storeId') !== data.storeId) deny();
      docs = [doc];
    } else {
      docs = (await tx.get(all ? products : products.where('storeId', '==', data.storeId))).docs;
    }
    return docs.map(doc => {
      const row = doc.data();
      if (row.createdAt instanceof Timestamp) row.createdAt = row.createdAt.toDate().toISOString();
      return {...row, id: doc.id, ...(data.id === undefined ? {} : {revision: doc.updateTime.valueOf()})};
    });
  }, {readOnly: true});
}

exports.dashboardOperator = onCall({region: 'me-central1'}, async request => {
  const actor = await authenticate(request);
  const data = request.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('invalid-argument', 'Missing operation');
  const db = getFirestore(app);
  if (data.operation === 'saveProduct') {
    return writeProduct({db, app, actor, data, authenticate: () => authenticate(request), fail, deny, docId, fields, valid});
  }
  if (['orders.list','orders.detail','orders.transition','orders.metrics'].includes(data.operation)) {
    return orders(db, actor, data, {fail, deny, docId, fields, valid});
  }
  if (data.operation === 'inventory') return inventory(db, actor, data, {fail, deny, docId, fields, valid});
  if (data.operation === 'catalog') return manage(db, actor, data, {fail, deny, docId, fields, valid});
  return data.operation === 'membership' ? provision(db, actor, data) : read(db, actor, data);
});
