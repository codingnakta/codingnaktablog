import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import { Markdown } from '@tiptap/markdown';
import {
  Baseline, Bold, ChevronDown, CodeXml, Heading2, Highlighter, Italic, Link,
  List, ListOrdered, Quote, Redo2, Underline, Undo2
} from 'lucide-react';

const extensions = [
  StarterKit.configure({ link: { openOnClick: false, defaultProtocol: 'https' } }),
  TextStyle, Color, Highlight.configure({ multicolor: true }), Image.configure({ inline: true }), Markdown
];
const inks = [['기본색', ''], ['올리브', '#576526'], ['파랑', '#24579a'], ['자주', '#893652'], ['보라', '#6c4291']];
const highlights = [['없음', ''], ['노랑', '#fff09e'], ['연두', '#d6ecac'], ['분홍', '#ffcddb'], ['하늘', '#c7e6fb']];

const mod = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';
const ICON = { size: 17, strokeWidth: 2, 'aria-hidden': true };

function ColorMenu({ label, Icon, options, current, emptyColor, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = event => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const escape = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const known = options.some(([, value]) => value === (current || ''));
  const shown = [...options, ...(known ? [] : [['현재 색', current]])];
  return <div className="color-menu" ref={ref}>
    <button type="button" title={label} aria-label={label} aria-haspopup="true" aria-expanded={open}
      onMouseDown={event => event.preventDefault()} onClick={() => setOpen(value => !value)}>
      <span className="tool-icon"><Icon {...ICON} />
        <span className="swatch-bar" style={{ background: current || emptyColor || 'transparent' }} /></span>
      <ChevronDown size={12} aria-hidden />
    </button>
    {open && <div className="color-popover" role="group" aria-label={label}>
      {shown.map(([name, value]) => <button key={name} type="button" title={name} aria-label={name}
        aria-pressed={(current || '') === value} onMouseDown={event => event.preventDefault()}
        onClick={() => { onChange(value); setOpen(false); }}>
        <span className={value || emptyColor ? 'swatch' : 'swatch none'} style={{ background: value || emptyColor || undefined }} />
      </button>)}
    </div>}
  </div>;
}

export default function RichEditor({ body, bodyFormat, disabled, onChange, onNormalize }) {
  const [linkInput, setLinkInput] = useState(null);
  const [error, setError] = useState('');
  const editor = useEditor({
    extensions, content: body, contentType: bodyFormat === 'html' ? 'html' : 'markdown',
    immediatelyRender: false, shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: 'prose writing-surface', role: 'textbox',
      'aria-label': '글 본문', 'aria-multiline': 'true', 'data-placeholder': '본문을 입력하세요.' } },
    // Imported HTML is reduced to what the editor supports, so save exactly what the owner sees.
    onCreate: ({ editor: current }) => onNormalize?.(current.isEmpty ? '' : current.getHTML()),
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? '' : current.getHTML())
  });
  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  if (!editor) return <p role="status">편집기를 여는 중…</p>;

  function command(label, Icon, action, { mark, shortcut, disabled: off } = {}) {
    const hint = shortcut ? `${label} (${mod}${shortcut})` : label;
    return <button type="button" className="tool" title={hint} aria-label={label} disabled={off}
      aria-pressed={mark ? editor.isActive(mark) : undefined}
      onMouseDown={event => event.preventDefault()} onClick={() => action(editor.chain().focus()).run()}>
      <Icon {...ICON} /></button>;
  }
  const divider = <span className="tool-divider" aria-hidden="true" />;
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
      {command('굵게', Bold, chain => chain.toggleBold(), { mark: 'bold', shortcut: 'B' })}
      {command('기울임', Italic, chain => chain.toggleItalic(), { mark: 'italic', shortcut: 'I' })}
      {command('밑줄', Underline, chain => chain.toggleUnderline(), { mark: 'underline', shortcut: 'U' })}
      {divider}
      <ColorMenu label="글자색" Icon={Baseline} options={inks} emptyColor="var(--ink)"
        current={editor.getAttributes('textStyle').color}
        onChange={color => color ? editor.chain().focus().setColor(color).run() : editor.chain().focus().unsetColor().run()} />
      <ColorMenu label="형광펜" Icon={Highlighter} options={highlights}
        current={editor.getAttributes('highlight').color}
        onChange={color => color ? editor.chain().focus().setHighlight({ color }).run() : editor.chain().focus().unsetHighlight().run()} />
      <button type="button" className="tool" title="링크" aria-label="링크"
        aria-pressed={editor.isActive('link')} aria-expanded={linkInput !== null}
        onMouseDown={event => event.preventDefault()} onClick={() => {
          setError(''); setLinkInput(editor.getAttributes('link').href ?? '');
        }}><Link {...ICON} /></button>
      {divider}
      {command('소제목', Heading2, chain => chain.toggleHeading({ level: 2 }), { mark: 'heading' })}
      {command('글머리 목록', List, chain => chain.toggleBulletList(), { mark: 'bulletList' })}
      {command('번호 목록', ListOrdered, chain => chain.toggleOrderedList(), { mark: 'orderedList' })}
      {command('인용', Quote, chain => chain.toggleBlockquote(), { mark: 'blockquote' })}
      {command('코드 블록', CodeXml, chain => chain.toggleCodeBlock(), { mark: 'codeBlock' })}
      {divider}
      {command('실행 취소', Undo2, chain => chain.undo(), { shortcut: 'Z', disabled: !editor.can().undo() })}
      {command('다시 실행', Redo2, chain => chain.redo(), { shortcut: 'Shift+Z', disabled: !editor.can().redo() })}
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
    <EditorContent editor={editor} className="editor-scroll" />
  </div>;
}
