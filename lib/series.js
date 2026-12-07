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
