import { useState } from 'react';
import Link from 'next/link';

const normalize = text => text.normalize().toLocaleLowerCase().trim();

// Posts and projects in one list; each matches on its title, one-line summary and tags.
export default function NoteSearch({ posts, projects = [] }) {
  const [query, setQuery] = useState('');
  const term = normalize(query);
  const entries = [
    ...posts.map(post => ({ kind: '글', key: 'post:' + post.url, ...post })),
    ...projects.map(project => ({ kind: '프로젝트', key: 'project:' + project.id, ...project }))
  ];
  const matches = entries.filter(entry => normalize([entry.title, entry.summary ?? '', ...entry.tags].join(' ')).includes(term));
  return <div className="finder">
    <div className="panel-label">작업 노트 검색</div>
    <div className="window">
      <div className="titlebar"><i /><i /><i /><span>codingnakta / notes</span></div>
      <div className="windowbody">
        <label className="search">
          <span className="glass" aria-hidden="true" />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)}
            placeholder="글·프로젝트 검색" aria-label="글과 프로젝트를 제목, 소개, 태그로 검색" />
          <output aria-live="polite">{matches.length}건</output>
        </label>
        <div className="results">{matches.map(entry =>
          <Link className="result" href={entry.url} key={entry.key}>
            <span><em className={entry.kind === '글' ? 'kind' : 'kind project'}>{entry.kind}</em>{entry.title}</span>
            <small>{entry.tags.join(' · ')}</small>
          </Link>)}
          {!matches.length && <p id="nohits">검색 결과가 없어요. 다른 단어로 찾아보세요.</p>}
        </div>
      </div>
    </div>
  </div>;
}
