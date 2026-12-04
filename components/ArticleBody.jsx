import Markdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';

export default function ArticleBody({ body }) {
  return <div className="prose"><Markdown rehypePlugins={[rehypeHighlight]}>{body}</Markdown></div>;
}
