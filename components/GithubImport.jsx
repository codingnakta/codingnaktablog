import { useEffect, useState } from 'react';
import { GitFork, X } from 'lucide-react';
import { USERNAME, listRepos, projectFromRepo } from '../lib/github';

const STORAGE = 'codingnakta:github-user';

export default function GithubImport({ registered, onImport, onClose }) {
  const [user, setUser] = useState('');
  const [loaded, setLoaded] = useState('');
  const [repos, setRepos] = useState(null);
  const [query, setQuery] = useState('');
  const [forks, setForks] = useState(false);
  const [selected, setSelected] = useState(null);
  const [withReadme, setWithReadme] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load(name) {
    if (!USERNAME.test(name)) { setError('GitHub 사용자 이름을 확인해 주세요.'); return; }
    setBusy(true); setError(''); setSelected(null);
    try {
      setRepos(await listRepos(name)); setLoaded(name);
      localStorage.setItem(STORAGE, name);
    } catch (e) { setError(e.message); setRepos(null); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE) || 'codingnakta';
    setUser(saved); load(saved);
  }, []);
  async function importRepo() {
    setBusy(true); setError('');
    try { onImport(await projectFromRepo(selected, { withReadme })); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const term = query.trim().toLowerCase();
  const shown = (repos ?? []).filter(repo => (forks || !repo.fork) &&
    (!term || (repo.name + ' ' + (repo.description ?? '') + ' ' + (repo.topics ?? []).join(' ')).toLowerCase().includes(term)));
  return <div className="github-import" role="dialog" aria-label="GitHub에서 불러오기">
    <div className="github-head"><h2>GitHub에서 불러오기</h2>
      <button type="button" className="icon-button" aria-label="닫기" onClick={onClose}><X size={18} aria-hidden /></button></div>
    <form className="github-user" onSubmit={event => { event.preventDefault(); load(user.trim()); }}>
      <label>GitHub 사용자 이름<input value={user} onChange={e => setUser(e.target.value)} placeholder="username" autoComplete="off" /></label>
      <button disabled={busy || !user.trim()}>{busy && !repos ? '불러오는 중…' : '저장소 불러오기'}</button>
    </form>
    {repos && <>
      <div className="github-filter">
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="저장소 이름·설명으로 찾기" aria-label="저장소 찾기" />
        <label className="check"><input type="checkbox" checked={forks} onChange={e => setForks(e.target.checked)} />포크 포함</label>
      </div>
      <ul className="repo-list">{shown.map(repo => {
        const done = registered.has(repo.html_url);
        return <li key={repo.id}><button type="button" aria-pressed={selected?.id === repo.id} onClick={() => setSelected(repo)}>
          <span className="repo-name">{repo.name}{repo.fork && <GitFork size={13} aria-label="포크" />}{done && <em>등록됨</em>}</span>
          {repo.description && <span className="repo-desc">{repo.description}</span>}
          <small>{[repo.language, repo.stargazers_count ? '★ ' + repo.stargazers_count : '', '업데이트 ' + repo.pushed_at.slice(0, 10).replaceAll('-', '.')]
            .filter(Boolean).join(' · ')}</small>
        </button></li>;
      })}</ul>
      {!shown.length && <p className="empty-note">{repos.length ? '찾는 저장소가 없어요.' : `${loaded}의 공개 저장소가 없어요.`}</p>}
      <div className="github-actions">
        <label className="check"><input type="checkbox" checked={withReadme} onChange={e => setWithReadme(e.target.checked)} />README를 소개 본문으로 가져오기</label>
        <button type="button" className="primary" disabled={!selected || busy} onClick={importRepo}>
          {busy && selected ? '가져오는 중…' : selected ? `'${selected.name}' 가져오기` : '저장소를 골라 주세요'}</button>
      </div>
    </>}
    {error && <p role="alert" className="github-error">{error}</p>}
    <p className="hint">공개 저장소만 보여요. 가져온 내용은 저장 전이니 확인하고 고친 뒤 발행해 주세요.</p>
  </div>;
}
