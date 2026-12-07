import Link from 'next/link';
import { StatusBadge } from '../lib/projects';
import { Tags } from './EntryList';

// Running and in-progress work first, then the rest; newest first within each status.
const PRIORITY = ['live', 'ready', 'developing', 'planning', 'paused', 'done', 'ended'];
export function featured(projects) {
  const rank = status => { const i = PRIORITY.indexOf(status); return i < 0 ? PRIORITY.length : i; };
  return [...projects].sort((a, b) => rank(a.status) - rank(b.status) || b.date.localeCompare(a.date));
}

export default function ProjectCards({ projects, posts = [] }) {
  const postCount = id => posts.filter(post => post.project === id).length;
  return <div className="project-grid">{projects.map(project =>
    <Link className="project-card" href={project.url} key={project.id}>
      <span className="project-meta"><StatusBadge status={project.status} />{project.period && <small>{project.period}</small>}</span>
      <strong>{project.title}</strong>
      {project.summary && <span className="summary">{project.summary}</span>}
      <Tags tags={project.tags} />
      {postCount(project.id) > 0 && <small className="project-posts">관련 글 {postCount(project.id)}편</small>}
    </Link>)}</div>;
}
