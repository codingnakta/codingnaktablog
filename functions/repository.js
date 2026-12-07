const { cleanRichText, hasRichContent } = require('./rich-text');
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
  const reference = (key, label, max) => {
    const value = input[key] ?? null;
    if (value !== null && (typeof value !== 'string' || value.length > max || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)))
      throw new BlogError(400, label + '를 확인해 주세요.');
    return value;
  };
  const category = reference('category', '카테고리', 40), project = reference('project', '프로젝트', 100);
  // Projects the post also concerns, besides the one whose series it belongs to (not numbered).
  const related = input.related ?? [];
  if (!Array.isArray(related) || related.length > 10 || related.some(id => typeof id !== 'string' || id.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)))
    throw new BlogError(400, '관련 프로젝트를 확인해 주세요.');
  const data = {title: input.title.trim(), summary: input.summary.trim(), body: input.body, tags:[...new Set(input.tags.map(t=>t.trim()).filter(Boolean))], category, project,
    related: [...new Set(related)].filter(id => id !== project)};
  if (input.bodyFormat === 'html') {
    data.body = cleanRichText(input.body);
    data.bodyFormat = 'html';
  } else if (input.bodyFormat && input.bodyFormat !== 'markdown') {
    throw new BlogError(400, '지원하지 않는 본문 형식입니다.');
  }
  if (!Number.isSafeInteger(input.revision) || input.revision<0 || !['draft','publish','unpublish'].includes(input.action))
    throw new BlogError(400,'저장 요청을 확인해 주세요.');
  if (input.action === 'publish' && (!data.title || !(data.bodyFormat === 'html' ? hasRichContent(data.body) : data.body.trim()))) throw new BlogError(400,'제목과 본문을 입력해 주세요.');
  return data;
}
function urlFor(id) { return seedMap.get(id)?.url ?? '/read/?id='+id; }
function liveEntry(id, row) {
  if (row?.deleted || row?.published === null) return null;
  // `at` keeps same-day posts in the order they were first published (series numbering).
  return row?.published ? {...row.published,slug:id,url:urlFor(id),date:row.publishedAt.slice(0,10),at:row.publishedAt} : seedMap.get(id);
}
function records(db) {
  const articles=db.collection('articles');
  return {
    async list(editor) {
      const rows=await articles.get();
      const entries=new Map(seeds.map(post=>[post.slug,editor ? {id:post.slug,title:post.title,revision:0,live:true,updated:post.date} : post]));
      for (const doc of rows.docs) {
        const row=doc.data(), live=liveEntry(doc.id,row);
        if (row.deleted) entries.delete(doc.id);
        else if (editor) entries.set(doc.id,{id:doc.id,title:row.draft.title,revision:row.revision,live:!!live,updated:row.updatedAt});
        else if (live) entries.set(doc.id,live);
        else entries.delete(doc.id);
      }
      const key=editor?'updated':'date';
      return [...entries.values()].map(({body,...meta})=>meta).sort((a,b)=>b[key].localeCompare(a[key]) || (b.at ?? '').localeCompare(a.at ?? ''));
    },
    async read(id, editor) {
      const row=(await articles.doc(id).get()).data(), live=liveEntry(id,row);
      if (row?.deleted) throw new BlogError(404,'글을 찾을 수 없습니다.');
      if (editor && row) return {...row.draft,id,revision:row.revision,live:!!live};
      if (live) return editor ? {...live,id,revision:0,live:true} : live;
      throw new BlogError(404,'글을 찾을 수 없습니다.');
    },
    async save(id,input) {
      const draft=content(input), ref=articles.doc(id);
      const live=await db.runTransaction(async transaction=>{
        const previous=(await transaction.get(ref)).data();
        if (previous?.deleted) throw new BlogError(404,'삭제된 글입니다. 새 글로 작성해 주세요.');
        if ((previous?.revision ?? 0) !== input.revision) throw new BlogError(409,'다른 탭에서 변경된 글이에요. 내용을 복사한 뒤 다시 열어 주세요.');
        const now=new Date().toISOString();
        const update={draft,revision:input.revision+1,updatedAt:now};
        if (input.action === 'publish') {
          update.published=draft;
          update.publishedAt=previous?.publishedAt ?? seedMap.get(id)?.date ?? now;
        }
        if (input.action === 'unpublish') {
          if (!liveEntry(id,previous)) throw new BlogError(400,'발행된 글이 아닙니다.');
          update.published=null;
        }
        transaction.set(ref,update,{mergeFields:Object.keys(update)});
        return input.action==='publish' || (input.action!=='unpublish' && !!liveEntry(id,previous));
      });
      return {id,revision:input.revision+1,url:urlFor(id),live};
    },
    async remove(id,input) {
      if (!Number.isSafeInteger(input?.revision) || input.revision<0) throw new BlogError(400,'삭제 요청을 확인해 주세요.');
      const ref=articles.doc(id);
      await db.runTransaction(async transaction=>{
        const previous=(await transaction.get(ref)).data();
        if (previous?.deleted || (!previous && !seedMap.has(id))) throw new BlogError(404,'글을 찾을 수 없습니다.');
        if ((previous?.revision ?? 0)!==input.revision) throw new BlogError(409,'다른 탭에서 변경된 글이에요. 다시 열어 확인한 뒤 삭제해 주세요.');
        // Keep a tombstone so bundled seed articles cannot reappear or be recreated by an old tab.
        transaction.set(ref,{deleted:true,revision:input.revision+1,updatedAt:new Date().toISOString()});
      });
      return {id,deleted:true};
    }
  };
}
module.exports={records,BlogError};
