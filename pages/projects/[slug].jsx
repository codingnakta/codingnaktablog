import EntryPage from '../../components/EntryPage';
import { detailPaths, detailProps } from '../../lib/detail';

export const getStaticPaths = () => detailPaths('projects');
export const getStaticProps = ({ params }) => detailProps('projects', params.slug);
export default EntryPage;
