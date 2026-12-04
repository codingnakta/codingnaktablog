import PublishedPost from '../../components/PublishedPost';
import { entryList } from '../../lib/content.mjs';

export const getStaticPaths = () => ({ paths:entryList('posts').map(({slug})=>({params:{slug}})), fallback:false });
// Bundle addresses only. Published content can be removed without a rebuild.
export const getStaticProps = ({params}) => ({props:{id:params.slug}});
export default function Post({id}) { return <PublishedPost id={id} />; }
