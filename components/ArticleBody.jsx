import DOMPurify from 'dompurify';
import Markdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';

export default function ArticleBody({ body, bodyFormat }) {
  if (bodyFormat === 'html') {
    const html = DOMPurify.sanitize(body, { USE_PROFILES: { html: true } });
    return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
  }
  return <div className="prose"><Markdown rehypePlugins={[rehypeHighlight]}>{body}</Markdown></div>;
}
