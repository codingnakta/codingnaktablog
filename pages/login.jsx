import { useState } from 'react';

export default function Login() {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  async function login() {
    setBusy(true);
    try {
      const { signInOwner } = await import('../lib/firebase/client');
      await signInOwner();
      const dest = new URLSearchParams(location.search).get('next');
      const target = new URL(dest || '/', location.origin);
      location.replace(target.origin === location.origin && !target.pathname.startsWith('/login') ? target.href : '/');
    } catch(e) { setMessage(e.message || '로그인하지 못했어요.'); setBusy(false); }
  }
  return <section className="narrow page studio"><h1>CodingNakta 로그인</h1>
    <p className="lead">글은 로그인 없이 읽을 수 있어요. 글 관리는 블로그 소유자만 로그인할 수 있습니다.</p>
    <button className="primary" disabled={busy} onClick={login}>소유자 Google 계정으로 로그인</button>
    <p role="status">{message}</p></section>;
}
Login.title='로그인';
