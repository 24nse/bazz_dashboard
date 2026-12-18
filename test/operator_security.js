// node test/operator_security.js <customer-root> with seeded demo emulators.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {app, db, auth, login, call, assign, projectId, admin} = require('./emulator_support');
const evidence = {projectId, time:new Date().toISOString(), checks:[]};
const tokens = {};
const session = actor => call(tokens[actor], {operation:'session'});
const products = (actor, scope) => call(tokens[actor], {operation:'products', ...scope});
const membership = 'StoreMemberships/owner-a/Stores/store_01';
const headers = token => token ? {Authorization:'Bearer ' + token} : {};
async function firestore(actor, path, fields) {
  const url = 'http://127.0.0.1:8080/v1/projects/' + projectId + '/databases/(default)/documents/' + path;
  const result = await fetch(url,{headers:{...headers(tokens[actor]),'Content-Type':'application/json'},
    method:fields?'PATCH':'GET',body:fields?JSON.stringify({fields}):undefined});
  await result.text();
  return result.status;
}
async function storage(actor, name, type) {
  const base = 'http://127.0.0.1:9199/v0/b/lipsak-97e24.firebasestorage.app/o';
  const result = await fetch(base + (type ? '?uploadType=media&name=' : '/') + encodeURIComponent(name),
    {method:type?'POST':'GET',headers:{...headers(tokens[actor]),'Content-Type':type || 'application/json'},
      body:type?'isolated rule probe':undefined});
  await result.text();
  return result.status;
}
function pass(name) { evidence.checks.push(name); console.log('PASS',name); }
async function denied(name, operation, expected = 'PERMISSION_DENIED') {
  await assert.rejects(operation, e => e.status === expected);
  pass(name + ' [' + expected + ']');
}
async function status(name, actual, expected) {
  assert.equal(await actual, expected, name); pass(name + ' [HTTP ' + expected + ']');
}
async function run() {
  const ids = ['owner-a','owner-b','multi','admin','customer','unassigned','revoked','malformed'];
  for (const id of ids) tokens[id] = await login(id);
  pass('Eight password logins through Auth Emulator');
  await assert.rejects(login('owner-a','incorrect'), /INVALID_PASSWORD|INVALID_LOGIN_CREDENTIALS/);
  await assert.rejects(login('disabled'), /USER_DISABLED/); pass('Invalid credentials and disabled login rejected');
  await denied('No token',session('anonymous'),'UNAUTHENTICATED');
  for (const id of ['customer','unassigned','revoked']) await denied(id + ' session',session(id));
  assert.equal((await session('admin')).role,'admin');
  assert.deepEqual((await session('admin')).stores.map(s=>s.id).sort(), ['store_01','store_02','store_empty']);
  for (const [actor,ids] of [['owner-a',['store_01']],['owner-b',['store_02']],['multi',['store_01','store_02']]]) {
    const access = await session(actor);
    assert.equal(access.role,'owner');assert.deepEqual(access.stores.map(s=>s.id).sort(),ids);
  }
  pass('Admin and three distinct owner projections match trusted records');
  assert.equal((await products('admin',{allStores:true})).length,2);
  assert.equal((await products('admin',{storeId:'store_02'}))[0].id,'variable-02');
  assert.equal((await products('owner-a',{storeId:'store_01'}))[0].id,'simple-01');
  assert.equal((await products('owner-b',{storeId:'store_02',id:'variable-02'}))[0].storeId,'store_02');
  pass('Explicit platform, scoped lists and permitted direct preview');
  for (const [actor,scope] of [['admin',{}],['owner-a',{}],['owner-a',{allStores:true}],
    ['owner-a',{storeId:'store_02'}],['owner-b',{storeId:'store_01'}],
    ['owner-a',{storeId:'store_01',id:'variable-02'}],['multi',{storeId:'store_01',id:'variable-02'}],
    ['customer',{storeId:'store_01'}],['admin',{storeId:'missing'}]]) {
    await denied(actor+' rejected scope '+JSON.stringify(scope),products(actor,scope));
  }
  await denied('Document traversal',products('admin',{storeId:'store_01',id:'x/Reviews/y'}),'INVALID_ARGUMENT');
  await denied('Injected admin role',products('owner-a',{storeId:'store_01',role:'admin'}),'INVALID_ARGUMENT');
  await denied('Unapproved mutation',call(tokens.admin,{operation:'publish'}));
  for (const actor of ['customer','owner-a','admin']) {
    await denied(actor+' self-grant',assign(tokens[actor],'grant',actor,'store_02'));
  }
  await denied('Owner cannot assign others',assign(tokens['owner-a'],'grant','customer','store_01'));
  for (const [uid,store] of [['unknown','store_01'],['orphan','store_01'],['disabled','store_01'],['customer','missing']]) {
    await denied('Unknown or invalid target '+uid+'/'+store,assign(tokens.admin,'grant',uid,store),'FAILED_PRECONDITION');
  }
  const bad = db.doc('StoreMemberships/malformed/Stores/store_01');
  const base = {role:'owner',isActive:true,createdAt:admin.firestore.Timestamp.now()};
  for (const patch of [{role:'admin'},{isActive:'true'},{createdAt:'yesterday'},{extra:true}]) {
    await bad.set({...base,...patch});
    await denied('Malformed membership '+Object.keys(patch)[0],session('malformed'));
    await denied('Malformed direct read '+Object.keys(patch)[0],products('malformed',{storeId:'store_01'}));
  }
  await bad.delete();
  await db.doc('StoreMemberships/malformed/Stores/missing').set(base);
  await denied('Dangling store reference',session('malformed'));
  const created = (await db.doc(membership).get()).get('createdAt');
  try {
    await assign(tokens.admin,'revoke','owner-a','store_01');
    await denied('Same token after revocation',products('owner-a',{storeId:'store_01',id:'simple-01'}));
    await denied('Revoked session projection',session('owner-a'));
  } finally { await assign(tokens.admin,'grant','owner-a','store_01'); }
  await assign(tokens.admin,'grant','owner-a','store_01');
  assert(created.isEqual((await db.doc(membership).get()).get('createdAt')));
  pass('Idempotent re-grant retained original server timestamp');
  try {
    await auth.setCustomUserClaims('admin',{});
    await denied('Removed admin claim with old token',assign(tokens.admin,'grant','customer','store_01'));
    await denied('Removed admin cannot access platform',products('admin',{allStores:true}));
  } finally { await auth.setCustomUserClaims('admin',{role:'admin'}); }
  try {
    await auth.updateUser('owner-b',{disabled:true});
    await denied('Disabled active account',session('owner-b'),'UNAUTHENTICATED');
  } finally { await auth.updateUser('owner-b',{disabled:false}); }
  await new Promise(resolve=>setTimeout(resolve,1200));
  await auth.revokeRefreshTokens('owner-b');
  await denied('Revoked Auth token',session('owner-b'),'UNAUTHENTICATED');
  for (const actor of ['anonymous','customer','owner-a','admin']) {
    await status(actor+' private membership read',firestore(actor,membership),403);
    await status(actor+' private membership write',firestore(actor,membership,{role:{stringValue:'owner'}}),403);
  }
  await status('No membership enumeration',firestore('owner-a','StoreMemberships/owner-a/Stores'),403);
  await status('Owner cannot add a store directly',firestore('owner-a','StoreMemberships/owner-a/Stores/store_02',
    {role:{stringValue:'owner'},isActive:{booleanValue:true}}),403);
  await status('Profile role escalation',firestore('customer','Users/customer',{role:{stringValue:'admin'}}),403);
  await status('Customer reads own profile',firestore('customer','Users/customer'),200);
  await status('Other profile restricted',firestore('owner-a','Users/customer'),403);
  await status('Public customer catalog',firestore('anonymous','Products/variable-02'),200);
  await status('Public cross-store product remains readable',firestore('owner-a','Products/variable-02'),200);
  await status('Owner cannot write catalog',firestore('owner-a','Products/rules-probe',{storeId:{stringValue:'store_01'}}),403);
  for (const path of ['Orders/isolated','Orders/isolated/SubOrders/store_01','Invoices/isolated']) {
    await db.doc(path).set({userId:'customer',storeId:'store_01'});
    await status('Customer read '+path,firestore('customer',path),200);
    await status('No vendor role access '+path,firestore('owner-a',path),403);
    await status('No vendor update '+path,firestore('owner-a',path,{status:{stringValue:'changed'}}),403);
  }
  await status('Owner Storage catalog write',storage('owner-a','Products/probe.txt','text/plain'),403);
  await status('Anonymous Storage catalog write',storage('anonymous','Products/probe.txt','text/plain'),403);
  await status('Customer Storage wrong profile type',storage('customer','Users/Images/Profile/customer/probe.txt','text/plain'),403);
  await status('Cross-user Storage profile write',storage('owner-a','Users/Images/Profile/customer/probe.png','image/png'),403);
  await status('Existing admin Storage permission control',storage('admin','Products/probe.txt','text/plain'),200);
  await status('Public catalog object read',storage('anonymous','Products/probe.txt'),200);
  console.log(evidence.checks.length,'security checks passed');
}
run().catch(error=>{evidence.failure=String(error.stack);console.error(evidence.failure);process.exitCode=1;})
  .finally(async()=>{fs.mkdirSync('phase_12_2_evidence',{recursive:true});
    fs.writeFileSync('phase_12_2_evidence/security.json',JSON.stringify(evidence,null,2)+'\n');await app.delete();});
