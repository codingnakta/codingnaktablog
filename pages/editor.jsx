import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { useResource, requestJson, useFocusRefresh } from '../lib/live';
import { seriesOf } from '../lib/series';
import ArticleBody from '../components/ArticleBody';
import { categoryTree } from '../lib/categories';

const RichEditor = dynamic(() => import('../components/RichEditor'), { ssr: false });

const fresh = () => ({ id:crypto.randomUUID(), revision:0, title:'', summary:'', tagText:'', category:'', project:'', related:[], body:'', live:false });
// Keep a choice that no longer exists only while the list is unknown; a failed load must not erase it.
const existing = (list, value) => !list || list.some(item => item.id === value) ? value || '' : '';

function Studio() {
  const [doc,setDoc] = useState(null);
  const [editorVersion,setEditorVersion] = useState(0);
  const [list,setList] = useState([]);
  const [busy,setBusy] = useState(false);
  const [dirty,setDirty] = useState(false);
  const [preview,setPreview] = useState(false);
  const [notice,setNotice] = useState('');
  const [publishedUrl,setPublishedUrl] = useState('');
  const saving = useRef(false);
  const categoryState = useFocusRefresh('/api/categories');
  const projectState = useFocusRefresh('/api/project-editor');
  const postState = useFocusRefresh('/api/posts');
  const publicProjects = useFocusRefresh('/api/projects');
  const categories = categoryState.data?.items ?? [];
  const projects = projectState.data ?? [];
  const categoryValue = doc ? existing(categoryState.data?.items, doc.category) : '';
  const projectValue = doc ? existing(projectState.data, doc.project) : '';
  // Drop related projects that were deleted, and the series project itself; keep all while the list is unknown.
  const relatedValue = doc ? (doc.related ?? []).filter(id => id !== projectValue && (!projectState.data || projectState.data.some(item => item.id === id))) : [];
  const router = useRouter();
  // Keep the open item in the address (?id=) so 수정 links and reloads land on it.
  const remember = id => router.replace({ pathname: router.pathname, query: id ? { id } : {} }, undefined, { shallow:true, scroll:false });
  useEffect(() => {
    requestJson('/api/editor').then(setList).catch(e=>setNotice(e.message));
    const id = new URLSearchParams(location.search).get('id');
    if (id) open(id); else setDoc(fresh());
  }, []);
  useEffect(() => {
    if (!dirty) return;
    function warn(event) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty]);

  function update(field,value) {
    setDoc(current=>({...current,[field]:value}));
    setDirty(true); setNotice(''); setPublishedUrl('');
  }
  async function open(id) {
    if (saving.current || (dirty && !window.confirm('저장하지 않은 내용을 닫을까요?'))) return;
    setBusy(true);setNotice('');
    try {
      let next;
      if (id) {
        const data=await requestJson('/api/editor?id='+encodeURIComponent(id));
        next={...data, tagText:data.tags.join(', '), category:data.category ?? '', project:data.project ?? '', related:data.related ?? []};
      } else next=fresh();
      setEditorVersion(version => version + 1);
      setDoc(next);setDirty(false);setPreview(false);setPublishedUrl('');
      remember(id);
    } catch(e) { setNotice(e.message); setDoc(current => current ?? fresh()); }
    finally { setBusy(false); }
  }
  async function save(action) {
    if (saving.current || !doc) return;
    if (action==='unpublish' && !window.confirm('발행을 취소할까요? 현재 내용은 초안으로 저장되고 방문자에게 보이지 않아요.')) return;
    saving.current=true;setBusy(true);setNotice('');
    try {
      const payload={ ...doc, tags:doc.tagText.split(',').map(t=>t.trim()).filter(Boolean), category:categoryValue || null, project:projectValue || null, related:relatedValue, action };
      const saved=await requestJson('/api/editor?id='+encodeURIComponent(doc.id),{
        method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
      });
      const live=saved.live;
      setDoc({...doc,revision:saved.revision,live});setDirty(false);
      setList(current=>[{id:doc.id,title:doc.title,live},...current.filter(item=>item.id!==doc.id)]);
      setNotice(action==='publish'?'발행했어요.':action==='unpublish'?'발행을 취소하고 초안으로 저장했어요.':'임시저장했어요.');
      setPublishedUrl(action==='publish'?saved.url:'');
      remember(doc.id);
    } catch(e) {setNotice(e.message);}
    finally {saving.current=false;setBusy(false);}
  }
  async function remove() {
    if (saving.current || !doc || !window.confirm('이 글을 삭제할까요? 초안과 발행본이 모두 삭제되며 되돌릴 수 없어요.')) return;
    saving.current=true;setBusy(true);setNotice('');
    try {
      await requestJson('/api/editor?id='+encodeURIComponent(doc.id),{
        method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:doc.revision})
      });
      setList(current=>current.filter(item=>item.id!==doc.id));
      setDoc(fresh());setDirty(false);setPreview(false);setPublishedUrl('');remember(null);setNotice('글을 삭제했어요.');
    } catch(e) {setNotice(e.message);}
    finally {saving.current=false;setBusy(false);}
  }
  return <section className="shell page studio">
    <div className="studiohead"><h1>글쓰기</h1><div className="studio-links"><Link href="/mypage/">마이페이지</Link><button disabled={busy} onClick={()=>open(null)}>새 글</button></div></div>
    <div className="studio-grid">
      <aside><h2>내 글</h2><ul>{list.map(item=><li key={item.id}>
        <button disabled={busy} aria-current={item.id===doc?.id?'true':undefined} onClick={()=>open(item.id)}>
          <span>{item.title || '제목 없는 글'}</span><small>{item.live?'발행됨':'임시저장'}</small>
        </button></li>)}</ul></aside>
      {doc && <div><fieldset disabled={busy}>
        <label>제목<input value={doc.title} maxLength={160} onChange={e=>update('title',e.target.value)} placeholder="글 제목" /></label>
        <label>한 줄 소개<input value={doc.summary} maxLength={600} onChange={e=>update('summary',e.target.value)} /></label>
        <label>카테고리<span className="field-row">
          <select value={categoryValue} onChange={e=>update('category',e.target.value)}>
            <option value="">미분류</option>
            {categoryTree(categories).map(parent => [
              <option key={parent.id} value={parent.id}>{parent.name}</option>,
              ...parent.children.map(child => <option key={child.id} value={child.id}>{'\u00a0\u00a0└ ' + child.name}</option>)
            ])}
          </select>
          <a href="/mypage/#categories" target="_blank" rel="noopener">카테고리 관리 ↗</a></span>
          {categoryState.error && <small role="status">카테고리 목록을 불러오지 못했어요.</small>}
        </label>
        <label>연재 프로젝트<span className="field-row">
          <select value={projectValue} onChange={e=>update('project',e.target.value)}>
            <option value="">없음</option>
            {projects.map(item => <option key={item.id} value={item.id}>{(item.title || '이름 없는 프로젝트') + (item.live ? '' : ' (임시저장)')}</option>)}
          </select>
          <a href="/project-editor/" target="_blank" rel="noopener">프로젝트 관리 ↗</a></span>
          {projectValue && <EpisodeHint id={doc.id} project={(publicProjects.data ?? []).find(item => item.id === projectValue) ?? { id:projectValue, series:[] }} posts={postState.data ?? []} />}
          {projectState.error && <small role="status">프로젝트 목록을 불러오지 못했어요.</small>}
        </label>
        {projects.some(item => item.id !== projectValue) && <fieldset className="related-projects"><legend>관련 프로젝트 <small>여러 개 고를 수 있어요 · 번호는 붙지 않아요</small></legend>
          {projects.filter(item => item.id !== projectValue).map(item => <label key={item.id} className="check">
            <input type="checkbox" checked={relatedValue.includes(item.id)}
              onChange={e=>update('related', e.target.checked ? [...relatedValue, item.id] : relatedValue.filter(id => id !== item.id))} />
            {(item.title || '이름 없는 프로젝트') + (item.live ? '' : ' (임시저장)')}</label>)}
        </fieldset>}
        <label>태그<input value={doc.tagText} onChange={e=>update('tagText',e.target.value)} placeholder="React, 개발 기록" /></label>
        <div className="edit-tabs"><button aria-pressed={!preview} onClick={()=>setPreview(false)}>본문 작성</button>
        <button aria-pressed={preview} onClick={()=>setPreview(true)}>미리보기</button></div>
        {preview ? <div className="draft-preview"><h2>{doc.title || '제목 없는 글'}</h2><ArticleBody bodyFormat={doc.bodyFormat} body={doc.body || '아직 작성한 본문이 없어요.'} /></div> :
        <RichEditor key={doc.id + ':' + editorVersion} body={doc.body} bodyFormat={doc.bodyFormat} disabled={busy}
          onChange={body => {
            setDoc(current => ({ ...current, body, bodyFormat: 'html' }));
            setDirty(true); setNotice(''); setPublishedUrl('');
          }} />}
        <div className="edit-actions"><small>{busy?'처리 중…':dirty?'저장하지 않은 변경 사항':''}</small>
        {list.some(item=>item.id===doc.id) && <button onClick={remove}>글 삭제</button>}
        {doc.live && <button onClick={()=>save('unpublish')}>발행 취소</button>}
        <button onClick={()=>save('draft')}>임시저장</button><button className="primary" disabled={!doc.title.trim() || !doc.body.trim()} onClick={()=>save('publish')}>{doc.live?'수정 발행':'발행'}</button></div>
      </fieldset></div>}
    </div><p role="status" className="studio-notice">{notice} {publishedUrl && <Link href={publishedUrl}>발행한 글 보기 ›</Link>}</p>
  </section>;
}

export default function Editor() {
  const {data:session,error}=useResource('/api/session',null);
  if (!session?.owner) return <section className="narrow page"><h1>글쓰기</h1><p>{error || (session?'사이트 소유자만 글을 작성할 수 있어요.':'로그인을 확인하는 중…')}</p>
    {session && <a className="olive" href="/login/?next=%2Feditor%2F" target="_top">소유자 계정으로 로그인</a>}</section>;
  return <Studio />;
}
Editor.title='글쓰기';

// Shows which episode this post is (or will be) in its project's series.
function EpisodeHint({ id, project, posts }) {
  const episodes = seriesOf(project, posts);
  const mine = episodes.find(post => post.slug === id);
  return <small className="episode-hint">{mine ? `이 글은 연재 ${mine.number}편이에요.` : `발행하면 연재 ${episodes.length + 1}편이 돼요.`} 순서는 프로젝트 관리에서 바꿀 수 있어요.</small>;
}
