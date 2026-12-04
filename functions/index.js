const { onRequest } = require('firebase-functions/v2/https');
const { defineString } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { resolve, sep } = require('node:path');
const { stat } = require('node:fs/promises');
const RSS = require('rss');
const { records, BlogError } = require('./repository');
initializeApp();
const ownerEmail=defineString('BLOG_OWNER_EMAIL',{description:'Verified Google email of the blog owner'});
const allowedOrigins=new Set(['https://codingnaktablog.web.app','https://codingnaktablog.firebaseapp.com']);
const site=resolve(__dirname,'site');
const duration=5*24*60*60*1000;
function isOwner(claims) {
  return claims.email_verified === true && claims.firebase?.sign_in_provider === 'google.com' &&
    claims.email?.toLowerCase() === ownerEmail.value().trim().toLowerCase();
}
async function authenticated(req) {
  const cookie=req.headers.cookie?.match(/(?:^|;\s*)__session=([^;]+)/)?.[1];
  if (!cookie) return false;
  try { return isOwner(await getAuth().verifySessionCookie(cookie,true)); } catch { return false; }
}
function trustedOrigin(origin) {
  return allowedOrigins.has(origin) || (process.env.FUNCTIONS_EMULATOR === 'true' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
}
exports.blog=onRequest({region:'asia-northeast3',maxInstances:3},async(req,res)=>{
  res.set('Cache-Control','private, no-store').set('X-Content-Type-Options','nosniff');
  try {
    if (!['GET','HEAD'].includes(req.method) && (!trustedOrigin(req.get('origin')) || !req.is('application/json')))
      throw new BlogError(403,'요청 주소를 확인해 주세요.');
    if (req.path === '/api/login' && req.method === 'POST') {
      let claims;
      try { claims=await getAuth().verifyIdToken(req.body.token,true); } catch {throw new BlogError(401,'Google 로그인을 다시 시도해 주세요.');}
      if (!isOwner(claims) || Date.now()/1000 - claims.auth_time > 300) throw new BlogError(403,'블로그 소유자 계정으로 로그인해 주세요.');
      const cookie=await getAuth().createSessionCookie(req.body.token,{expiresIn:duration});
      res.cookie('__session',cookie,{httpOnly:true,secure:process.env.FUNCTIONS_EMULATOR!=='true',sameSite:'lax',maxAge:duration,path:'/'});
      return res.json({owner:true});
    }
    if (req.path === '/api/logout' && req.method === 'POST') {
      res.clearCookie('__session',{path:'/'});return res.json({owner:false});
    }
    const owner=await authenticated(req);
    if (req.path === '/api/session') return res.json({owner});
    if (!owner) {
      if (req.path.startsWith('/api/')) throw new BlogError(401,'로그인이 필요합니다.');
      return res.redirect(302,'/login/?next='+encodeURIComponent(req.originalUrl));
    }
    const data=records(getFirestore());
    if (req.path === '/api/posts' || req.path === '/api/editor') {
      const id=req.query.id,editor=req.path==='/api/editor';
      if (id!==undefined && (typeof id!=='string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length>100)) throw new BlogError(400,'잘못된 글 주소입니다.');
      if (req.method==='GET') return res.json(id?await data.read(id,editor):await data.list(editor));
      if (req.method==='PUT' && editor && id) return res.json(await data.save(id,req.body));
      throw new BlogError(405,'지원하지 않는 요청입니다.');
    }
    if (!['GET','HEAD'].includes(req.method)) throw new BlogError(405,'지원하지 않는 요청입니다.');
    if (req.path==='/feed.xml') {
      const origin='https://codingnaktablog.web.app';
      const feed=new RSS({title:'CodingNakta',description:'코딩낙타의 작업 노트',site_url:origin,feed_url:origin+'/feed.xml'});
      for(const p of await data.list(false)) feed.item({title:p.title,description:p.summary,url:origin+p.url,date:p.date});
      return res.type('application/rss+xml').send(feed.xml());
    }
    let file=resolve(site,'.'+decodeURIComponent(req.path));
    if (file!==site && !file.startsWith(site+sep)) throw new BlogError(404,'주소를 확인해 주세요.');
    if ((await stat(file).catch(()=>null))?.isDirectory()) file=resolve(file,'index.html');
    if (!(await stat(file).catch(()=>null))?.isFile()) return res.status(404).sendFile(resolve(site,'404.html'));
    return res.sendFile(file,{cacheControl:false});
  } catch(e) {
    if (!(e instanceof BlogError)) console.error('Blog request failed',e.code ?? e.name);
    return res.status(e instanceof BlogError ? e.status : 500).json({error:e instanceof BlogError ? e.message : '잠시 후 다시 시도해 주세요.'});
  }
});
