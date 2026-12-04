import Head from 'next/head';
import Link from 'next/link';
import { Tags } from './EntryList';
import ArticleBody from './ArticleBody';
import { useResource } from '../lib/live';

export default function PublishedPost({ id, initial, children }) {
  const { data, error } = useResource(id ? '/api/posts?id='+encodeURIComponent(id) : null, initial);
  if (!data) return <section className="narrow page"><p role="status">{error || '글을 불러오는 중…'}</p><Link href="/posts/">글 목록</Link></section>;
  return <article className="narrow page">
    <Head><title>{data.title + ' · CodingNakta'}</title><meta name="description" content={data.summary} /></Head>
    <Link className="back" href="/posts/">‹ 글 목록</Link>
    <div className="detailhead"><Tags tags={data.tags} linked /><h1>{data.title}</h1>
      <p>{data.summary}</p><small>{data.date}</small></div>
    {error && <p role="status">최신 내용을 불러오지 못했어요.</p>}
    {data.body ? <ArticleBody body={data.body} /> : children}
  </article>;
}
