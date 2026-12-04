import { writeFileSync } from 'node:fs';
import RSS from 'rss';
import { entryList } from '../lib/content.mjs';

const origin = 'https://codingnaktablog.web.app';
const feed = new RSS({ title: 'CodingNakta', description: '코딩낙타의 작업 노트',
  site_url: origin, feed_url: origin + '/feed.xml', language: 'ko' });
for (const post of entryList('posts')) {
  feed.item({ title: post.title, description: post.summary, url: origin + post.url, date: post.date });
}
writeFileSync('public/feed.xml', feed.xml({ indent: true }));
