import { useRouter } from 'next/router';
import PublishedPost from '../components/PublishedPost';

export default function Read() {
  const { query, isReady } = useRouter();
  if (isReady && !query.id) return <p className="narrow page">글 주소를 확인해 주세요.</p>;
  return <PublishedPost id={query.id} />;
}
