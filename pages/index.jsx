import { useResource } from '../lib/live';
import defaults from '../functions/profile-defaults.json';
import Link from 'next/link';
import EntryList from '../components/EntryList';
import NoteSearch from '../components/NoteSearch';

export default function Home() {
  const {data: posts, error} = useResource('/api/posts', []);
  const {data: profile} = useResource('/api/profile', defaults);
  return <section className="shell home">
    <div className="hero">
      <div className="intro">
        <h1>{profile.headline}</h1>
        <p className="intro-copy">{profile.description}</p>
        <div className="actions"><Link className="olive" href="/projects/">프로젝트 보기 ›</Link><Link href="/about/">소개</Link></div>
      </div>
      <NoteSearch posts={posts} />
    </div>
    <div className="section-title"><strong>최근 글</strong><Link href="/posts/">모든 글 ›</Link></div>
    {error && <p role="status">최신 글을 불러오지 못했어요.</p>}
    <EntryList entries={posts.slice(0, 4)} />
  </section>;
}
