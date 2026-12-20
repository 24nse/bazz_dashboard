// Run with node scripts/verify_browser.js <customer-root> after seeding the emulator.
// Chrome uses a disposable profile. Serve the compiled client, never the old JS bundle.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const assert = require('node:assert/strict');
const http = require('node:http');
const catalogOnly = process.argv.includes('--catalog');
const productOnly = process.argv.includes('--products');
const variationsOnly = process.argv.includes('--variations');
const alignment = process.argv.includes('--alignment');
const ordersOnly = process.argv.includes('--orders');
// Local staged Functions directory, after test/order_metrics_emulator.js.
const metricsOnly = process.argv.includes('--metrics');
const evidence = metricsOnly ? 'build/phase_15/evidence' : ordersOnly ? 'phase_14_evidence' : alignment ? 'phase_13_1_evidence' : variationsOnly ? 'phase_13_evidence' : productOnly ? 'phase_12_4_evidence' : catalogOnly ? 'phase_12_3_evidence' : 'phase_12_2_evidence';
fs.mkdirSync(evidence, {recursive:true});
const profile = fs.mkdtempSync(path.join(os.tmpdir(),'jaspr-qa-'));
const root = 'http://127.0.0.1:19442/bazz_dashboard/';
const fixtures = path.resolve(process.argv[2], 'assets/images');
const log = {bundleSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync('build/jaspr/main.client.dart.js')).digest('hex'),time:new Date().toISOString(), checks:[], authChecks:[], operations:[], widths:[], exceptions:[], console:[], blocked:[]};
const server = http.createServer((req,res) => {
  const url = new URL(req.url,root);
  const p = url.pathname;
  let file, status=200;
  if (/^\/fixtures\/(products|brands)\/[a-z_]+\.(jpg|png)$/.test(p)) {
    file = path.join(fixtures,p.slice(10));
  } else if (p==='/bazz_dashboard/') file='build/jaspr/index.html';
  else if (p==='/bazz_dashboard/main.client.dart.js') file='build/jaspr/main.client.dart.js';
  else if (p==='/bazz_dashboard/firebase.js') file='build/jaspr/firebase.js';
  else if (p==='/favicon.ico') {res.writeHead(204);res.end();return;}
  else {file='build/jaspr/404.html';status=404;}
  const type = {'.js':'text/javascript','.html':'text/html','.jpg':'image/jpeg','.png':'image/png'};
  res.writeHead(status,{'Content-Type':type[path.extname(file)],'Cache-Control':'no-store'});
  res.end(fs.readFileSync(file));
});
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',[
  '--headless=new','--no-first-run','--disable-sync','--disable-extensions','--disable-background-networking',
  '--disable-component-update','--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'
],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let seq=0,sessionId,buffer='';
let nextDecision;
const confirmNext = accept => { nextDecision = accept; };
const pending = new Map();
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
const watchdog = setTimeout(()=>{chrome.kill();server.close();process.exitCode=1},300000);
chrome.once('exit',()=>{clearTimeout(watchdog);server.close();setTimeout(()=>{
  fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
},400)});
function cmd(method,params={},sid=sessionId) {
  return new Promise((resolve,reject)=>{
    const id=++seq;
    pending.set(id,{resolve,reject});
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId:sid})+'\0');
  });
}
const assets = ['cdn.tailwindcss.com','fonts.googleapis.com','fonts.gstatic.com','www.gstatic.com','lh3.googleusercontent.com'];
function onMessage({id,result,error,method,params}) {
  if(id){
    const job=pending.get(id); pending.delete(id);
    if(job)error?job.reject(error):job.resolve(result);
  } else if(method==='Fetch.requestPaused'){
    const {requestId,request}=params;
    const u=new URL(request.url);
    if (u.hostname==='127.0.0.1' && u.port==='5001' && request.method==='POST' && request.postData) {
      const data=JSON.parse(request.postData).data;
      log.operations.push({operation:data.operation, scope:data.allStores?'platform':data.storeId,
        id:data.id, collection:data.collection, action:data.action});
    }
    const allowed=(u.hostname==='127.0.0.1'&&['19442','8080','9099','9199','5001'].includes(u.port)) ||
      (request.method==='GET' && u.protocol==='https:' && assets.includes(u.hostname));
    if (!allowed) log.blocked.push(u.origin);
    cmd(allowed?'Fetch.continueRequest':'Fetch.failRequest',
      allowed?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(()=>{});
  } else if(method==='Page.javascriptDialogOpening'){
    log.dialogs ??= [];
    log.dialogs.push({type:params.type,accept:nextDecision??false,expected:nextDecision!==undefined});
    cmd('Page.handleJavaScriptDialog',{accept:nextDecision??false}).catch(()=>{});
    nextDecision=undefined;
  } else if(method==='Runtime.exceptionThrown'){
    log.exceptions.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
  } else if(method==='Runtime.consoleAPICalled'){
    const msg=params.args.map(a=>a.value??a.description).join(' ').slice(0,350);
    if(!log.console.includes(msg))log.console.push(msg);
  }
}
chrome.stdio[4].setEncoding('utf8').on('data',s=>{
  buffer+=s;
  let i;
  while((i=buffer.indexOf('\0'))>=0){
    const msg=JSON.parse(buffer.slice(0,i));buffer=buffer.slice(i+1);onMessage(msg);
  }
});
async function evaluate(fn,...args){
  const expression='('+String(fn)+')(...'+JSON.stringify(args)+')';
  const result=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function until(fn,timeout=15000){
  for(let i=0;i<timeout/150;i++){
    await wait(150);
    try{if(await evaluate(fn))return;}catch{}
  }
  throw Error('Timed out: '+fn);
}
function pass(name){log.checks.push(name);console.log('PASS',name)}
async function capture(name){
  await evaluate(async()=>{await document.fonts.ready});
  await wait(250);
  const {data}=await cmd('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(evidence,name+'.png'),Buffer.from(data,'base64'));
}
const resize=width=>cmd('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
const loaded=()=>document.querySelectorAll('tbody tr td:nth-child(2) a').length===2;
const oneRow=()=>document.querySelectorAll('tbody tr td:nth-child(2) a').length===1;
const selectStore=value=>evaluate(value=>{
  const select=document.querySelector('#store-filter'); select.value=value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
},value);
async function search(value){
  await evaluate(()=>document.querySelector('#product-search').select());
  if(value)await cmd('Input.insertText',{text:value});
  else await evaluate(()=>{const el=document.querySelector('#product-search');el.value='';el.dispatchEvent(new Event('input',{bubbles:true}))});
}
const actors = require('../test/emulator_support');
const authPass = name => { log.authChecks.push(name); console.log('PASS',name); };
const signedOut = () => document.querySelector('#login-form') && !document.querySelector('aside');
const denied = () => document.querySelector('#access-denied') && !document.querySelector('aside');
const shirtOnly = () => document.querySelectorAll('tbody tr td:nth-child(2) a').length===1 &&
  document.querySelector('tbody').innerText.includes('قميص أبيض') && !document.body.innerText.includes('فستان سهرة');
const dressOnly = () => document.querySelectorAll('tbody tr td:nth-child(2) a').length===1 &&
  document.querySelector('tbody').innerText.includes('فستان سهرة') && !document.body.innerText.includes('قميص أبيض');
async function navigate(path) {
  await cmd('Page.navigate',{url:root+path});
  await wait(450);
}
async function signIn(name, password = actors.password) {
  await until(signedOut);
  for (const [id, value] of [['login-email',actors.email(name)],['login-password',password]]) {
    await evaluate(id=>document.getElementById(id).select(),id);
    await cmd('Input.insertText',{text:value});
  }
  await evaluate(()=>document.querySelector('#login-submit').click());
}
async function logout() {
  await evaluate(()=>document.querySelector('#logout').click());
  await until(signedOut);
  assert(await evaluate(()=>!document.querySelector('aside,#product-search,#input-title,tbody') &&
    !location.search && !firebase.app('dashboard').auth().currentUser));
}
async function identity(name, ids) {
  const data = await evaluate(()=>[document.querySelector('#operator-email').innerText,
    [...document.querySelector('#store-filter').options].map(o=>o.value).sort()]);
  assert.deepEqual(data,[actors.email(name),ids]);
}
async function holdProducts() {
  await evaluate(()=>{
    const real = window.dashboardRequest;
    window.dashboardRequest = async json=>{
      if (JSON.parse(json).operation!=='products') return real(json);
      window.dashboardRequest = real;
      const response=await real(json);
      return new Promise(resolve=>{window.releaseOld=()=>{delete window.releaseOld;resolve(response);};});
    };
    document.querySelector('main button').click();
  });
  await until(()=>typeof window.releaseOld==='function');
}
async function testSessions() {
  await logout();
  await cmd('Page.reload',{ignoreCache:true});await wait(600);await until(signedOut);
  authPass('Logout cleared protected DOM and stayed signed out after reload');
  await navigate('products?store=store_01');
  await until(signedOut);
  const beforeCustomer = log.operations.length;
  await signIn('customer');await until(denied);
  assert.deepEqual(log.operations.slice(beforeCustomer).map(x=>x.operation),['session']);
  await capture('customer-denied');
  assert(!await evaluate(()=>!!document.querySelector('table,aside,header')));
  authPass('Authenticated customer denied on deep link before management mounted');
  await logout();
  await signIn('revoked');await until(denied);await capture('revoked-denied');
  authPass('Revoked owner denied on login');
  await logout();
  await navigate('products');await signIn('owner-a');await until(shirtOnly);
  await identity('owner-a',['store_01']);await capture('owner-a');
  assert(!await evaluate(()=>!!document.querySelector('aside a[href*="add-product"]')));
  authPass('Single-store owner A gets only store 01 and no add navigation');
  await cmd('Page.reload',{ignoreCache:true});await wait(600);await until(shirtOnly);
  await identity('owner-a',['store_01']);authPass('Owner refresh restored scoped identity');
  const beforeForged = log.operations.length;
  await navigate('products?store=store_02');
  await until(()=>document.querySelector('#choose-store') && !document.querySelector('aside'));
  assert.deepEqual(await evaluate(()=>[...document.querySelectorAll('[data-store]')].map(x=>x.dataset.store)),['store_01']);
  assert.deepEqual(log.operations.slice(beforeForged).map(x=>x.operation),['session']);
  await capture('forged-store');authPass('Forged store URL rejected before providers mounted');
  await navigate('add-product?id=variable-02&store=store_01');
  await until(()=>document.body.innerText.includes('غير مصرح بعرض هذا المنتج'));
  assert(!await evaluate(()=>!!document.querySelector('#input-title')));
  await capture('cross-store-preview');authPass('Cross-store direct preview rejected by backend');
  await navigate('add-product');
  await until(()=>!!document.querySelector('#route-denied'));
  authPass('Owner cannot open unimplemented creation route');
  await navigate('products');await until(shirtOnly);
  await evaluate(()=>document.querySelector('tbody a[title]').click());
  await until(()=>document.querySelector('#input-title')?.value==='قميص أبيض' && location.search.includes('store=store_01'));
  await evaluate(()=>history.back());await wait(500);await until(shirtOnly);
  await evaluate(()=>history.forward());await wait(500);
  await until(()=>document.querySelector('#input-title')?.value==='قميص أبيض');
  authPass('Owner authorized preview and Back/Forward restoration');
  await navigate('products');await until(shirtOnly);
  await search('SHIRT-01');await until(()=>location.search.includes('SHIRT-01'));
  await holdProducts();await logout();await signIn('owner-b');
  await until(()=>document.querySelector('main')?.innerText.includes('فستان سهرة'));
  await evaluate(()=>window.releaseOld());await wait(500);
  assert(await evaluate(()=>document.querySelector('#operator-email').innerText==='owner-b@example.test' &&
    !document.body.innerText.includes('قميص أبيض') && !location.search));
  authPass('Held A response cannot populate B after logout and account switch');
  await navigate('products');await until(dressOnly);await identity('owner-b',['store_02']);
  assert.equal(await evaluate(()=>document.querySelector('#product-search').value),'');
  await capture('owner-b');authPass('Owner B gets a fresh list, scope and search');
  await logout();await navigate('products');await signIn('multi');
  await until(()=>document.querySelectorAll('[data-store]').length===2 && !document.querySelector('aside'));
  await capture('choose-store');authPass('Multi-store owner must choose a scope before reads');
  await evaluate(()=>document.querySelector('[data-store="store_01"]').click());await until(shirtOnly);
  await identity('multi',['store_01','store_02']);
  await search('SHIRT-01');await holdProducts();await selectStore('store_02');await until(dressOnly);
  await evaluate(()=>window.releaseOld());await wait(500);
  assert(await evaluate(dressOnly));
  assert(await evaluate(()=>document.querySelector('#product-search').value==='' && !location.search.includes('q=')));
  await capture('multi-store-switched');authPass('Store switch reset search and rejected a held prior store response');
  await logout();await signIn('owner-a');await until(()=>document.querySelector('#operator-email')?.innerText==='owner-a@example.test');
  const admin = await actors.login('admin');
  try {
    await actors.assign(admin,'revoke','owner-a','store_01');
    await until(denied,22000);await capture('live-revocation');
    assert(!await evaluate(()=>!!document.querySelector('table,aside,#input-title')));
    authPass('Live revocation evicted an open owner session');
  } finally { await actors.assign(admin,'grant','owner-a','store_01'); }
  await logout();await signIn('owner-b');
  await until(()=>document.querySelector('#operator-email')?.innerText==='owner-b@example.test');
  await wait(1250);
  await actors.auth.revokeRefreshTokens('owner-b');
  await until(signedOut,22000);
  assert(await evaluate(()=>document.querySelector('#session-message')?.innerText.includes('انتهت الجلسة')));
  await capture('expired-session');authPass('Revoked Auth session returns to sign-in');
}

async function run(){
  await new Promise((resolve,reject)=>server.once('error',reject).listen(19442,'127.0.0.1',resolve));
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'});
  sessionId=(await cmd('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  for(const name of ['Page','Runtime','Network','Fetch'])await cmd(name+'.enable');
  log.chrome=(await cmd('Browser.getVersion')).product;
  await resize(1440);
  if (ordersOnly || metricsOnly) {
    const verify = metricsOnly ? require('./verify_metrics_browser') : require('./verify_orders_browser');
    await verify({assert,fs,path,evidence,actors,log,cmd,evaluate,until,
      capture,pass,resize,navigate,signIn,logout,signedOut,wait,confirmNext});
    assert.deepEqual(log.exceptions, []); assert.deepEqual(log.blocked, []);
    return;
  }
  if (variationsOnly || alignment) {
    await require('./verify_variation_browser')({assert, fs, path, evidence, actors, log, cmd, evaluate, until,
      capture, pass, resize, navigate, signIn, logout, signedOut, wait, confirmNext, alignment});
    assert.deepEqual(log.exceptions, []); assert.deepEqual(log.blocked, []);
    return;
  }
  if (productOnly) {
    await require('./verify_product_browser')({
      assert, fs, path, evidence, actors, log, cmd, evaluate, until, capture, pass, resize,
      navigate, signIn, logout, signedOut, denied, wait, confirmNext,
    });
    assert.deepEqual(log.exceptions, []);
    assert.deepEqual(log.blocked, []);
    return;
  }
  if (catalogOnly) {
    await require('./verify_catalog_browser')({
      assert, fs, path, evidence, actors, log, cmd, evaluate, until, capture, pass, resize,
      navigate, signIn, logout, signedOut, denied, wait,
    });
    assert.deepEqual(log.exceptions, []);
    assert.deepEqual(log.blocked, []);
    return;
  }
  await cmd('Page.navigate',{url:root});
  await until(signedOut);
  assert(!await evaluate(()=>!!document.querySelector('aside,header,table')));
  assert.equal(log.operations.length,0);
  assert(await evaluate(()=>{
    const box=document.querySelector('#operator-gate > div').getBoundingClientRect();
    return Math.abs(box.left+box.width/2-innerWidth/2)<2;
  }));
  await capture('login');authPass('Anonymous startup mounts login without management content');
  await signIn('admin','invalid-test-password');
  await until(()=>document.querySelector('#session-message')?.innerText.includes('غير صحيحة'));
  await capture('invalid-credentials');authPass('Invalid password shows Arabic feedback');
  await signIn('disabled');
  await until(()=>document.querySelector('#session-message')?.innerText.includes('تعطيل'));
  authPass('Disabled account denied with feedback');
  await signIn('admin');
  await until(()=>document.querySelector('main')?.innerText.includes('قميص أبيض'));
  await capture('dashboard-1440');
  pass('Jaspr startup with emulator inventory');
  const snapshot=await evaluate(async()=>{
    const result={};
    for(const k of ['Stores','Products','Categories','Brands']){
      result[k]=JSON.parse(await window.readCatalog(k,null,null,true));
    }
    return result;
  });
  assert.deepEqual(Object.values(snapshot).map(v=>v.length),[3,2,3,1]);
  fs.writeFileSync(path.join(evidence,'catalog.json'),JSON.stringify(snapshot,null,2)+'\n');
  pass('Web SDK read 3 stores, 2 products, 3 categories and 1 brand');
  await evaluate(()=>[...document.querySelectorAll('aside a')].find(a=>a.href.endsWith('/products')).click());
  await until(loaded);
  await until(()=>document.querySelector('#store-filter')?.options.length===4);
  await until(()=>[...document.querySelectorAll('tbody img')].every(img=>img.naturalWidth>0));
  await identity('admin',['','store_01','store_02','store_empty']);
  authPass('Admin identity, platform scope and all three stores');
  pass('Sidebar navigation, store options and both local images loaded');
  for(const width of [900,1024,1152,1280,1366,1440]){
    await resize(width); await wait(400);
    const metrics=await evaluate(()=>{
      const header=document.querySelector('header'),sidebar=document.querySelector('aside');
      const action=[...header.querySelectorAll('a')].find(a=>a.href.endsWith('/add-product'));
      const box=action.getBoundingClientRect(),table=document.querySelector('table').parentElement;
      return {width:innerWidth,rtl:getComputedStyle(document.body).direction==='rtl',
        headerOverflow:header.scrollWidth-header.clientWidth,sidebarRight:sidebar.getBoundingClientRect().right,
        buttonLeft:Math.round(box.left),buttonRight:Math.round(box.right),
        clickable:action.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)),
        tableViewport:table.clientWidth,tableContent:table.scrollWidth};
    });
    log.widths.push(metrics);
    await capture('products-'+width);
    assert(metrics.rtl && metrics.sidebarRight===width && metrics.clickable && metrics.buttonLeft>=0 &&
       metrics.headerOverflow<=1,JSON.stringify(metrics));
    pass('RTL header and actions at '+width);
  }
  await selectStore('store_02');await until(oneRow);
  assert(await evaluate(()=>document.querySelector('tbody').innerText.includes('فستان سهرة')));
  await search('DRESS-02');
  await until(()=>location.search.includes('store=store_02') && location.search.includes('q=DRESS-02'));
  await capture('store-search');
  pass('Store-scoped query and SKU search');
  await cmd('Page.reload',{ignoreCache:true});await wait(600);
  await until(()=>document.querySelector('#store-filter')?.value==='store_02' &&
    document.querySelector('#product-search')?.value==='DRESS-02' &&
    document.querySelectorAll('tbody tr td:nth-child(2) a').length===1);
  pass('Refresh restored store and search');
  await search('zzz_never_matches');
  await until(()=>document.querySelector('tbody')?.innerText.includes('لا توجد نتائج'));
  await capture('no-match');
  await search('');await until(oneRow);
  await selectStore('store_empty');
  await until(()=>document.querySelector('tbody')?.innerText.includes('لا توجد منتجات'));
  await capture('empty-store');
  pass('No-match and empty store states');
  await selectStore('');await until(loaded);
  await search('قط');await wait(250);
  await search('قميص');await until(oneRow);
  assert(await evaluate(()=>document.querySelector('tbody').innerText.includes('قميص')));
  pass('Arabic live filtering of loaded products');
  await evaluate(()=>document.querySelector('tbody a[title]').click());
  await until(()=>document.querySelector('#input-title')?.value==='قميص أبيض' &&
    location.search.includes('id=simple-01'));
  await capture('product-preview');
  pass('Edit opens the selected document by stable ID');
  await evaluate(()=>history.back());await wait(450);await until(oneRow);
  assert.equal(await evaluate(()=>document.querySelector('#product-search').value),'قميص');
  await evaluate(()=>history.forward());await wait(450);
  await until(()=>document.querySelector('#input-title')?.value==='قميص أبيض');
  pass('Back and Forward keep the selected record and list query');
  await resize(1024);await wait(350);
  const point=await evaluate(()=>{
    const r=[...document.querySelectorAll('header a')].find(a=>a.href.endsWith('/add-product')).getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2};
  });
  for(const type of ['mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
  await until(()=>!location.search && document.querySelector('#input-title')?.value==='');
  await evaluate(()=>document.querySelector('#input-title').focus());
  await cmd('Input.insertText',{text:'معاينة محلية'});
  await evaluate(()=>{
    for(const [id,value] of [['input-price','200'],['input-sale-price','150'],['input-stock','5'],['input-top-tab','men']]){
      const e=document.getElementById(id);e.value=value;
      e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));
    }
  });
  await wait(400);
  assert(await evaluate(()=>document.querySelector('#input-title').value==='معاينة محلية' &&
    document.querySelector('#input-sale-label').value.includes('25') &&
    document.querySelector('#input-category-id').value==='men_shirts' &&
    document.querySelectorAll('main button[disabled]').length>=2));
  await capture('form-1024');
  pass('1024 px header click, title, numeric and category callbacks, disabled writes');
  await cmd('Page.navigate',{url:root+'products'});
  await until(loaded);
  // Force a known slow response, then use a real denied read under the customer
  // rules to exercise the same Riverpod error boundary. No production request.
  await evaluate(()=>{
    window.realRead=window.dashboardRequest;
    window.dashboardRequest=(...args)=>JSON.parse(args[0]).operation==='products'
      ? new Promise(resolve=>{window.finishRead=()=>resolve(window.realRead(...args))})
      : window.realRead(...args);
    document.querySelector('main button').click();
  });
  await until(()=>document.querySelector('tbody')?.innerText.includes('جارٍ تحميل'));
  await capture('loading');
  await evaluate(()=>window.finishRead());await until(loaded);
  pass('Loading state during a deliberately held SDK read');
  await evaluate(()=>{
    window.dashboardRequest=(...args)=>JSON.parse(args[0]).operation==='products'
      ? firebase.app('dashboard').firestore().doc('Users/denied-probe/OrderRequests/probe').get({source:'server'})
          .catch(error=>JSON.stringify({error:error.code}))
      : window.realRead(...args);
    document.querySelector('main button').click();
  });
  await until(()=>document.querySelector('tbody')?.innerText.includes('تعذر جلب'));
  log.denied=await evaluate(()=>document.querySelector('tbody').innerText);
  assert.match(log.denied,/permission|insufficient/i);
  await capture('permission-error');
  await evaluate(()=>{window.dashboardRequest=window.realRead;document.querySelector('tbody button').click()});
  await until(loaded);
  pass('Emulator permission denial is distinct from empty and retry recovers');
  await cmd('Page.navigate',{url:root+'add-product?id=missing-id'});
  await until(()=>document.querySelector('main')?.innerText.includes('المنتج غير موجود'));
  assert.equal(await evaluate(()=>document.querySelector('#input-title')!==null),false);
  pass('Missing edit target never becomes an add form');
  await cmd('Page.navigate',{url:root+'unsupported?store=store_01'});
  await until(()=>location.pathname==='/bazz_dashboard/' && document.querySelector('main')?.innerText.includes('قميص أبيض'));
  pass('Unknown static route returns to the dashboard base');
  await testSessions();
  assert.equal(log.exceptions.length,0);
  assert.equal(log.blocked.length,0);
  pass('No uncaught browser exceptions or off-target requests');
}
run().catch(async error=>{
  process.exitCode=1; log.failure=String(error.stack || JSON.stringify(error));console.error(log.failure);
  try {
    log.lastPage=await evaluate(()=>[location.href,document.body.innerText.slice(-650)]);
    console.error(log.lastPage);await capture('diagnostic');
  } catch {}
}).finally(async()=>{
  fs.writeFileSync(path.join(evidence,'browser.json'),JSON.stringify(log,null,2)+'\n');
  console.log('Browser exceptions:',log.exceptions.slice(0,2),'Blocked:',log.blocked.slice(0,3));
  await actors.app.delete();
  await cmd('Browser.close').catch(()=>chrome.kill());
});
