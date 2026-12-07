// A project's posts form a series. Episodes are numbered by the owner's saved order
// (project.series, a list of post ids); posts not in it follow in the order they were
// published, so nothing needs a number in its title.
const written = (a, b) => a.date.localeCompare(b.date) || (a.at ?? '').localeCompare(b.at ?? '') || a.title.localeCompare(b.title);

export function seriesOf(project, posts) {
  if (!project) return [];
  const place = new Map((project.series ?? []).map((id, index) => [id, index]));
  const rank = post => place.get(post.slug) ?? Infinity;
  return posts.filter(post => post.project === project.id)
    .sort((a, b) => (rank(a) - rank(b)) || written(a, b))
    .map((post, index) => ({ ...post, number: index + 1 }));
}

// slug → { project, number, total } for every post that belongs to a published project.
export function seriesIndex(projects, posts) {
  const index = new Map();
  for (const project of projects) {
    const episodes = seriesOf(project, posts);
    for (const post of episodes) index.set(post.slug, { project, number: post.number, total: episodes.length });
  }
  return index;
}

// Move one id to a 1-based position and return the full new order.
export function moveTo(ids, id, position) {
  const rest = ids.filter(other => other !== id);
  const at = Math.min(Math.max(Math.round(position) - 1, 0), rest.length);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

// Posts sorted for reading series from the start: each project's episodes together from
// 1편, the most recently continued series first; posts outside any series follow, newest first.
export function seriesFirst(entries, index) {
  const latest = new Map();
  for (const post of entries) {
    const episode = index.get(post.slug);
    if (episode && (latest.get(episode.project.id) ?? '') < post.date) latest.set(episode.project.id, post.date);
  }
  const group = post => index.get(post.slug);
  return [...entries].sort((a, b) => {
    const x = group(a), y = group(b);
    if (x && !y) return -1;
    if (!x && y) return 1;
    if (!x && !y) return b.date.localeCompare(a.date);
    if (x.project.id !== y.project.id)
      return latest.get(y.project.id).localeCompare(latest.get(x.project.id)) || x.project.title.localeCompare(y.project.title);
    return x.number - y.number;
  });
}

export const POST_SORTS = [['latest', '최신순'], ['oldest', '오래된순'], ['series', '연재순']];
export function sortPosts(entries, sort, index) {
  if (sort === 'series') return seriesFirst(entries, index);
  const oldest = (a, b) => a.date.localeCompare(b.date) || (a.at ?? '').localeCompare(b.at ?? '');
  return [...entries].sort(sort === 'oldest' ? oldest : (a, b) => oldest(b, a));
}
