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

test('seed deletion and unpublication persist in Firestore without resurrecting bundled content',async()=>{
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST);
  const app=initializeApp({projectId:'demo-codingnakta'},'deletion-tests');
  const db=getFirestore(app);
  const seed=require('../seeds.json')[0];
  const ref=db.collection('articles').doc(seed.slug);
  try {
    await ref.delete();
    const data=records(db),original=await data.read(seed.slug,true);
    await data.save(seed.slug,{...original,action:'unpublish'});
    await assert.rejects(data.read(seed.slug,false),{status:404});
    assert.ok(!(await data.list(false)).some(p=>p.slug===seed.slug));
    assert.equal((await data.read(seed.slug,true)).body,original.body);
    await assert.rejects(data.remove(seed.slug,{revision:0}),{status:409});
    await data.remove(seed.slug,{revision:1});
    await assert.rejects(data.read(seed.slug,true),{status:404});
    await assert.rejects(data.save(seed.slug,{...original,revision:2,action:'publish'}),{status:404});
    assert.ok(!(await data.list(true)).some(p=>p.id===seed.slug));
  } finally {await ref.delete();await db.terminate();await deleteApp(app);}
});

test('home intro and formatted posts persist independently in Firestore', async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST);
  const { homepageProfile } = require('../profile');
  const app = initializeApp({projectId:'demo-codingnakta'}, 'intro-and-rich-text');
  const db = getFirestore(app);
  try {
    const profile = homepageProfile(db);
    const initial = await profile.read();
    const next = {...initial, headline:'저장한 제목', description:'첫 줄\n둘째 줄'};
    const saved = await profile.save(next);
    assert.deepEqual(await homepageProfile(db).read(), saved);
    await assert.rejects(profile.save(next), {status:409});

    const id = 'rich-' + crypto.randomUUID();
    const html = '<p><strong>기록</strong> <mark style="background-color:#fff09e">강조</mark></p>';
    await records(db).save(id, {title:'에디터',summary:'',tags:[],revision:0,action:'publish',bodyFormat:'html',body:html});
    const published = await records(db).read(id, false);
    assert.equal(published.bodyFormat, 'html');
    assert.equal(published.body, html);
  } finally {
    await db.terminate();
    await deleteApp(app);
  }
});
