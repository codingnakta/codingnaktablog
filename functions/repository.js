const seeds = require('./seeds.json');
const seedMap = new Map(seeds.map(post => [post.slug, post]));
class BlogError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function content(input) {
  for (const [key,max] of Object.entries({title:160,summary:600,body:120000})) {
    if (typeof input?.[key] !== 'string' || input[key].length > max) throw new BlogError(400,'입력한 글을 확인해 주세요.');
  }
  if (!Array.isArray(input.tags) || input.tags.length > 15 || input.tags.some(t=>typeof t !== 'string' || t.length>40))
    throw new BlogError(400,'태그를 확인해 주세요.');
  const data = {title: input.title.trim(), summary: input.summary.trim(), body: input.body, tags:[...new Set(input.tags.map(t=>t.trim()).filter(Boolean))]};
  if (!Number.isSafeInteger(input.revision) || input.revision<0 || !['draft','publish'].includes(input.action))
    throw new BlogError(400,'저장 요청을 확인해 주세요.');
  if (input.action === 'publish' && (!data.title || !data.body.trim())) throw new BlogError(400,'제목과 본문을 입력해 주세요.');
  return data;
}
function urlFor(id) { return seedMap.get(id)?.url ?? '/read/?id='+id; }
function liveEntry(id, row) {
  return row?.published ? {...row.published,slug:id,url:urlFor(id),date:row.publishedAt.slice(0,10)} : seedMap.get(id);
}
function records(db) {
  const articles=db.collection('articles');
  return {
    async list(editor) {
      const rows=await articles.get();
      const entries=new Map(seeds.map(post=>[post.slug,editor ? {id:post.slug,title:post.title,revision:0,live:true,updated:post.date} : post]));
      for (const doc of rows.docs) {
        const row=doc.data(), live=liveEntry(doc.id,row);
        if (editor) entries.set(doc.id,{id:doc.id,title:row.draft.title,revision:row.revision,live:!!live,updated:row.updatedAt});
        else if (live) entries.set(doc.id,live);
      }
      const key=editor?'updated':'date';
      return [...entries.values()].map(({body,...meta})=>meta).sort((a,b)=>b[key].localeCompare(a[key]));
    },
    async read(id, editor) {
      const row=(await articles.doc(id).get()).data(), live=liveEntry(id,row);
      if (editor && row) return {...row.draft,id,revision:row.revision,live:!!live};
      if (live) return editor ? {...live,id,revision:0,live:true} : live;
      throw new BlogError(404,'글을 찾을 수 없습니다.');
    },
    async save(id,input) {
      const draft=content(input), ref=articles.doc(id);
      await db.runTransaction(async transaction=>{
        const previous=(await transaction.get(ref)).data();
        if ((previous?.revision ?? 0) !== input.revision) throw new BlogError(409,'다른 탭에서 변경된 글이에요. 내용을 복사한 뒤 다시 열어 주세요.');
        const now=new Date().toISOString();
        const update={draft,revision:input.revision+1,updatedAt:now};
        if (input.action === 'publish') {
          update.published=draft;
          update.publishedAt=previous?.publishedAt ?? seedMap.get(id)?.date ?? now;
        }
        transaction.set(ref,update,{mergeFields:Object.keys(update)});
      });
      return {id,revision:input.revision+1,url:urlFor(id)};
    }
  };
}
module.exports={records,BlogError};
