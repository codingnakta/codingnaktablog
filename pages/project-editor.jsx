import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ArrowDown, ArrowUp, FolderGit2, Sparkles } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useResource, useFocusRefresh, requestJson } from '../lib/live';
import { seriesOf, moveTo } from '../lib/series';
import ArticleBody from '../components/ArticleBody';
import { STATUS_LABELS } from '../lib/projects';
import GithubImport from '../components/GithubImport';
import { readRepo, detectStack } from '../lib/github';
import { githubRepoName, mergeStack } from '../lib/stack';

const RichEditor = dynamic(() => import('../components/RichEditor'), { ssr: false });

const fresh = () => ({ id:crypto.randomUUID(), revision:0, title:'', summary:'', status:'developing', period:'',
  tagText:'', repoUrl:'', siteUrl:'', body:'', series:[], live:false });

function ProjectStudio() {
  const [doc,setDoc] = useState(null);
  const [editorVersion,setEditorVersion] = useState(0);
  const [list,setList] = useState([]);
  const [busy,setBusy] = useState(false);
  const [dirty,setDirty] = useState(false);
  const [preview,setPreview] = useState(false);
  const [notice,setNotice] = useState('');
  const [publishedUrl,setPublishedUrl] = useState('');
  const [importing,setImporting] = useState(false);
  const [finding,setFinding] = useState(false);
  // Published posts, reloaded when the tab regains focus (posts are written in another tab).
  const postState = useFocusRefresh('/api/posts');
  const saving = useRef(false);
  const router = useRouter();
  // Keep the open item in the address (?id=) so 수정 links and reloads land on it.
  const remember = id => router.replace({ pathname: router.pathname, query: id ? { id } : {} }, undefined, { shallow:true, scroll:false });
  useEffect(() => {
    requestJson('/api/project-editor').then(setList).catch(e=>setNotice(e.message));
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
      const next = id ? await requestJson('/api/project-editor?id='+encodeURIComponent(id)).then(data => ({...data, tagText:data.tags.join(', '), series:data.series ?? []})) : fresh();
      setEditorVersion(version => version + 1);
      setDoc(next);setDirty(false);setPreview(false);setPublishedUrl('');
      remember(id);
    } catch(e) { setNotice(e.message); setDoc(current => current ?? fresh()); }
    finally { setBusy(false); }
  }
  function imported(fields) {
    if (dirty && !window.confirm('저장하지 않은 내용을 닫고 GitHub 저장소를 새 프로젝트로 불러올까요?')) return;
    setEditorVersion(version => version + 1);
    setDoc({ ...fresh(), ...fields, fromGithub:true });
    setDirty(true); setPreview(false); setPublishedUrl(''); setImporting(false); remember(null);
    setNotice(`'${fields.title}' 저장소를 불러왔어요. 내용을 확인한 뒤 임시저장하거나 발행해 주세요.`);
  }
  async function findStack() {
    const name = githubRepoName(doc.repoUrl);
    if (!name || finding) return;
    setFinding(true); setNotice('');
    try {
      const detected = await detectStack(await readRepo(name));
      const current = doc.tagText.split(',').map(t=>t.trim()).filter(Boolean);
      const next = mergeStack(current, detected);
      const added = next.filter(label => !current.includes(label));
      if (!detected.length) setNotice('저장소에서 알아볼 수 있는 기술을 찾지 못했어요. 직접 입력해 주세요.');
      else if (next.join(', ') === doc.tagText.trim()) setNotice('기술 스택이 이미 저장소 내용과 같아요.');
      else { update('tagText', next.join(', ')); setNotice(added.length ? `${added.join(', ')}을(를) 찾아 넣었어요. 확인한 뒤 저장해 주세요.` : '기술 스택을 정리했어요. 확인한 뒤 저장해 주세요.'); }
    } catch(e) { setNotice(e.message); }
    finally { setFinding(false); }
  }
  async function save(action) {
    if (saving.current || !doc) return;
    if (action==='unpublish' && !window.confirm('발행을 취소할까요? 현재 내용은 초안으로 저장되고 방문자에게 보이지 않아요.')) return;
    saving.current=true;setBusy(true);setNotice('');
    try {
      const { fromGithub, ...fields } = doc;
      const payload={ ...fields, tags:doc.tagText.split(',').map(t=>t.trim()).filter(Boolean), action };
      const saved=await requestJson('/api/project-editor?id='+encodeURIComponent(doc.id),{
        method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
      });
      setDoc({...doc,revision:saved.revision,live:saved.live});setDirty(false);
      setList(current=>[{id:doc.id,title:doc.title,repoUrl:doc.repoUrl,live:saved.live},...current.filter(item=>item.id!==doc.id)]);
      setNotice(action==='publish'?'프로젝트를 발행했어요.':action==='unpublish'?'발행을 취소하고 초안으로 저장했어요.':'임시저장했어요.');
      setPublishedUrl(action==='publish'?saved.url:'');
      remember(doc.id);
    } catch(e) {setNotice(e.message);}
    finally {saving.current=false;setBusy(false);}
  }
  async function remove() {
    if (saving.current || !doc || !window.confirm('이 프로젝트를 삭제할까요? 되돌릴 수 없어요. 연결된 글은 그대로 남아요.')) return;
    saving.current=true;setBusy(true);setNotice('');
    try {
      await requestJson('/api/project-editor?id='+encodeURIComponent(doc.id),{
        method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:doc.revision})
      });
      setList(current=>current.filter(item=>item.id!==doc.id));
      setDoc(fresh());setDirty(false);setPreview(false);setPublishedUrl('');remember(null);setNotice('프로젝트를 삭제했어요.');
    } catch(e) {setNotice(e.message);}
    finally {saving.current=false;setBusy(false);}
  }
  return <section className="shell page studio">
    <div className="studiohead"><h1>프로젝트 만들기</h1><div className="studio-links"><Link href="/editor/">글쓰기</Link>
      <button className="github-button" disabled={busy} aria-expanded={importing} onClick={()=>setImporting(value=>!value)}><FolderGit2 size={16} aria-hidden />GitHub에서 불러오기</button>
      <button disabled={busy} onClick={()=>open(null)}>새 프로젝트</button></div></div>
    {importing && <GithubImport registered={new Set(list.map(item=>item.repoUrl).filter(Boolean))}
      onImport={imported} onClose={()=>setImporting(false)} />}
    <div className="studio-grid">
      <aside><h2>내 프로젝트</h2><ul>{list.map(item=><li key={item.id}>
        <button disabled={busy} aria-current={item.id===doc?.id?'true':undefined} onClick={()=>open(item.id)}>
          <span>{item.title || '이름 없는 프로젝트'}</span><small>{item.live?'발행됨':'임시저장'}</small>
        </button></li>)}</ul>
        {!list.length && <p className="empty-note">아직 만든 프로젝트가 없어요.</p>}</aside>
      {doc && <div><fieldset disabled={busy}>
        <label>프로젝트 이름<input value={doc.title} maxLength={160} onChange={e=>update('title',e.target.value)} placeholder="예: CodingNakta 블로그" /></label>
        <label>한 줄 소개<input value={doc.summary} maxLength={600} onChange={e=>update('summary',e.target.value)} placeholder="무엇을, 왜 만들었는지" /></label>
        <div className="field-pair">
          <label>진행 상태<select value={doc.status} onChange={e=>update('status',e.target.value)}>
            {Object.entries(STATUS_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select></label>
          <label>기간<input value={doc.period} maxLength={40} onChange={e=>update('period',e.target.value)} placeholder="2026.10 – 진행 중" /></label>
        </div>
        <div className="stack-field"><label>기술 스택<input value={doc.tagText} onChange={e=>update('tagText',e.target.value)} placeholder="Next.js, Firebase" /></label>
          {githubRepoName(doc.repoUrl) && <button type="button" disabled={finding} onClick={findStack} title="저장소의 package.json 등을 읽어 React, Vite 같은 기술을 찾아요">
            <Sparkles size={15} aria-hidden />{finding?'찾는 중…':'저장소에서 찾기'}</button>}</div>
        <div className="field-pair">
          <label>저장소 주소<input type="url" value={doc.repoUrl} maxLength={300} onChange={e=>update('repoUrl',e.target.value)} placeholder="https://github.com/…" /></label>
          <label>사이트 주소<input type="url" value={doc.siteUrl} maxLength={300} onChange={e=>update('siteUrl',e.target.value)} placeholder="https://…" /></label>
        </div>
        <SeriesOrder project={doc} posts={postState.data ?? []} onChange={series=>update('series',series)} />
        <div className="edit-tabs"><button aria-pressed={!preview} onClick={()=>setPreview(false)}>소개 작성</button>
        <button aria-pressed={preview} onClick={()=>setPreview(true)}>미리보기</button></div>
        {preview ? <div className="draft-preview"><h2>{doc.title || '이름 없는 프로젝트'}</h2><ArticleBody bodyFormat="html" body={doc.body || '아직 작성한 소개가 없어요.'} /></div> :
        <RichEditor key={doc.id + ':' + editorVersion} body={doc.body} bodyFormat="html" disabled={busy} onNormalize={doc.fromGithub ? body => setDoc(current => ({ ...current, body })) : undefined}
          onChange={body => { setDoc(current => ({ ...current, body })); setDirty(true); setNotice(''); setPublishedUrl(''); }} />}
        <div className="edit-actions"><small>{busy?'처리 중…':dirty?'저장하지 않은 변경 사항':''}</small>
        {list.some(item=>item.id===doc.id) && <button onClick={remove}>프로젝트 삭제</button>}
        {doc.live && <button onClick={()=>save('unpublish')}>발행 취소</button>}
        <button onClick={()=>save('draft')}>임시저장</button><button className="primary" disabled={!doc.title.trim()} onClick={()=>save('publish')}>{doc.live?'수정 발행':'발행'}</button></div>
      </fieldset></div>}
    </div><p role="status" className="studio-notice">{notice} {publishedUrl && <Link href={publishedUrl}>발행한 프로젝트 보기 ›</Link>}</p>
  </section>;
}

// The project's posts in series order. Moving one (arrows or typing its number) saves the
// whole order with the project; "쓴 순서로" clears it so numbers follow publishing dates again.
function SeriesOrder({ project, posts, onChange }) {
  const episodes = seriesOf(project, posts);
  if (!episodes.length) return <div className="series-order"><h2>연재 순서</h2>
    <p className="empty-note">글쓰기에서 이 프로젝트를 고르고 발행하면, 쓴 순서대로 1편, 2편… 번호가 붙어요.</p></div>;
  const ids = episodes.map(post => post.slug);
  const move = (id, position) => onChange(moveTo(ids, id, position));
  return <div className="series-order"><h2>연재 순서 <small>{episodes.length}편</small></h2>
    <p className="hint">제목에 숫자를 쓰지 않아도 발행한 순서대로 번호가 붙어요. 번호를 바꾸거나 화살표로 옮긴 뒤 프로젝트를 저장하면 반영돼요.</p>
    <ol>{episodes.map(post => <li key={post.slug}>
      <label className="episode-number"><input type="number" min={1} max={episodes.length} defaultValue={post.number} key={post.number}
        aria-label={post.title + ' 번호'}
        onBlur={e=>{ const n=Number(e.target.value); if (n && n!==post.number) move(post.slug,n); else e.target.value=post.number; }}
        onKeyDown={e=>{ if (e.key==='Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />편</label>
      <span className="episode-title">{post.title}<small>{post.date.replaceAll('-', '.')}</small></span>
      <button type="button" aria-label="앞으로" disabled={post.number===1} onClick={()=>move(post.slug,post.number-1)}><ArrowUp size={15} aria-hidden /></button>
      <button type="button" aria-label="뒤로" disabled={post.number===episodes.length} onClick={()=>move(post.slug,post.number+1)}><ArrowDown size={15} aria-hidden /></button>
    </li>)}</ol>
    {project.series.length > 0 && <button type="button" className="series-reset" onClick={()=>onChange([])}>쓴 순서로 되돌리기</button>}
  </div>;
}

export default function ProjectEditor() {
  const {data:session,error}=useResource('/api/session',null);
  if (!session?.owner) return <section className="narrow page"><h1>프로젝트 만들기</h1><p>{error || (session?'사이트 소유자만 프로젝트를 만들 수 있어요.':'로그인을 확인하는 중…')}</p>
    {session && <a className="olive" href="/login/?next=%2Fproject-editor%2F" target="_top">소유자 계정으로 로그인</a>}</section>;
  return <ProjectStudio />;
}
ProjectEditor.title='프로젝트 만들기';
