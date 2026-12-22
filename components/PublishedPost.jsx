import Head from 'next/head';
import Link from 'next/link';
import { BookOpen, ChevronLeft, ChevronRight, FolderGit2, PencilLine } from 'lucide-react';
import { Tags } from './EntryList';
import ArticleBody from './ArticleBody';
import { useResource } from '../lib/live';
import { categoryPath, postsUrl } from '../lib/categories';
import { seriesOf } from '../lib/series';
import { RevealHeading } from './Motion';

const NO_CATEGORIES = { items: [] };

export default function PublishedPost({ id }) {
  const { data, error } = useResource(id ? '/api/posts?id='+encodeURIComponent(id) : null, null);
  const { data: { items: categories } } = useResource('/api/categories', NO_CATEGORIES);
  const { data: projects } = useResource('/api/projects', []);
  const { data: session } = useResource('/api/session', null);
  const { data: posts } = useResource(data?.project ? '/api/posts' : null, []);
  if (!data) return <section className="narrow page"><p role="status">{error || '글을 불러오는 중…'}</p><Link href="/posts/">글 목록</Link></section>;
  const crumbs = categoryPath(categories, data.category);
  const project = data.project && projects.find(item => item.id === data.project);
  const related = (data.related ?? []).map(other => projects.find(item => item.id === other)).filter(Boolean);
  const episodes = seriesOf(project, posts);
  const at = episodes.findIndex(post => post.slug === id);
  const episode = episodes[at];
  return <article className="narrow page">
    <Head><title>{data.title + ' · CodingNakta'}</title><meta name="description" content={data.summary} /></Head>
    <div className="detail-top"><Link className="back" href="/posts/">‹ 글 목록</Link>
      {session?.owner && <Link className="edit-link" href={'/editor/?id=' + encodeURIComponent(id)}><PencilLine size={15} aria-hidden />수정</Link>}</div>
    <div className="detailhead">
      {crumbs.length > 0 && <nav className="crumbs" aria-label="카테고리">
        {crumbs.map(item =>
          <Link key={item.id} href={postsUrl({ category: item.id })}>{item.name}</Link>)}
      </nav>}
      {project && <Link className="series-mark" href={project.url}><BookOpen size={14} aria-hidden />{project.title}
        {episode && <strong>{episode.number}편</strong>}</Link>}
      <Tags tags={data.tags} linked /><RevealHeading as="h1">{data.title}</RevealHeading>
      <p>{data.summary}</p><small>{data.date}</small>
      {related.length > 0 && <div className="related-links"><span>관련 프로젝트</span>
        {related.map(item => <Link key={item.id} href={item.url}><FolderGit2 size={14} aria-hidden />{item.title}</Link>)}</div>}
    </div>
    {error && <p role="status">최신 내용을 불러오지 못했어요.</p>}
    <ArticleBody bodyFormat={data.bodyFormat} body={data.body} />
    {episode && <SeriesNav project={project} episodes={episodes} at={at} />}
  </article>;
}

function SeriesNav({ project, episodes, at }) {
  const previous = episodes[at - 1], next = episodes[at + 1];
  return <nav className="series-nav" aria-label={project.title + ' 연재'}>
    <div className="series-nav-head"><Link href={project.url}><BookOpen size={16} aria-hidden /><strong>{project.title}</strong> 연재</Link>
      <span>{episodes[at].number} / {episodes.length}편</span></div>
    {episodes.length > 1 && <details>
      <summary>전체 목록 보기</summary>
      <ol>{episodes.map((post, index) => <li key={post.slug}>
        {index === at ? <span aria-current="page"><b>{post.number}편</b>{post.title}</span>
          : <Link href={post.url}><b>{post.number}편</b>{post.title}</Link>}</li>)}</ol>
    </details>}
    {(previous || next) && <div className="series-steps">
      {previous ? <Link href={previous.url} className="prev"><ChevronLeft size={16} aria-hidden /><span><small>{previous.number}편 · 이전 글</small>{previous.title}</span></Link> : <span />}
      {next && <Link href={next.url} className="next"><span><small>{next.number}편 · 다음 글</small>{next.title}</span><ChevronRight size={16} aria-hidden /></Link>}
    </div>}
  </nav>;
}
