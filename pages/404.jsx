import Link from 'next/link';
import { useResource } from '../lib/live';
import NoteSearch from '../components/NoteSearch';

// Served for unknown addresses and for stale /posts/, /read/ and /project/ links.
export default function NotFound() {
  const { data: posts } = useResource('/api/posts', []);
  const { data: projects } = useResource('/api/projects', []);
  return <section className="narrow page not-found">
    <h1>이 주소에는 글이 없어요</h1>
    <p className="lead">주소가 바뀌었거나 글이 내려갔을 수 있어요. 제목이나 태그로 찾아보세요.</p>
    <NoteSearch posts={posts} projects={projects} />
    {posts.length > 0 && <ul className="next-reads-list">{posts.slice(0, 3).map(post => <li key={post.slug}><Link href={post.url}>
      <strong>{post.title}</strong><time dateTime={post.date}>{post.date.replaceAll('-', '.')}</time></Link></li>)}</ul>}
    <p className="end-links"><Link className="link" href="/posts/">글 목록</Link><Link className="link" href="/">처음으로</Link></p>
  </section>;
}
NotFound.title = '찾을 수 없음';
