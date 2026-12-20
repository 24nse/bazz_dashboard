// Focused Phase 12.3 scenarios. Reuses the existing real Chrome harness.
'use strict';
const {randomUUID} = require('node:crypto');

module.exports = async function verify({assert, fs, path, evidence, actors, log, cmd, evaluate, until,
  capture, pass, resize, navigate, signIn, logout, signedOut, denied, wait}) {
  const suffix = randomUUID().slice(0,8);
  const ids = {store:'web-store-'+suffix, root:'web-root-'+suffix, child:'web-child-'+suffix, brand:'web-brand-'+suffix};
  const ready = () => document.querySelector('#catalog-search') && !document.querySelector('#catalog-loading');
  const shown = id => evaluate(id=>!!document.querySelector('[data-record="'+id+'"]'),id);
  const click = selector => evaluate(s=>{
    const element = document.querySelector(s);
    if (!element || element.disabled) throw Error('Unavailable control: '+s);
    element.click();
  },selector);
  const open = id => click('[data-record="'+id+'"]');
  const field = async (name,value) => {
    await evaluate(name=>document.getElementById('catalog-'+name).select(),name);
    await cmd('Input.insertText',{text:value});
  };
  const choose = (name,value) => evaluate((name,value)=>{
    const select=document.getElementById('catalog-'+name);
    select.value=value;
    if (select.value!==value) throw Error('Unavailable selection '+value);
    select.dispatchEvent(new Event('change',{bubbles:true}));
  },name,value);
  const saved = () => until(()=>document.querySelector('#catalog-feedback')?.textContent.includes('تم حفظ السجل'));
  const create = async (id,name,params = {}) => {
    await click('#catalog-create'); await field('id',id); await field('name',name);
    for (const [key,value] of Object.entries(params)) {
      if (['parentId','categoryId','isActive','isVerified','isFeatured'].includes(key)) await choose(key,value);
      else await field(key,value);
    }
  };
  const route = async name => {
    await evaluate(name=>{
      const link=[...document.querySelectorAll('aside a')].find(a=>new URL(a.href).pathname.endsWith('/'+name));
      if (!link) throw Error('Missing navigation '+name);
      link.click();
    },name);
    await wait(350);
    await until(ready);
  };

  await navigate('stores');
  await until(signedOut);
  assert(!await evaluate(()=>!!document.querySelector('#catalog-stores')));
  await signIn('admin');
  await until(ready);
  pass('Protected direct store route and administrator restore');

  await click('#catalog-create');
  await click('#catalog-save');
  assert(!await evaluate(()=>document.querySelector('#catalog-form').checkValidity()));
  await click('#catalog-close');
  await create(ids.store,'متجر اختبار الإدارة',{logo:'http://127.0.0.1:19442/fixtures/brands/brand_lipsak_logo.png',
    latitude:'14.532', longitude:'49.128', phone:'5551234'});
  await evaluate(()=>{
    const real=window.dashboardRequest;
    window.dashboardRequest = async json=>{
      const data=JSON.parse(json);
      if (data.operation!=='catalog' || data.action!=='create') return real(json);
      window.dashboardRequest=real;
      const result=await real(json);
      return new Promise(resolve=>window.finishCreate=()=>resolve(result));
    };
    const button=document.querySelector('#catalog-save');
    button.click();button.click();
  });
  await until(()=>window.finishCreate && document.querySelector('#catalog-save')?.disabled);
  assert.equal(log.operations.filter(x=>x.action==='create' && x.id===ids.store).length,1);
  await evaluate(()=>window.finishCreate());
  await saved();
  assert(await shown(ids.store));
  pass('Store creation used the real callable, validated required fields and blocked duplicate submissions');
  await require('../test/admin_catalog_draft')({assert, click, field, evaluate, wait},
    ids.store, 'متجر اختبار الإدارة');
  pass('Admin store selector refreshed without dropping the next unsaved form');
  await open(ids.store);
  await choose('isActive','false'); await choose('isVerified','true');
  await field('city','المكلا'); await click('#catalog-save'); await saved();
  await choose('filter','inactive');
  assert(await shown(ids.store));
  await open(ids.store); await choose('isActive','true'); await click('#catalog-save'); await saved();
  await choose('filter','verified'); assert(await shown(ids.store));
  await open(ids.store);
  await field('ownerUid','owner-a'); await click('#grant-owner');
  await until(()=>document.querySelector('#catalog-feedback')?.innerText.includes('تم تعيين'));
  await capture('store-membership');
  await click('#catalog-close');
  await field('search','لم يتم العثور');await until(()=>!!document.querySelector('#catalog-empty'));
  await field('search',ids.store);await until(()=>document.querySelectorAll('[data-record]').length===1);
  await capture('stores-filter');
  pass('Administrator edited status and verification, assigned ownership and filtered stores');

  const installProbe = () => {
    const wrap = real => async json => {
      const data=JSON.parse(json);
      if (data.operation!=='catalog' || data.collection!=='Categories') return real(json);
      window.dashboardRequest=real;
      return new Promise(resolve=>window.releaseCatalog=async()=>{
        try {
          await firebase.app('dashboard').firestore().doc('Users/denied/OrderRequests/probe').get({source:'server'});
        } catch (error) {
          resolve(JSON.stringify({error:error.code}));
        }
      });
    };
    if (window.dashboardRequest) {
      window.dashboardRequest=wrap(window.dashboardRequest);
    } else {
      Object.defineProperty(window,'dashboardRequest',{configurable:true,set(real) {
        Object.defineProperty(window,'dashboardRequest',{configurable:true,writable:true,value:wrap(real)});
      }});
    }
  };
  const {identifier}=await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'('+installProbe.toString()+')()'});
  await evaluate(installProbe);
  await navigate('categories');
  await until(()=>!!document.querySelector('#catalog-loading') && typeof window.releaseCatalog==='function');
  await cmd('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  await capture('catalog-loading');
  await evaluate(()=>window.releaseCatalog());
  await until(()=>!!document.querySelector('#catalog-error'));
  await capture('catalog-error');
  await click('#catalog-retry'); await until(()=>!!document.querySelector('#catalog-categories tbody'));
  pass('Catalog loading and permission failure were distinct, and retry recovered');
  await create(ids.root,'قسم اختبار رئيسي',{isFeatured:'true'});
  await click('#catalog-save');await saved();
  await create(ids.child,'قسم اختبار فرعي',{parentId:ids.root,
    image:'http://127.0.0.1:19442/fixtures/products/product_men_shirt_white.jpg'});
  await click('#catalog-save');await saved();
  await open(ids.root);await choose('parentId',ids.child);await click('#catalog-save');
  await until(()=>document.querySelector('#catalog-feedback')?.getAttribute('role')==='alert');
  await capture('category-cycle-denied');
  await choose('parentId','');await field('name','قسم اختبار رئيسي محدث');await click('#catalog-save');await saved();
  await choose('filter','child');assert(await shown(ids.child));assert(!await shown(ids.root));
  await capture('categories');
  pass('Created root and child, displayed real circular-parent error, edited and filtered categories');

  await route('brands');
  await create(ids.brand,'علامة اختبار الإدارة',{image:'http://127.0.0.1:19442/fixtures/brands/brand_lipsak_logo.png'});
  await until(()=>!document.querySelector('#catalog-categoryId')?.disabled);
  await choose('categoryId',ids.child);await click('#catalog-save');await saved();
  await open(ids.brand);await until(()=>!document.querySelector('#catalog-categoryId')?.disabled);
  await field('name','علامة اختبار محدثة');await choose('categoryId',ids.root);await choose('isFeatured','true');
  await click('#catalog-save');await saved();
  await choose('filter','featured');assert(await shown(ids.brand));
  await capture('brands');
  pass('Created and edited brand with two atomic category associations');

  await cmd('Page.reload',{ignoreCache:true});
  await until(()=>document.querySelector('#catalog-brands tbody'));
  assert(await shown(ids.brand));
  await evaluate(()=>history.back());await until(()=>!!document.querySelector('#catalog-categories'));
  await evaluate(()=>history.forward());await until(()=>!!document.querySelector('#catalog-brands'));
  pass('Refresh and Back/Forward restored authorized catalog routes');

  for (const width of [900,1024,1440]) {
    await resize(width);
    const size=await evaluate(()=>{
      const header=document.querySelector('header'), page=document.querySelector('main');
      return {width:innerWidth,rtl:getComputedStyle(document.body).direction==='rtl',
        headerOverflow:header.scrollWidth-header.clientWidth, overflow:page.scrollWidth-page.clientWidth};
    });
    log.widths.push(size);
    assert(size.rtl && size.headerOverflow<=1 && size.overflow<=1,JSON.stringify(size));
    await capture('catalog-'+width);
  }
  pass('RTL layout fitted desktop widths 900, 1024 and 1440');

  await logout();
  await navigate('stores?store='+ids.store); await signIn('owner-a'); await until(ready);
  assert.deepEqual(await evaluate(()=>[...document.querySelectorAll('[data-record]')].map(e=>e.dataset.record)),[ids.store]);
  await evaluate(()=>{
    const real=window.dashboardRequest;
    window.dashboardRequest=async json=>{
      const data=JSON.parse(json);
      if (data.operation!=='catalog' || data.collection!=='Stores' || data.storeId!=='store_01') return real(json);
      window.dashboardRequest=real;
      const response=await real(json);
      return new Promise(resolve=>window.releasePreviousScope=()=>resolve(response));
    };
  });
  await choose('scope','store_01');
  await until(()=>!!document.querySelector('#catalog-loading') && typeof window.releasePreviousScope==='function');
  await choose('scope',ids.store);await until(ready);
  await evaluate(()=>window.releasePreviousScope());
  await wait(350);
  assert.deepEqual(await evaluate(()=>[...document.querySelectorAll('[data-record]')].map(e=>e.dataset.record)),[ids.store]);
  pass('Store changes discarded a delayed authorized list from the previous scope');
  await open(ids.store);
  assert(!await evaluate(()=>document.querySelector('#catalog-isVerified,#catalog-isActive,#grant-owner,#catalog-create')));
  await field('phone','5554321');await click('#catalog-save');await saved();await capture('owner-store');
  pass('Owner edited assigned store profile and management controls respected role');
  await route('categories');assert(!await evaluate(()=>!!document.querySelector('#catalog-create')));
  await route('brands');await open(ids.brand);assert(!await evaluate(()=>!!document.querySelector('#catalog-save')));

  await navigate('stores?store='+ids.store);await until(ready);await open(ids.store);
  const admin=await actors.login('admin');
  await actors.assign(admin,'revoke','owner-a',ids.store);
  await field('phone','999999');await click('#catalog-save');
  await until(()=>document.querySelector('#catalog-feedback')?.getAttribute('role')==='alert' ||
    document.querySelector('#choose-store'));
  assert.equal((await actors.db.doc('Stores/'+ids.store).get()).get('phone'),'5554321');
  pass('Revocation denied a save from a formerly authorized open editor');
  await logout();await navigate('categories');await signIn('customer');await until(denied);
  await capture('customer-denied');
  pass('Customer denied direct catalog management navigation');

  await logout();await navigate('stores');await signIn('admin');await until(ready);await open(ids.store);
  await field('ownerUid','owner-a');await click('#grant-owner');
  await until(()=>document.querySelector('#catalog-feedback')?.innerText.includes('تم تعيين'));
  await field('ownerUid','owner-a');await click('#revoke-owner');
  await until(()=>document.querySelector('#catalog-feedback')?.innerText.includes('تم إلغاء'));
  pass('Admin revoked the grant through the browser');

  const snapshot={ids, documents:{}, createdThroughBrowser:true};
  for (const [collection,id] of [['Stores',ids.store],['Categories',ids.root],['Categories',ids.child],['Brands',ids.brand]]) {
    const ref=collection+'/'+id;
    const doc=await actors.db.doc(ref).get();assert(doc.exists,ref);
    snapshot.documents[ref]=doc.data();
  }
  for (const edge of (await actors.db.collection('BrandCategory').where('brandId','==',ids.brand).get()).docs) {
    snapshot.documents[edge.ref.path]=edge.data();
  }
  for (const relation of ['ProductCategory/dress','Products/variable-02','StoreMemberships/owner-a/Stores/'+ids.store]) {
    snapshot.documents[relation]=(await actors.db.doc(relation).get()).data();
  }
  fs.writeFileSync(path.join(evidence,'documents.json'),JSON.stringify(snapshot,null,2)+'\n');
};

