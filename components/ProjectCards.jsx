import Link from 'next/link';
import { StatusBadge } from '../lib/projects';

// Running and in-progress work first, then the rest; newest first within each status.
const PRIORITY = ['live', 'ready', 'developing', 'planning', 'paused', 'done', 'ended'];
export function featured(projects) {
  const rank = status => { const i = PRIORITY.indexOf(status); return i < 0 ? PRIORITY.length : i; };
  return [...projects].sort((a, b) => rank(a.status) - rank(b.status) || b.date.localeCompare(a.date));
}

// The latest of the project's own date and its newest series post: "recently worked on".
const activity = (project, posts) => posts.reduce((newest, post) => post.project === project.id && post.date > newest ? post.date : newest, project.date);
export const PROJECT_SORTS = [['featured', '진행 중 먼저'], ['recent', '최근 활동순'], ['oldest', '오래된순'], ['name', '이름순']];
export function sortProjects(projects, sort, posts = []) {
  if (sort === 'recent') return [...projects].sort((a, b) => activity(b, posts).localeCompare(activity(a, posts)));
  if (sort === 'oldest') return [...projects].sort((a, b) => a.date.localeCompare(b.date));
  if (sort === 'name') return [...projects].sort((a, b) => a.title.localeCompare(b.title, 'ko'));
  return featured(projects);
}

// The project index: names set large, status and period beside them, the summary and stack under.
export default function ProjectCards({ projects, posts = [] }) {
  const postCount = id => posts.filter(post => post.project === id).length;
  return <ul className="name-index full">{projects.map(project =>
    <li key={project.id}><Link href={project.url}>
      <span className="index-name">{project.title}</span>
      <span className="meta"><StatusBadge status={project.status} />{project.period && <span>{project.period}</span>}
        {postCount(project.id) > 0 && <span>연재 {postCount(project.id)}편</span>}</span>
      {project.summary && <span className="summary">{project.summary}</span>}
      {project.tags.length > 0 && <span className="stack">{project.tags.join(' · ')}</span>}
    </Link></li>)}</ul>;
}
