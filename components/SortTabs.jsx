import Link from 'next/link';

// A row of sort choices kept in the address (?sort=), so the order survives reloads and shared links.
export default function SortTabs({ options, value, href, label = '정렬' }) {
  return <nav className="sort-tabs" aria-label={label}>
    {options.map(([key, text]) => <Link key={key} href={href(key)} shallow scroll={false}
      aria-current={key === value ? 'true' : undefined}>{text}</Link>)}
  </nav>;
}
