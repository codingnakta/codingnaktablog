export const UNCATEGORIZED = 'none';

// Top-level categories in stored order, each with its children.
export function categoryTree(items) {
  const parents = items.filter(item => !item.parent).map(item => ({ ...item, children: [] }));
  const byId = new Map(parents.map(parent => [parent.id, parent]));
  for (const item of items) if (item.parent) byId.get(item.parent)?.children.push(item);
  return parents;
}

// [parent, child] or [parent] for a known category id; [] when the id is unknown or empty.
export function categoryPath(items, id) {
  const item = id && items.find(entry => entry.id === id);
  if (!item) return [];
  const parent = item.parent && items.find(entry => entry.id === item.parent);
  return parent ? [parent, item] : [item];
}

// The ids a menu entry covers: a parent shows its own posts and every child's.
export function categoryScope(items, id) {
  return new Set([id, ...items.filter(item => item.parent === id).map(item => item.id)]);
}

// A post whose category was deleted counts as uncategorized.
export function postCategory(items, post) {
  return items.some(item => item.id === post.category) ? post.category : null;
}

export function postsUrl({ category, tag, sort } = {}) {
  const query = new URLSearchParams();
  if (category) query.set('category', category);
  if (tag) query.set('tag', tag);
  if (sort) query.set('sort', sort);
  const text = query.toString();
  return '/posts/' + (text ? '?' + text : '');
}
