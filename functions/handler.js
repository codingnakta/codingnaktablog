const { resolve, sep } = require('node:path');
const { stat } = require('node:fs/promises');
const { homepageProfile } = require('./profile');
const { categoryStore } = require('./categories');
const { projectRecords } = require('./projects');
const RSS = require('rss');
const { records, BlogError } = require('./repository');

function createBlogHandler({auth,db,ownerEmail,isEmulator=false,site=resolve(__dirname,'site')}) {
  const allowedOrigins=new Set(['https://codingnaktablog.web.app','https://codingnaktablog.firebaseapp.com']);
  const duration=5*24*60*60*1000;
  function isOwner(claims) {
    return claims.email_verified === true && claims.firebase?.sign_in_provider === 'google.com' &&
      claims.email?.toLowerCase() === ownerEmail().trim().toLowerCase();
  }
  async function authenticated(req) {
    const cookie=req.headers.cookie?.match(/(?:^|;\s*)__session=([^;]+)/)?.[1];
    if (!cookie) return false;
    try { return isOwner(await auth.verifySessionCookie(cookie,true)); } catch { return false; }
  }
  function trustedOrigin(origin) {
    return allowedOrigins.has(origin) || (isEmulator && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
  }
  return async(req,res)=>{
    res.set('Cache-Control','private, no-store').set('X-Content-Type-Options','nosniff');
    try {
      if (!['GET','HEAD'].includes(req.method) && (!trustedOrigin(req.get('origin')) || !req.is('application/json')))
        throw new BlogError(403,'요청 주소를 확인해 주세요.');
      if (req.path === '/api/login' && req.method === 'POST') {
        let claims;
        try { claims=await auth.verifyIdToken(req.body.token,true); } catch {throw new BlogError(401,'Google 로그인을 다시 시도해 주세요.');}
        if (!isOwner(claims) || Date.now()/1000 - claims.auth_time > 300) throw new BlogError(403,'블로그 소유자 계정으로 로그인해 주세요.');
        const cookie=await auth.createSessionCookie(req.body.token,{expiresIn:duration});
        res.cookie('__session',cookie,{httpOnly:true,secure:!isEmulator,sameSite:'lax',maxAge:duration,path:'/'});
        return res.json({owner:true});
      }
      if (req.path === '/api/logout' && req.method === 'POST') {
        res.clearCookie('__session',{path:'/'});return res.json({owner:false});
      }
      const owner=await authenticated(req);
      if (req.path === '/api/session' && req.method==='GET') return res.json({owner});
      if (!owner && (['/api/editor','/api/project-editor'].includes(req.path) || /^\/(editor|mypage|project-editor)\/?$/.test(req.path))) {
        if (req.path.startsWith('/api/')) throw new BlogError(401,'소유자 로그인이 필요합니다.');
        return res.redirect(302,'/login/?next='+encodeURIComponent(req.originalUrl));
      }
      if (req.path === '/api/profile') {
        const profile = homepageProfile(db);
        if (['GET', 'HEAD'].includes(req.method)) return res.json(await profile.read());
        if (req.method === 'PUT') {
          if (!owner) throw new BlogError(401, '소유자 로그인이 필요합니다.');
          return res.json(await profile.save(req.body));
        }
        throw new BlogError(405, '지원하지 않는 요청입니다.');
      }
      if (req.path === '/api/categories') {
        const categories = categoryStore(db);
        if (['GET', 'HEAD'].includes(req.method)) return res.json(await categories.read());
        if (req.method === 'PUT') {
          if (!owner) throw new BlogError(401, '소유자 로그인이 필요합니다.');
          return res.json(await categories.save(req.body));
        }
        throw new BlogError(405, '지원하지 않는 요청입니다.');
      }
      const validId=id=>typeof id==='string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id.length<=100;
      if (req.path === '/api/projects' || req.path === '/api/project-editor') {
        const id=req.query.id,editor=req.path==='/api/project-editor',projects=projectRecords(db);
        if (id!==undefined && !validId(id)) throw new BlogError(400,'잘못된 프로젝트 주소입니다.');
        if (['GET','HEAD'].includes(req.method)) return res.json(id?await projects.read(id,editor):await projects.list(editor));
        if (req.method==='PUT' && editor && id) return res.json(await projects.save(id,req.body));
        if (req.method==='DELETE' && editor && id) return res.json(await projects.remove(id,req.body));
        throw new BlogError(405,'지원하지 않는 요청입니다.');
      }
      const data=records(db);
      if (req.path === '/api/posts' || req.path === '/api/editor') {
        const id=req.query.id,editor=req.path==='/api/editor';
        if (id!==undefined && (typeof id!=='string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length>100)) throw new BlogError(400,'잘못된 글 주소입니다.');
        if (['GET','HEAD'].includes(req.method)) return res.json(id?await data.read(id,editor):await data.list(editor));
        if (req.method==='PUT' && editor && id) return res.json(await data.save(id,req.body));
        if (req.method==='DELETE' && editor && id) return res.json(await data.remove(id,req.body));
        throw new BlogError(405,'지원하지 않는 요청입니다.');
      }
      if (req.path.startsWith('/api/')) throw new BlogError(404,'주소를 확인해 주세요.');
      if (!['GET','HEAD'].includes(req.method)) throw new BlogError(405,'지원하지 않는 요청입니다.');
      if (req.path==='/feed.xml') {
        const origin='https://codingnaktablog.web.app';
        const feed=new RSS({title:'CodingNakta',description:'코딩낙타의 작업 노트',site_url:origin,feed_url:origin+'/feed.xml'});
        for(const p of await data.list(false)) feed.item({title:p.title,description:p.summary,url:origin+p.url,date:p.date});
        return res.type('application/rss+xml').send(feed.xml());
      }
      const slug=req.path.match(/^\/posts\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/)?.[1];
      if (slug) await data.read(slug,false);
      if (/^\/read\/?$/.test(req.path)) {
        if (typeof req.query.id!=='string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(req.query.id) || req.query.id.length>100) throw new BlogError(404,'글을 찾을 수 없습니다.');
        await data.read(req.query.id,false);
      }
      if (/^\/project\/?$/.test(req.path)) {
        if (!validId(req.query.id)) throw new BlogError(404,'프로젝트를 찾을 수 없습니다.');
        await projectRecords(db).read(req.query.id,false);
      }
      let file=resolve(site,'.'+decodeURIComponent(req.path));
      if (file!==site && !file.startsWith(site+sep)) throw new BlogError(404,'주소를 확인해 주세요.');
      if ((await stat(file).catch(()=>null))?.isDirectory()) file=resolve(file,'index.html');
      if (!(await stat(file).catch(()=>null))?.isFile()) return res.status(404).sendFile(resolve(site,'404.html'));
      return res.sendFile(file,{cacheControl:false});
    } catch(e) {
      if (!(e instanceof BlogError)) console.error('Blog request failed',e.code ?? e.name);
      // A reader following a stale /posts/, /read/ or /project/ link gets the site's 404 page, not JSON.
      if (e instanceof BlogError && e.status===404 && !req.path.startsWith('/api/') && ['GET','HEAD'].includes(req.method))
        return res.status(404).sendFile(resolve(site,'404.html'));
      return res.status(e instanceof BlogError ? e.status : 500).json({error:e instanceof BlogError ? e.message : '잠시 후 다시 시도해 주세요.'});
    }
  };
}
module.exports={createBlogHandler};
