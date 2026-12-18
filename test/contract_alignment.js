// Run against the loopback-only dashboard and unchanged deployed-contract shape of placeOrder.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const {app,db,login,call,projectId} = require('./emulator_support');
const evidence = 'phase_13_1_evidence';
const report = {projectId, checks:[], conservation:[], documents:{}};
const pass = name => { report.checks.push(name); console.log('PASS',name); };
const reject = (promise,status='FAILED_PRECONDITION') =>
  assert.rejects(promise, error => error.status === status);

async function order(token,data) {
  const response = await fetch('http://127.0.0.1:5001/'+projectId+'/me-central1/placeOrder',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({data}),
  });
  const body=await response.json();
  if(body.error) throw Object.assign(Error(body.error.message),{status:body.error.status});
  assert.equal(response.status,200);
  return body.result;
}

async function main() {
  const shopper = await login('customer');
  const owner = await login('owner-a');
  const otherOwner = await login('owner-b');
  const addressId = 'phase13-1-address';
  await db.doc('AppSettings/global').set({currency:'SAR',defaultTaxRate:0,standardShippingFee:0,freeShippingThreshold:0});
  await db.doc('Users/customer/Addresses/'+addressId).set({
    name:'Isolated customer',phone:'0500000000',street:'Isolated street',postalCode:'12345',
    city:'Isolated city',state:'Isolated state',country:'SA',
  });
  const storeId = 'store_01';
  const productTitle = 'Isolated Phase 13.1 transaction fixture';
  const thumbnail = (await db.doc('Products/simple-01').get()).get('thumbnail');
  assert.match(thumbnail, /^http:\/\/127\.0\.0\.1:/);
  const ref = db.collection('Products').doc();
  const simple = db.collection('Products').doc();
  const second = db.collection('Products').doc();
  const rows = [
    {id:'black-m',sku:'BLACK-M',price:100,salePrice:90,stock:10,attributeValues:{Color:'Black',Size:'M'}},
    {id:'black-l',sku:'BLACK-L',price:120,salePrice:100,stock:5,attributeValues:{Color:'Black',Size:'L'}},
    {id:'white-m',sku:'WHITE-M',price:130,salePrice:0,stock:8,attributeValues:{Color:'White',Size:'M'}},
    {id:'white-l',sku:'WHITE-L',price:80,salePrice:0,stock:0,attributeValues:{Color:'White',Size:'L'}},
  ];
  // Controlled legacy fixture with a demonstrably stale projection. Browser evidence uses actual dashboard publication.
  await ref.set({title:productTitle,thumbnail,storeId,isActive:true,productType:'variable',productVariations:rows,
    price:0,salePrice:0,stock:0});
  await simple.set({title:productTitle,thumbnail,storeId,isActive:true,productType:'simple',price:25,salePrice:20,stock:10});
  await second.set({title:productTitle,thumbnail,storeId:'store_02',isActive:true,productType:'simple',price:23,stock:10});
  const raw = async () => (await ref.get()).data();
  const history = ref.collection('InventoryMovements');
  const ledger = () => history.get();
  const ids = async () => (await ledger()).docs.map(doc=>doc.id).sort();
  const stock = async id => (await raw()).productVariations.find(row=>row.id===id).stock;
  const sale = async () => (await history.where('type','==','sale').get()).docs.map(doc=>({id:doc.id,...doc.data()}));
  const line = (i,quantity=1) => ({productId:ref.id,storeId,variationId:rows[i].id,quantity,
    selectedAttributes:rows[i].attributeValues,expectedUnitPrice:rows[i].salePrice || rows[i].price});
  const simpleLine = {productId:simple.id,storeId,quantity:2,expectedUnitPrice:20};
  const payload = (items,requestId=randomUUID())=>({addressId,requestId,items,couponCode:''});
  const adjust = (type,quantity,variationId='black-m',requestId=randomUUID()) => call(owner,{
    operation:'inventory',action:'adjust',id:ref.id,storeId,variationId,type,quantity,requestId,
    reason:'Isolated Phase 13.1 count',
  });
  const projection = async (stock,price,salePrice) => {
    const item=await raw();
    assert.equal(item.stock,item.productVariations.reduce((total,row)=>total+row.stock,0));
    if(stock!==undefined) assert.equal(item.stock,stock);
    if(price!==undefined) assert.equal(item.price,price);
    if(salePrice!==undefined) assert.equal(item.salePrice,salePrice);
  };
  report.productPath=ref.path;
  report.documents.before=await raw();

  const one=await order(shopper,payload([simpleLine]));
  assert.equal(one.subtotalAmount,40);
  assert.equal((await simple.get()).get('stock'),8);
  pass('Simple checkout uses authoritative stock and its valid sale price');
  await reject(order(shopper,payload([{...simpleLine,variationId:'black-m'}])));
  pass('Simple checkout rejects unexpected variation ID');
  await reject(order(shopper,payload([{...line(0),variationId:'',selectedAttributes:{}}])));
  pass('Variable checkout requires a variation ID');
  await reject(order(shopper,payload([{...line(0),variationId:'does-not-exist'}])));
  pass('Unknown variation ID is rejected');
  await reject(order(shopper,payload([line(3)])));
  pass('Out-of-stock variation is rejected');
  await reject(order(shopper,payload([{...line(0),selectedAttributes:{Color:'White',Size:'M'}}])));
  pass('Wrong attributes are rejected for a valid variation ID');
  await reject(order(shopper,payload([{...line(0),expectedUnitPrice:0.01}])));
  pass('Client price cannot override the authorized price');
  const request=payload([line(0,2)]);
  const confirmed=await order(shopper,request);
  assert.equal(confirmed.subtotalAmount,180);
  pass('Variable checkout charges the selected variation sale price');
  await projection(21,100,90);
  pass('Order wrote the full aggregate and same-row price projection');
  report.documents.afterFirstOrder=await raw();
  const movement=(await sale())[0];
  assert.deepEqual([movement.previous,movement.resulting,movement.delta],[10,8,-2]);
  assert.equal(movement.parentOrderId,confirmed.parentOrderId);
  assert.equal(movement.subOrderId,confirmed.subOrderIds[0]);
  assert.equal(movement.variationId,rows[0].id);
  assert.equal(movement.source,'placeOrder');
  assert(!Object.hasOwn(movement,'operatorUid') && !Object.hasOwn(movement,'userId'));
  pass('Atomic sale movement links both orders and carries no customer identity');
  await adjust('stock-in',2);
  await projection(23,100,90);
  pass('Stock In updates the aggregate and projection');
  await adjust('stock-out',1);
  await projection(22,100,90);
  pass('Stock Out updates the aggregate and projection');
  const multiline=await order(shopper,payload([line(0,1),line(1,1),line(0,2)]));
  assert.equal(multiline.subtotalAmount,370);
  assert.equal(await stock('black-m'),6);
  assert.equal(await stock('black-l'),4);
  await projection(18,100,90);
  const combined=(await sale()).filter(v=>v.parentOrderId===multiline.parentOrderId);
  assert.deepEqual(combined.map(v=>v.delta).sort(),[-1,-3].sort());
  pass('Mixed variations and repeated lines update once per inventory identity');

  for(const [type,delta] of [['stock-in',5],['stock-out',2]]) {
    const before=await stock('black-m');
    await Promise.all([order(shopper,payload([line(0,2)])),adjust(type,delta)]);
    const after=await stock('black-m');
    assert.equal(after,before-2+(type==='stock-in'?delta:-delta));
    await projection();
    report.conservation.push({type,before,ordered:2,delta:type==='stock-in'?delta:-delta,after});
    pass('Concurrent '+type+' and customer sale conserve inventory');
  }
  const beforeConcurrent=await raw();
  const racing=await Promise.allSettled([order(shopper,payload([line(1,3)])),order(shopper,payload([line(1,3)]))]);
  assert.equal(racing.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(racing.find(r=>r.status==='rejected').reason.status,'FAILED_PRECONDITION');
  assert.equal(await stock('black-l'),1);
  assert.equal((await raw()).stock,beforeConcurrent.stock-3);
  pass('Concurrent purchases cannot oversell');
  const replayBefore=await raw();
  const idsBefore=await ids();
  assert.equal((await order(shopper,request)).parentOrderId,confirmed.parentOrderId);
  assert.deepEqual(await raw(),replayBefore);
  pass('Order replay cannot deduct stock twice');
  assert.deepEqual(await ids(),idsBefore);
  pass('Order replay creates no new sale movements');
  const orderCount=async()=>(await db.collection('Orders').where('orderType','==','parent').get()).size;
  const parentsBefore=await orderCount();
  await reject(order(shopper,payload([line(0),line(1,999)])));
  assert.deepEqual(await raw(),replayBefore);
  assert.deepEqual(await ids(),idsBefore);
  assert.equal(await orderCount(),parentsBefore);
  pass('Failed order leaves stock, movements and parent orders unchanged');
  await reject(adjust('stock-out',999));
  assert.deepEqual(await raw(),replayBefore);
  assert.deepEqual(await ids(),idsBefore);
  pass('Failed stock adjustment rolls back both writes');
  const revision=(await ref.get()).updateTime.valueOf();
  await order(shopper,payload([line(0,await stock('black-m'))]));
  await projection(9,120,100);
  pass('Exhausting the cheapest variation advances the projection');
  await reject(call(owner,{operation:'saveProduct',id:ref.id,storeId,revision,patch:{description:'Stale editor'},media:[]}), 'ABORTED');
  pass('A customer sale invalidates a stale product edit');
  const adjustmentId=randomUUID();
  const duplicateBefore=await ids();
  const duplicate=await Promise.all([adjust('stock-in',2,'white-l',adjustmentId),adjust('stock-in',2,'white-l',adjustmentId)]);
  assert.deepEqual(duplicate.map(v=>v.replayed).sort(),[false,true]);
  assert.equal((await ids()).length,duplicateBefore.length+1);
  await reject(adjust('stock-in',3,'white-l',adjustmentId),'ALREADY_EXISTS');
  await projection(11,80,0);
  pass('Restocking promotes the cheaper offer and rejects duplicate deltas or conflicting request reuse');
  const grouped=await order(shopper,payload([
    line(1,1),line(2,8),line(3,2),{productId:second.id,storeId:'store_02',quantity:1,expectedUnitPrice:23},
  ]));
  await projection(0,0,0);
  pass('All unavailable variations commit the stock and price non-offer');
  const groups=await Promise.all(grouped.subOrderIds.map(id=>db.doc('Orders/'+grouped.parentOrderId+'/SubOrders/'+id).get()));
  assert.deepEqual(groups.map(s=>s.get('storeId')).sort(),['store_01','store_02']);
  assert((await db.doc('Orders/'+grouped.parentOrderId).get()).exists);
  pass('Parent Order and store-specific Split Orders remain intact');
  assert.equal(grouped.paymentMethod,'COD');
  assert.equal(grouped.paymentStatus,'pending');
  assert(groups.every(s=>s.get('paymentStatus')==='pending'));
  pass('Parent and split COD payment remain pending');
  const authorized=await call(owner,{operation:'inventory',action:'read',id:ref.id,storeId});
  assert(authorized.movements.some(row=>row.type==='sale' && row.subOrderId===groups.find(g=>g.get('storeId')===storeId).id));
  await reject(call(otherOwner,{operation:'inventory',action:'read',id:ref.id,storeId}),'PERMISSION_DENIED');
  await reject(call(otherOwner,{operation:'inventory',action:'adjust',id:ref.id,storeId,
    variationId:'black-m',requestId:randomUUID(),type:'stock-in',quantity:1,reason:'Cross-store test'}),'PERMISSION_DENIED');
  pass('Sale movements and adjustments remain store-scoped');
  const unauthorizedWrite = async (uid) => {
    const userToken = await login(uid);
    const uri = 'http://127.0.0.1:8080/v1/projects/'+projectId+
      '/databases/(default)/documents/'+history.path+'?documentId=client-sale-attempt';
    return fetch(uri,{method:'POST',headers:{Authorization:'Bearer '+userToken,'Content-Type':'application/json'},
      body:JSON.stringify({fields:{type:{stringValue:'sale'}}})});
  };
  for (const uid of ['customer','owner-a','admin']) {
    assert.equal((await unauthorizedWrite(uid)).status,403,uid);
  }
  assert(!(await history.doc('client-sale-attempt').get()).exists);
  pass('Customer, owner and browser administrator cannot directly create a sale movement');
  const malformed=db.collection('Products').doc();
  await malformed.set({...report.documents.before,productVariations:rows.map((v,i)=>i===3?{...v,stock:1.5}:v)});
  await reject(order(shopper,payload([{...line(0),productId:malformed.id}])));
  assert.equal((await malformed.collection('InventoryMovements').get()).size,0);
  pass('Malformed stored variation stock fails closed without a movement');
  await reject(call(owner,{operation:'inventory',action:'adjust',id:malformed.id,storeId,
    variationId:'white-l',requestId:randomUUID(),type:'stock-in',quantity:1,reason:'Invalid stored stock check'}));
  await malformed.update({productVariations:rows.map((v,i)=>i===0?{...v,stock:'0x10'}:v)});
  await reject(call(owner,{operation:'inventory',action:'adjust',id:malformed.id,storeId,
    variationId:'black-m',requestId:randomUUID(),type:'stock-in',quantity:1,reason:'Invalid stored stock check'}));
  assert.equal((await malformed.get()).get('productVariations')[0].stock,'0x10');
  assert.equal((await malformed.collection('InventoryMovements').get()).size,0);
  pass('Inventory adjustment rejects malformed legacy quantities without rewriting them');
  report.documents.final=await raw();
  report.movements=(await ledger()).docs.map(doc=>({id:doc.id,...doc.data()}));
}
main().catch(err=>{
  report.failure=err.stack;
  console.error(err);
  process.exitCode=1;
}).finally(async()=>{
  fs.mkdirSync(evidence,{recursive:true});
  fs.writeFileSync(evidence+'/order-inventory.json',JSON.stringify(report,null,2)+'\n');
  await app.delete();
});

