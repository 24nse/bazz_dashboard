'use strict';

const {createCipheriv, createDecipheriv, hkdfSync} = require('node:crypto');
const {FieldPath, FieldValue, Timestamp} = require('firebase-admin/firestore');
const {requestHash} = require('./customer-order/order_math');
const {orderMetrics} = require('./order_metrics');

// The canonical split ID contains the parent ID. Use the platform's deterministic
// AES key-wrap with padding for a stable, reversible reference in one store only.
// Neither a valid reference nor a decoded ID confers access.
function referenceCipher(store, unwrap) {
  const secret = process.env.ORDER_REFERENCE_KEY;
  if (!/^[0-9a-f]{64}$/.test(secret || '')) throw Error('Missing isolated reference key');
  const key = hkdfSync('sha256', Buffer.from(secret,'hex'), 'orders-v1', store, 32);
  return (unwrap ? createDecipheriv : createCipheriv)('id-aes256-wrap-pad', key, Buffer.from('a65959a6','hex'));
}
function storeReference(store, id) {
  const cipher = referenceCipher(store, false);
  return Buffer.concat([cipher.update(id,'utf8'),cipher.final()]).toString('base64url');
}

const statuses = ['processing','shipped','delivered','cancelled'];
const stages = ['processing','accepted','preparing','readyForDelivery','shipped','delivered'];
const splitId = (parent, store) => parent + '_' + requestHash(store).slice(0,12);

function stage(row) {
  if (!statuses.includes(row.status)) return null;
  if (row.fulfillmentStage === undefined) return row.status;
  return row.status === 'processing' && stages.slice(1,4).includes(row.fulfillmentStage)
    ? row.fulfillmentStage : null;
}
function aggregate(children) {
  if (children.some(c=>!stage(c) || c.status === 'cancelled')) return null;
  if (children.some(c=>c.status === 'processing')) return 'processing';
  return children.every(c=>c.status === 'delivered') ? 'delivered' : 'shipped';
}

async function orders(db, actor, data, {fail, deny, fields, valid, docId}) {
  const metrics = data.operation === 'orders.metrics';
  const list = data.operation === 'orders.list';
  const mutate = data.operation === 'orders.transition';
  const keys = ['operation','storeId','allStores'];
  fields(data, keys.concat(metrics ? ['range'] : list ? ['status','after','search','limit'] :
    mutate ? ['ref','next','revision','requestId'] : ['ref']));
  const all = data.allStores === true;
  if (all ? (!actor.admin || data.storeId !== undefined || mutate) :
      (data.allStores !== undefined || !data.storeId)) deny();
  const store = all ? null : docId(data.storeId);
  const root = db.collection('Orders');
  const invalid = () => fail('failed-precondition','Inconsistent order');
  const reference = id => actor.admin ? id : storeReference(store,id);
  function parentId(value) {
    if (actor.admin) return docId(value);
    if (typeof value !== 'string' || !/^[\w-]{20,200}$/.test(value)) deny();
    try {
      const decipher = referenceCipher(store,true);
      const id = Buffer.concat([decipher.update(Buffer.from(value,'base64url')),decipher.final()]).toString();
      if (reference(id) === value) return docId(id);
    } catch { /* invalid reference, same response as wrong scope */ }
    deny();
  }
  function target(id) {
    return all ? root.doc(id) : root.doc(id).collection('SubOrders').doc(splitId(id,store));
  }
  function checkParent(doc) {
    const p = doc.data();
    if (!p || doc.ref.parent.path !== 'Orders' || p.id !== doc.id || p.orderType !== 'parent' ||
        !p.userId || !Array.isArray(p.storeIds) || !p.storeIds.length || p.storeIds.length > 100 ||
        !Array.isArray(p.subOrderIds) || p.storeIds.length !== p.subOrderIds.length ||
        new Set(p.storeIds).size !== p.storeIds.length || !(p.orderDate instanceof Timestamp) ||
        !p.storeIds.every((s,i)=>p.subOrderIds[i] === splitId(doc.id,docId(s)))) invalid();
    return p;
  }
  function checkChild(doc,p,expected) {
    const row = doc.data();
    if (!row || row.storeId !== expected || row.orderType !== 'sub' ||
        row.parentOrderId !== p.id || row.userId !== p.userId ||
        row.id !== splitId(p.id,expected) || !p.subOrderIds.includes(row.id) ||
        doc.ref.path !== 'Orders/'+p.id+'/SubOrders/'+row.id || !(row.orderDate instanceof Timestamp) ||
        !Array.isArray(row.items) || !row.items.length || !row.items.every(i=>i.storeId === expected)) invalid();
    return row;
  }
  function view(doc,details=false) {
    const r = doc.data();
    const result = {
      ref:reference(r.parentOrderId || r.id), revision:doc.updateTime.valueOf(),
      orderDate:r.orderDate.toDate().toISOString(), status:r.status, stage:stage(r),
      quantity:r.items.reduce((n,i)=>n+i.quantity,0),
    };
    if (r.orderType === 'sub') result.storeId = r.storeId;
    if (actor.admin) Object.assign(result, {currency:r.currency,totalAmount:r.totalAmount,
      paymentMethod:r.paymentMethod,paymentStatus:r.paymentStatus});
    if (!details) return result;
    result.items = r.items.map(({productId,variationId,title,image,selectedAttributes,quantity,unitPrice})=>
      ({productId,variationId,title,image,selectedAttributes,quantity,...(actor.admin ? {unitPrice} : {})}));
    if (actor.admin && r.orderType === 'parent') {
      const {name,phone,street,city,state,country,postalCode} = r.address || {};
      Object.assign(result, {address:{name,phone,street,city,state,country,postalCode},
        subtotal:r.subtotal, shippingCost:r.shippingCost, taxAmount:r.taxAmount,discountAmount:r.discountAmount});
    }
    return result;
  }

  return db.runTransaction(async tx=>{
    if (!all) {
      if (!actor.admin) {
        const [profile,m] = await tx.getAll(db.doc('Users/'+actor.uid),
          db.doc('StoreMemberships/'+actor.uid+'/Stores/'+store));
        if (!profile.exists || !valid(m) || !m.get('isActive')) deny();
      }
      if (!(await tx.get(db.doc('Stores/'+store))).exists) deny();
    }
    const scopedOrders = all ? root : db.collectionGroup('SubOrders').where('storeId','==',store);
    if (metrics) {
      return orderMetrics(tx, scopedOrders, data.range, fail, all ? 'parent' : 'sub');
    }
    if (list) {
      const {status,after,search,limit=10} = data;
      if ((status !== undefined && !statuses.includes(status)) ||
          !Number.isInteger(limit) || limit < 1 || limit > 25 ||
          (search !== undefined && after !== undefined)) fail('invalid-argument','Invalid filter');
      let docs;
      if (search !== undefined) {
        const item = await tx.get(target(parentId(search)));
        docs = item.exists && (!status || item.get('status') === status) ? [item] : [];
      } else {
        let q = scopedOrders;
        if (status) q = q.where('status','==',status);
        q = q.orderBy('orderDate','desc').orderBy(FieldPath.documentId(),'desc');
        if (after !== undefined) {
          const cursor = await tx.get(target(parentId(after)));
          if (!cursor.exists || (!all && cursor.get('storeId') !== store) ||
              (status && cursor.get('status') !== status)) fail('aborted','Refresh the order list');
          q = q.startAfter(cursor);
        }
        docs = (await tx.get(q.limit(limit+1))).docs;
      }
      const page = docs.slice(0,limit);
      if (all) page.forEach(checkParent);
      else if (page.length) {
        const parents = await tx.getAll(...page.map(d=>root.doc(docId(d.get('parentOrderId')))));
        page.forEach((d,i)=>checkChild(d, checkParent(parents[i]),store));
      }
      const rows = page.map(d=>view(d));
      return {rows,after:docs.length>limit ? rows.at(-1).ref : null};
    }
    const id = parentId(data.ref);
    const parent = root.doc(id);
    const selected = await tx.get(target(id));
    if (!selected.exists || (!all && selected.get('storeId') !== store)) deny();
    const p = checkParent(all ? selected : await tx.get(parent));
    if (!all) checkChild(selected,p,store);
    if (!mutate) {
      const order = view(selected,true);
      const splits = all ? await tx.getAll(...p.subOrderIds.map(i=>parent.collection('SubOrders').doc(i))) : [selected];
      const children = await Promise.all(splits.map(async (doc,i)=>{
        checkChild(doc,p,all ? p.storeIds[i] : store);
        const child = view(doc,true);
        const history = await tx.get(doc.ref.collection('StatusHistory').orderBy('createdAt','desc').limit(5));
        child.history = history.docs.map(event=>({
          from:event.get('fromStage'),to:event.get('toStage'),at:event.get('createdAt').toDate().toISOString(),
        }));
        return child;
      }));
      return {order:all ? order : children[0],children:all ? children : []};
    }

    const {requestId,revision,next} = data;
    if (typeof requestId !== 'string' || !/^[\w-]{16,100}$/.test(requestId) ||
        typeof revision !== 'string' || !revision || !stages.slice(1).includes(next)) {
      fail('invalid-argument','Invalid transition request');
    }
    if (!actor.admin && ['shipped','delivered'].includes(next)) deny();
    const receipt = selected.ref.collection('StatusHistory').doc(requestId);
    const payloadHash = requestHash([actor.uid,id,store,revision,next]);
    const previous = await tx.get(receipt);
    if (previous.exists) {
      if (previous.get('payloadHash') !== payloadHash) fail('already-exists','Conflicting request');
      return {stage:previous.get('toStage'),replayed:true};
    }
    if (revision !== selected.updateTime.valueOf()) fail('aborted','Order has changed');
    const from = stage(selected.data());
    if (!from || from === 'cancelled' || stages[stages.indexOf(from)+1] !== next) {
      fail('failed-precondition','Invalid transition');
    }

    // Read the whole split set inside the transaction. A sibling's concurrent
    // transition causes a retry, without invalidating the untouched child's revision.
    const mirror = db.doc('Users/'+docId(p.userId)+'/Orders/'+id);
    const copy = await tx.get(mirror);
    const snapshot = await tx.get(parent.collection('SubOrders').limit(p.storeIds.length+1));
    if (snapshot.size !== p.storeIds.length || !copy.exists ||
        !require('node:util').isDeepStrictEqual(copy.data(),p)) invalid();
    const rows = snapshot.docs.map(d=>checkChild(d,p,d.get('storeId')));
    if (aggregate(rows) !== p.status || !statuses.includes(p.status) ||
        p.paymentMethod !== 'COD' || p.paymentStatus !== 'pending' ||
        rows.some(r=>r.paymentMethod !== p.paymentMethod || r.paymentStatus !== p.paymentStatus)) invalid();
    const row = rows.find(r=>r.storeId === store);
    const status = stages.indexOf(next) < 4 ? 'processing' : next;
    const now = FieldValue.serverTimestamp();
    const parentStatus = aggregate(rows.map(r=>r===row ? {status} : r));
    if (!parentStatus) invalid();
    tx.update(selected.ref,{status,updatedAt:now,
      fulfillmentStage:status==='processing' ? next : FieldValue.delete()});
    if (parentStatus !== p.status) {
      const patch = {status:parentStatus,updatedAt:now};
      tx.update(parent,patch);
      tx.update(mirror,patch);
    }
    tx.create(receipt,{actorUid:actor.uid,storeId:store,fromStatus:row.status,toStatus:status,
      fromStage:from,toStage:next,payloadHash,createdAt:now});
    return {stage:next,replayed:false};
  },mutate ? {readOnly:false} : {readOnly:true});
}

module.exports = {orders,storeReference};
