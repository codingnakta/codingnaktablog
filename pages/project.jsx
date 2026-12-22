import Head from 'next/head';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/router';
import { ExternalLink, FolderGit2, PencilLine } from 'lucide-react';
import { useResource } from '../lib/live';
import { StatusBadge } from '../lib/projects';
import { Tags } from '../components/EntryList';
import { seriesOf } from '../lib/series';
import EntryList from '../components/EntryList';
import ArticleBody from '../components/ArticleBody';
import { RevealHeading } from '../components/Motion';

export default function Project() {
  const { query, isReady } = useRouter();
  const id = typeof query.id === 'string' ? query.id : '';
  const { data, error } = useResource(id ? '/api/projects?id=' + encodeURIComponent(id) : null, null);
  const { data: posts } = useResource(id ? '/api/posts' : null, []);
  const { data: session } = useResource('/api/session', null);
  const [newestFirst, setNewestFirst] = useState(false);
  if (isReady && !id) return <p className="narrow page">프로젝트 주소를 확인해 주세요.</p>;
  if (!data) return <section className="narrow page"><p role="status">{error || '프로젝트를 불러오는 중…'}</p><Link href="/projects/">프로젝트 목록</Link></section>;
  const related = seriesOf(data, posts);
  const mentions = posts.filter(post => post.project !== id && (post.related ?? []).includes(id));
  const hasBody = data.body.replace(/<[^>]*>/g, '').trim() || /<img\b/i.test(data.body);
  return <article className="narrow page">
    <Head><title>{data.title + ' · CodingNakta'}</title><meta name="description" content={data.summary} /></Head>
    <div className="detail-top"><Link className="back" href="/projects/">‹ 프로젝트</Link>
      {session?.owner && <Link className="edit-link" href={'/project-editor/?id=' + encodeURIComponent(id)}><PencilLine size={15} aria-hidden />수정</Link>}</div>
    <div className="detailhead">
      <div className="project-meta"><StatusBadge status={data.status} />{data.period && <small>{data.period}</small>}</div>
      <RevealHeading as="h1">{data.title}</RevealHeading>
      {data.summary && <p>{data.summary}</p>}
      <Tags tags={data.tags} />
      {(data.repoUrl || data.siteUrl) && <div className="project-links">
        {data.siteUrl && <a href={data.siteUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden />사이트</a>}
        {data.repoUrl && <a href={data.repoUrl} target="_blank" rel="noopener noreferrer"><FolderGit2 size={15} aria-hidden />저장소</a>}
      </div>}
    </div>
    {hasBody && <ArticleBody bodyFormat="html" body={data.body} />}
    <div className="section-title"><strong>연재 <span>{related.length}편</span></strong>
      {related.length > 1 && <span className="sort-tabs" role="group" aria-label="연재 정렬">
        <button aria-pressed={!newestFirst} onClick={() => setNewestFirst(false)}>1편부터</button>
        <button aria-pressed={newestFirst} onClick={() => setNewestFirst(true)}>최신편부터</button></span>}</div>
    {related.length ? <ol className="series-list">{(newestFirst ? [...related].reverse() : related).map(post => <li key={post.slug}><Link href={post.url}>
      <b>{post.number}편</b><span className="series-title">{post.title}</span>
      <time dateTime={post.date}>{post.date.replaceAll('-', '.')}</time>
      {post.summary && <span className="summary">{post.summary}</span>}</Link></li>)}</ol>
      : <p className="empty-note">아직 이 프로젝트에 연재한 글이 없어요.</p>}
    {mentions.length > 0 && <>
      <div className="section-title"><strong>관련 글 <span>{mentions.length}편</span></strong></div>
      <EntryList entries={mentions} />
    </>}
  </article>;
}
Project.title = '프로젝트';
