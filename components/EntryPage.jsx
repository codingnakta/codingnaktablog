import Link from 'next/link';
import EntryList, { Tags } from './EntryList';

export default function EntryPage({ section, entry, html, related }) {
  const isPost = section === 'posts';
  return <article className="narrow page">
    <Link className="back" href={'/' + section + '/'}>‹ {isPost ? '글 목록' : '프로젝트'}</Link>
    <div className="detailhead">
      <Tags tags={entry.tags} linked={isPost} />
      <h1>{entry.title}</h1><p>{entry.summary}</p>
      <small>{entry.date}{isPost && ' · ' + entry.minutes + '분 읽기'}</small>
    </div>
    <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
    {related.length > 0 && <>
      <div className="section-title">{isPost ? '이 글에서 다룬 프로젝트' : '이 프로젝트를 다룬 글'}</div>
      <EntryList entries={related} />
    </>}
  </article>;
}
