import Head from 'next/head';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import '@fontsource-variable/noto-sans-kr';
import '../styles/site.css';
import { useResource } from '../lib/live';

const navigation = [['posts', '글'], ['projects', '프로젝트'], ['about', '소개']];

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const { data: session } = useResource('/api/session', null);
  useEffect(() => {
    if (session?.owner) import('../lib/firebase/client').then(m => m.enableAnalytics()).catch(() => {});
  }, [session?.owner]);
  const path = router.asPath.split(/[/?#]/)[1];
  // Detail and editor pages belong to the tab their content lives under.
  const section = { read: 'posts', editor: 'posts', project: 'projects', 'project-editor': 'projects' }[path] ?? path;
  const create = section === 'projects' ? ['/project-editor/', '프로젝트 만들기'] : ['/editor/', '글쓰기'];
  const title = pageProps.entry?.title ?? Component.title ?? '작업 노트';
  return <>
    <Head>
      <title>{title + ' · CodingNakta'}</title>
      <meta name="description" content={pageProps.entry?.summary ?? '코딩낙타의 개발 작업 노트'} />
      <link rel="icon" href="/assets/camel.svg" />
      <link rel="alternate" type="application/rss+xml" href="/feed.xml" title="CodingNakta" />
    </Head>
    <a className="skip" href="#main">본문으로 이동</a>
    <header><div className="shell masthead">
      <nav aria-label="주 메뉴" className="masthead-nav">
        <div className="side">{navigation.slice(0, 2).map(([slug, label]) =>
          <Link key={slug} href={'/' + slug + '/'} aria-current={section === slug ? 'page' : undefined}>{label}</Link>)}</div>
        <Link className="brand" href="/" rel="home"><img src="/assets/camel.svg" width="30" height="21" alt="" />CodingNakta</Link>
        <div className="side end">{navigation.slice(2).map(([slug, label]) =>
          <Link key={slug} href={'/' + slug + '/'} aria-current={section === slug ? 'page' : undefined}>{label}</Link>)}
          <a href="/feed.xml">RSS</a>
          {session?.owner && <Link className="write-link" href={create[0]}>{create[1]}</Link>}</div>
      </nav>
    </div></header>
    <main id="main"><Component {...pageProps} /></main>
    <footer><div className="shell site-footer">
      <div className="footer-name"><Link className="brand" href="/"><img src="/assets/camel.svg" width="26" height="18" alt="" />CodingNakta</Link>
        <small>코딩낙타의 개발 작업 노트 · © 2026</small></div>
      <div className="footer-links">{navigation.map(([slug, label]) => <Link key={slug} href={'/' + slug + '/'}>{label}</Link>)}
        <a href="/feed.xml">RSS</a>
        {session?.owner && <><Link href="/mypage/">마이페이지</Link><button className="logout" onClick={async () => {
          const result = await fetch('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
          if (result.ok) location.assign('/');
        }}>로그아웃</button></>}
        {session && !session.owner && <Link href="/login/?next=%2Feditor%2F">관리자 로그인</Link>}</div>
    </div></footer>
  </>;
}
