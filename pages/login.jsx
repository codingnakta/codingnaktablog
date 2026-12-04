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
    <p className="lead">소유자 계정으로 로그인해 작업 노트를 열어보세요.</p>
    <button className="primary" disabled={busy} onClick={login}>Google 계정으로 로그인</button>
    <p role="status">{message}</p></section>;
}
Login.title='로그인';
