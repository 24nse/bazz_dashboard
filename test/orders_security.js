// node test/orders_security.js <customer-root> after both demo seed scripts.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const {app,db,login,call,assign,projectId} = require('./emulator_support');
const folder = 'phase_14_evidence';
const A = 'store_01', B = 'store_02';
const evidence = {projectId,checks:[],steps:[]};
const pass = name => { evidence.checks.push(name); console.log('PASS',name); };
const denied = async (name,promise,status='PERMISSION_DENIED')=>{
  await assert.rejects(promise,e=>e.status === status);
  pass(name+' ['+status+']');
};
const url = 'http://127.0.0.1:5001/'+projectId+'/me-central1/placeOrder';
async function purchase(token,requestId,split=true) {
  const items = [{storeId:A,productId:'simple-01',quantity:1,expectedUnitPrice:100}];
  if(split) items.push({storeId:B,productId:'variable-02',variationId:'red-m',
    selectedAttributes:{Color:'Red',Size:'M'},quantity:1,expectedUnitPrice:170});
  const response = await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,
    'Content-Type':'application/json'},body:JSON.stringify({data:{items,addressId:'phase14',requestId,couponCode:''}})});
  const body=await response.json();
  if(body.error) throw Object.assign(Error(body.error.message),{status:body.error.status});
  return body.result;
}
const scope = storeId=>storeId ? {storeId} : {allStores:true};
const list = (token,store,options={})=>call(token,{operation:'orders.list',...scope(store),...options});
const detail = (token,store,ref)=>call(token,{operation:'orders.detail',...scope(store),ref});
const action = (row,next)=>({operation:'orders.transition',storeId:row.storeId,ref:row.ref,
  revision:row.revision,next,requestId:randomUUID()});
async function direct(token,path,write=false) {
  const response=await fetch('http://127.0.0.1:8080/v1/projects/'+projectId+'/databases/(default)/documents/'+path,{
    method:write?'PATCH':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:write?JSON.stringify({fields:{status:{stringValue:'delivered'}}}):undefined});
  await response.text();
  return response.status;
}
async function run() {
  assert.equal(projectId,'demo-lipsak-97e24');
  const [admin,owner,other,multi,shopper,revoked] = await Promise.all(
    ['admin','owner-a','owner-b','multi','customer','revoked'].map(uid=>login(uid)));
  const user = db.doc('Users/customer');
  await user.collection('Addresses').doc('phase14').set({name:'Demo Recipient',phone:'0500000000',
    street:'Demo street',city:'Test city',state:'Demo',country:'SA',postalCode:'12345'});
  await db.doc('AppSettings/global').set({currency:'SAR',defaultTaxRate:0,standardShippingFee:0,freeShippingThreshold:0});
  if (process.argv.includes('--browser-fixtures')) {
    for (let i=0;i<10;i++) await purchase(shopper,randomUUID(),false);
    evidence.browserParent=(await purchase(shopper,randomUUID())).parentOrderId;
    pass('Eleven orders created through placeOrder for browser paging');
    return;
  }
  const product = db.doc('Products/simple-01'), variable = db.doc('Products/variable-02');
  async function inventory() {
    return Promise.all([product,variable].map(async ref=>({
      stock:(await ref.get()).get('stock'),
      moves:(await ref.collection('InventoryMovements').get()).docs.map(d=>[d.id,d.updateTime.valueOf()]),
    })));
  }
  const before = await inventory();
  const requestId=randomUUID();
  const placed=await purchase(shopper,requestId);
  const id=placed.parentOrderId, parent=db.doc('Orders/'+id), copy=user.collection('Orders').doc(id);
  const receipt=user.collection('OrderRequests').doc(requestId);
  const splits=(await parent.collection('SubOrders').get()).docs;
  const child=store=>splits.find(d=>d.get('storeId')===store).ref;
  const expected=(await parent.get()).data();
  const after=await inventory();
  const requestBefore=(await receipt.get()).data();
  assert.deepEqual(after.map(v=>v.stock),before.map(v=>v.stock-1));
  assert.deepEqual(after.map(v=>v.moves.length),before.map(v=>v.moves.length+1));
  assert.deepEqual((await copy.get()).data(),expected);
  assert.equal(expected.totalAmount,270);
  assert.equal(splits.length,2);
  assert.deepEqual(splits.map(s=>s.get('storeId')).sort(),[A,B]);
  pass('Actual placeOrder created two splits, a matching customer copy and two deductions');
  const a=(await list(owner,A)).rows[0], b=(await list(other,B)).rows[0];
  const adminDetail=()=>detail(admin,null,id);
  const own=()=>detail(owner,A,a.ref);
  const initial=await adminDetail();
  assert.equal(initial.children.length,2);
  assert.equal(initial.order.address.name,'Demo Recipient');
  assert.equal(initial.order.totalAmount,270);
  assert.equal((await list(admin,B,{search:id})).rows[0].storeId,B);
  assert.equal((await list(admin,null,{search:id})).rows[0].ref,id);
  pass('Platform and store admin views use real parents and splits');
  const ownInfo=await own();
  const otherInfo=await detail(other,B,b.ref);
  assert.notEqual(a.ref,b.ref);
  assert.equal(ownInfo.order.items[0].productId,'simple-01');
  assert.equal(otherInfo.order.items[0].variationId,'red-m');
  assert.deepEqual(otherInfo.order.items[0].selectedAttributes,{Color:'Red',Size:'M'});
  assert.deepEqual(ownInfo.children,[]);
  assert.equal((await list(multi,A,{search:a.ref})).rows[0].ref,a.ref);
  assert.equal((await detail(multi,B,b.ref)).order.storeId,B);
  pass('Both owners and multi-store switching isolate line snapshots and variation identity');
  const stock=await call(owner,{operation:'inventory',action:'read',id:'simple-01',storeId:A});
  assert(stock.movements.some(m=>m.orderRef===a.ref));
  function privacy(data){
    const json=JSON.stringify(data);
    for(const marker of [id,'parentOrderId','subOrderId','actorUid','payloadHash','address','userId',
      'totalAmount','unitPrice','paymentStatus','shippingCost','couponCode','Demo Recipient','0500000000','Demo street']){
      assert(!json.includes(marker),'Unnecessary owner field '+marker);
    }
  }
  privacy([a,b,ownInfo,otherInfo,stock]);
  pass('No raw linkage, sibling data, payment, totals, contact or internal fields in owner projections');
  const accept=action(a,'accepted');
  await denied('Anonymous list',list(null,A),'UNAUTHENTICATED');
  await denied('Customer list',list(shopper,A));
  await denied('Customer mutation',call(shopper,accept));
  await denied('Revoked owner',list(revoked,A));
  await denied('Platform scope by owner',list(owner,null));
  await denied('Other store list',list(owner,B));
  await denied('Forged scope',detail(owner,B,b.ref));
  await denied('Forged reference',detail(owner,A,'x'.repeat(43)));
  await denied('Raw parent reference',detail(owner,A,id));
  await denied('Sibling reference by multi-owner',detail(multi,A,b.ref));
  await denied('Cross-store cursor',list(multi,B,{after:a.ref}));
  await denied('Sibling write',call(other,accept));
  await denied('Forged split identifier',call(owner,{...accept,subOrderId:child(B).id}),'INVALID_ARGUMENT');
  await denied('Parent injection',call(owner,{...accept,parentOrderId:id}),'INVALID_ARGUMENT');
  await denied('Payment injection',call(admin,{...accept,ref:id,paymentStatus:'paid'}),'INVALID_ARGUMENT');
  await denied('Amount injection',call(owner,{...accept,totalAmount:0}),'INVALID_ARGUMENT');
  await denied('Unsupported cancellation',call(owner,action(a,'cancelled')),'INVALID_ARGUMENT');
  await denied('Unknown filter',list(owner,A,{status:'waiting'}),'INVALID_ARGUMENT');
  await denied('Unbounded page',list(admin,null,{limit:1000}),'INVALID_ARGUMENT');
  await denied('Skipped stage',call(owner,action(a,'readyForDelivery')),'FAILED_PRECONDITION');
  await denied('Owner shipment',call(owner,action(a,'shipped')));
  await denied('Owner delivery',call(owner,action(a,'delivered')));
  await assign(admin,'revoke','owner-a',A);
  try {
    await denied('Membership removed after opening details',call(owner,accept));
    await denied('Revoked history',own());
  } finally {await assign(admin,'grant','owner-a',A);}
  const history=child(A).collection('StatusHistory');
  assert.equal((await history.get()).size,0);
  const original=(await copy.get()).data();
  await copy.update({status:'shipped'});
  try {
    await denied('Inconsistent mirror blocks all writes',call(owner,accept),'FAILED_PRECONDITION');
    assert.equal((await child(A).get()).get('fulfillmentStage'),undefined);
    assert.equal((await history.get()).size,0);
  } finally {await copy.set(original);}
  const duplicate=await Promise.all([call(owner,accept),call(owner,accept)]);
  assert.deepEqual(duplicate.map(v=>v.replayed).sort(),[false,true]);
  assert.equal((await history.get()).size,1);
  privacy(duplicate);
  pass('Concurrent duplicate produced one receipt and one transition');
  await denied('Request reused with new payload',call(owner,{...accept,next:'preparing'}),'ALREADY_EXISTS');
  await denied('Stale revision',call(owner,action(a,'accepted')),'ABORTED');
  await assign(admin,'revoke','owner-a',A);
  try {await denied('Revoked replay',call(owner,accept));}
  finally {await assign(admin,'grant','owner-a',A);}
  const update=async(token,store,ref,next)=>call(token,action((await detail(token,store,ref)).order,next));
  const snapshot=async status=>{
    const data=(await parent.get()).data();
    const mirror=(await copy.get()).data();
    assert.deepEqual(data,mirror);
    assert.equal(data.status,status);
    assert.deepEqual({...data,status:expected.status,updatedAt:expected.updatedAt},expected);
    const children=await Promise.all(splits.map(async d=>{
      const current=(await d.ref.get()).data();
      const {status,fulfillmentStage,updatedAt,...unchanged}=current;
      assert.deepEqual({...unchanged,status:d.get('status'),updatedAt:d.get('updatedAt')},d.data());
      return {id:d.id,storeId:current.storeId,status,stage:fulfillmentStage||null,total:current.totalAmount};
    }));
    evidence.steps.push({id,status,mirror:mirror.status,payment:data.paymentStatus,children});
  };
  await snapshot('processing');
  await Promise.all([update(owner,A,a.ref,'preparing'),update(other,B,b.ref,'accepted')]);
  await Promise.all([update(owner,A,a.ref,'readyForDelivery'),update(other,B,b.ref,'preparing')]);
  await snapshot('processing');
  await update(other,B,b.ref,'readyForDelivery');
  privacy(await own());
  assert.equal((await own()).order.history.length,3);
  await Promise.all([update(admin,A,id,'shipped'),update(admin,B,id,'shipped')]);
  await snapshot('shipped');
  pass('Concurrent store progress and simultaneous shipping preserved both updates and parent');
  await update(admin,A,id,'delivered');
  await snapshot('shipped');
  await update(admin,B,id,'delivered');
  await snapshot('delivered');
  await denied('Terminal state',update(admin,B,id,'shipped'),'FAILED_PRECONDITION');
  assert.equal((await history.get()).size,5);
  const replay=await call(owner,accept);
  assert.deepEqual(replay,{stage:'accepted',replayed:true});
  const seen=(await own()).order;
  assert.equal(seen.stage,'delivered');
  assert.equal(seen.history.length,5);
  privacy(seen);
  pass('Conservative aggregation, synced customer copy, terminal status and stable replay');
  assert.equal((await purchase(shopper,requestId)).parentOrderId,id);
  assert.deepEqual((await receipt.get()).data(),requestBefore);
  assert.deepEqual(await inventory(),after);
  assert.equal((await parent.get()).get('status'),'delivered');
  assert.equal((await copy.get()).get('paymentStatus'),'pending');
  evidence.inventory={before,after,final:await inventory()};
  pass('COD pending, totals, checkout replay, original deductions and movement timestamps unchanged');
  const audit=history.doc(accept.requestId);
  for(const [label,token] of Object.entries({owner,shopper,admin,anonymous:null})){
    for(const ref of [child(A),parent,copy,audit]){
      assert.equal(await direct(token,ref.path,true),403);
    }
    assert.equal(await direct(token,audit.path),403);
    pass(label+' direct SDK rules deny writes to orders, copies and history and deny audit reads');
  }
  assert.equal(await direct(owner,child(A).path),403);
  assert.equal(await direct(shopper,copy.path),200);
  assert.equal(await direct(shopper,child(A).path),200);
  pass('Personal customer access retained without granting owners direct reads');
  for(let i=0;i<9;i++) await purchase(shopper,randomUUID(),false);
  const webOrder=await purchase(shopper,randomUUID());
  evidence.browserParent=webOrder.parentOrderId;
  const page=await list(owner,A);
  const tail=await list(owner,A,{after:page.after});
  assert(page.after && tail.rows.length>=1);
  assert.equal(new Set([...page.rows,...tail.rows].map(r=>r.ref)).size,page.rows.length+tail.rows.length);
  assert.equal((await list(owner,A,{status:'delivered',search:a.ref})).rows.length,1);
  assert.equal((await list(owner,A,{status:'processing',search:a.ref})).rows.length,0);
  pass('Cursor pagination and exact reference/status intersection on genuine orders');
}
fs.mkdirSync(folder,{recursive:true});
run().catch(e=>{console.error(e);process.exitCode=1;evidence.failure=e.message;}).finally(async()=>{
  const file = process.argv.includes('--browser-fixtures') ? 'browser-fixtures' : 'transactions';
  fs.writeFileSync(folder+'/'+file+'.json',JSON.stringify(evidence,null,2)+'\n');
  await app.delete();
});
