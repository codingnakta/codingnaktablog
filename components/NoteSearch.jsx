import { useState } from 'react';
import Link from 'next/link';

const normalize = text => text.normalize().toLocaleLowerCase().trim();

export default function NoteSearch({ posts }) {
  const [query, setQuery] = useState('');
  const term = normalize(query);
  const matches = posts.filter(post => normalize([post.title, ...post.tags].join(' ')).includes(term));
  return <div className="finder">
    <div className="panel-label">작업 노트 검색</div>
    <div className="window">
      <div className="titlebar"><i /><i /><i /><span>codingnakta / notes</span></div>
      <div className="windowbody">
        <label className="search">
          <span className="glass" aria-hidden="true" />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)}
            placeholder="제목이나 태그로 검색" aria-label="글 제목이나 태그로 검색" />
          <output aria-live="polite">{matches.length}건</output>
        </label>
        <div className="results">{matches.map(post =>
          <Link className="result" href={post.url} key={post.url}>
            <span>{post.title}</span><small>{post.tags.join(' · ')}</small>
          </Link>)}
          {!matches.length && <p id="nohits">검색 결과가 없어요. 다른 단어로 찾아보세요.</p>}
        </div>
      </div>
    </div>
  </div>;
}
