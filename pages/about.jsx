import Link from 'next/link';
import { RevealHeading, useParallax } from '../components/Motion';

export default function About() {
  const scope = useParallax();
  return <section className="narrow page about" ref={scope}>
    <img width="56" height="39" src="/assets/camel.svg" alt="" data-parallax="-14" />
    <RevealHeading as="h1">코딩낙타</RevealHeading><p className="lead">안녕하세요, 이것저것 개발하는 CodingNakta입니다.</p>
    <p className="about-body">여기는 개발하다 멈춰 선 순간들을 적어 두는 작업 노트입니다. 어떤 문제가 있었는지, 무엇을 바꿨는지, 다시 해 보면 어떤 결과가 나오는지 기록합니다.</p>
    <ul className="about-links">
      <li><Link href="/posts/"><strong>글</strong><span>문제와 해결 과정을 읽기</span></Link></li>
      <li><Link href="/projects/"><strong>프로젝트</strong><span>만든 것과 연재 보기</span></Link></li>
      <li><a href="/feed.xml"><strong>RSS</strong><span>새 글 받아 보기</span></a></li>
    </ul>
  </section>;
}
About.title = '소개';
