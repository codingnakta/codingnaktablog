import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

export function readEntries(section) {
  const folder = path.join(process.cwd(), 'content', section);
  return fs.readdirSync(folder)
    .filter(name => name.endsWith('.md'))
    .map(name => {
      const { data, content } = matter(fs.readFileSync(path.join(folder, name), 'utf8'));
      const slug = name.slice(0, -3);
      return {
        title: data.title, summary: data.summary, tags: data.tags ?? [],
        project: data.project ?? null, category: data.category ?? null, date: new Date(data.date).toISOString().slice(0, 10),
        slug, url: '/' + section + '/' + slug + '/', body: content,
        minutes: Math.max(1, Math.floor(content.trim().split(/\s+/).length / 180) + 1),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function entryList(section) {
  return readEntries(section).map(({ body, ...metadata }) => metadata);
}
