const test=require('node:test');
const assert=require('node:assert/strict');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {records}=require('../repository');
test('only publication updates the reader snapshot; simultaneous writers conflict',async()=>{
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST,'Run with firebase emulators:exec');
  const app=initializeApp({projectId:'demo-codingnakta'});
  const db=getFirestore(app);
  try {
    const articles=records(db),id='test-'+crypto.randomUUID();
    const data={title:'테스트',body:'임시 본문',summary:'노트',tags:['React'],revision:0,action:'draft'};
    await articles.save(id,data);
    assert.equal((await articles.read(id,true)).body,'임시 본문');
    await assert.rejects(articles.read(id,false),{status:404});
    const writes=await Promise.allSettled([1,2].map(()=>articles.save(id,{...data,revision:1,action:'publish',body:'공개 본문'})));
    assert.equal(writes.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(writes.find(r=>r.status==='rejected').reason.status,409);
    await articles.save(id,{...data,revision:2,body:'다음 초안'});
    assert.equal((await articles.read(id,false)).body,'공개 본문');
    assert.equal((await articles.read(id,true)).body,'다음 초안');
    assert.ok((await articles.list(false)).some(p=>p.slug===id));
  } finally {await db.terminate();await deleteApp(app);}
});

test('direct client cannot read or write the editor database', async()=>{
  const host=process.env.FIRESTORE_EMULATOR_HOST;
  assert.ok(host);
  const endpoint='http://'+host+'/v1/projects/demo-codingnakta/databases/(default)/documents/articles/secret';
  const read=await fetch(endpoint);
  assert.equal(read.status,403);
  const write=await fetch(endpoint,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:{title:{stringValue:'denied'}}})});
  assert.equal(write.status,403);
});
