// Reads public repositories straight from the GitHub REST API in the owner's browser.
// No token is involved, so only public repositories are visible (60 requests an hour per IP).
import { stackFrom, manifestPaths } from './stack';

const API = 'https://api.github.com';
export const USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

async function github(path, accept = 'application/vnd.github+json') {
  let response;
  try { response = await fetch(API + path, { headers: { Accept: accept } }); }
  catch { throw new Error('GitHub에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  if (response.status === 404) throw Object.assign(new Error('GitHub에서 찾을 수 없어요.'), { status: 404 });
  if (response.status === 403 || response.status === 429)
    throw new Error('GitHub 요청 한도(시간당 60회)에 걸렸어요. 잠시 후 다시 시도해 주세요.');
  if (!response.ok) throw new Error('GitHub에서 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
  return accept.includes('html') ? response.text() : response.json();
}

export async function listRepos(user) {
  const repos = [];
  for (let page = 1; page <= 3; page++) {
    const batch = await github(`/users/${encodeURIComponent(user)}/repos?type=owner&sort=pushed&per_page=100&page=${page}`)
      .catch(error => { throw error.status === 404 ? new Error(`GitHub 사용자 '${user}'를 찾을 수 없어요.`) : error; });
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

const month = iso => iso.slice(0, 7).replace('-', '.');
const DAY = 24 * 60 * 60 * 1000;

// A starting guess the owner can change: archived repos are finished, a recent push means
// work is under way, a homepage on an active repo means it is running.
export function guessStatus(repo, now = Date.now()) {
  if (repo.archived) return 'done';
  const recent = now - Date.parse(repo.pushed_at) < 90 * DAY;
  if (repo.homepage) return recent ? 'live' : 'ended';
  return recent ? 'developing' : 'paused';
}

function period(repo, status) {
  const start = month(repo.created_at), end = month(repo.pushed_at);
  if (['developing', 'live', 'planning', 'ready'].includes(status)) return start + ' – 진행 중';
  return start === end ? start : start + ' – ' + end;
}

function safeUrl(value) {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
}

// GitHub renders the README; keep its content, drop heading anchors and icons, and point
// relative links and images at the repository so they still work on the blog.
export function readmeHtml(html, repo) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('article') ?? doc.body;
  root.querySelectorAll('a.anchor, svg, .octicon').forEach(node => node.remove());
  const branch = encodeURIComponent(repo.default_branch);
  const raw = `https://raw.githubusercontent.com/${repo.full_name}/${branch}/`;
  const blob = `https://github.com/${repo.full_name}/blob/${branch}/`;
  root.querySelectorAll('img[src]').forEach(img => {
    try { img.setAttribute('src', new URL(img.getAttribute('data-canonical-src') || img.getAttribute('src'), raw).href); }
    catch { img.remove(); }
  });
  root.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href');
    if (href.startsWith('#')) a.replaceWith(...a.childNodes);
    else try { a.setAttribute('href', new URL(href, blob).href); } catch { a.replaceWith(...a.childNodes); }
  });
  const first = root.querySelector('h1');
  if (first && first.textContent.trim().toLowerCase() === repo.name.toLowerCase()) {
    (first.closest('.markdown-heading') ?? first).remove();
  }
  return root.innerHTML.trim();
}

export async function readRepo(fullName) {
  return github(`/repos/${fullName}`).catch(error => {
    throw error.status === 404 ? new Error('GitHub에서 저장소를 찾을 수 없어요. 공개 저장소인지 확인해 주세요.') : error;
  });
}

// One API call for the file list; manifests come from raw.githubusercontent.com, which
// does not count against the API limit.
export async function detectStack(repo) {
  const [languages, tree] = await Promise.all([
    github(`/repos/${repo.full_name}/languages`).catch(() => ({})),
    github(`/repos/${repo.full_name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`).catch(() => ({ tree: [] }))
  ]);
  const paths = (tree.tree ?? []).filter(item => item.type === 'blob').map(item => item.path);
  const raw = `https://raw.githubusercontent.com/${repo.full_name}/${encodeURIComponent(repo.default_branch)}/`;
  const manifests = Object.fromEntries((await Promise.all(manifestPaths(paths).map(path =>
    fetch(raw + path.split('/').map(encodeURIComponent).join('/')).then(r => r.ok ? r.text() : '').catch(() => '')
      .then(text => [path, text])))).filter(([, text]) => text));
  return stackFrom({ paths, manifests, languages: Object.keys(languages), topics: repo.topics ?? [] });
}

export async function projectFromRepo(repo, { withReadme }) {
  const [stack, readme] = await Promise.all([
    detectStack(repo),
    withReadme ? github(`/repos/${repo.full_name}/readme`, 'application/vnd.github.html').catch(error => {
      if (error.status === 404) return '';
      throw error;
    }) : ''
  ]);
  const status = guessStatus(repo);
  return {
    title: repo.name, summary: repo.description ?? '', status, period: period(repo, status),
    tagText: stack.join(', '),
    repoUrl: repo.html_url, siteUrl: safeUrl(repo.homepage ?? ''),
    body: readme ? readmeHtml(readme, repo) : ''
  };
}
