import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';

const normalize = text => text.normalize().toLocaleLowerCase().trim();

// Posts and projects in one list; each matches on its title, one-line summary and tags.
export default function NoteSearch({ posts, projects = [] }) {
  const [query, setQuery] = useState('');
  const router = useRouter();
  const term = normalize(query);
  const entries = [
    ...posts.map(post => ({ kind: '글', key: 'post:' + post.url, ...post })),
    ...projects.map(project => ({ kind: '프로젝트', key: 'project:' + project.id, ...project }))
  ];
  const matches = !term ? [] : entries.filter(entry => normalize([entry.title, entry.summary ?? '', ...entry.tags].join(' ')).includes(term));
  return <div className="finder">
    <div className="window">
      <div className="titlebar"><i /><i /><i /><span>~/codingnakta</span></div>
      <div className="windowbody">
        <label className="search">
          <span className="glass" aria-hidden="true" />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && matches[0]) router.push(matches[0].url); }}
            placeholder="글·프로젝트 검색" aria-label="글과 프로젝트를 제목, 소개, 태그로 검색" />
          <output aria-live="polite">{term && matches.length + '건'}</output>
        </label>
        {term && <div className="results">{matches.map(entry =>
          <Link className="result" href={entry.url} key={entry.key}>
            <span><em className={entry.kind === '글' ? 'kind' : 'kind project'}>{entry.kind}</em>{entry.title}</span>
            <small>{entry.tags.join(' · ')}</small>
          </Link>)}
          {!matches.length && <p id="nohits">검색 결과가 없어요. 다른 단어로 찾아보세요.</p>}
        </div>}
      </div>
    </div>
  </div>;
}
