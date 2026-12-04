import Link from 'next/link';
import EntryList from '../../components/EntryList';
import { entryList } from '../../lib/content.mjs';

export function getStaticProps() {
  return { props: { projects: entryList('projects') } };
}

export default function Projects({ projects }) {
  return <section className="shell page">
    <h1>프로젝트</h1><p className="lead">직접 만든 것들과 그 안에서 내린 결정을 모읍니다.</p>
    {projects.length ? <EntryList entries={projects} full /> : <div className="empty">
      <img src="/assets/camel.svg" alt="" width="52" height="38" />
      <h2>아직 등록된 프로젝트가 없어요.</h2>
      <Link className="olive" href="/posts/">개발 글 읽기 ›</Link>
    </div>}
  </section>;
}
Projects.title = '프로젝트';
