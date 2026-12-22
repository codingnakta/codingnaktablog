import Link from 'next/link';
import { useResource } from '../lib/live';
import { featured } from '../components/ProjectCards';
import { StatusBadge } from '../lib/projects';
import { RevealHeading, useParallax } from '../components/Motion';

const ACTIVE = new Set(['planning', 'developing', 'ready', 'live']);

export default function About() {
  const scope = useParallax();
  const { data: projects } = useResource('/api/projects', []);
  const { data: posts } = useResource('/api/posts', []);
  const active = featured(projects).filter(project => ACTIVE.has(project.status)).slice(0, 4);
  return <section className="narrow page about" ref={scope}>
    <img width="56" height="39" src="/assets/camel.svg" alt="" data-parallax="-14" />
    <RevealHeading as="h1">코딩낙타</RevealHeading><p className="lead">안녕하세요, 이것저것 개발하는 CodingNakta입니다.</p>
    <p className="about-body">여기는 개발하다 멈춰 선 순간들을 적어 두는 작업 노트입니다. 어떤 문제가 있었는지, 무엇을 바꿨는지, 다시 해 보면 어떤 결과가 나오는지 기록합니다.</p>
    {active.length > 0 && <>
      <h2 className="about-now">지금 하고 있는 것</h2>
      <ul className="name-index">{active.map(project => {
        const episodes = posts.filter(post => post.project === project.id).length;
        return <li key={project.id}><Link href={project.url}>
          <span className="index-name">{project.title}</span>
          <span className="meta"><StatusBadge status={project.status} />{episodes > 0 && <span>연재 {episodes}편</span>}</span>
          {project.summary && <span className="summary">{project.summary}</span>}
        </Link></li>;
      })}</ul>
    </>}
  </section>;
}
About.title = '소개';
