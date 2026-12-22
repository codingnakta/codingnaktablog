import { useResource } from '../lib/live';
import defaults from '../functions/profile-defaults.json';
import Link from 'next/link';
import EntryList from '../components/EntryList';
import { seriesIndex } from '../lib/series';
import NoteSearch from '../components/NoteSearch';
import { featured } from '../components/ProjectCards';
import { StatusBadge } from '../lib/projects';

export default function Home() {
  const {data: posts, error} = useResource('/api/posts', []);
  const {data: profile} = useResource('/api/profile', defaults);
  const {data: projects} = useResource('/api/projects', []);
  return <section className="shell home">
    <div className="hero">
      <div className="intro">
        <h1>{profile.headline}</h1>
        <p className="intro-copy">{profile.description}</p>
        <div className="actions"><Link className="btn-primary" href="/projects/">프로젝트 보기</Link><Link className="link" href="/about/">소개</Link></div>
      </div>
      <NoteSearch posts={posts} projects={projects} />
    </div>
    <div className="section-title"><strong>최근 글</strong><Link href="/posts/">모든 글 ›</Link></div>
    {error && <p role="status">최신 글을 불러오지 못했어요.</p>}
    <EntryList entries={posts.slice(0, 4)} series={seriesIndex(projects, posts)} />
    {projects.length > 0 && <>
      <div className="section-title"><strong>프로젝트</strong><Link href="/projects/">모든 프로젝트 ›</Link></div>
      <ul className="project-rows">{featured(projects).slice(0, 3).map(project => {
        const episodes = posts.filter(post => post.project === project.id).length;
        return <li key={project.id}><Link href={project.url}>
          <span className="rowtitle">{project.title}</span>
          {project.summary && <span className="summary">{project.summary}</span>}
          <span className="meta"><StatusBadge status={project.status} />{project.period && <span>{project.period}</span>}{episodes > 0 && <span>연재 {episodes}편</span>}</span>
        </Link></li>;
      })}</ul>
    </>}
  </section>;
}
