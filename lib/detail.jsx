import { renderToStaticMarkup } from 'react-dom/server';
import Markdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import { entryList, readEntries } from './content.mjs';

export function detailPaths(section) {
  return { paths: entryList(section).map(({ slug }) => ({ params: { slug } })), fallback: false };
}

export function detailProps(section, slug) {
  const item = readEntries(section).find(entry => entry.slug === slug);
  if (!item) return { notFound: true };
  const { body, ...entry } = item;
  const related = section === 'posts'
    ? entryList('projects').filter(project => project.slug === entry.project)
    : entryList('posts').filter(post => post.project === slug);
  const html = renderToStaticMarkup(<Markdown rehypePlugins={[rehypeHighlight]}>{body}</Markdown>);
  return { props: { section, entry, html, related } };
}
