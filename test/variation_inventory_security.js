// Secure variation and movement checks against the local unified emulator suite.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const sharp=require('sharp');
const {app,db,login,call,assign,projectId}=require('./emulator_support');
const report={projectId,checks:[]};
const tokens={};
const pass=name=>{report.checks.push(name);console.log('PASS',name);};
async function denied(name,status,request){await assert.rejects(request,e=>e.status===status);pass(name+' ['+status+']');}
const run=(who,data)=>call(tokens[who],data);
const variant=(id,options,extra={})=>({id,sku:'SKU-'+id,price:25.25,salePrice:19.5,openingStock:6,attributeValues:options,...extra});
const attrs=[{name:'Color',values:['Black','White']},{name:'Size',values:['M','L']}];
const rows=[variant('black-m',{Color:'Black',Size:'M'}),variant('white-m',{Color:'White',Size:'M'},{openingStock:0})];
const base={title:'Security variable',sku:'SECURITY-VARIABLE',categoryId:'fashion',brandId:'nabdh'};
const id='variation-test-'+randomUUID();
const ref=db.doc('Products/'+id);
const adjust=(who,extra={})=>run(who,{
  operation:'inventory',action:'adjust',storeId:'store_01',id,variationId:'black-m',
  requestId:randomUUID(),type:'stock-in',quantity:2,reason:'Counted and received additional stock',...extra,
});
const stock=async()=>(await ref.get()).get('productVariations').find(row=>row.id==='black-m').stock;

async function main(){
  for(const who of ['admin','owner-a','owner-b','multi','customer','revoked'])tokens[who]=await login(who);
  const bytes=await sharp({create:{width:10,height:8,channels:3,background:'#435678'}}).png().toBuffer();
  const image={slot:'thumbnail',name:'main.png',type:'image/png',base64:bytes.toString('base64')};
  const create={operation:'saveProduct',productType:'variable',id,storeId:'store_01',patch:base,
    media:[image],variations:{attributes:attrs,rows}};
  for(const who of ['owner-b','customer','revoked'])
    await denied(who+' variable publication','PERMISSION_DENIED',run(who,create));
  await denied('Anonymous movement','UNAUTHENTICATED',adjust('anonymous'));
  await denied('Forged store at publication','PERMISSION_DENIED',run('owner-a',{...create,storeId:'store_02'}));
  await denied('Unsupported type','INVALID_ARGUMENT',run('owner-a',{...create,productType:'bundle'}));
  await denied('Variable top-level price injection','INVALID_ARGUMENT',run('owner-a',{...create,patch:{...base,price:8}}));
  const invalid=[
    ['Duplicate attribute',[...attrs,{name:' Color ',values:['Green']}],rows],
    ['Duplicate option',[{name:'Color',values:['Black',' Black ']},attrs[1]],rows],
    ['Duplicate map with different order',attrs,[rows[0],variant('different',{Size:'M',Color:'Black'})]],
    ['Duplicate ID',attrs,[rows[0],{...rows[1],id:'black-m'}]],
    ['Duplicate SKU',attrs,[rows[0],{...rows[1],sku:rows[0].sku}]],
    ['Missing attribute',attrs,[variant('small',{Color:'Black'})]],
    ['Undeclared option',attrs,[variant('small',{Color:'Gray',Size:'M'})]],
    ['Invalid stable ID',attrs,[variant('inventory|id',{Color:'Black',Size:'M'})]],
    ['Sub-cent price',attrs,[{...rows[0],price:25.251}]],
    ['Invalid sale',attrs,[{...rows[0],salePrice:27}]],
    ['Negative opening stock',attrs,[{...rows[0],openingStock:-2}]],
    ['Zero-priced stocked offer',attrs,[{...rows[0],price:0,salePrice:0}]],
    ['Unbounded combination set',[{name:'Color',values:Array.from({length:8},(_,i)=>'C'+i)},
      {name:'Size',values:Array.from({length:7},(_,i)=>'S'+i)}],rows],
  ];
  for(const [name,attributes,variations] of invalid)
    await denied(name,'INVALID_ARGUMENT',run('owner-a',{...create,variations:{attributes,rows:variations}}));
  await denied('Forged variation media slot','INVALID_ARGUMENT',
    run('owner-a',{...create,media:[image,{...image,slot:'variation-24'}]}));
  await denied('Invalid variation media bytes','INVALID_ARGUMENT',
    run('owner-a',{...create,media:[image,{...image,slot:'variation-0',base64:'eA=='}]}));
  assert(!(await ref.get()).exists);
  pass('Rejected variations left no public product');
  await run('owner-a',{...create,media:[image,{...image,slot:'variation-0'}]});
  const first=await ref.get();
  assert.equal(first.get('productType'),'variable');
  assert.equal(first.get('stock'),6);
  assert.equal(first.get('price'),25.25);
  assert.equal(first.get('salePrice'),19.5);
  assert.equal((await ref.collection('InventoryMovements').get()).size,2);
  let reply=await fetch(first.get('productVariations')[0].image);
  assert.equal(reply.status,200);await reply.arrayBuffer();
  pass('Authorized variable write created the matching price projection, aggregate stock, private openings and a valid variation image');

  const current=()=>run('owner-a',{operation:'inventory',action:'read',id,storeId:'store_01'});
  for(const who of ['owner-b','customer','revoked'])
    await denied(who+' inventory mutation','PERMISSION_DENIED',adjust(who));
  await denied('Wrong-store movement history','PERMISSION_DENIED',
    run('owner-b',{operation:'inventory',action:'read',id,storeId:'store_02'}));
  await denied('Unknown variation adjustment','FAILED_PRECONDITION',adjust('owner-a',{variationId:'invented'}));
  await denied('Missing variation target','INVALID_ARGUMENT',adjust('owner-a',{variationId:''}));
  await denied('Invalid quantity','INVALID_ARGUMENT',adjust('owner-a',{quantity:1.5}));
  await denied('Invalid reason','INVALID_ARGUMENT',adjust('owner-a',{reason:'1'}));
  await denied('Insufficient stock','FAILED_PRECONDITION',adjust('owner-a',{type:'stock-out',quantity:7}));
  assert.equal(await stock(),6);
  assert.equal((await current()).movements.length,2);
  pass('Rejected adjustments left stock and movements unchanged');

  const url='http://127.0.0.1:8080/v1/projects/'+projectId+'/databases/(default)/documents/'+ref.path+'/InventoryMovements/opening-black-m';
  for(const who of ['anonymous','owner-a','admin']){
    const headers=tokens[who]?{Authorization:'Bearer '+tokens[who]}:{};
    for(const method of ['GET','PATCH']){
      const response=await fetch(url,{method,headers:{...headers,'Content-Type':'application/json'},
        body:method==='PATCH'?JSON.stringify({fields:{delta:{integerValue:'999'}}}):undefined});
      assert.equal(response.status,403);await response.text();
    }
  }
  pass('Movement documents deny public, owner and administrator direct SDK reads and writes');

  const requestId=randomUUID();
  const twice=await Promise.all([adjust('owner-a',{requestId}),adjust('owner-a',{requestId})]);
  assert.equal(await stock(),8);assert.deepEqual(twice.map(r=>r.replayed).sort(),[false,true]);
  assert.equal(twice[0].resulting,8);assert.equal(twice[1].resulting,8);
  await denied('Same movement ID with different delta','ALREADY_EXISTS',adjust('owner-a',{requestId,quantity:3}));
  await denied('Same movement ID with different authorized operator','ALREADY_EXISTS',adjust('admin',{requestId}));
  pass('Concurrent duplicate movement applied once and returned the original result');

  const edit={operation:'saveProduct',id,storeId:'store_01',revision:first.updateTime.valueOf(),
    patch:{},media:[],
    variations:{attributes:attrs,rows:rows.map(({openingStock,...row})=>row)}};
  await denied('Stock change invalidated editor revision','ABORTED',run('owner-a',edit));
  edit.revision=(await ref.get()).updateTime.valueOf();
  await denied('Published variation cannot be removed','FAILED_PRECONDITION',run('owner-a',
    {...edit,variations:{attributes:attrs,rows:[edit.variations.rows[0]]}}));
  await denied('Published ID cannot be reused for a different combination','FAILED_PRECONDITION',run('owner-a',
    {...edit,variations:{attributes:attrs,rows:[{...edit.variations.rows[0],attributeValues:{Color:'Black',Size:'L'}},edit.variations.rows[1]]}}));
  await denied('Opening stock on published variation','INVALID_ARGUMENT',run('owner-a',
    {...edit,variations:{attributes:attrs,rows}}));
  await denied('Product type conversion','INVALID_ARGUMENT',run('owner-a',{...edit,productType:'simple'}));

  const next=[...edit.variations.rows,variant('black-l',{Color:'Black',Size:'L'},{openingStock:3})];
  await run('owner-a',{...edit,variations:{attributes:attrs,rows:next}});
  const followed=await current();assert.equal(followed.total,11);
  assert.equal(followed.movements.filter(m=>m.type==='opening').length,3);
  assert.equal(await stock(),8);
  pass('Adding a combination preserved existing stock and recorded only new opening stock');
  const latest=await ref.get();
  const oldImage=latest.get('productVariations')[0].image;
  const webp=await sharp({create:{width:9,height:7,channels:3,background:'#957643'}}).webp().toBuffer();
  await run('owner-a',{...edit,revision:latest.updateTime.valueOf(),
    variations:{attributes:attrs,rows:next.map(({openingStock,...row})=>row)},
    media:[{slot:'variation-0',name:'replacement.webp',type:'image/webp',base64:webp.toString('base64')}],
  });
  const replaced=(await ref.get()).get('productVariations')[0];
  assert.equal(replaced.id,'black-m');assert.equal(replaced.stock,8);assert.notEqual(replaced.image,oldImage);
  for(const url of [oldImage,replaced.image]){
    const response=await fetch(url);assert.equal(response.status,200);await response.arrayBuffer();
  }
  pass('Variation image replacement kept identity and stock, and retained the old shared object');

  const platform=await adjust('admin',{type:'stock-out',quantity:1});
  assert.equal(platform.resulting,7);assert.equal(await stock(),7);
  pass('Administrator recorded an authorized platform Stock Out');
  await assign(tokens.admin,'revoke','owner-a','store_01');
  try {
    await denied('Revoked token cannot replay a movement','PERMISSION_DENIED',adjust('owner-a',{requestId}));
    await denied('Revoked token cannot view protected history','PERMISSION_DENIED',current());
  } finally {await assign(tokens.admin,'grant','owner-a','store_01');}
}
main().catch(error=>{report.failure=String(error.stack);console.error(report.failure);process.exitCode=1;})
  .finally(async()=>{
    fs.mkdirSync('phase_13_evidence',{recursive:true});
    fs.writeFileSync('phase_13_evidence/security.json',JSON.stringify(report,null,2)+'\n');
    await app.delete();
  });
