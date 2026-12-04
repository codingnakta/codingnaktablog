import Link from 'next/link';

export function tagUrl(tag) {
  return tag ? '/posts/?tag=' + encodeURIComponent(tag) : '/posts/';
}

export function Tags({ tags, linked = false }) {
  return <span className="chips">{tags.map(tag => linked
    ? <Link key={tag} className="chip" href={tagUrl(tag)}>{tag}</Link>
    : <span key={tag} className="chip">{tag}</span>)}</span>;
}

export default function EntryList({ entries, full = false }) {
  return entries.map(entry =>
    <Link className="row" href={entry.url} key={entry.url}>
      <span className="rowtitle">{entry.title}</span>
      <time dateTime={entry.date}>{entry.date.replaceAll('-', '.')}</time>
      {full && <span className="summary">{entry.summary}</span>}
      <Tags tags={entry.tags} />
    </Link>
  );
}
