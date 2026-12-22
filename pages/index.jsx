import Link from 'next/link';
import { useResource } from '../lib/live';
import defaults from '../functions/profile-defaults.json';
import { seriesIndex, seriesOf } from '../lib/series';
import { categoryPath, categoryScope, categoryTree, postCategory, postsUrl } from '../lib/categories';
import NoteSearch from '../components/NoteSearch';
import { featured } from '../components/ProjectCards';
import { StatusBadge } from '../lib/projects';
import { RevealHeading, useParallax } from '../components/Motion';

const NO_CATEGORIES = { items: [] };
const day = date => date.replaceAll('-', '.');

// One line of plain facts about a post: its series episode or category, then the date.
function PostMeta({ post, series, categories }) {
  const episode = series.get(post.slug);
  const category = categoryPath(categories, postCategory(categories, post)).map(item => item.name).join(' › ');
  return <span className="meta">
    {episode ? <span className="meta-series">{episode.project.title} {episode.number}편</span> : category && <span>{category}</span>}
    <time dateTime={post.date}>{day(post.date)}</time>
  </span>;
}

// The closing scene: two dune ridges drift at different speeds while the camel walks along the near crest.
function Dunes() {
  const scope = useParallax();
  return <div className="dunes" ref={scope} aria-hidden="true">
    <svg className="dune-layer far" data-parallax="-18" viewBox="0 0 1200 140" preserveAspectRatio="none">
      <path d="M0 92C140 62 260 48 400 66s250 52 390 34 260-58 410-40v88H0z" /></svg>
    <div className="dune-layer near" data-parallax="26">
      <svg className="dune" viewBox="0 0 1200 140" preserveAspectRatio="none">
        <path d="M0 112C150 94 300 85 450 84L800 86C950 88 1080 99 1200 104V140H0z" /></svg>
      <img className="dune-camel" src="/assets/camel.svg" width="64" height="45" alt="" data-walk="0.1" />
    </div>
  </div>;
}

export default function Home() {
  const { data: posts, error } = useResource('/api/posts', []);
  const { data: profile } = useResource('/api/profile', defaults);
  const { data: projects } = useResource('/api/projects', []);
  const { data: { items: categories } } = useResource('/api/categories', NO_CATEGORIES);
  const series = seriesIndex(projects, posts);
  const [lead, ...rest] = posts;
  const running = featured(projects).map(project => ({ project, episodes: seriesOf(project, posts) }))
    .filter(item => item.episodes.length).slice(0, 3);
  const count = id => { const scope = categoryScope(categories, id); return posts.filter(post => scope.has(postCategory(categories, post))).length; };
  const sections = categoryTree(categories).map(item => ({ ...item, total: count(item.id) })).filter(item => item.total);

  return <div className="home">
    {/* Front page: the newest post leads, the name sits under it, other posts run down the side. */}
    <section className="shell dispatch" aria-labelledby="home-title">
      {lead && <Link className="lead-story" href={lead.url}>
        <PostMeta post={lead} series={series} categories={categories} />
        <RevealHeading>{lead.title}</RevealHeading>
        {lead.summary && <p>{lead.summary}</p>}
        <span className="read-on">읽기</span>
      </Link>}
      <div className="nameplate">
        <RevealHeading as="h1" id="home-title">{profile.headline}</RevealHeading>
        <p className="intro-copy">{profile.description}</p>
        <div className="actions"><Link className="btn-primary" href="/posts/">글 읽기</Link><Link className="link" href="/projects/">프로젝트 보기</Link></div>
      </div>
      <aside className="other" aria-label="다른 글과 검색">
        <NoteSearch posts={posts} projects={projects} />
        {error && <p role="status">최신 글을 불러오지 못했어요.</p>}
        <ol className="side-stories">{rest.slice(0, 4).map(post => <li key={post.slug}><Link href={post.url}>
          <PostMeta post={post} series={series} categories={categories} />
          <strong>{post.title}</strong>
        </Link></li>)}</ol>
        {posts.length > 5 && <Link className="link more" href="/posts/">글 {posts.length}편 모두 보기</Link>}
      </aside>
    </section>

    {running.length > 0 && <section className="shell band" aria-labelledby="series-title">
      <div className="band-head"><RevealHeading id="series-title">연재 중</RevealHeading><p>프로젝트마다 쓴 순서대로 번호가 붙어요.</p></div>
      <ul className="series-shelf">{running.map(({ project, episodes }) => {
        const latest = episodes[episodes.length - 1];
        return <li key={project.id}>
          <Link className="shelf-name" href={project.url}>{project.title}</Link>
          <span className="shelf-count">{episodes.length}편까지</span>
          <ol>{episodes.slice(-3).map(post => <li key={post.slug}><Link href={post.url}><b>{post.number}편</b>{post.title}</Link></li>)}</ol>
          <div className="shelf-actions">
            <Link className="link" href={episodes[0].url}>1편부터 읽기</Link>
            {latest !== episodes[0] && <Link className="link" href={latest.url}>최신 {latest.number}편</Link>}
          </div>
        </li>;
      })}</ul>
    </section>}

    {projects.length > 0 && <section className="shell band" aria-labelledby="projects-title">
      <div className="band-head"><RevealHeading id="projects-title">프로젝트</RevealHeading><Link className="link" href="/projects/">모든 프로젝트</Link></div>
      <ul className="name-index">{featured(projects).slice(0, 5).map(project => {
        const episodes = posts.filter(post => post.project === project.id).length;
        return <li key={project.id}><Link href={project.url}>
          <span className="index-name">{project.title}</span>
          <span className="meta"><StatusBadge status={project.status} />{project.period && <span>{project.period}</span>}{episodes > 0 && <span>연재 {episodes}편</span>}</span>
          {project.summary && <span className="summary">{project.summary}</span>}
        </Link></li>;
      })}</ul>
    </section>}

    {sections.length > 0 && <section className="shell band" aria-labelledby="topics-title">
      <div className="band-head"><RevealHeading id="topics-title">주제별로 보기</RevealHeading><Link className="link" href="/posts/">전체 글</Link></div>
      <ul className="topic-grid">{sections.map(item => <li key={item.id}><Link href={postsUrl({ category: item.id })}>
        <strong>{item.name}</strong>
        {item.description && <span className="summary">{item.description}</span>}
        <span className="meta"><span>{item.total}편</span>{item.children.length > 0 && <span>{item.children.map(child => child.name).join(', ')}</span>}</span>
      </Link></li>)}</ul>
    </section>}

    <section className="shell closing" aria-labelledby="closing-title">
      <Dunes />
      <RevealHeading id="closing-title">코딩낙타의 작업 노트</RevealHeading>
      <p>개발하다 멈춰 선 순간과 고친 방법을 적어 둡니다. 새 글은 RSS로 받아 볼 수 있어요.</p>
      <div className="actions"><Link className="btn-primary" href="/about/">소개 읽기</Link><a className="link" href="/feed.xml">RSS 구독</a></div>
    </section>
  </div>;
}
