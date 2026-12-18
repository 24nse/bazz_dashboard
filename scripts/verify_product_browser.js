// Focused Chrome tests on the built Jaspr client and actual emulator suite.
'use strict';
const sharp = require('sharp');

module.exports = async function verify({assert, fs, path, evidence, actors, log, cmd, evaluate, until,
  capture, pass, resize, navigate, signIn, logout, signedOut, wait, confirmNext}) {
  const fixtureDir=path.resolve('build/phase12_4/media');
  fs.mkdirSync(fixtureDir,{recursive:true});
  for (const [name,format,color] of [['main.png','png','#8b54d2'],['gallery.webp','webp','#194bc5'],
    ['replacement.jpg','jpeg','#b35a18']]) {
    await sharp({create:{width:48,height:32,channels:3,background:color}}).toFormat(format)
      .toFile(path.join(fixtureDir,name));
  }
  fs.writeFileSync(path.join(fixtureDir,'invalid.png'),'invalid image data');
  await cmd('DOM.enable');
  const chooseFiles = async (selector,files) => {
    const {root}=await cmd('DOM.getDocument');
    const {nodeId}=await cmd('DOM.querySelector',{nodeId:root.nodeId,selector});
    assert(nodeId,selector);
    await cmd('DOM.setFileInputFiles',{nodeId,files:files.map(name=>path.join(fixtureDir,name))});
  };
  const click = selector => evaluate(selector=>{
    const element=document.querySelector(selector);
    if (!element || element.disabled) throw Error('Unavailable '+selector);
    element.click();
  },selector);
  const field = async (id,text) => {
    await evaluate(id=>document.getElementById(id).select(),id);
    await cmd('Input.insertText',{text});
  };
  const choose = (id,value)=>evaluate((id,value)=>{
    const element=document.getElementById(id);
    element.value=value;
    if (element.value!==value) throw Error('Missing option '+value);
    element.dispatchEvent(new Event('change',{bubbles:true}));
  },id,value);
  const ready = ()=>document.querySelector('#product-save') && !document.querySelector('#product-save').disabled;
  const currentId = () => evaluate(()=>[...document.querySelectorAll('#product-editor p')]
    .map(e=>e.innerText).find(t=>/^[a-f0-9-]{36}$/.test(t)));
  const success = () => until(()=>document.querySelector('#product-feedback')?.getAttribute('role')==='status');
  const error = () => until(()=>document.querySelector('#product-feedback')?.getAttribute('role')==='alert');

  await navigate('products?store=store_01');
  await until(signedOut);await signIn('owner-a');
  await until(()=>document.querySelector('tbody')?.innerText.includes('قميص أبيض'));
  await click('header a[href*="add-product"]');await until(ready);
  const discarded=await currentId();assert(discarded);
  await field('input-title','مسودة في الذاكرة');
  await chooseFiles('#product-thumbnail',['main.png']);
  await until(()=>!!document.querySelector('img[src^="blob:"]'));
  await capture('local-draft');
  confirmNext(false);
  await click('#product-editor a[href*="products"]');
  await until(()=>document.querySelector('#input-title')?.value==='مسودة في الذاكرة');
  confirmNext(true);
  await cmd('Page.reload',{ignoreCache:true});
  await until(()=>document.querySelector('#input-title')?.value==='' && !document.querySelector('img[src^="blob:"]'));
  assert(!(await actors.db.doc('Products/'+discarded).get()).exists);
  assert(!log.operations.some(op=>op.operation==='saveProduct'));
  assert(log.dialogs?.some(e=>e.expected && e.type==='confirm'));
  pass('Local preview, discard confirmation and refresh created no Firestore document or upload');

  await until(ready);
  const productId=await currentId();assert(productId && productId!==discarded);
  await click('#product-save');await error();
  await field('input-title','منتج من لوحة الإدارة');
  await field('input-description','نشر حقيقي من المتصفح');
  await field('input-sku','WEB-PRODUCT-12-4');
  await field('input-keywords','test, منتج');
  await field('input-price','24.5');await field('input-sale-price','19');
  await field('input-stock','9');
  await choose('input-category-id','men_shirts');await choose('input-brand-id','nabdh');

  await chooseFiles('#product-thumbnail',['invalid.png']);
  await click('#product-save');await error();
  assert(!(await actors.db.doc('Products/'+productId).get()).exists);
  assert.equal(await evaluate(()=>document.querySelector('#input-title').value),'منتج من لوحة الإدارة');
  await capture('image-rejected');
  pass('Missing fields and invalid image were rejected while preserving the form');

  await chooseFiles('#product-thumbnail',['main.png']);
  await chooseFiles('#product-gallery',['gallery.webp']);
  await evaluate(()=>{
    const send=window.sendDashboardProduct;
    window.sendDashboardProduct=(json,files,progress,done)=>
      send(json,files,progress,result=>{window.completeRealUpload=()=>done(result);});
    const button=document.querySelector('#product-save');
    button.click();button.click();
  });
  await until(()=>typeof window.completeRealUpload==='function' && document.querySelector('#product-save')?.disabled);
  await until(()=>document.querySelector('#product-upload-progress')?.getAttribute('aria-valuenow')==='100');
  await capture('upload-progress');
  assert.equal(log.operations.filter(op=>op.operation==='saveProduct' && op.id===productId).length,2);
  await evaluate(()=>window.completeRealUpload());await success();await until(ready);
  const created = (await actors.db.doc('Products/'+productId).get()).data();
  assert.equal(created.stock,9);assert.equal(created.price,24.5);assert.equal(created.salePrice,19);
  assert.equal(created.storeId,'store_01');assert.equal(created.images.length,2);
  await until(()=>[...document.querySelectorAll('#product-editor img')].filter(i=>i.src.includes(':9199')).length===2 &&
    [...document.querySelectorAll('#product-editor img')].filter(i=>i.src.includes(':9199')).every(i=>i.naturalWidth>0));
  await capture('product-published');
  pass('Owner published exactly once with two durable Storage URLs and visible upload progress');

  await click('#product-editor a[href*="products"]');
  await until(()=>document.querySelector('tbody')?.innerText.includes('منتج من لوحة الإدارة'));
  for(const width of [900,1024,1440]){
    await resize(width);await wait(220);
    const metrics = await evaluate(()=>{
      const header=document.querySelector('header'), main=document.querySelector('main');
      const action=header.querySelector('a[href*="add-product"]');
      const box=action.getBoundingClientRect();
      return {width:innerWidth,rtl:getComputedStyle(document.body).direction==='rtl',
        headerOverflow:header.scrollWidth-header.clientWidth, visible:box.left>=0&&box.right<=innerWidth,
        contentOverflow:main.scrollWidth-main.clientWidth};
    });
    log.widths.push(metrics);
    assert(metrics.rtl && metrics.headerOverflow<=1 && metrics.visible && metrics.contentOverflow<=1,JSON.stringify(metrics));
    await capture('products-'+width);
  }
  pass('Scoped Products list refreshed and stayed RTL at 900, 1024 and 1440 px');

  await evaluate(id=>[...document.querySelectorAll('tbody a')].find(a=>a.href.includes('id='+id)).click(),productId);
  await until(ready);
  assert(await evaluate(()=>document.querySelector('#input-stock').disabled));
  await field('input-title','منتج محدث من لوحة الإدارة');
  await choose('input-category-id','fashion');
  await chooseFiles('#product-thumbnail',['replacement.jpg']);
  await click('#product-save');await success();await until(ready);
  const document=(await actors.db.doc('Products/'+productId).get()).data();
  assert.equal(document.stock,9);assert.equal(document.title,'منتج محدث من لوحة الإدارة');
  assert.notEqual(document.thumbnail,created.thumbnail);
  assert(document.images.includes(created.images[1]));
  assert.equal((await fetch(created.thumbnail)).status,200);
  await capture('image-replaced');
  await evaluate(()=>document.querySelector('#product-thumbnail').scrollIntoView({block:'center'}));
  await capture('product-media');
  pass('Edited stable ID and category while replacement preserved gallery and stock');

  const installHold = () => {
    const wrap = request => async json => {
      const args=JSON.parse(json);
      if(args.operation!=='products' || !args.id) return request(json);
      window.dashboardRequest=request;
      const result=await request(json);
      return new Promise(resolve=>window.releaseProductLoad=()=>resolve(result));
    };
    Object.defineProperty(window,'dashboardRequest',{configurable:true,set(request){
      Object.defineProperty(window,'dashboardRequest',{configurable:true,writable:true,value:wrap(request)});
    }});
  };
  const {identifier}=await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'('+installHold.toString()+')()'});
  await navigate('add-product?id='+productId+'&store=store_01');
  await until(()=>typeof window.releaseProductLoad==='function' && document.body.innerText.includes('جارٍ تحميل المنتج'));
  await capture('product-loading');
  await cmd('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  await evaluate(()=>window.releaseProductLoad());await until(ready);
  pass('A delayed real product read showed a loading state before the editor mounted');

  await navigate('add-product?id=variable-02&store=store_01');
  await until(()=>document.body.innerText.includes('غير مصرح بعرض هذا المنتج'));
  assert(!await evaluate(()=>!!document.querySelector('#product-save')));
  await navigate('add-product?id=missing-product&store=store_01');
  await until(()=>document.body.innerText.includes('المنتج غير موجود'));
  assert(!await evaluate(()=>!!document.querySelector('#product-save')));
  pass('Cross-store and missing product deep links never opened an editor');

  await logout();await navigate('products?store=store_empty');await signIn('admin');
  await until(()=>document.querySelector('tbody')?.innerText.includes('لا توجد منتجات'));
  pass('Authorized empty store has an empty state');
  await logout();await navigate('products?store=store_01');await signIn('multi');
  await until(()=>document.querySelector('#store-filter')?.value==='store_01');
  await click('header a[href*="add-product"]');await until(ready);
  await field('input-title','مسودة المتجر الأول');
  confirmNext(true);
  await click('#product-editor a[href*="products"]');
  await until(()=>!!document.querySelector('#store-filter'));
  await choose('store-filter','store_02');
  await until(()=>document.querySelector('#store-filter')?.value==='store_02');
  await click('header a[href*="add-product"]');await until(ready);
  assert.deepEqual(await evaluate(()=>[document.querySelector('#input-title').value,document.querySelector('#input-store-id').value]),['','store_02']);
  pass('Switching store discarded prior product form values');

  const pendingId=await currentId();
  await field('input-title','طلب قيد الاستجابة');
  await field('input-sku','PENDING-PRODUCT-12-4');
  await field('input-price','22');await field('input-stock','5');
  await choose('input-category-id','fashion');await choose('input-brand-id','nabdh');
  await chooseFiles('#product-thumbnail',['main.png']);
  await evaluate(()=>{
    const send=window.sendDashboardProduct;
    window.sendDashboardProduct=(json,files,progress,done)=>
      send(json,files,progress,result=>{window.releaseOldProduct=()=>done(result);});
    document.querySelector('#product-save').click();
  });
  await until(()=>typeof window.releaseOldProduct==='function');
  const committed=(await actors.db.doc('Products/'+pendingId).get()).data();
  assert.equal(committed.storeId,'store_02');
  await logout();
  await signIn('owner-a');
  await until(()=>document.querySelector('#operator-email')?.innerText==='owner-a@example.test');
  await evaluate(()=>window.releaseOldProduct());
  await wait(300);
  assert(!await evaluate(()=>!!document.querySelector('#product-editor,#product-feedback,img[src^="blob:"]')));
  const deniedTarget=await evaluate(async id=>JSON.parse(await window.dashboardRequest(
    JSON.stringify({operation:'products',storeId:'store_01',id}))),pendingId);
  assert.equal(deniedTarget.error,'permission-denied');
  pass('Logout discarded media previews and a delayed save response stayed in its original store');

  const edges=(await actors.db.collection('ProductCategory').where('productId','==',productId).get())
    .docs.map(d=>({path:d.ref.path,...d.data()}));
  const media=[];
  for(const url of document.images){
    const response=await fetch(url);assert.equal(response.status,200);
    const bytes=Buffer.from(await response.arrayBuffer());
    const parsed=new URL(url);
    media.push({path:decodeURIComponent(parsed.pathname.split('/o/').at(-1)),
      contentType:response.headers.get('content-type'),bytes:bytes.length,
      sha256:require('node:crypto').createHash('sha256').update(bytes).digest('hex')});
  }
  assert.deepEqual(edges.map(e=>e.categoryId),['fashion']);
  fs.writeFileSync(path.join(evidence,'documents.json'),JSON.stringify({
    productPath:'Products/'+productId,document,categoryEdges:edges,media,
  },null,2)+'\n');
};
