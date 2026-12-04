import { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import { Markdown } from '@tiptap/markdown';

const extensions = [
  StarterKit.configure({ link: { openOnClick: false, defaultProtocol: 'https' } }),
  TextStyle, Color, Highlight.configure({ multicolor: true }), Image.configure({ inline: true }), Markdown
];
const inks = [['기본색', ''], ['올리브', '#576526'], ['파랑', '#24579a'], ['자주', '#893652'], ['보라', '#6c4291']];
const highlights = [['없음', ''], ['노랑', '#fff09e'], ['연두', '#d6ecac'], ['분홍', '#ffcddb'], ['하늘', '#c7e6fb']];

function Palette({ label, options, current, onChange }) {
  return <label className="format-select">{label}
    <select value={current || ''} onChange={event => onChange(event.target.value)}>
      {options.map(([name, value]) => <option key={name} value={value}>{name}</option>)}
      {current && !options.some(([, value]) => value === current) && <option value={current}>현재 색</option>}
    </select>
  </label>;
}

export default function RichEditor({ body, bodyFormat, disabled, onChange }) {
  const [linkInput, setLinkInput] = useState(null);
  const [error, setError] = useState('');
  const editor = useEditor({
    extensions, content: body, contentType: bodyFormat === 'html' ? 'html' : 'markdown',
    immediatelyRender: false, shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: 'prose writing-surface', role: 'textbox',
      'aria-label': '글 본문', 'aria-multiline': 'true', 'data-placeholder': '본문을 입력하세요.' } },
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? '' : current.getHTML())
  });
  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  if (!editor) return <p role="status">편집기를 여는 중…</p>;

  function command(label, action, mark) {
    return <button type="button" aria-pressed={mark ? editor.isActive(mark) : undefined}
      onMouseDown={event => event.preventDefault()} onClick={() => action(editor.chain().focus()).run()}>{label}</button>;
  }
  function applyLink(event) {
    event.preventDefault();
    let url;
    try {
      url = new URL(linkInput.trim());
      if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) throw Error();
    } catch {
      setError('https://로 시작하는 웹 주소 또는 mailto: 이메일 주소를 입력해 주세요.');
      return;
    }
    const chain = editor.chain().focus().extendMarkRange('link');
    if (editor.state.selection.empty && !editor.isActive('link')) {
      chain.insertContent({ type: 'text', text: url.href, marks: [{ type: 'link', attrs: { href: url.href } }] });
    } else chain.setLink({ href: url.href });
    chain.run();
    setLinkInput(null);
  }
  return <div className="rich-editor">
    <div className="format-tools" role="group" aria-label="본문 서식">
      {command(<strong>굵게</strong>, chain => chain.toggleBold(), 'bold')}
      {command(<em>기울임</em>, chain => chain.toggleItalic(), 'italic')}
      {command(<u>밑줄</u>, chain => chain.toggleUnderline(), 'underline')}
      <Palette label="글자색" options={inks} current={editor.getAttributes('textStyle').color}
        onChange={color => color ? editor.chain().focus().setColor(color).run() : editor.chain().focus().unsetColor().run()} />
      <Palette label="형광펜" options={highlights} current={editor.getAttributes('highlight').color}
        onChange={color => color ? editor.chain().focus().setHighlight({ color }).run() : editor.chain().focus().unsetHighlight().run()} />
      <button type="button" aria-pressed={editor.isActive('link')} aria-expanded={linkInput !== null}
        onMouseDown={event => event.preventDefault()} onClick={() => {
          setError(''); setLinkInput(editor.getAttributes('link').href ?? '');
        }}>링크</button>
      {command('소제목', chain => chain.toggleHeading({ level: 2 }), 'heading')}
      {command('글머리 목록', chain => chain.toggleBulletList(), 'bulletList')}
      {command('번호 목록', chain => chain.toggleOrderedList(), 'orderedList')}
      {command('인용', chain => chain.toggleBlockquote(), 'blockquote')}
      {command('코드 블록', chain => chain.toggleCodeBlock(), 'codeBlock')}
      {command('실행 취소', chain => chain.undo())}
      {command('다시 실행', chain => chain.redo())}
    </div>
    {linkInput !== null && <form className="link-controls" onSubmit={applyLink}>
      <label>링크 주소<input autoFocus value={linkInput} placeholder="https://" onChange={e => setLinkInput(e.target.value)} /></label>
      <button type="submit">링크 적용</button>
      {editor.isActive('link') && <button type="button" onClick={() => {
        editor.chain().focus().extendMarkRange('link').unsetLink().run(); setLinkInput(null);
      }}>링크 해제</button>}
      <button type="button" onClick={() => {setLinkInput(null); editor.commands.focus();}}>취소</button>
      {error && <span role="alert">{error}</span>}
    </form>}
    <EditorContent editor={editor} />
  </div>;
}
