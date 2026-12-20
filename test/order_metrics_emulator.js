// Run against a fresh, dashboard-only demo suite with node test/order_metrics_emulator.js build/phase_15.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {db, auth, app, login, call, assign, email, password} = require('./emulator_support');
const {requestHash} = require(path.resolve(process.argv[2], 'functions/customer-order/order_math'));
const A = 'metrics-a', B = 'metrics-b', empty = 'metrics-empty';
const platform = {allStores:true}, store = storeId => ({storeId});
const metrics = (token, scope, range='today') => call(token, {operation:'orders.metrics', range, ...scope});
const denied = (promise, status='PERMISSION_DENIED') => assert.rejects(promise, e => e.status === status);
const day = 86400000, offset = 10800000;
const midnight = Math.floor((Date.now()+offset)/day)*day-offset;
const year = Date.UTC(new Date(midnight+offset).getUTCFullYear(),0,1)-offset;
const starts = {today:midnight, week:midnight-6*day, month:midnight-29*day, year};
const orders = [];

async function actor(uid, admin=false) {
  await auth.createUser({uid, email:email(uid), password});
  if (admin) await auth.setCustomUserClaims(uid, {role:'admin'});
  await db.doc('Users/'+uid).set({role:'customer'});
  return login(uid);
}

async function seed() {
  const batch = db.batch();
  for (const name of [A,B,empty]) batch.set(db.doc('Stores/'+name),{name});
  for (const [id,storeId,stock] of [['zero',A,0],['low',A,10],['normal',B,11]]) {
    batch.set(db.doc('Products/'+id),{storeId,stock,title:id,price:20});
  }
  function order(time, status, splits) {
    const id = 'metric-'+orders.length;
    const storeIds = Object.keys(splits);
    const subOrderIds = storeIds.map(s => id+'_'+requestHash(s).slice(0,12));
    const root = db.doc('Orders/'+id);
    const items = storeIds.map(storeId=>({storeId,quantity:1,unitPrice:20,title:'Item'}));
    const common = {orderDate:new Date(time),userId:'isolated-buyer',paymentMethod:'COD',
      paymentStatus:'pending',currency:'SAR',totalAmount:20};
    const parent = {...common,orderType:'parent',id,status,storeIds,subOrderIds,items,address:{name:'PRIVATE'}};
    batch.set(root,parent);
    batch.set(db.doc('Users/isolated-buyer/Orders/'+id),parent);
    storeIds.forEach((storeId,i)=>{
      const split = {id:subOrderIds[i],parentOrderId:id,orderType:'sub',storeId,items:[items[i]]};
      batch.set(root.collection('SubOrders').doc(split.id),{...common,...split,...splits[storeId]});
    });
    orders.push({time,status,splits});
  }
  for(let i=0;i<26;i++) order(midnight,'processing',{[A]:{status:'processing',
    fulfillmentStage:i%2?'accepted':'preparing'}});
  order(midnight,'processing',{[A]:{status:'processing',fulfillmentStage:'readyForDelivery'},[B]:{status:'shipped'}});
  order(midnight,'shipped',{[B]:{status:'shipped'}});
  order(midnight,'delivered',{[A]:{status:'delivered'}});
  order(midnight,'cancelled',{[B]:{status:'cancelled'}});
  for (const time of [midnight-1,starts.week,starts.week-1,starts.month,starts.month-1,year,year-1,midnight+day]) {
    order(time,'delivered',{[B]:{status:'delivered'}});
  }
  await batch.commit();
}
function verify(data,range,storeId) {
  assert.deepEqual(Object.keys(data).sort(),['asOf','counts','range','total','trend']);
  assert.equal(data.range,range);
  const asOf = Date.parse(data.asOf);
  assert(asOf >= midnight && asOf < midnight+day, 'Rerun in one UTC+3 day');
  assert.equal(Date.parse(data.trend[0].start),starts[range]);
  const counts = {processing:0,shipped:0,delivered:0};
  const buckets = data.trend.map(()=>0);
  for(const row of orders) {
    const status = storeId ? row.splits[storeId]?.status : row.status;
    if (!status || status==='cancelled' || row.time<starts[range] || row.time>asOf) continue;
    counts[status]++;
    const local = new Date(row.time+offset);
    const index = range==='year'?local.getUTCMonth():range==='today'?local.getUTCHours():
      Math.floor((row.time-starts[range])/day);
    buckets[index]++;
  }
  assert.deepEqual(data.counts,counts);
  assert.equal(data.total,buckets.reduce((sum,n)=>sum+n,0));
  assert.deepEqual(data.trend.map(b=>{assert.deepEqual(Object.keys(b).sort(),['count','start']);return b.count}),buckets);
  return data.total;
}

async function run() {
  assert((await db.collection('Orders').limit(1).get()).empty,'Use a fresh isolated emulator');
  const admin = await actor('metrics-admin',true);
  const owner = await actor('metrics-owner');
  await seed();
  await assign(admin,'grant','metrics-owner',A);
  for (const range of Object.keys(starts)) {
    const total = verify(await metrics(admin,platform,range),range);
    const a = verify(await metrics(admin,store(A),range),range,A);
    const b = verify(await metrics(admin,store(B),range),range,B);
    assert.equal(a+b,total+1);
    assert.equal(verify(await metrics(owner,store(A),range),range,A),a);
    console.log('PASS',range,{total,a,b});
  }
  const recent = await call(admin,{operation:'orders.list',allStores:true,limit:4});
  assert.equal(recent.rows.length,4);
  assert(recent.after);
  assert.equal(verify(await metrics(admin,store(empty)),'today',empty),0);
  console.log('PASS independent of pagination, empty scope, status buckets, COD privacy and copy exclusion');
  await denied(metrics(null,platform),'UNAUTHENTICATED');
  await denied(metrics(owner,platform));
  await denied(metrics(owner,store(B)));
  await denied(metrics(admin,store('unknown')));
  await denied(metrics(admin,{...platform,...store(A)}));
  await denied(metrics(admin,{}));
  await denied(metrics(admin,platform,'custom'),'INVALID_ARGUMENT');
  await denied(metrics(owner,{...store(A),limit:1}),'INVALID_ARGUMENT');
  await assign(admin,'revoke','metrics-owner',A);
  await denied(metrics(owner,store(A)));
  await assign(admin,'grant','metrics-owner',A);
  await auth.setCustomUserClaims('metrics-admin',{});
  await denied(metrics(admin,platform));
  await auth.setCustomUserClaims('metrics-admin',{role:'admin'});
  console.log('PASS authentication, forged and ambiguous scope, unexpected fields, revoked membership and stale admin token');
  const bad = db.doc('Orders/metrics-invalid');
  try {
    await bad.set({orderType:'parent',status:'unknown',orderDate:new Date(midnight)});
    await denied(metrics(admin,platform),'DATA_LOSS');
    await bad.update({orderType:'sub',status:'processing'});
    await denied(metrics(admin,platform),'DATA_LOSS');
  } finally { await bad.delete(); }
  console.log('PASS malformed type or unknown state never returned as a complete total');
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>app.delete());
