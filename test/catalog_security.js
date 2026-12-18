// Run against the seeded loopback suite with <customer-root> as argv[2].
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const {app, db, login, call, assign, projectId} = require('./emulator_support');

const runId = randomUUID().slice(0, 8);
const report = {projectId, checks:[]};
const auth = {};
const exec = (who, collection, action, data = {}) =>
  call(auth[who], {operation:'catalog', collection, action, ...data});
const create = (who, collection, id, patch, extra) =>
  exec(who, collection, 'create', {id, patch, ...extra});
const update = (who, collection, id, revision, patch, extra) =>
  exec(who, collection, 'update', {id, revision, patch, ...extra});
const list = (who, collection, storeId) =>
  exec(who, collection, 'list', storeId ? {storeId} : {});
const pass = name => { report.checks.push(name); console.log('PASS',name); };
async function rejects(name, status, fn) {
  await assert.rejects(fn, error => error.status === status);
  pass(name + ' [' + status + ']');
}

async function main() {
  for (const who of ['admin','owner-a','owner-b','multi','customer','revoked']) auth[who] = await login(who);
  const store = 'security-store-' + runId;
  const parent = 'security-root-' + runId;
  const child = 'security-child-' + runId;
  const brand = 'security-brand-' + runId;

  await rejects('Anonymous listing','UNAUTHENTICATED',list('anonymous','Stores'));
  for (const who of ['customer','revoked']) {
    await rejects(who + ' store management denied','PERMISSION_DENIED',list(who,'Stores','store_01'));
  }
  await rejects('Owner cannot list without scope','PERMISSION_DENIED',list('owner-a','Stores'));
  await rejects('Forged store scope','PERMISSION_DENIED',list('owner-a','Stores','store_02'));
  assert.deepEqual((await list('owner-a','Stores','store_01')).map(d=>d.id),['store_01']);
  assert.deepEqual((await list('multi','Stores','store_02')).map(d=>d.id),['store_02']);
  pass('Owner and multi-owner lists resolve one authoritative store at a time');
  await rejects('Owner store creation','PERMISSION_DENIED',create('owner-a','Stores',store,{name:'Owner Store'}));
  await rejects('Invalid document identity','INVALID_ARGUMENT',create('admin','Stores','invalid/slash',{name:'Invalid'}));
  await rejects('Unknown collection rejected','INVALID_ARGUMENT',create('admin','stores',store,{name:'Invalid'}));
  await rejects('Invalid coordinate pair','INVALID_ARGUMENT',create('admin','Stores',store,{name:'Invalid',latitude:10}));
  await rejects('Browser blob URL rejected','INVALID_ARGUMENT',create('admin','Stores',store,{name:'Invalid',logo:'blob:foo'}));
  const pair = await Promise.allSettled([1,2].map(()=>create('admin','Stores',store,
    {name:'Security Store',latitude:14.5,longitude:49.1,isActive:true,isVerified:false})));
  assert.equal(pair.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(pair.find(r=>r.status==='rejected').reason.status,'ALREADY_EXISTS');
  const stored = await db.doc('Stores/'+store).get();
  assert.equal(stored.get('id'),store); assert.equal(stored.get('rating'),0);
  assert.equal(stored.get('geoPoint').latitude,14.5); assert.equal(stored.get('createdAt').constructor.name,'Timestamp');
  pass('One admin create committed across concurrent duplicate submissions');
  await rejects('Owner cannot self-assign','PERMISSION_DENIED',assign(auth['owner-a'],'grant','owner-a',store));
  await assign(auth.admin,'grant','owner-a',store);
  try {
    let [row] = await list('owner-a','Stores',store);
    for (const [field,value] of Object.entries({rating:99,reviewsCount:99,createdAt:'yesterday',
      isActive:false,isVerified:true,uid:'owner-a',description:'unsupported'})) {
      await rejects('Owner cannot patch '+field,'PERMISSION_DENIED',
        update('owner-a','Stores',store,row.revision,{[field]:value}));
    }
    await rejects('Owner B cannot edit owner A store','PERMISSION_DENIED',
      update('owner-b','Stores',store,row.revision,{name:'Other owner'}));
    await update('owner-a','Stores',store,row.revision,{name:'Owner permitted',phone:'1234'});
    let now = await db.doc('Stores/'+store).get();
    assert.equal(now.get('name'),'Owner permitted'); assert.equal(now.get('phone'),'1234');
    assert(now.get('createdAt').isEqual(stored.get('createdAt')));
    assert.equal(now.get('rating'),0); assert.equal(now.get('isVerified'),false);
    pass('Owner profile edit preserved protected fields');
    await rejects('Stale owner revision','ABORTED',update('owner-a','Stores',store,row.revision,{name:'Stale'}));
    [row] = await list('admin','Stores',store);
    await update('admin','Stores',store,row.revision,{isActive:false,isVerified:true});
    assert.equal((await list('admin','Stores',store))[0].isActive,false);
    assert.equal((await list('admin','Stores',store))[0].isVerified,true);
    pass('Administrator changed activation and verification');
  } finally { await assign(auth.admin,'revoke','owner-a',store); }
  const [row] = await list('admin','Stores',store);
  await rejects('Same owner token and fresh revision after revocation','PERMISSION_DENIED',
    update('owner-a','Stores',store,row.revision,{name:'Revoked'}));
  await rejects('Owner global category mutation','PERMISSION_DENIED',create('owner-a','Categories',parent,{name:'Denied'}));
  await rejects('Owner global brand mutation','PERMISSION_DENIED',create('owner-b','Brands',brand,{name:'Denied'}));
  await rejects('Invalid category parent','FAILED_PRECONDITION',
    create('admin','Categories',parent,{name:'Broken',parentId:'absent'}));
  await rejects('Self-referential category','FAILED_PRECONDITION',
    create('admin','Categories',parent,{name:'Broken',parentId:parent}));
  await create('admin','Categories',parent,{name:'Security root'});
  await create('admin','Categories',child,{name:'Security child',parentId:parent});
  const root = (await list('admin','Categories')).find(d=>d.id===parent);
  await rejects('Circular hierarchy','FAILED_PRECONDITION',
    update('admin','Categories',parent,root.revision,{parentId:child}));
  const fashion = (await list('admin','Categories')).find(d=>d.id==='women_dresses');
  await rejects('Referenced category deletion unavailable','PERMISSION_DENIED',
    exec('admin','Categories','delete',{id:fashion.id,revision:fashion.revision}));
  assert((await db.doc('ProductCategory/dress').get()).exists);
  assert.equal((await db.doc('Products/variable-02').get()).get('categoryId'),fashion.id);
  pass('Existing category relations and direct references preserved');
  await rejects('Invalid brand category','FAILED_PRECONDITION',
    create('admin','Brands',brand,{name:'Broken'},{categoryId:'absent'}));
  assert(!(await db.doc('Brands/'+brand).get()).exists);
  await create('admin','Brands',brand,{name:'Security Brand',isFeatured:true},{categoryId:child});
  const brandDoc = await db.doc('Brands/'+brand).get();
  assert.equal(brandDoc.get('Id'),brand);
  assert.equal(brandDoc.get('Name'),'Security Brand'); assert.equal(brandDoc.get('IsFeatured'),true);
  const current = (await list('admin','Brands')).find(d=>d.id===brand);
  assert.deepEqual(current.categories,[child]);
  const legacy = 'legacy-security-'+runId;
  await db.doc('BrandCategory/'+legacy).create({BrandId:brand,CategoryId:parent});
  await rejects('Duplicate canonical association','ALREADY_EXISTS',
    update('admin','Brands',brand,current.revision,{name:'Must not save'},{categoryId:child}));
  await rejects('Duplicate legacy association','ALREADY_EXISTS',
    update('admin','Brands',brand,current.revision,{name:'Must not save'},{categoryId:parent}));
  assert.equal((await db.doc('Brands/'+brand).get()).get('Name'),'Security Brand');
  pass('Invalid and duplicate relationship operations leave brand fields atomic');
  const rowBrand = (await list('owner-a','Brands','store_01')).find(d=>d.id===brand);
  assert.deepEqual(rowBrand.categories.sort(),[child,parent].sort());
  pass('Owner can consume shared brands and relationships');
  await rejects('Referenced brand deletion unavailable','PERMISSION_DENIED',exec('admin','Brands','delete',{id:'nabdh'}));
  assert.equal((await db.doc('Products/variable-02').get()).get('brand.id'),'nabdh');
  for (const [who, collection, id] of [['owner-a','Stores','store_01'],['owner-b','Categories',child],['customer','Brands',brand]]) {
    const url = 'http://127.0.0.1:8080/v1/projects/' + projectId + '/databases/(default)/documents/' + collection + '/' + id;
    const res = await fetch(url,{method:'PATCH',headers:{Authorization:'Bearer '+auth[who],'Content-Type':'application/json'},
      body:JSON.stringify({fields:{name:{stringValue:'SDK denied'}}})});
    assert.equal(res.status,403); await res.text();
    pass(who + ' direct ' + collection + ' write denied');
  }
}
main().catch(error=>{report.failure=String(error.stack); console.error(report.failure);process.exitCode=1;})
  .finally(async()=>{
    fs.mkdirSync('phase_12_3_evidence',{recursive:true});
    fs.writeFileSync('phase_12_3_evidence/security.json',JSON.stringify(report,null,2)+'\n');
    await app.delete();
  });
