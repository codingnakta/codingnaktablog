import PublishedPost from '../../components/PublishedPost';
import EntryList from '../../components/EntryList';
import { detailPaths, detailProps } from '../../lib/detail';

export const getStaticPaths = () => detailPaths('posts');
export const getStaticProps = ({ params }) => detailProps('posts', params.slug);
export default function Post({ entry, html, related }) {
  return <>
    <PublishedPost id={entry.slug} initial={entry}><div className="prose" dangerouslySetInnerHTML={{ __html:html }} /></PublishedPost>
    {related.length > 0 && <aside className="narrow"><h2>이 글에서 다룬 프로젝트</h2><EntryList entries={related} /></aside>}
  </>;
}
