import Link from 'next/link';
import { useState } from 'react';
import { requestJson, useResource } from '../lib/live';
import CategoryManager from '../components/CategoryManager';

function ProfileForm({ initial }) {
  const [profile, setProfile] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  function update(field, value) {
    setProfile(current => ({ ...current, [field]: value }));
    setMessage('');
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      setProfile(await requestJson('/api/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile)
      }));
      setMessage('홈 소개를 저장했어요.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save}>
    <fieldset disabled={busy}>
      <legend>홈 소개</legend>
      <label>메인 제목<input value={profile.headline} maxLength={100} required onChange={e => update('headline', e.target.value)} /></label>
      <label>소개글<textarea rows={4} value={profile.description} maxLength={600} required onChange={e => update('description', e.target.value)} /></label>
      <div className="profile-actions"><button className="primary" disabled={!profile.headline.trim() || !profile.description.trim()}>{busy ? '저장 중…' : '변경 사항 저장'}</button><Link href="/">홈 보기 ›</Link></div>
    </fieldset>
    <p role="status">{message}</p>
  </form>;
}
export default function MyPage() {
  const { data: session, error: sessionError } = useResource('/api/session', null);
  const { data, error } = useResource(session?.owner ? '/api/profile' : null, null);
  const { data: categories, error: categoryError } = useResource(session?.owner ? '/api/categories' : null, null);
  return <section className="narrow page studio profile-page">
    <div className="studiohead"><h1>마이페이지</h1>{session?.owner && <Link href="/editor/">글쓰기 ›</Link>}</div>
    {session?.owner && data ? <ProfileForm initial={data} /> : session && !session.owner
      ? <a href="/login/?next=%2Fmypage%2F">소유자 계정으로 로그인</a>
      : <p role="status">{error || sessionError || '불러오는 중…'}</p>}
    {session?.owner && (categories ? <CategoryManager initial={categories} />
      : categoryError && <p role="status">카테고리를 불러오지 못했어요. {categoryError}</p>)}
  </section>;
}
MyPage.title = '마이페이지';
