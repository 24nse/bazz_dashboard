// Use the seeded, isolated dashboard Firebase emulators with <customer-root>.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const sharp = require('sharp');
const {app, db, login, call, assign, projectId} = require('./emulator_support');
const {writeMedia, cleanMedia} = require('../emulator/product_media');
const {writeProduct} = require('../build/phase12_2/emulators/functions/product_writer');
const bucketName = 'lipsak-97e24.firebasestorage.app';
process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199';
process.env.STORAGE_EMULATOR_HOST = 'http://127.0.0.1:9199';
const bucket = app.storage().bucket(bucketName);
const suffix = randomUUID().slice(0,8);
const report = {projectId, checks:[]};
const tokens = {};
const pass = name => { report.checks.push(name); console.log('PASS',name); };
async function rejected(name,status,request) {
  await assert.rejects(request,error=>error.status===status);
  pass(name+' ['+status+']');
}
const publish = (who,data) => call(tokens[who],{operation:'saveProduct',...data});
const revision = async id => (await db.doc('Products/'+id).get()).updateTime.valueOf();
const pathFor = id => 'ProductMedia/store_01/'+id+'/';
const objects = async prefix => (await bucket.getFiles({prefix}))[0];
const patch = {title:'Isolated product',description:'Actual backend write',sku:'P-01',
  categoryId:'men_shirts',brandId:'nabdh',price:16.75,salePrice:12.50,stock:7};

async function image(format,slot='thumbnail') {
  const bytes = await sharp({create:{width:8,height:8,channels:3,background:'#306f9a'}}).toFormat(format).toBuffer();
  return {slot,type:'image/'+format,name:'sample.'+format,base64:bytes.toString('base64')};
}
async function rawRead(url,token) {
  const response = await fetch(url,{headers:token ? {Authorization:'Firebase '+token} : {}});
  await response.arrayBuffer();
  return response.status;
}
function noToken(url) {
  const b=new URL(url);b.searchParams.delete('token');return b.href;
}
async function writer() {
  for (const who of ['admin','owner-a','owner-b','multi','customer','revoked']) tokens[who] = await login(who);
  const png=await image('png'), jpeg=await image('jpeg'), webp=await image('webp','gallery-1');
  const id = 'security-product-'+suffix;
  const data = {id,storeId:'store_01',patch,media:[png,webp]};
  await rejected('Signed-out publication','UNAUTHENTICATED',publish('anonymous',data));
  await rejected('Customer publication','PERMISSION_DENIED',publish('customer',data));
  await rejected('Revoked owner publication','PERMISSION_DENIED',publish('revoked',data));
  await rejected('Cross-store owner publication','PERMISSION_DENIED',publish('owner-b',data));
  await rejected('Forged owner store','PERMISSION_DENIED',publish('owner-a',{...data,storeId:'not-a-store'}));
  const inactive='inactive-'+suffix;
  await db.doc('Stores/'+inactive).create({isActive:false,name:'Inactive'});
  await rejected('Inactive store publication','FAILED_PRECONDITION',publish('admin',{...data,storeId:inactive}));
  for (const [field,v,status] of [['categoryId','absent','FAILED_PRECONDITION'],['brandId','absent','FAILED_PRECONDITION'],
    ['price',-1,'INVALID_ARGUMENT'],['price','10','INVALID_ARGUMENT'],['salePrice',99,'INVALID_ARGUMENT'],
    ['stock',1.5,'INVALID_ARGUMENT'],['stock',-1,'INVALID_ARGUMENT'],['storeId','store_02','INVALID_ARGUMENT'],
    ['productType','variable','INVALID_ARGUMENT'],['rating',5,'INVALID_ARGUMENT']]) {
    await rejected('Rejected product field '+field,status,publish('owner-a',{...data,patch:{...patch,[field]:v}}));
  }
  await rejected('Missing thumbnail','INVALID_ARGUMENT',publish('owner-a',{...data,media:[webp]}));
  for (const [name,media] of [
    ['Disguised text',{...png,base64:Buffer.from('text').toString('base64')}],
    ['Wrong extension',{...png,name:'image.webp'}],
    ['Wrong declared MIME',{...png,type:'image/webp',name:'image.webp'}],
    ['Unsupported format',{...png,type:'image/svg+xml',name:'image.svg'}],
    ['Truncated PNG',{...png,base64:Buffer.from(png.base64,'base64').subarray(0,48).toString('base64')}],
    ['Oversized image',{...png,base64:Buffer.alloc(5*1024*1024+1).toString('base64')}],
  ]) {
    await rejected(name,'INVALID_ARGUMENT',publish('owner-a',{...data,media:[media]}));
  }
  await rejected('Invalid gallery prevents all uploads','INVALID_ARGUMENT',
    publish('owner-a',{...data,media:[png,{...webp,base64:'eA=='}]}));
  assert.equal((await objects(pathFor(id))).length,0);
  assert(!(await db.doc('Products/'+id).get()).exists);
  pass('Rejected media and product fields left no Storage objects or public documents');

  await publish('owner-a',data);
  const first = await db.doc('Products/'+id).get();
  const before = first.data();
  assert.equal(before.storeId,'store_01');
  assert.equal(before.stock,7);
  assert.equal(before.brand.id,'nabdh');
  assert.equal(before.images.length,2);
  assert.equal(await rawRead(before.thumbnail),200);
  assert.equal(await rawRead(before.images[1]),200);
  assert.equal((await objects(pathFor(id))).length,2);
  pass('Owner published a complete product and downloadable PNG/WebP objects');
  const noTokenUrl = noToken(before.thumbnail);
  assert.equal(await rawRead(noTokenUrl),403);
  assert.equal(await rawRead(noTokenUrl,tokens['owner-a']),403);
  assert.equal(await rawRead(noTokenUrl,tokens['owner-b']),403);
  const objectName = decodeURIComponent(new URL(noTokenUrl).pathname.split('/o/').at(-1));
  const api = 'http://127.0.0.1:9199/v0/b/'+bucketName+'/o';
  for (const who of ['owner-a','owner-b','customer','admin']) {
    const response=await fetch(api+'?uploadType=media&name='+encodeURIComponent(objectName),{
      method:'POST',headers:{Authorization:'Firebase '+tokens[who],'Content-Type':'image/png'},
      body:Buffer.from(png.base64,'base64'),
    });
    assert.equal(response.status,403,who);await response.text();
  }
  pass('New prefix blocks direct reads and writes for anonymous, vendor and browser admin sessions');
  const initialRevision=first.updateTime.valueOf();
  await rejected('Duplicate publication','ALREADY_EXISTS',publish('owner-a',data));
  await rejected('Cross-store product edit','PERMISSION_DENIED',
    publish('owner-b',{...data,storeId:'store_02',revision:initialRevision,patch:{title:'Denied'},media:[]}));
  await rejected('Stock injection on edit','INVALID_ARGUMENT',publish('owner-a',{...data,revision:initialRevision,patch:{stock:123}}));
  // Use the same field placement as the customer order transaction. No checkout call.
  await first.ref.update({stock:6});
  await rejected('Stale edit after stock change','ABORTED',
    publish('owner-a',{...data,revision:initialRevision,patch:{title:'Stale'},media:[]}));
  await publish('owner-a',{...data,revision:await revision(id),patch:{title:'Updated',categoryId:'fashion'},media:[jpeg]});
  const after=(await first.ref.get()).data();
  assert.equal(after.stock,6);assert.equal(after.title,'Updated');
  assert.notEqual(after.thumbnail,before.thumbnail);
  assert.equal(await rawRead(after.thumbnail),200);
  assert.equal(await rawRead(before.thumbnail),200);
  assert(after.images.includes(before.images[1]));
  const links=(await db.collection('ProductCategory').where('productId','==',id).get()).docs.map(d=>d.data().categoryId);
  assert.deepEqual(links,['fashion']);
  pass('Replacement preserved stock and gallery, retained old media, and atomically moved primary category');

  const legacyRef=db.doc('ProductCategory/legacy-product-'+suffix);
  await legacyRef.create({ProductId:id,CategoryId:'men_shirts'});
  await publish('owner-a',{...data,revision:await revision(id),patch:{categoryId:'men_shirts'},media:[]});
  const normalized=(await legacyRef.get()).data();
  assert.equal(normalized.productId,id);assert.equal(normalized.categoryId,'men_shirts');
  assert.equal(normalized.ProductId,id);assert.equal(normalized.CategoryId,'men_shirts');
  assert.equal((await db.collection('ProductCategory').where('productId','==',id).get()).size,1);
  pass('Legacy primary relation was reused and made visible to the canonical category query');

  const adminId='admin-product-'+suffix;
  await publish('admin',{...data,id:adminId,media:[jpeg]});
  assert((await db.doc('Products/'+adminId).get()).exists);
  await publish('admin',{...data,id:adminId,revision:await revision(adminId),patch:{title:'Administrator update'},media:[]});
  assert.equal((await db.doc('Products/'+adminId).get()).get('title'),'Administrator update');
  pass('Platform administrator published and edited a JPEG product');
  const existing=await db.doc('Products/variable-02').get();
  const variable={id:existing.id,storeId:'store_02',revision:existing.updateTime.valueOf(),patch:{description:'Variable metadata'},media:[]};
  await rejected('Variable price changes denied','INVALID_ARGUMENT',
    publish('owner-b',{...variable,patch:{price:123}}));
  await rejected('Variation injection denied','INVALID_ARGUMENT',
    publish('owner-b',{...variable,patch:{productVariations:[]}}));
  await publish('owner-b',variable);
  const current=(await existing.ref.get()).data();
  assert.deepEqual(current.productVariations,existing.get('productVariations'));
  assert.deepEqual(current.productAttributes,existing.get('productAttributes'));
  assert.equal(current.stock,existing.get('stock')); assert.equal(current.price,existing.get('price'));
  pass('Variable metadata edit preserved all sale and variation fields');

  await assign(tokens.admin,'revoke','owner-a','store_01');
  try {
    await rejected('Same token cannot replace images after revocation','PERMISSION_DENIED',
      publish('owner-a',{...data,revision:await revision(id),patch:{title:'Revoked'},media:[png]}));
  } finally { await assign(tokens.admin,'grant','owner-a','store_01'); }
  assert.equal((await first.ref.get()).get('title'),'Updated');
  pass('Revoked replacement left the published product intact');

  const raceId='race-product-'+suffix;
  const race=await Promise.allSettled([publish('owner-a',{...data,id:raceId}),publish('owner-a',{...data,id:raceId})]);
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(race.find(r=>r.status==='rejected').reason.status,'ALREADY_EXISTS');
  assert.equal((await db.collection('ProductCategory').where('productId','==',raceId).get()).size,1);
  assert.equal((await objects(pathFor(raceId))).length,2);
  pass('Concurrent duplicate publication committed one document and cleaned any rejected attempt');

  // Observe real Storage between successful upload and the Firestore transaction.
  // Revoke through the existing callable during that interval with no production failpoint.
  const pendingId='pending-product-'+suffix;
  const pendingRef=db.doc('Products/'+pendingId);
  const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
  const actor={uid:'owner-a',admin:false};
  try {
    await assert.rejects(writeProduct({db,app,actor,data:{...data,id:pendingId},fail,
      docId:id=>id, fields:()=>{}, deny:()=>fail('permission-denied','Denied'),
      valid:doc=>doc.exists && doc.get('role')==='owner',
      async authenticate() {
        const pending=await objects(pathFor(pendingId));
        assert.equal(pending.length,2);
        assert(!(await pendingRef.get()).exists);
        const url='http://127.0.0.1:9199/v0/b/'+bucketName+'/o/'+encodeURIComponent(pending[0].name)+'?alt=media';
        assert.equal(await rawRead(url),403);
        assert.equal(await rawRead(url,tokens['owner-b']),403);
        pass('Pending media exists in Storage while direct public and cross-store reads fail');
        await assign(tokens.admin,'revoke','owner-a','store_01');
        return actor;
      },
    }),error=>error.code==='permission-denied');
    assert(!(await pendingRef.get()).exists);
    assert.equal((await objects(pathFor(pendingId))).length,0);
    pass('Membership revoked between upload and commit denied publication and cleaned the attempt');
  } finally { await assign(tokens.admin,'grant','owner-a','store_01'); }

  // Inject a Storage write failure with the real media helper and no backend test switch.
  const attempted=[], removed=[];
  const fakeBucket={file(name){return {name,async save(){if(name.includes('gallery'))throw Error('write failed');},
    async delete(){removed.push(name);}}}};
  await assert.rejects(writeMedia(fakeBucket,'store_01','partial',[{...png,bytes:Buffer.from(png.base64,'base64'),extension:'png'},
    {...webp,bytes:Buffer.from(webp.base64,'base64'),extension:'webp'}],attempted),/write failed/);
  await cleanMedia(attempted);
  assert.deepEqual(removed,attempted.map(file=>file.name));
  pass('Partial Storage failure cleanup targeted only the current attempt');
}
writer().catch(error=>{report.failure=String(error.stack);console.error(report.failure);process.exitCode=1;})
  .finally(async()=>{
    fs.mkdirSync('phase_12_4_evidence',{recursive:true});
    fs.writeFileSync('phase_12_4_evidence/security.json',JSON.stringify(report,null,2)+'\n');
    await app.delete();
  });
