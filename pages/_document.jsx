import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return <Html lang="ko"><Head>
    {/* Lets the stylesheet hold scroll-revealed headings until they are split; skipped for reduced motion. */}
    <script dangerouslySetInnerHTML={{ __html: "if(matchMedia('(prefers-reduced-motion: no-preference)').matches)document.documentElement.classList.add('motion')" }} />
  </Head><body><Main /><NextScript /></body></Html>;
}
