import { useResource } from '../lib/live';
import Link from 'next/link';
import EntryList from '../components/EntryList';
import NoteSearch from '../components/NoteSearch';
import { entryList } from '../lib/content.mjs';

export function getStaticProps() {
  return { props: { posts: entryList('posts') } };
}

export default function Home({ posts: initial }) {
  const {data: posts, error} = useResource('/api/posts', initial);
  return <section className="shell home">
    <div className="hero">
      <div className="intro">
        <h1>이것저것 만들고,<br />부딪힌 문제를 기록합니다.</h1>
        <p>코딩낙타의 작업 노트입니다. 개발하다 만난 문제와 그 답을 찾아가는 과정을 남깁니다.</p>
        <div className="actions"><Link className="olive" href="/projects/">프로젝트 보기 ›</Link><Link href="/about/">소개</Link></div>
      </div>
      <NoteSearch posts={posts} />
    </div>
    <div className="section-title"><strong>최근 글</strong><Link href="/posts/">모든 글 ›</Link></div>
    {error && <p role="status">최신 글을 불러오지 못했어요.</p>}
    <EntryList entries={posts.slice(0, 4)} />
  </section>;
}
