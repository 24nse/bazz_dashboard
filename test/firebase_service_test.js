// node --test test/firebase_service_test.js
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function bridge(hostname) {
  const calls = [];
  const rejected = Object.assign(new Error('Permission denied'), {code: 'permission-denied'});
  const connect = name => (...args) => calls.push([name,...args]);
  const db = {
    useEmulator: connect('firestore'),
    collection(name) {
      calls.push(['collection', name]);
      return {
        where(...args) { calls.push(['where',...args]); return this; },
        async get() { throw rejected; },
      };
    },
  };
  const context = {
    location: {hostname}, window: {addEventListener() {}}, fetch: connect('unexpected-rest'),
    firebase: {initializeApp(config) {
      calls.push(['initialize',config.projectId,config.storageBucket,config.authDomain]);
      return {
        firestore: () => db,
        auth: () => ({useEmulator: connect('auth')}),
        storage: () => ({useEmulator: connect('storage')}),
        functions: region => ({useEmulator: connect(region)}),
      };
    }},
  };
  vm.runInNewContext(fs.readFileSync('web/firebase.js','utf8'),context);
  return {read:context.window.readCatalog,request:context.window.dashboardRequest,
    sendProduct:context.window.sendDashboardProduct,calls,rejected};
}

test('Emulator mode cannot connect from a non-loopback host',async()=>{
  const {read,calls}=bridge('dashboard.example');
  await assert.rejects(read('Products',null,null,true),/loopback/);
  await assert.rejects(read('Products',null,null,false),/credentials/);
  assert.deepEqual(calls,[]);
});

test('Canonical paths only, with no cross-collection IDs',async()=>{
  const {read,calls}=bridge('localhost');
  for (const name of ['products','stores','Users','Orders','Products/a/Reviews']) {
    await assert.rejects(read(name,null,null,true),/Invalid catalog path/);
  }
  assert.deepEqual(calls,[]);
  await assert.rejects(read('Products',null,'a/Reviews/one',true),/Invalid document ID/);
});

test('A scoped permission error is propagated once without REST or another collection',async()=>{
  const {read,calls,rejected}=bridge('127.0.0.1');
  await assert.rejects(read('Products','store_02',null,false),error=>error===rejected);
  assert.deepEqual(calls.map(c=>c.slice(0,c[0]==='auth'?2:undefined)),[
    ['initialize','demo-lipsak-97e24','lipsak-97e24.firebasestorage.app','lipsak-97e24.firebaseapp.com'],
    ['firestore','127.0.0.1',8080],['auth','http://127.0.0.1:9099'],
    ['storage','127.0.0.1',9199],['me-central1','127.0.0.1',5001],
    ['collection','Products'],['where','storeId','==','store_02'],
  ]);
});

test('The login bridge refuses a production host without initializing any SDK',async()=>{
  const {request,calls}=bridge('dashboard.example');
  assert.deepEqual(JSON.parse(await request('{"operation":"login"}')),{error:'unavailable'});
  assert.deepEqual(calls,[]);
});

test('No management read or assignment leaves the signed-out browser',async()=>{
  const {request,calls}=bridge('localhost');
  assert.deepEqual(JSON.parse(await request('{"operation":"products","allStores":true}')),{error:'unauthenticated'});
  assert.deepEqual(JSON.parse(await request('{"operation":"membership","action":"grant"}')),{error:'unauthenticated'});
  assert.deepEqual(calls.map(c=>c[0]),['initialize','firestore','auth','storage','me-central1']);
});

test('Product upload fails closed on a non-loopback host', async () => {
  const {sendProduct,calls}=bridge('dashboard.example');
  const response=await new Promise(resolve=>sendProduct('{"operation":"saveProduct","slots":[]}',[],()=>{},resolve));
  assert.deepEqual(JSON.parse(response),{error:'unavailable'});
  assert.deepEqual(calls,[]);
});

test('Signed-out product upload stops before reading files or making a request', async () => {
  const {sendProduct,calls}=bridge('localhost');
  const response=await new Promise(resolve=>sendProduct('{"operation":"saveProduct","slots":[]}',[],()=>{},resolve));
  assert.deepEqual(JSON.parse(response),{error:'unauthenticated'});
  assert.deepEqual(calls.map(c=>c[0]),['initialize','firestore','auth','storage','me-central1']);
});

test('Order requests require login and cannot use a production host', async () => {
  for (const operation of ['orders.list', 'orders.detail', 'orders.transition', 'orders.metrics']) {
    const local = bridge('localhost');
    const remote = bridge('dashboard.example');
    const data = JSON.stringify({operation, storeId:'store_01'});
    assert.deepEqual(JSON.parse(await local.request(data)),{error:'unauthenticated'});
    assert.deepEqual(JSON.parse(await remote.request(data)),{error:'unavailable'});
    assert.deepEqual(remote.calls,[]);
    assert.deepEqual(local.calls.map(c=>c[0]),['initialize','firestore','auth','storage','me-central1']);
  }
});

test('Signed-out inventory requests never leave the browser', async () => {
  const {request,calls}=bridge('localhost');
  for (const action of ['read','adjust']) {
    const response=await request(JSON.stringify({operation:'inventory',action,id:'test-product'}));
    assert.deepEqual(JSON.parse(response),{error:'unauthenticated'});
  }
  assert.deepEqual(calls.map(c=>c[0]),['initialize','firestore','auth','storage','me-central1']);
});
