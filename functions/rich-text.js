const sanitizeHtml = require('sanitize-html');

// Keep the same semantic elements the visual editor produces. Only color values
// may be styled, and links and images cannot carry executable URLs.
const colors = [/^#[a-f\d]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i];
function cleanRichText(body) {
  return sanitizeHtml(body, {
    allowedTags: ['p','br','h1','h2','h3','h4','h5','h6','strong','em','u','s','ul','ol','li',
      'blockquote','pre','code','hr','span','mark','a','img'],
    allowedAttributes: {
      a: ['href','title'], img: ['src','alt','title'], code: ['class'],
      span: ['style'], mark: ['style'], ol: ['start']
    },
    allowedClasses: { code: [/^language-[a-z0-9_+#-]+$/i] },
    allowedStyles: { span: { color: colors }, mark: { 'background-color': colors } },
    allowedSchemes: ['https','http','mailto'],
    allowedSchemesByTag: { img: ['https','http'] },
    allowProtocolRelative: false
  });
}

function hasRichContent(html) {
  return !!sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;/g, ' ').trim() ||
    /<img\b[^>]*\bsrc="/.test(html);
}
module.exports = { cleanRichText, hasRichContent };
