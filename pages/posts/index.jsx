import { useResource } from '../../lib/live';
import Link from 'next/link';
import { useRouter } from 'next/router';
import EntryList, { tagUrl } from '../../components/EntryList';
import { entryList } from '../../lib/content.mjs';

export function getStaticProps() {
  const posts = entryList('posts');
  return { props: { posts } };
}

export default function Posts({ posts: initial }) {
  const {data: posts, error} = useResource('/api/posts', initial);
  const tags = [...new Set(posts.flatMap(p => p.tags))].sort();
  const { query } = useRouter();
  const tag = tags.includes(query.tag) ? query.tag : '';
  const visible = tag ? posts.filter(post => post.tags.includes(tag)) : posts;
  return <section className="shell page">
    <h1>글</h1><p className="lead">개발하면서 만난 문제와 해결 과정을 기록합니다.</p>
    <nav className="filters" aria-label="글 태그">{['', ...tags].map(value =>
      <Link key={value} href={tagUrl(value)} shallow scroll={false}
        aria-current={value === tag ? 'true' : undefined}>{value || '전체'}</Link>
    )}</nav>
    <div className="section-title" aria-live="polite">{visible.length}편</div>
    {error && <p role="status">최신 글을 불러오지 못했어요.</p>}
    <EntryList entries={visible} full />
  </section>;
}
Posts.title = '글';
