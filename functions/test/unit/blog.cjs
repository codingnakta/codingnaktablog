const test=require('node:test');
const assert=require('node:assert/strict');
const {mkdtemp,writeFile,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {records}=require('../../repository');
const {projectRecords}=require('../../projects');
const {createBlogHandler}=require('../../handler');
const seeds=require('../../seeds.json');
const {memoryDb}=require('./helpers.cjs');
const draft={title:'새 글',summary:'요약',body:'비공개 초안',tags:['Node'],revision:0,action:'draft'};

test('drafts stay private; unpublish preserves draft; stale writes conflict',async()=>{
 const data=records(memoryDb());
 await data.save('new-post',draft);
 await assert.rejects(data.read('new-post',false),{status:404});
 assert.ok(!(await data.list(false)).some(p=>p.slug==='new-post'));
 await data.save('new-post',{...draft,revision:1,action:'publish',body:'공개 본문'});
 await data.save('new-post',{...draft,revision:2});
 assert.equal((await data.read('new-post',false)).body,'공개 본문');
 await assert.rejects(data.save('new-post',{...draft,revision:2}),{status:409});
 await data.save('new-post',{...draft,revision:3,action:'unpublish'});
 assert.equal((await data.read('new-post',true)).body,draft.body);
 await assert.rejects(data.read('new-post',false),{status:404});
 assert.ok(!(await data.list(false)).some(p=>p.slug==='new-post'));
 await data.save('new-post',{...draft,revision:4,action:'publish'});
 assert.equal((await data.read('new-post',false)).body,draft.body);
});

test('seed unpublication and deletion survive repeated reads and stale tabs',async()=>{
 const data=records(memoryDb()),id=seeds[0].slug;
 const seed=await data.read(id,true);
 await data.save(id,{...seed,action:'unpublish'});
 assert.ok(!(await data.list(false)).some(p=>p.slug===id));
 assert.equal((await data.read(id,true)).live,false);
 await assert.rejects(data.read(id,false),{status:404});
 await assert.rejects(data.remove(id,{revision:0}),{status:409});
 await data.remove(id,{revision:1});
 for(const editor of [true,false]) {
  await assert.rejects(data.read(id,editor),{status:404});
  assert.ok(!(await data.list(editor)).some(p=>(p.id??p.slug)===id));
 }
 await assert.rejects(data.save(id,{...seed,revision:2,action:'publish'}),{status:404});
 await assert.rejects(data.remove(id,{revision:2}),{status:404});
});

test('untouched seeds and new draft articles can be deleted; revisions are required',async()=>{
 const data=records(memoryDb()),id=seeds[1].slug;
 await assert.rejects(data.remove(id,{}),{status:400});
 await assert.rejects(data.remove('missing',{revision:0}),{status:404});
 await data.remove(id,{revision:0});
 await assert.rejects(data.read(id,false),{status:404});
 await data.save('draft-post',draft);
 await data.remove('draft-post',{revision:1});
 await assert.rejects(data.read('draft-post',true),{status:404});
});

const owner={email:'owner@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Date.now()/1000};
function fixture(site) {
 const db=memoryDb();
 const auth={
  verifySessionCookie:async cookie=>{if(cookie!=='owner') throw Error('invalid');return owner;},
  verifyIdToken:async token=>token==='owner'?owner:{...owner,email:'visitor@example.test'},
  createSessionCookie:async()=> 'owner'
 };
 return {data:records(db),handler:createBlogHandler({db,auth,ownerEmail:()=>owner.email,isEmulator:true,site})};
}
async function request(handler,path,{method='GET',cookie,body,origin='http://localhost:5000'}={}) {
 const url=new URL(path,'http://localhost');
 const headers={'content-type':'application/json',origin,...(cookie?{cookie:'__session='+cookie}:{})};
 const req={method,path:url.pathname,originalUrl:path,query:Object.fromEntries(url.searchParams),headers,body,
  get:name=>headers[name],is:type=>headers['content-type']===type};
 const result={status:200,headers:{}};
 const res={set(k,v){result.headers[k]=v;return this;},status(code){result.status=code;return this;},
  json(data){result.body=data;return this;},redirect(code,location){result.status=code;result.location=location;return this;},
  type(type){result.type=type;return this;},send(body){result.body=body;return this;},
  sendFile(file){result.file=file;return this;},cookie(){result.cookie=true;return this;},clearCookie(){return this;}};
 await handler(req,res);
 return result;
}

test('anonymous readers see published posts and RSS, never drafts or editor writes',async()=>{
 const {handler,data}=fixture();
 await data.save('private-post',draft);
 for(const [method,body] of [['GET'],['PUT',draft],['DELETE',{revision:0}]]) {
  assert.equal((await request(handler,'/api/editor?id=private-post',{method,body})).status,401);
 }
 assert.equal((await request(handler,'/editor/')).status,302);
 assert.equal((await request(handler,'/api/posts?id=private-post')).status,404);
 assert.equal((await request(handler,'/api/posts',{method:'PUT',body:draft})).status,405);
 assert.equal((await request(handler,'/api/posts',{method:'DELETE',body:{revision:0}})).status,405);
 assert.equal((await request(handler,'/api/posts')).status,200);
 assert.equal((await request(handler,'/api/session')).body.owner,false);
 const feed=await request(handler,'/feed.xml');
 assert.equal(feed.status,200);assert.ok(feed.body.includes('<rss'));
 assert.ok(!feed.body.includes(draft.title));
});

test('only owner sessions can publish, unpublish and delete; CSRF origins are checked',async()=>{
 const {handler}=fixture(),path='/api/editor?id=owner-post';
 assert.equal((await request(handler,'/api/login',{method:'POST',body:{token:'visitor'}})).status,403);
 assert.equal((await request(handler,'/api/login',{method:'POST',body:{token:'owner'}})).cookie,true);
 assert.equal((await request(handler,path,{method:'PUT',cookie:'invalid',body:draft})).status,401);
 assert.equal((await request(handler,path,{method:'PUT',cookie:'owner',origin:'https://evil.example',body:draft})).status,403);
 assert.equal((await request(handler,path,{method:'PUT',cookie:'owner',body:{...draft,action:'publish'}})).status,200);
 assert.equal((await request(handler,'/api/posts?id=owner-post')).body.body,draft.body);
 assert.equal((await request(handler,path,{method:'PUT',cookie:'owner',body:{...draft,revision:1,action:'unpublish'}})).status,200);
 assert.equal((await request(handler,'/api/posts?id=owner-post')).status,404);
 assert.equal((await request(handler,path,{cookie:'owner'})).body.body,draft.body);
 assert.equal((await request(handler,path,{method:'DELETE',cookie:'owner',body:{revision:1}})).status,409);
 assert.equal((await request(handler,path,{method:'DELETE',cookie:'owner',body:{revision:2}})).status,200);
 assert.equal((await request(handler,path,{cookie:'owner'})).status,404);
});

test('deleted seeds disappear from RSS and direct addresses',async()=>{
 const site=await mkdtemp(join(tmpdir(),'blog-site-'));
 try {
  await writeFile(join(site,'index.html'),'home');
  const {handler}=fixture(site),id=seeds[0].slug;
  assert.equal((await request(handler,'/')).file,join(site,'index.html'));
  assert.equal((await request(handler,'/api/posts?id='+id)).status,200);
  const deleted=await request(handler,'/api/editor?id='+id,{method:'DELETE',cookie:'owner',body:{revision:0}});
  assert.equal(deleted.status,200);
  assert.ok(!(await request(handler,'/api/posts')).body.some(p=>p.slug===id));
  assert.ok(!(await request(handler,'/feed.xml')).body.includes(seeds[0].title));
  assert.equal((await request(handler,'/posts/'+id+'/')).status,404);
  assert.equal((await request(handler,'/read/?id='+id)).status,404);
 } finally {await rm(site,{recursive:true,force:true});}
});

test('home intro is public, editable by its owner, and rejects stale updates', async () => {
  const {handler} = fixture();
  const path = '/api/profile';
  const initial = (await request(handler, path)).body;
  assert.equal(initial.headline, '오늘도 코딩하는 낙타.');
  const body = {...initial, headline:'새로운 소개', description:'첫 줄\n둘째 줄'};
  assert.equal((await request(handler, path, {method:'PUT', body})).status, 401);
  assert.equal((await request(handler, '/mypage/')).status, 302);
  assert.equal((await request(handler, path, {method:'PUT', cookie:'owner', body:{...body, headline:' '}})).status, 400);
  const saved = await request(handler, path, {method:'PUT', cookie:'owner', body});
  assert.equal(saved.status, 200);
  assert.deepEqual((await request(handler, path)).body, {...body, revision:1});
  assert.equal((await request(handler, path, {method:'PUT', cookie:'owner', body})).status, 409);
  assert.equal((await request(handler, '/api/posts?id=homepage')).status, 404);
});

test('visual formatting survives draft and publication without changing legacy bodies', async () => {
  const data = records(memoryDb());
  const html = '<p><strong>굵게</strong> <span style="color:#24579a">파랑</span> <mark style="background-color:#fff09e">강조</mark> <a href="https://example.com">링크</a></p>';
  await data.save('formatted', {...draft, bodyFormat:'html', body:html});
  assert.equal((await data.read('formatted',true)).bodyFormat,'html');
  await assert.rejects(data.read('formatted',false), {status:404});
  await data.save('formatted', {...draft, bodyFormat:'html', body:html, revision:1, action:'publish'});
  assert.equal((await data.read('formatted',false)).body,html);
  await assert.rejects(data.save('empty', {...draft, bodyFormat:'html', body:'<p><br></p>', action:'publish'}), {status:400});
  const legacy = await data.read(seeds[0].slug,true);
  assert.equal(legacy.body,seeds[0].body);
  assert.equal(legacy.bodyFormat,undefined);
});

test('categories are public, owner-editable, two levels deep, and reject stale updates', async () => {
  const {handler} = fixture();
  const path = '/api/categories';
  assert.deepEqual((await request(handler, path)).body, {items:[], revision:0});
  const items = [
    {id:'dev', name:' 개발 ', parent:null},
    {id:'react', name:'React', parent:'dev'},
    {id:'life', name:'일상', parent:null}
  ];
  assert.equal((await request(handler, path, {method:'PUT', body:{items, revision:0}})).status, 401);
  const saved = await request(handler, path, {method:'PUT', cookie:'owner', body:{items, revision:0}});
  assert.equal(saved.status, 200);
  assert.equal(saved.body.items[0].name, '개발');
  assert.deepEqual((await request(handler, path)).body, saved.body);
  assert.equal((await request(handler, path, {method:'PUT', cookie:'owner', body:{items, revision:0}})).status, 409);
  const invalid = [
    [...items, {id:'hooks', name:'Hooks', parent:'react'}],
    [{id:'react', name:'React', parent:'dev'}, {id:'dev', name:'개발', parent:null}],
    [...items, {id:'dev', name:'중복', parent:null}],
    [...items, {id:'vue', name:'react', parent:'dev'}],
    [{id:'Bad Id', name:'이름', parent:null}],
    [{id:'empty', name:'  ', parent:null}],
    Array.from({length:61}, (_, i) => ({id:'c'+i, name:'카테고리'+i, parent:null}))
  ];
  const described = await request(handler, path, {method:'PUT', cookie:'owner',
    body:{items:[{...items[0], description:'  만들면서 배운 것  '}, items[1], {...items[2], description:''}], revision:1}});
  assert.equal(described.status, 200);
  assert.equal(described.body.items[0].description, '만들면서 배운 것');
  assert.equal('description' in described.body.items[2], false);
  invalid.push(
    [{...items[0], description:'x'.repeat(61)}, items[1], items[2]],
    [items[0], {...items[1], description:'하위 부제'}, items[2]],
    [{...items[0], description:42}, items[1], items[2]]
  );
  for (const body of invalid) {
    assert.equal((await request(handler, path, {method:'PUT', cookie:'owner', body:{items:body, revision:2}})).status, 400);
  }
  assert.equal((await request(handler, path, {method:'DELETE', cookie:'owner', body:{}})).status, 405);
});

test('articles keep their category through drafts and publication', async () => {
  const data = records(memoryDb());
  await data.save('sorted', {...draft, category:'react'});
  assert.equal((await data.read('sorted', true)).category, 'react');
  await data.save('sorted', {...draft, category:'react', revision:1, action:'publish'});
  assert.equal((await data.read('sorted', false)).category, 'react');
  assert.equal((await data.list(false)).find(p => p.slug === 'sorted').category, 'react');
  await data.save('sorted', {...draft, category:null, revision:2, action:'publish'});
  assert.equal((await data.read('sorted', false)).category, null);
  await data.save('legacy', draft);
  assert.equal((await data.read('legacy', true)).category, null);
  for (const category of ['Bad Id', 42, 'x'.repeat(41)]) {
    await assert.rejects(data.save('bad', {...draft, category}), {status:400});
  }
  assert.equal((await data.read(seeds[0].slug, false)).category, null);
});

const project={title:'블로그',summary:'개인 블로그',body:'<p>소개</p>',tags:['Next.js'],status:'developing',period:'2026.12 –',
  repoUrl:'https://github.com/example/blog',siteUrl:'',revision:0,action:'draft'};

test('projects stay private until published and can be unpublished and deleted', async () => {
  const data = projectRecords(memoryDb());
  await data.save('blog', project);
  await assert.rejects(data.read('blog', false), {status:404});
  assert.deepEqual(await data.list(false), []);
  assert.equal((await data.list(true))[0].live, false);
  const published = await data.save('blog', {...project, revision:1, action:'publish'});
  assert.equal(published.url, '/project/?id=blog');
  const live = await data.read('blog', false);
  assert.equal(live.repoUrl, 'https://github.com/example/blog');
  assert.equal(live.status, 'developing');
  assert.equal((await data.list(false))[0].body, undefined);
  await data.save('blog', {...project, title:'바뀐 초안', revision:2});
  assert.equal((await data.read('blog', false)).title, '블로그');
  await assert.rejects(data.save('blog', {...project, revision:2}), {status:409});
  await data.save('blog', {...project, revision:3, action:'unpublish'});
  await assert.rejects(data.read('blog', false), {status:404});
  await assert.rejects(data.remove('blog', {revision:3}), {status:409});
  await data.remove('blog', {revision:4});
  await assert.rejects(data.read('blog', true), {status:404});
  assert.deepEqual(await data.list(true), []);
  await assert.rejects(data.save('blog', {...project, revision:5}), {status:404});
});

test('projects saved with the old three statuses read as the detailed ones', async () => {
  const db = memoryDb(), data = projectRecords(db);
  await data.save('old', {...project, action:'publish'});
  const rows = db.collection('projects').doc('old').rows;
  const row = rows.get('old');
  rows.set('old', {...row, draft:{...row.draft, status:'active'}, published:{...row.published, status:'active'}});
  assert.equal((await data.read('old', false)).status, 'developing');
  assert.equal((await data.read('old', true)).status, 'developing');
  for (const status of ['planning','developing','ready','live','paused','done','ended'])
    await data.save('s-'+status, {...project, status});
  await assert.rejects(data.save('legacy-write', {...project, status:'active'}), {status:400});
});

test('project input is validated', async () => {
  const data = projectRecords(memoryDb());
  for (const bad of [{status:'unknown'}, {repoUrl:'javascript:alert(1)'}, {siteUrl:'not a url'}, {period:'x'.repeat(41)},
    {tags:'Next.js'}, {title:' ', action:'publish'}, {series:'a'}, {series:['Not An Id']}, {series:[1]}]) {
    await assert.rejects(data.save('bad', {...project, ...bad}), {status:400});
  }
  await data.save('clean', {...project, body:'<p onclick="x()">소개<script>x()</script></p>'});
  assert.ok(!(await data.read('clean', true)).body.includes('script'));
});

test('a project keeps its series order; older projects read with none', async () => {
  const db = memoryDb(), data = projectRecords(db);
  await data.save('s', {...project, series:['third-post', 'first-post', 'third-post'], action:'publish'});
  assert.deepEqual((await data.read('s')).series, ['third-post', 'first-post']);
  assert.deepEqual((await data.list())[0].series, ['third-post', 'first-post']);
  const {series, ...legacy} = project;
  await data.save('old', {...legacy, action:'publish'});
  const rows = db.collection('projects').doc('old').rows, row = rows.get('old');
  const { series: a, ...draft } = row.draft, { series: b, ...published } = row.published;
  rows.set('old', {...row, draft, published});
  assert.deepEqual((await data.read('old', true)).series, []);
  assert.deepEqual((await data.read('old')).series, []);
});

test('project pages and editor API respect ownership; posts can link a project', async () => {
  const {handler, data} = fixture(), path = '/api/project-editor?id=site';
  assert.equal((await request(handler, path, {method:'PUT', body:{...project, action:'publish'}})).status, 401);
  assert.equal((await request(handler, '/api/project-editor')).status, 401);
  assert.equal((await request(handler, '/project-editor/')).status, 302);
  assert.equal((await request(handler, '/api/projects?id=site', {method:'PUT', cookie:'owner', body:project})).status, 405);
  assert.equal((await request(handler, '/project/?id=site')).status, 404);
  assert.equal((await request(handler, path, {method:'PUT', cookie:'owner', body:{...project, action:'publish'}})).status, 200);
  assert.equal((await request(handler, '/api/projects')).body[0].id, 'site');
  assert.equal((await request(handler, '/api/projects?id=site')).body.title, project.title);
  assert.equal((await request(handler, '/api/projects?id=Bad')).status, 400);
  await data.save('linked', {...draft, project:'site', action:'publish'});
  assert.equal((await request(handler, '/api/posts')).body.find(p => p.slug === 'linked').project, 'site');
  await assert.rejects(data.save('linked', {...draft, project:'Bad Id', revision:1}), {status:400});
  await data.save('linked', {...draft, project:'site', related:['other', 'site', 'other', 'third'], revision:1, action:'publish'});
  assert.deepEqual((await request(handler, '/api/posts?id=linked')).body.related, ['other', 'third']);
  for (const related of ['other', ['Bad Id'], Array.from({length:11}, (_, i) => 'p' + i)])
    await assert.rejects(data.save('linked', {...draft, related, revision:2}), {status:400});
});
