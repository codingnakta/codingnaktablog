import { useResource } from '../../lib/live';
import Link from 'next/link';
import { useRouter } from 'next/router';
import EntryList from '../../components/EntryList';
import { seriesIndex, sortPosts, POST_SORTS } from '../../lib/series';
import SortTabs from '../../components/SortTabs';
import { UNCATEGORIZED, categoryPath, categoryScope, categoryTree, postCategory, postsUrl } from '../../lib/categories';
import { RevealHeading } from '../../components/Motion';

const NO_CATEGORIES = { items: [] };

export default function Posts() {
  const { data: posts, error, loading } = useResource('/api/posts', []);
  const { data: { items: categories } } = useResource('/api/categories', NO_CATEGORIES);
  const { data: projects } = useResource('/api/projects', []);
  const series = seriesIndex(projects, posts);
  const { query } = useRouter();
  const within = id => {
    if (id === UNCATEGORIZED) return post => postCategory(categories, post) === null;
    const scope = categoryScope(categories, id);
    return post => scope.has(postCategory(categories, post));
  };
  const count = id => posts.filter(within(id)).length;
  const known = query.category === UNCATEGORIZED || categories.some(item => item.id === query.category);
  const category = categories.length && known ? query.category : '';
  const inCategory = category ? posts.filter(within(category)) : posts;
  const tags = [...new Set(inCategory.flatMap(p => p.tags))].sort();
  const tag = tags.includes(query.tag) ? query.tag : '';
  const sort = POST_SORTS.some(([key]) => key === query.sort) ? query.sort : 'latest';
  const keep = sort === 'latest' ? '' : sort;
  const visible = sortPosts(tag ? inCategory.filter(post => post.tags.includes(tag)) : inCategory, sort, series);
  const label = id => categoryPath(categories, id).map(item => item.name).join(' › ');
  const heading = category === UNCATEGORIZED ? '미분류' : category ? label(category) : '전체 글';
  const uncategorized = categories.length ? count(UNCATEGORIZED) : 0;
  const item = (id, name, total, description) => <Link href={postsUrl({ category: id, sort: keep })} shallow scroll={false}
    aria-current={id === category ? 'true' : undefined}>
    <span>{name}{description && <em className="category-subtitle">{description}</em>}</span><small>{total}</small></Link>;
  const selected = categories.find(entry => entry.id === category);
  const subtitle = selected && !selected.parent ? selected.description : '';

  return <section className="shell page">
    <RevealHeading as="h1">글</RevealHeading><p className="lead">개발하면서 만난 문제와 해결 과정을 기록합니다.</p>
    <div className={categories.length ? 'posts-layout' : undefined}>
      {categories.length > 0 && <nav className="category-nav" aria-label="카테고리">
        <h2>카테고리</h2>
        <ul>
          <li>{item('', '전체', posts.length)}</li>
          {categoryTree(categories).filter(parent => count(parent.id) || parent.id === category).map(parent => {
            const children = parent.children.filter(child => count(child.id) || child.id === category);
            return <li key={parent.id}>
              {item(parent.id, parent.name, count(parent.id), parent.description)}
              {children.length > 0 && <ul>{children.map(child =>
                <li key={child.id}>{item(child.id, child.name, count(child.id))}</li>)}</ul>}
            </li>;
          })}
          {uncategorized > 0 && <li>{item(UNCATEGORIZED, '미분류', uncategorized)}</li>}
        </ul>
      </nav>}
      <div className="posts-main">
        {tags.length > 0 && <details className="tag-filter" open={Boolean(tag) || undefined}>
          <summary>태그로 좁히기{tag && <b>{tag}</b>}</summary>
          <nav className="filters" aria-label="글 태그">{['', ...tags].map(value =>
            <Link key={value} href={postsUrl({ category, tag: value, sort: keep })} shallow scroll={false}
              aria-current={value === tag ? 'true' : undefined}>{value || '모든 태그'}</Link>
          )}</nav>
        </details>}
        <div className="section-title" aria-live="polite"><strong>{heading}{tag && ' · ' + tag} <span>{visible.length}편</span></strong>
          <SortTabs label="글 정렬" options={POST_SORTS} value={sort} href={key => postsUrl({ category, tag, sort: key === 'latest' ? '' : key })} /></div>
        {subtitle && <p className="category-lead">{subtitle}</p>}
        {error && <p role="status">최신 글을 불러오지 못했어요.</p>}
        <EntryList entries={visible} full series={series} category={post => label(postCategory(categories, post))} />
        {!visible.length && !error && !loading && <p className="empty-note">여기에 해당하는 글이 아직 없어요. <Link className="link" href="/posts/">전체 글 보기</Link></p>}
      </div>
    </div>
  </section>;
}
Posts.title = '글';
