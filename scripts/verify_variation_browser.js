// Actual compiled Jaspr UI, Firebase Auth, Firestore and Storage.
'use strict';
const sharp = require('sharp');
const {randomUUID} = require('node:crypto');

module.exports=async function verify({assert,fs,path,evidence,actors,log,cmd,evaluate,until,capture,pass,resize,
  navigate,signIn,logout,signedOut,wait,confirmNext,alignment}) {
  const media=path.resolve('build/phase_13/media');
  fs.mkdirSync(media,{recursive:true});
  await sharp({create:{width:40,height:24,channels:3,background:'#534887'}}).png().toFile(path.join(media,'main.png'));
  await sharp({create:{width:40,height:24,channels:3,background:'#556987'}}).webp().toFile(path.join(media,'variant.webp'));
  await cmd('DOM.enable');
  const attach=async(selector,file)=>{
    const {root}=await cmd('DOM.getDocument');
    const {nodeId}=await cmd('DOM.querySelector',{nodeId:root.nodeId,selector});
    assert(nodeId,selector);await cmd('DOM.setFileInputFiles',{nodeId,files:[path.join(media,file)]});
  };
  const click=selector=>evaluate(sel=>{
    const el=document.querySelector(sel);if(!el || el.disabled)throw Error('Unavailable '+sel);el.click();
  },selector);
  const field=async(id,value)=>{
    await evaluate(id=>document.getElementById(id).select(),id);
    await cmd('Input.insertText',{text:value});
  };
  const select=(id,value)=>evaluate((id,value)=>{
    const el=document.getElementById(id);el.value=value;
    if(el.value!==value)throw Error('Unavailable selection '+value);
    el.dispatchEvent(new Event('change',{bubbles:true}));
  },id,value);
  const ready=()=>document.querySelector('#product-save') && !document.querySelector('#product-save').disabled;
  const rows=()=>evaluate(()=>[...document.querySelectorAll('[data-variation-id]')].map(row=>row.dataset.variationId));
  const productId=()=>evaluate(()=>[...document.querySelectorAll('#product-editor p')].map(p=>p.innerText)
    .find(text=>/^[0-9a-f-]{36}$/.test(text)));
  const error=()=>until(()=>document.querySelector('#product-feedback')?.getAttribute('role')==='alert');
  const saved=()=>until(()=>document.querySelector('#product-feedback')?.getAttribute('role')==='status');

  await navigate('products?store=store_01');await until(signedOut);await signIn('owner-a');
  await until(()=>document.querySelector('tbody')?.innerText.includes('قميص أبيض'));
  await click('header a[href*="add-product"]');await until(ready);
  let abandoned;
  if (!alignment) {
    abandoned=await productId();
    await select('variation-type','variable');await click('#variation-add-attribute');
    await field('variation-name-0','Color');await field('variation-options-0','Black, Black');
    await click('#variation-generate');await error();
    assert.equal((await rows()).length,0);
    confirmNext(true);await cmd('Page.reload',{ignoreCache:true});
    await until(()=>document.querySelector('#variation-type')?.value==='simple' && !document.querySelector('#variation-editor'));
    assert(!(await actors.db.doc('Products/'+abandoned).get()).exists);
    assert(!log.operations.some(x=>x.operation==='saveProduct'));
    pass('Duplicate option rejected; refresh discarded unpublished attributes without any write');

  }
  await until(ready);const id=await productId();assert(id && id!==abandoned);
  await select('variation-type','variable');
  for(const [index,name,values] of [[0,'Color','Black, White'],[1,'Size','M, L']]){
    await click('#variation-add-attribute');
    await field('variation-name-'+index,name);await field('variation-options-'+index,values);
  }
  await click('#variation-generate');await until(()=>document.querySelectorAll('[data-variation-id]').length===4);
  const generated=await rows();assert.equal(new Set(generated).size,4);
  await click('#variation-generate');assert.deepEqual(await rows(),generated);
  await click('#variation-offered-3');
  for(const [i,sku,price,sale,stock] of [[0,'BLACK-M','32','27.50','8'],[1,'BLACK-L','31','0','3'],[2,'WHITE-M','40','0','0']]){
    for(const [name,value] of [['sku',sku],['price',price],['sale',sale],['stock',stock]])
      await field('variation-'+name+'-'+i,value);
  }
  await field('input-title','منتج متغير من لوحة الإدارة');await field('input-sku','VARIABLE-WEB');
  await select('input-category-id','men_shirts');await select('input-brand-id','nabdh');
  await attach('#product-thumbnail','main.png');await attach('#variation-image-0','variant.webp');
  await field('variation-sale-0','60');await click('#product-save');await error();
  assert(!(await actors.db.doc('Products/'+id).get()).exists);
  await field('variation-sale-0','27.50');
  await evaluate(()=>document.querySelector('#variation-editor').scrollIntoView({block:'start'}));
  await capture('variation-draft');
  await click('#product-save');await saved();await until(ready);
  const productRef=actors.db.doc('Products/'+id);
  const created=(await productRef.get()).data();
  assert.equal(created.productType,'variable');assert.equal(created.productVariations.length,3);
  assert.deepEqual(created.productVariations.map(row=>row.id),generated.slice(0,3));
  assert.deepEqual(created.productVariations.map(row=>row.stock),[8,3,0]);
  assert.deepEqual(created.productVariations.map(row=>row.price),[32,31,40]);
  assert.equal(created.productVariations[0].salePrice,27.5);
  assert.equal((await productRef.collection('InventoryMovements').get()).size,3);
  if (alignment) assert.deepEqual([created.stock,created.price,created.salePrice],[11,32,27.50]);
  assert.equal((await fetch(created.productVariations[0].image)).status,200);
  await capture('variable-published');
  pass('Generated a sparse product, rejected invalid price, uploaded images and committed opening movements');

  await field('variation-price-0','35.25');await field('variation-sale-0','29.5');
  await click('#product-save');await saved();await until(ready);
  const edited=(await productRef.get()).data();
  assert.equal(edited.productVariations[0].price,35.25);
  assert.equal(edited.productVariations[0].salePrice,29.5);
  assert.deepEqual(edited.productVariations.map(row=>row.id),generated.slice(0,3));
  assert.deepEqual(edited.productVariations.map(row=>row.stock),[8,3,0]);
  assert.equal(edited.productVariations[0].image,created.productVariations[0].image);
  if (alignment) assert.deepEqual([edited.stock,edited.price,edited.salePrice],[11,35.25,29.5]);
  pass('Price edit retained variation IDs, image and current quantities');

  await click('#product-editor a[href*="products"]');
  await until(()=>document.querySelector('tbody')?.innerText.includes('منتج متغير من لوحة الإدارة'));
  await click('[data-inventory="'+id+'"]');await until(()=>!!document.querySelector('#inventory-total'));
  await select('inventory-variant',generated[0]);await field('inventory-quantity','2');await field('inventory-reason','استلام شحنة جديدة');
  confirmNext(true);await click('#inventory-adjust');
  await until(()=>document.querySelector('#inventory-feedback')?.innerText.includes('10') &&
    document.querySelector('#inventory-total')?.innerText.includes('13'));
  assert.equal((await productRef.collection('InventoryMovements').get()).size,4);
  assert(await evaluate(()=>document.querySelector('#inventory-history').innerText.includes('BLACK-M') &&
    document.querySelector('#inventory-history').innerText.includes('BLACK-L')));
  pass('Trusted Stock In returned quantity 10 and displayed opening and manual history with total 13');

  if (alignment) {
    assert.equal((await productRef.get()).get('stock'),13);
    await select('inventory-type','stock-out');await field('inventory-quantity','1');
    await field('inventory-reason','تصحيح الكمية المتاحة');
    confirmNext(true);await click('#inventory-adjust');
    await until(()=>document.querySelector('#inventory-total')?.innerText.includes('12'));
    assert.equal((await productRef.get()).get('stock'),12);
    const {projectId}=actors;
    await actors.db.doc('AppSettings/global').set({currency:'SAR',defaultTaxRate:0,standardShippingFee:0,freeShippingThreshold:0});
    const addressId='phase13-1-chrome';
    await actors.db.doc('Users/customer/Addresses/'+addressId).set({
      name:'Isolated customer',phone:'0500000000',street:'Isolated street',postalCode:'12345',
      city:'Isolated city',state:'Isolated state',country:'SA',
    });
    const token=await actors.login('customer');
    const response=await fetch('http://127.0.0.1:5001/'+projectId+'/me-central1/placeOrder',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({data:{requestId:randomUUID(),addressId,couponCode:'',items:[{
        productId:id,storeId:'store_01',quantity:9,variationId:generated[0],
        selectedAttributes:created.productVariations[0].attributeValues,expectedUnitPrice:29.5,
      }]}}),
    });
    const order=await response.json();assert.equal(response.status,200,JSON.stringify(order.error));
    assert.equal(order.result.subtotalAmount,265.5);
    const afterSale=(await productRef.get()).data();
    assert.deepEqual([afterSale.stock,afterSale.price,afterSale.salePrice],[3,31,0]);
    await cmd('Page.reload',{ignoreCache:true});
    await until(()=>document.querySelector('#inventory-history')?.innerText.includes('بيع للعميل') &&
      document.querySelector('#inventory-total')?.innerText.includes('3'));
    const trace=await evaluate(()=>document.querySelector('#inventory-history').innerText);
    await require('./verify_orders_browser').verifySaleReference(
      actors, trace, id, order.result.parentOrderId, order.result.subOrderIds[0],
    );
    await capture('customer-sale-movement');
    pass('Stock Out and actual customer sale updated stock; inventory refresh shows the split order and revised projection');
  }

  for(const width of [900,1024,1440]){
    await resize(width);await wait(200);
    const metric=await evaluate(()=>{
      const header=document.querySelector('header'), main=document.querySelector('main');
      return {width:innerWidth,rtl:getComputedStyle(document.body).direction==='rtl',
        headerOverflow:header.scrollWidth-header.clientWidth, overflow:main.scrollWidth-main.clientWidth};
    });
    log.widths.push(metric);
    assert(metric.rtl && metric.headerOverflow<=1 && metric.overflow<=1,JSON.stringify(metric));
    await capture('inventory-'+width);
  }
  pass('Inventory and product shell fitted 900, 1024 and 1440 px in RTL');

  if (!alignment) {
    await navigate('add-product?id='+id+'&store=store_01');await until(ready);
    const owner=await actors.login('owner-a');
    await actors.call(owner,{operation:'inventory',action:'adjust',storeId:'store_01',id,
      variationId:generated[0],requestId:randomUUID(),type:'correction-in',quantity:1,reason:'Concurrent stock correction'});
    await field('variation-price-0','37');await click('#product-save');await error();
    assert(await evaluate(()=>document.querySelector('#product-feedback').innerText.includes('تغير المنتج')));
    assert.equal((await productRef.get()).data().productVariations[0].price,35.25);
    await capture('stale-editor');
    confirmNext(true);await cmd('Page.reload',{ignoreCache:true});await until(ready);
    assert.equal(await evaluate(()=>document.querySelector('#variation-stock-0').value),'11');
    pass('Inventory change invalidated a stale price revision and refresh loaded the current quantity');

  }
  const final=(await productRef.get()).data();
  const movements=(await productRef.collection('InventoryMovements').get()).docs.map(d=>({id:d.id,...d.data()}));
  await logout();await navigate('products?store=store_02&inventory='+id);await signIn('owner-b');
  await until(()=>!!document.querySelector('#inventory-load-error'));
  assert(!await evaluate(()=>!!document.querySelector('#inventory-history')));
  pass('Cross-store direct history route failed closed');
  if (!alignment) {
    await logout();await navigate('products?store=store_01');await signIn('multi');
    await until(()=>document.querySelector('#store-filter')?.value==='store_01');
    await click('header a[href*="add-product"]');await until(ready);
    await select('variation-type','variable');await click('#variation-add-attribute');await field('variation-name-0','Temporary');
    confirmNext(true);await click('#product-editor a[href*="products"]');
    await until(()=>!!document.querySelector('#store-filter'));await select('store-filter','store_02');
    await until(()=>document.querySelector('#store-filter')?.value==='store_02');
    await click('header a[href*="add-product"]');await until(ready);
    assert.deepEqual(await evaluate(()=>[document.querySelector('#variation-type').value,
      document.querySelector('#input-store-id').value,document.querySelectorAll('[data-variation-id]').length]),['simple','store_02',0]);
    pass('Switching the store discarded the previous variation draft');

  }
  const refs=[final.thumbnail,final.productVariations[0].image];
  const objects=[];
  for(const url of refs){
    const resp=await fetch(url);assert.equal(resp.status,200);
    const bytes=Buffer.from(await resp.arrayBuffer());
    objects.push({path:decodeURIComponent(new URL(url).pathname.split('/o/').at(-1)),
      contentType:resp.headers.get('content-type'),size:bytes.length,
      sha256:require('node:crypto').createHash('sha256').update(bytes).digest('hex')});
  }
  fs.writeFileSync(path.join(evidence,'documents.json'),JSON.stringify({
    productPath:productRef.path, final, created, movements, objects,
  },null,2)+'\n');
};
