// Works out a project's tech stack from the files in its repository: dependencies in
// package.json and Python manifests, plus config files that give a tool away.
// GitHub's language list alone only says "JavaScript, HTML, CSS".

// Package name → label, in the order labels should appear (frameworks first).
const NPM = [
  ['next', 'Next.js'], ['nuxt', 'Nuxt'], ['@sveltejs/kit', 'SvelteKit'], ['astro', 'Astro'], ['@remix-run/react', 'Remix'],
  ['gatsby', 'Gatsby'], ['react-native', 'React Native'], ['expo', 'Expo'], ['react', 'React'], ['vue', 'Vue'],
  ['svelte', 'Svelte'], ['@angular/core', 'Angular'], ['solid-js', 'SolidJS'], ['preact', 'Preact'], ['jquery', 'jQuery'],
  ['electron', 'Electron'], ['@tauri-apps/api', 'Tauri'],
  ['typescript', 'TypeScript'],
  ['vite', 'Vite'], ['webpack', 'Webpack'], ['parcel', 'Parcel'], ['@11ty/eleventy', 'Eleventy'],
  ['tailwindcss', 'Tailwind CSS'], ['styled-components', 'styled-components'], ['@emotion/react', 'Emotion'],
  ['sass', 'Sass'], ['bootstrap', 'Bootstrap'], ['@mui/material', 'MUI'], ['antd', 'Ant Design'],
  ['@chakra-ui/react', 'Chakra UI'], ['framer-motion', 'Framer Motion'],
  ['react-router-dom', 'React Router'], ['react-router', 'React Router'], ['vue-router', 'Vue Router'],
  ['@reduxjs/toolkit', 'Redux'], ['redux', 'Redux'], ['zustand', 'Zustand'], ['recoil', 'Recoil'], ['jotai', 'Jotai'],
  ['pinia', 'Pinia'], ['@tanstack/react-query', 'React Query'], ['react-query', 'React Query'], ['swr', 'SWR'],
  ['@tiptap/react', 'Tiptap'], ['three', 'Three.js'], ['phaser', 'Phaser'], ['p5', 'p5.js'], ['d3', 'D3'],
  ['chart.js', 'Chart.js'], ['recharts', 'Recharts'], ['leaflet', 'Leaflet'],
  ['express', 'Express'], ['koa', 'Koa'], ['fastify', 'Fastify'], ['@nestjs/core', 'NestJS'], ['hono', 'Hono'],
  ['socket.io', 'Socket.IO'], ['graphql', 'GraphQL'], ['@apollo/client', 'Apollo'],
  ['firebase', 'Firebase'], ['firebase-admin', 'Firebase'], ['firebase-functions', 'Firebase'],
  ['@supabase/supabase-js', 'Supabase'], ['@prisma/client', 'Prisma'], ['prisma', 'Prisma'], ['mongoose', 'MongoDB'],
  ['mongodb', 'MongoDB'], ['mysql2', 'MySQL'], ['pg', 'PostgreSQL'], ['redis', 'Redis'],
  ['openai', 'OpenAI API'], ['@anthropic-ai/sdk', 'Claude API'], ['discord.js', 'discord.js'], ['puppeteer', 'Puppeteer']
];
const PYTHON = [
  ['django', 'Django'], ['flask', 'Flask'], ['fastapi', 'FastAPI'], ['streamlit', 'Streamlit'], ['gradio', 'Gradio'],
  ['pandas', 'pandas'], ['numpy', 'NumPy'], ['torch', 'PyTorch'], ['tensorflow', 'TensorFlow'], ['scikit-learn', 'scikit-learn'],
  ['selenium', 'Selenium'], ['beautifulsoup4', 'BeautifulSoup'], ['discord.py', 'discord.py'],
  ['python-telegram-bot', 'Telegram Bot'], ['openai', 'OpenAI API'], ['anthropic', 'Claude API'], ['langchain', 'LangChain'],
  ['sqlalchemy', 'SQLAlchemy'], ['pygame', 'Pygame']
];
// Files whose presence alone names a tool.
const FILES = [
  [/(^|\/)next\.config\.[cm]?[jt]s$/, 'Next.js'], [/(^|\/)vite\.config\.[cm]?[jt]s$/, 'Vite'],
  [/(^|\/)tailwind\.config\.[cm]?[jt]s$/, 'Tailwind CSS'], [/(^|\/)tsconfig\.json$/, 'TypeScript'],
  [/(^|\/)pubspec\.yaml$/, 'Flutter'], [/(^|\/)firebase\.json$/, 'Firebase'], [/(^|\/)vercel\.json$/, 'Vercel'],
  [/(^|\/)netlify\.toml$/, 'Netlify'], [/(^|\/)(Dockerfile|docker-compose\.ya?ml|compose\.ya?ml)$/, 'Docker'],
  [/^\.github\/workflows\/[^/]+\.ya?ml$/, 'GitHub Actions'], [/(^|\/)build\.gradle(\.kts)?$/, 'Gradle']
];
// Languages GitHub reports that say little once the real tools are known.
const MINOR = new Set(['HTML', 'CSS', 'SCSS', 'Less', 'Shell', 'Batchfile', 'PowerShell', 'Dockerfile', 'Makefile', 'Procfile']);
const SKIP = /(^|\/)(node_modules|vendor|dist|build|\.next|out|examples?|test|tests|__tests__|fixtures)\//;

export const stackKey = label => label.toLowerCase().replace(/[^a-z0-9가-힣]/g, '');

function npmLabels(text) {
  let manifest;
  try { manifest = JSON.parse(text); } catch { return []; }
  const names = new Set(['dependencies', 'devDependencies', 'peerDependencies']
    .flatMap(field => Object.keys(manifest?.[field] ?? {})));
  if ([...names].some(name => name.startsWith('@vitejs/'))) names.add('vite');
  return NPM.filter(([name]) => names.has(name)).map(([, label]) => label);
}

function pythonLabels(text) {
  const names = new Set();
  // requirements.txt / Poetry lines start with the name; PEP 621 lists quote it.
  for (const match of text.toLowerCase().matchAll(/^\s*([a-z0-9][a-z0-9._-]*)|["']([a-z0-9][a-z0-9._-]*)/gm))
    names.add((match[1] ?? match[2]).replace(/_/g, '-'));
  return PYTHON.filter(([name]) => names.has(name)).map(([, label]) => label);
}

// Pure part, so it can be checked without GitHub: paths in the repo, the text of the
// manifests that were read, and GitHub's language list (largest first).
export function stackFrom({ paths = [], manifests = {}, languages = [], topics = [] }) {
  const found = [];
  for (const [path, text] of Object.entries(manifests)) {
    found.push(...(path.endsWith('package.json') ? npmLabels(text) : pythonLabels(text)));
  }
  for (const [pattern, label] of FILES) if (paths.some(path => pattern.test(path))) found.push(label);
  const langs = found.length ? languages.filter(lang => !MINOR.has(lang)) : languages;
  const seen = new Set(), stack = [];
  for (const label of [...found, ...langs.slice(0, 4), ...topics]) {
    const key = stackKey(label);
    if (!key || seen.has(key)) continue;
    seen.add(key); stack.push(label);
  }
  return stack.slice(0, 15);
}

export function manifestPaths(paths) {
  const usable = paths.filter(path => !SKIP.test(path) && path.split('/').length <= 3);
  const byDepth = list => list.sort((a, b) => a.split('/').length - b.split('/').length);
  return [
    ...byDepth(usable.filter(path => /(^|\/)package\.json$/.test(path))).slice(0, 5),
    ...byDepth(usable.filter(path => /(^|\/)(requirements\.txt|pyproject\.toml|Pipfile)$/.test(path))).slice(0, 3)
  ];
}

// Detected tools first, then whatever the owner typed that detection did not cover,
// except bare HTML/CSS-style entries that the detected stack makes redundant.
export function mergeStack(current, detected) {
  const keys = new Set(detected.map(stackKey));
  const kept = current.filter(label => !keys.has(stackKey(label)) && !(detected.length && MINOR.has(label)));
  return [...detected, ...kept].slice(0, 15);
}

export function githubRepoName(url) {
  try {
    const { hostname, pathname } = new URL(url);
    if (hostname !== 'github.com' && hostname !== 'www.github.com') return null;
    const [owner, repo] = pathname.split('/').filter(Boolean);
    return owner && repo ? owner + '/' + repo.replace(/\.git$/, '') : null;
  } catch { return null; }
}
