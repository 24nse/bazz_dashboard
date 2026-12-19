'use strict';

const {createHash} = require('node:crypto');
const {storeReference} = require('./orders');
const {FieldValue} = require('firebase-admin/firestore');
const {first, rowsOf, variationId, quantityOf, totalStock,
  isVariable} = require('./variations');
const {inspectProduct, projectVariations, withStock, setFields, stockKeys, InvalidInventory} = require('./customer-order/inventory_projection');

function movement(tx, ref, {productId, storeId, variationId, type, delta, previous, resulting,
  reason, operatorUid, payloadHash}) {
  tx.create(ref, {productId, storeId, variationId, type, delta, previous, resulting, reason, operatorUid,
    createdAt:FieldValue.serverTimestamp(), ...(payloadHash ? {payloadHash} : {})});
}

function recordOpening(tx, product, storeId, operatorUid, variationId, quantity) {
  const id = variationId ? 'opening-' + variationId : 'opening-simple';
  movement(tx, product.collection('InventoryMovements').doc(id), {
    productId:product.id, storeId, variationId, type:'opening', delta:quantity,
    previous:0, resulting:quantity, reason:'Opening stock at publication', operatorUid,
  });
}

async function inventory(db, actor, data, {fail, deny, docId, fields, valid}) {
  const {action} = data;
  if (!['read','adjust'].includes(action)) fail('invalid-argument', 'Unknown inventory action');
  const base = ['operation','action','id','storeId'];
  fields(data, action === 'read' ? base : [...base,'variationId','requestId','type','quantity','reason']);
  const ref = db.doc('Products/' + docId(data.id));
  const ledger = ref.collection('InventoryMovements');
  const selected = data.storeId === undefined && actor.admin && action === 'read' ? null : docId(data.storeId);

  async function authorize(tx) {
    if (!actor.admin) {
      const [profile, membership] = await tx.getAll(db.doc('Users/' + actor.uid),
        db.doc('StoreMemberships/' + actor.uid + '/Stores/' + selected));
      if (!profile.exists || !valid(membership) || !membership.get('isActive')) deny();
    }
    const product = await tx.get(ref);
    if (!product.exists) fail('not-found', 'Product missing');
    const item = product.data();
    const owner = docId(first(item, ['storeId','StoreId']));
    if (selected !== null && owner !== selected) deny();
    if (!(await tx.get(db.doc('Stores/' + owner))).exists) deny();
    return {item, owner};
  }

  if (action === 'read') {
    return db.runTransaction(async tx => {
      const {item, owner} = await authorize(tx);
      const rows = rowsOf(item);
      const snapshot = await tx.get(ledger.orderBy('createdAt','desc').limit(50));
      const variable = isVariable(item);
      const total = variable ? totalStock(rows) : quantityOf(item);
      return {id:ref.id, storeId:owner, title:first(item,['title','Title']) ?? ref.id, variable,
        total:Number.isSafeInteger(total) ? total : null,
        variations:rows.map(row=>({id:variationId(row), sku:first(row,['sku','SKU','Sku']) ?? '',
          stock:Number.isSafeInteger(quantityOf(row)) ? quantityOf(row) : null})),
        movements:snapshot.docs.filter(d=>d.get('storeId')===owner).map(d=>{
          const {createdAt, variationId, type, delta, previous, resulting, reason, parentOrderId, subOrderId}=d.data();
          const display = {id:d.id, productId:ref.id, storeId:owner, variationId, type, delta, previous,
            resulting, reason, createdAt:createdAt.toDate().toISOString()};
          if (type==='sale' && parentOrderId) {
            if (actor.admin) Object.assign(display,{parentOrderId, subOrderId});
            else display.orderRef = storeReference(owner,parentOrderId);
          }
          return display;
        })};
    }, {readOnly:true});
  }

  const {requestId, type, quantity} = data;
  const variation = data.variationId === '' ? '' : docId(data.variationId);
  const reason = typeof data.reason === 'string' ? data.reason.trim() : '';
  if (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{12,100}$/.test(requestId) ||
      !['stock-in','stock-out','correction-in','correction-out'].includes(type) ||
      !Number.isSafeInteger(quantity) || quantity < 1 || reason.length < 4 || reason.length > 280 ||
      !/\p{L}/u.test(reason)) fail('invalid-argument','Invalid movement quantity or reason');
  const delta = type.endsWith('-in') ? quantity : -quantity;
  const movementRef = ledger.doc('manual-' + requestId);
  const payloadHash = createHash('sha256').update(JSON.stringify([actor.uid,ref.id,selected,variation,type,delta,reason])).digest('hex');

  return db.runTransaction(async tx => {
    const {item, owner} = await authorize(tx);
    const existing = await tx.get(movementRef);
    if (existing.exists) {
      if (existing.get('payloadHash') !== payloadHash) fail('already-exists','Movement ID was used for another request');
      return {id:movementRef.id, previous:existing.get('previous'), resulting:existing.get('resulting'), replayed:true};
    }
    let current;
    try { current = inspectProduct(item); }
    catch (error) { if (error instanceof InvalidInventory) fail('failed-precondition', error.message); throw error; }
    const {variable, rows} = current;
    if (variable !== (variation !== '')) fail('invalid-argument','Select the correct stock target');
    const target = rows.find(row => row.id === variation);
    if (variable && !target) fail('failed-precondition','Variation stock target missing');
    const previous = variable ? target.stock : current.stock;
    const resulting = previous + delta;
    if (!Number.isSafeInteger(resulting) || resulting < 0) fail('failed-precondition','Insufficient or invalid stock');
    if (target && resulting > 0 && target.priceCents <= 0) {
      fail('failed-precondition','Set a valid variation price before stocking');
    }
    const updates = {};
    if (variable) {
      const updated = rows.map(row => row.id === variation ? withStock(row.raw, resulting) : row.raw);
      try { Object.assign(updates, projectVariations(item, updated)); }
      catch (error) { if (error instanceof InvalidInventory) fail('failed-precondition', error.message); throw error; }
    } else {
      setFields(item, updates, stockKeys, resulting);
    }
    tx.update(ref, updates);
    movement(tx, movementRef, {productId:ref.id,storeId:owner,variationId:variation,type,delta,previous,resulting,
      reason,operatorUid:actor.uid,payloadHash});
    return {id:movementRef.id,previous,resulting,replayed:false};
  });
}

module.exports = {inventory, recordOpening};
