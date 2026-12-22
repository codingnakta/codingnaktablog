import Link from 'next/link';
import { postsUrl } from '../lib/categories';

export function tagUrl(tag) {
  return postsUrl({ tag });
}

export function Tags({ tags, linked = false }) {
  return <span className="chips">{tags.map(tag => linked
    ? <Link key={tag} className="chip" href={tagUrl(tag)}>{tag}</Link>
    : <span key={tag} className="chip">{tag}</span>)}</span>;
}

export default function EntryList({ entries, full = false, category, series }) {
  return entries.map(entry => {
    const label = category?.(entry), episode = series?.get(entry.slug);
    return <Link className="row" href={entry.url} key={entry.url}>
      <span className="rowtitle">{entry.title}</span>
      <time dateTime={entry.date}>{entry.date.replaceAll('-', '.')}</time>
      {full && <span className="summary">{entry.summary}</span>}
      <span className="chips">{episode && <span className="chip series-chip">{episode.project.title} {episode.number}편</span>}
        {label && <span className="chip category-chip">{label}</span>}
        {entry.tags.filter(tag => !label?.split(' › ').includes(tag)).map(tag => <span key={tag} className="chip">{tag}</span>)}</span>
    </Link>;
  });
}
