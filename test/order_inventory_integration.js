// Uses the exact customer placeOrder build staged by dashboard_emulators.js --with-orders.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {app,db,login,call,projectId}=require('./emulator_support');
const report={projectId,handler:'Trusted customer placeOrder',checks:[],conservation:[]};
const pass=name=>{report.checks.push(name);console.log('PASS',name);};

async function order(token,data) {
  const response=await fetch('http://127.0.0.1:5001/'+projectId+'/me-central1/placeOrder',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({data}),
  });
  const body=await response.json();
  if(body.error)throw Object.assign(Error(body.error.message),{status:body.error.status});
  assert.equal(response.status,200);
  return body.result;
}
const refused=(promise,code)=>assert.rejects(promise,error=>error.status===code);

async function main() {
  const evidence=JSON.parse(fs.readFileSync('phase_13_evidence/documents.json','utf8'));
  const ref=db.doc(evidence.productPath);
  assert((await ref.get()).exists,'Chrome must publish the product before this test');
  const id=ref.id;
  const storeId='store_01';
  const shopper=await login('customer');
  const owner=await login('owner-a');
  await db.doc('AppSettings/global').set({currency:'SAR',defaultTaxRate:0,standardShippingFee:0,freeShippingThreshold:0});
  await db.doc('Users/customer/Addresses/phase13-address').set({
    name:'Isolated customer',phone:'0500000000',street:'Isolated street',postalCode:'12345',
    city:'Isolated city',state:'Isolated state',country:'SA',
  });
  const raw=async()=>(await ref.get()).data();
  const rowFor=(product,sku)=>product.productVariations.find(row=>row.sku===sku);
  const row=async sku=>rowFor(await raw(),sku);
  const initial=await raw();
  assert.deepEqual(initial.productVariations.map(v=>v.id),evidence.final.productVariations.map(v=>v.id));
  const target=await row('BLACK-M');
  const other=await row('BLACK-L');
  const initialTotal=initial.productVariations.reduce((s,r)=>s+r.stock,0);
  const mov=async(extra={})=>call(owner,{
    operation:'inventory',action:'adjust',id,storeId,variationId:target.id,
    requestId:randomUUID(),type:'stock-in',quantity:5,reason:'Isolated physical count correction',...extra,
  });
  const item=(v,quantity=1)=>({
    productId:id,storeId,variationId:v.id,quantity,selectedAttributes:v.attributeValues,
    expectedUnitPrice:v.salePrice>0?v.salePrice:v.price,
  });
  const orderData=(items=[item(target)],requestId=randomUUID())=>({
    requestId,addressId:'phase13-address',couponCode:'',items,
  });
  const summary=async()=>call(owner,{operation:'inventory',action:'read',id,storeId});
  const stock=async()=> (await row('BLACK-M')).stock;
  const ledger=()=>ref.collection('InventoryMovements').get();
  const parentCount=async()=> (await db.collection('Orders').where('orderType','==','parent').get()).size;

  let start=await stock();
  const purchase=orderData([item(target,2)]);
  const [result,received]=await Promise.all([order(shopper,purchase),mov()]);
  assert.equal(await stock(),start-2+5);
  assert.equal(result.paymentMethod,'COD');assert.equal(result.paymentStatus,'pending');
  assert.equal(result.subtotalAmount,item(target).expectedUnitPrice*2);
  assert.equal((await db.doc('Orders/'+result.parentOrderId+'/SubOrders/'+result.subOrderIds[0]).get()).get('storeId'),storeId);
  report.conservation.push({scenario:'purchase + stock in',before:start,ordered:2,manual:5,after:await stock()});
  pass('Real COD purchase and Stock In both committed against the browser-created variation');

  start=await stock();
  await Promise.all([order(shopper,orderData()),mov({type:'stock-out',quantity:3})]);
  assert.equal(await stock(),start-1-3);
  report.conservation.push({scenario:'purchase + stock out',before:start,ordered:1,manual:-3,after:await stock()});
  pass('Concurrent Stock Out used the latest quantity after an actual purchase');

  start=await stock();
  await Promise.all([mov({quantity:2}),mov({type:'correction-out',quantity:1})]);
  assert.equal(await stock(),start+1);
  report.conservation.push({scenario:'two concurrent adjustments',before:start,manual:1,after:await stock()});
  pass('Two concurrent manual adjustments conserved inventory');

  start=await stock();
  const requestId=randomUUID();
  const movementCount=(await ledger()).size;
  const duplicate=await Promise.all([mov({requestId,quantity:2}),mov({requestId,quantity:2})]);
  assert.equal(await stock(),start+2);
  assert.deepEqual(duplicate.map(r=>r.replayed).sort(),[false,true]);
  assert.equal((await ledger()).size,movementCount+1);
  report.conservation.push({scenario:'duplicate adjustment',before:start,manual:2,after:await stock()});
  pass('Concurrent identical adjustments and replay produced one movement and one delta');

  const afterReplay=await stock();
  const countBefore=(await ledger()).size;
  await refused(mov({type:'stock-out',quantity:999}), 'FAILED_PRECONDITION');
  assert.equal(await stock(),afterReplay);assert.equal((await ledger()).size,countBefore);
  pass('Insufficient manual stock rolled back the entire movement');

  const parents=await parentCount();
  const otherBefore=(await row('BLACK-L')).stock;
  await refused(order(shopper,orderData([item(target),item(other,99)])), 'FAILED_PRECONDITION');
  const unavailable=await row('WHITE-M');
  await refused(order(shopper,orderData([item(unavailable)])), 'FAILED_PRECONDITION');
  await refused(order(shopper,orderData([{...item(target),variationId:'',selectedAttributes:{},expectedUnitPrice:0.01}])),
    'FAILED_PRECONDITION');
  assert.equal(await stock(),afterReplay);
  assert.equal((await row('BLACK-L')).stock,otherBefore);
  assert.equal(await parentCount(),parents);
  pass('Failed checkout, zero-stock combination and missing variation created no order or stock change');

  const both=await Promise.allSettled([order(shopper,orderData([item(other,2)])),
    order(shopper,orderData([item(other,2)]))]);
  assert.equal(both.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(both.find(r=>r.status==='rejected').reason.status,'FAILED_PRECONDITION');
  assert.equal((await row('BLACK-L')).stock,otherBefore-2);
  report.conservation.push({scenario:'two competing purchases',before:otherBefore,ordered:2,after:(await row('BLACK-L')).stock});
  pass('Competing purchases against the scarce variation produced one order and no negative stock');

  const beforeReplay=(await raw());
  const replay=await order(shopper,purchase);
  assert.equal(replay.parentOrderId,result.parentOrderId);
  assert.deepEqual((await raw()).productVariations,beforeReplay.productVariations);
  const logged=await mov({requestId,quantity:2});
  assert.equal(logged.replayed,true);assert.equal(logged.resulting,duplicate[0].resulting);
  assert.deepEqual((await raw()).productVariations,beforeReplay.productVariations);
  pass('PlaceOrder and movement replays returned original results without another deduction or increment');

  const revision=(await ref.get()).updateTime.valueOf();
  const stale=orderData();
  await order(shopper,stale);
  await refused(call(owner,{operation:'saveProduct',id,storeId,revision,patch:{description:'Stale editor'},media:[]}),
    'ABORTED');
  pass('Actual customer order invalidated the old product revision');

  const end=await raw();
  const total=end.productVariations.reduce((sum,r)=>sum+r.stock,0);
  const initialLedgerCount=evidence.movements.length;
  const during=(await ledger()).docs.map(doc=>doc.data()).filter(r=>r.type!=='opening').length -
    evidence.movements.filter(r=>r.type!=='opening').length;
  assert.equal((await ledger()).size,initialLedgerCount+during);
  assert.equal(total,initialTotal + 5 - 2 - 3 - 1 + 2 - 1 + 2 - 2 - 1);
  assert.equal((await summary()).total,total);
  assert.equal(end.stock,total);
  const sales=(await ledger()).docs.map(doc=>doc.data()).filter(row=>row.type==='sale');
  assert.equal(sales.reduce((delta,row)=>delta+row.delta,0),-6);
  assert.equal(sales.filter(row=>row.parentOrderId===result.parentOrderId).length,1);
  assert.deepEqual(end.productVariations.map(v=>v.id),initial.productVariations.map(v=>v.id));
  report.categoryEdges=(await db.collection('ProductCategory').where('productId','==',id).get()).docs
    .map(doc=>({path:doc.ref.path,...doc.data()}));
  assert.deepEqual(report.categoryEdges.map(edge=>edge.categoryId),[end.categoryId]);
  report.productPath=ref.path;report.before=initial.productVariations;report.after=end.productVariations;
  report.computedTotal=total;report.storedAggregate=end.stock;
  report.replayedOrder=result.parentOrderId;report.firstReceivedQuantity=received.resulting;
  pass('Variation totals conserved all deltas and recorded each successful sale in movement history');
}
main().catch(error=>{report.failure=String(error.stack);console.error(report.failure);process.exitCode=1;})
  .finally(async()=>{
    fs.mkdirSync('phase_13_evidence',{recursive:true});fs.writeFileSync('phase_13_evidence/order-inventory.json',JSON.stringify(report,null,2)+'\n');
    await app.delete();
  });
