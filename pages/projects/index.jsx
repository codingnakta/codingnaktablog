import Link from 'next/link';
import { useResource } from '../../lib/live';
import ProjectCards from '../../components/ProjectCards';

export default function Projects() {
  const { data: projects, error, loading } = useResource('/api/projects', []);
  const { data: session } = useResource('/api/session', null);
  const { data: posts } = useResource('/api/posts', []);
  return <section className="shell page">
    <h1>프로젝트</h1><p className="lead">직접 만든 것들과 그 안에서 내린 결정을 모읍니다.</p>
    {error && <p role="status">프로젝트를 불러오지 못했어요.</p>}
    {projects.length > 0 && <ProjectCards projects={projects} posts={posts} />}
    {!projects.length && !loading && !error && <div className="empty">
      <img src="/assets/camel.svg" alt="" width="52" height="38" />
      <h2>아직 등록된 프로젝트가 없어요.</h2>
      {session?.owner ? <Link className="olive" href="/project-editor/">첫 프로젝트 만들기 ›</Link> : <Link className="olive" href="/posts/">개발 글 읽기 ›</Link>}
    </div>}
  </section>;
}
Projects.title = '프로젝트';
