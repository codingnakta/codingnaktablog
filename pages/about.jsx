import Link from 'next/link';

export default function About() {
  return <section className="narrow page">
    <img width="44" height="31" src="/assets/camel.svg" alt="" />
    <h1>코딩낙타</h1><p className="lead">안녕하세요, 이것저것 개발하는 CodingNakta입니다.</p>
    <p>여기는 개발하다 멈춰 선 순간들을 적어 두는 작업 노트입니다. 어떤 문제가 있었는지, 무엇을 바꿨는지, 다시 해 보면 어떤 결과가 나오는지 기록합니다.</p>
    <div className="section-title"><strong>작업 노트</strong></div>
    <Link className="aboutrow" href="/posts/"><span>글</span>문제와 해결 과정을 읽기 ›</Link>
    <Link className="aboutrow" href="/projects/"><span>프로젝트</span>프로젝트 목록 보기 ›</Link>
  </section>;
}
About.title = '소개';
