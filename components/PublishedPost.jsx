import Head from 'next/head';
import Link from 'next/link';
import { FolderGit2, PencilLine } from 'lucide-react';
import { Tags } from './EntryList';
import ArticleBody from './ArticleBody';
import { useResource } from '../lib/live';
import { categoryPath, postsUrl } from '../lib/categories';

const NO_CATEGORIES = { items: [] };

export default function PublishedPost({ id }) {
  const { data, error } = useResource(id ? '/api/posts?id='+encodeURIComponent(id) : null, null);
  const { data: { items: categories } } = useResource('/api/categories', NO_CATEGORIES);
  const { data: projects } = useResource('/api/projects', []);
  const { data: session } = useResource('/api/session', null);
  if (!data) return <section className="narrow page"><p role="status">{error || '글을 불러오는 중…'}</p><Link href="/posts/">글 목록</Link></section>;
  const crumbs = categoryPath(categories, data.category);
  const project = data.project && projects.find(item => item.id === data.project);
  return <article className="narrow page">
    <Head><title>{data.title + ' · CodingNakta'}</title><meta name="description" content={data.summary} /></Head>
    <div className="detail-top"><Link className="back" href="/posts/">‹ 글 목록</Link>
      {session?.owner && <Link className="edit-link" href={'/editor/?id=' + encodeURIComponent(id)}><PencilLine size={15} aria-hidden />수정</Link>}</div>
    <div className="detailhead">
      {crumbs.length > 0 && <nav className="crumbs" aria-label="카테고리">
        {crumbs.map(item =>
          <Link key={item.id} href={postsUrl({ category: item.id })}>{item.name}</Link>)}
      </nav>}
      <Tags tags={data.tags} linked /><h1>{data.title}</h1>
      <p>{data.summary}</p><small>{data.date}</small>
      {project && <Link className="post-project" href={project.url}>
        <FolderGit2 size={15} aria-hidden /><span>프로젝트</span><strong>{project.title}</strong> ›</Link>}
    </div>
    {error && <p role="status">최신 내용을 불러오지 못했어요.</p>}
    <ArticleBody bodyFormat={data.bodyFormat} body={data.body} />
  </article>;
}
