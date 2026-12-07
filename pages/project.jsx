import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ExternalLink, FolderGit2, PencilLine } from 'lucide-react';
import { useResource } from '../lib/live';
import { StatusBadge } from '../lib/projects';
import { Tags } from '../components/EntryList';
import EntryList from '../components/EntryList';
import ArticleBody from '../components/ArticleBody';

export default function Project() {
  const { query, isReady } = useRouter();
  const id = typeof query.id === 'string' ? query.id : '';
  const { data, error } = useResource(id ? '/api/projects?id=' + encodeURIComponent(id) : null, null);
  const { data: posts } = useResource(id ? '/api/posts' : null, []);
  const { data: session } = useResource('/api/session', null);
  if (isReady && !id) return <p className="narrow page">프로젝트 주소를 확인해 주세요.</p>;
  if (!data) return <section className="narrow page"><p role="status">{error || '프로젝트를 불러오는 중…'}</p><Link href="/projects/">프로젝트 목록</Link></section>;
  const related = posts.filter(post => post.project === id);
  const hasBody = data.body.replace(/<[^>]*>/g, '').trim() || /<img\b/i.test(data.body);
  return <article className="narrow page">
    <Head><title>{data.title + ' · CodingNakta'}</title><meta name="description" content={data.summary} /></Head>
    <div className="detail-top"><Link className="back" href="/projects/">‹ 프로젝트</Link>
      {session?.owner && <Link className="edit-link" href={'/project-editor/?id=' + encodeURIComponent(id)}><PencilLine size={15} aria-hidden />수정</Link>}</div>
    <div className="detailhead">
      <div className="project-meta"><StatusBadge status={data.status} />{data.period && <small>{data.period}</small>}</div>
      <h1>{data.title}</h1>
      {data.summary && <p>{data.summary}</p>}
      <Tags tags={data.tags} />
      {(data.repoUrl || data.siteUrl) && <div className="project-links">
        {data.siteUrl && <a href={data.siteUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden />사이트</a>}
        {data.repoUrl && <a href={data.repoUrl} target="_blank" rel="noopener noreferrer"><FolderGit2 size={15} aria-hidden />저장소</a>}
      </div>}
    </div>
    {hasBody && <ArticleBody bodyFormat="html" body={data.body} />}
    <div className="section-title"><strong>이 프로젝트를 다룬 글</strong><span>{related.length}편</span></div>
    {related.length ? <EntryList entries={related} /> : <p className="empty-note">아직 이 프로젝트에 연결된 글이 없어요.</p>}
  </article>;
}
Project.title = '프로젝트';
