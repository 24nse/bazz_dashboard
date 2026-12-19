'use strict';

// Uses the existing real Chrome/CDP harness and the isolated order suite.
module.exports = async function({assert,fs,path,evidence,actors,log,cmd,evaluate,until,capture,
  pass,resize,navigate,signIn,logout,signedOut,wait,confirmNext}) {
  const {browserParent:id}=JSON.parse(fs.readFileSync(path.join(evidence,'browser-fixtures.json')));
  const parent=actors.db.doc('Orders/'+id);
  const children=(await parent.collection('SubOrders').get()).docs;
  const split=store=>children.find(d=>d.get('storeId')===store).ref;
  const click=selector=>evaluate(selector=>{
    const el=document.querySelector(selector);
    if(!el || el.disabled) throw Error('Missing or disabled '+selector);
    el.click();
  },selector);
  const select=(selector,value)=>evaluate((selector,value)=>{
    const el=document.querySelector(selector);
    el.value=value;
    if(el.value!==value)throw Error('Missing option '+value);
    el.dispatchEvent(new Event('change',{bubbles:true}));
  },selector,value);
  const rows=()=>document.querySelectorAll('#orders-table tbody tr').length===10;
  const one=()=>document.querySelectorAll('#orders-table tbody tr').length===1;
  const summary=()=>document.querySelector('#order-summary');
  const search=async value=>{
    await evaluate(()=>document.querySelector('#order-search').select());
    await cmd('Input.insertText',{text:value});
    await click('#order-find');
    await until(one);
  };
  const checkWidth=async (width,view)=>{
    await resize(width);await wait(300);
    const metrics=await evaluate(()=>{
      const el=document.querySelector('#orders-page');
      return {width:window.innerWidth,rtl:getComputedStyle(el).direction,
        viewport:el.clientWidth,content:el.scrollWidth,document:document.documentElement.scrollWidth};
    });
    log.widths.push({view,...metrics});
    assert.equal(metrics.width,width);
    assert.equal(metrics.rtl,'rtl');
    assert(metrics.document<=width+1 && metrics.content<=metrics.viewport+1,JSON.stringify(metrics));
    await capture(view+'-'+width);
  };
  await navigate('orders');
  await until(signedOut);await signIn('admin');await until(rows);
  assert.equal(await evaluate(()=>document.querySelector('#orders-table tbody td').innerText),id);
  await checkWidth(1440,'admin-list');
  await click('#order-next');await until(one);
  assert.notEqual(await evaluate(()=>document.querySelector('#orders-table tbody td').innerText),id);
  await click('#order-prev');await until(rows);
  await select('#order-status','delivered');await until(()=>document.querySelector('#orders-empty'));
  await select('#order-status','processing');await until(rows);
  await search(id);
  await click('#orders-table tbody a');await until(summary);
  await until(()=>document.querySelectorAll('[data-order-store]').length===2);
  assert(await evaluate(()=>document.querySelector('main').innerText.includes('Demo Recipient')));
  await checkWidth(1024,'admin-details');
  pass('Admin pagination, empty status filter, exact search and both splits');
  await cmd('Page.reload',{ignoreCache:true});await until(summary);
  await evaluate(()=>history.back());await until(rows);
  await evaluate(()=>history.forward());await until(summary);
  await click('aside a[href*="orders"]');await until(rows);
  await select('#order-store','store_02');await until(one);
  assert.equal(await evaluate(()=>document.querySelector('#order-store').value),'store_02');
  pass('Refresh, history navigation, platform store filter and protected links');
  await logout();
  await navigate('orders?store=store_01');await signIn('owner-a');await until(rows);
  const ref=await evaluate(()=>document.querySelector('#orders-table tbody td').innerText);
  assert(!ref.includes(id));
  await search(ref);await click('#orders-table tbody a');await until(summary);
  assert(await evaluate(()=>{
    const text=document.querySelector('main').innerText;
    return text.includes('قميص أبيض') && !/فستان سهرة|Demo Recipient|0500000000|الدفع|الإجمالي/.test(text);
  }));
  await checkWidth(900,'owner-details');
  await checkWidth(1024,'owner-details');
  await checkWidth(1440,'owner-details');
  pass('Scoped owner detail, private fields absent, three RTL widths');
  const before=log.operations.filter(x=>x.operation==='orders.transition').length;
  confirmNext(true);
  await evaluate(()=>{const button=document.querySelector('[data-next="accepted"]');button.click();button.click();});
  await until(()=>document.querySelector('[data-next="preparing"]'));
  assert.equal(log.operations.filter(x=>x.operation==='orders.transition').length,before+1);
  assert.equal((await split('store_01').get()).get('fulfillmentStage'),'accepted');
  assert.equal((await split('store_01').collection('StatusHistory').get()).size,1);
  await cmd('Page.reload',{ignoreCache:true});await until(()=>document.querySelector('[data-stage="accepted"]'));
  await capture('owner-accepted');
  pass('Double activation made one real write, persisted through direct refresh');
  const token=await actors.login('owner-a');
  const active=(await actors.call(token,{operation:'orders.detail',storeId:'store_01',ref})).order;
  await actors.call(token,{operation:'orders.transition',storeId:'store_01',ref,
    revision:active.revision,next:'preparing',requestId:require('node:crypto').randomUUID()});
  confirmNext(true);await click('[data-next="preparing"]');
  await until(()=>document.querySelector('#order-feedback[role=alert]') && document.querySelector('[data-stage="preparing"]'));
  await capture('stale-refresh');
  confirmNext(true);await click('[data-next="readyForDelivery"]');
  await until(()=>document.querySelector('[data-stage="readyForDelivery"]'));
  assert(!await evaluate(()=>document.querySelector('[data-next]')!==null));
  assert.equal((await parent.get()).get('status'),'processing');
  pass('Stale editor refreshed, permitted preparation ended with no vendor shipment action');
  await navigate('products?store=store_01&inventory=simple-01');
  await until(()=>document.querySelector('#inventory-history')?.innerText.includes('بيع للعميل'));
  const trace=await evaluate(()=>document.querySelector('#inventory-history').innerText);
  await verifySaleReference(actors,trace,'simple-01',id,split('store_01').id);
  assert(trace.includes(ref));
  await capture('sale-reference');
  pass('Sale history shows the exact matching vendor reference without the parent or raw split ID');
  await logout();
  await navigate('orders?store=store_02&id='+encodeURIComponent(ref));await signIn('owner-b');
  await until(()=>document.querySelector('#order-error'));
  assert(!await evaluate(()=>document.querySelector('main').innerText.includes('قميص أبيض')));
  await capture('foreign-reference-denied');
  await navigate('orders?store=store_02');await until(one);
  await click('#orders-table tbody a');await until(summary);
  assert(await evaluate(()=>document.querySelector('main').innerText.includes('فستان سهرة')));
  for(const next of ['accepted','preparing','readyForDelivery']){
    confirmNext(true);await click('[data-next="'+next+'"]');
    await until(()=>document.querySelector('#order-feedback[role=status]') && !document.querySelector('#order-loading') &&
      !document.querySelector('button[data-next]:disabled'));
    assert.equal((await split('store_02').get()).get('fulfillmentStage'),next);
  }
  await logout();
  pass('Wrong-store direct link denied and second owner independently prepared the selected split');
  await navigate('orders?store=store_01');await signIn('multi');await until(rows);
  // Delay one genuine response to verify that a store switch discards it.
  await evaluate(()=>{
    const request=window.dashboardRequest;
    window.dashboardRequest=async json=>{
      if(JSON.parse(json).operation!=='orders.list')return request(json);
      window.dashboardRequest=request;
      const reply=await request(json);
      return new Promise(resolve=>{window.releaseOrder=()=>resolve(reply);});
    };
    document.querySelector('#order-refresh').click();
  });
  await until(()=>typeof window.releaseOrder==='function' && document.querySelector('#orders-loading'));
  await capture('orders-loading');
  await select('#order-store','store_02');await until(one);
  await evaluate(()=>window.releaseOrder());await wait(400);
  assert(await evaluate(one));
  assert.equal(await evaluate(()=>document.querySelector('#order-store').value),'store_02');
  await logout();
  pass('Loading state and delayed first-store response isolated on switch');
  await navigate('orders?id='+id);await signIn('admin');await until(summary);
  for(const next of ['shipped','delivered']){
    for(const store of ['store_01','store_02']){
      const selector='[data-order-store="'+store+'"] [data-next="'+next+'"]';
      confirmNext(true);await click(selector);
      await until(()=>document.querySelector('#order-feedback[role=status]') &&
        document.querySelector('#order-summary') && !document.querySelector('button[data-next]:disabled'));
      assert.equal((await split(store).get()).get('status'),next);
    }
    assert.equal((await parent.get()).get('status'),next);
    assert.equal((await actors.db.doc('Users/customer/Orders/'+id).get()).get('status'),next);
  }
  assert.equal((await parent.get()).get('paymentStatus'),'pending');
  await capture('admin-delivered');
  pass('Admin-only shipment and delivery updated both real splits, parent and pending COD copy');
  await logout();
  await navigate('orders');await signIn('customer');await until(()=>document.querySelector('#access-denied'));
  assert(!await evaluate(()=>!!document.querySelector('#orders-table,#order-summary')));
  pass('Customer denied management route');
};

// Shared with the earlier movement regression. Match the authoritative split
// through its stored movement and verify the actual browser-visible value.
async function verifySaleReference(actors,trace,productId,parentId,splitId) {
  const assert=require('node:assert/strict');
  const ledger=actors.db.doc('Products/'+productId).collection('InventoryMovements');
  const sales=await ledger.where('subOrderId','==',splitId).get();
  assert.equal(sales.size,1);
  assert.equal(sales.docs[0].get('parentOrderId'),parentId);
  const token=await actors.login('owner-a');
  const history=await actors.call(token,{operation:'inventory',action:'read',storeId:'store_01',id:productId});
  const sale=history.movements.find(m=>m.id===sales.docs[0].id);
  assert(sale.orderRef && trace.includes(sale.orderRef));
  assert(!trace.includes(parentId) && !trace.includes(splitId));
  const {order}=await actors.call(token,{operation:'orders.detail',storeId:'store_01',ref:sale.orderRef});
  const split=await actors.db.doc('Orders/'+parentId+'/SubOrders/'+splitId).get();
  assert.equal(order.revision,split.updateTime.valueOf());
  assert(order.items.some(i=>i.productId===productId && i.variationId===sale.variationId));
}
module.exports.verifySaleReference=verifySaleReference;
