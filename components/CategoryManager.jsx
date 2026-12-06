import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, CornerDownRight, Plus, Trash2 } from 'lucide-react';
import { requestJson } from '../lib/live';
import { categoryTree } from '../lib/categories';

const newId = () => crypto.randomUUID().slice(0, 8);
const toTree = items => categoryTree(items).map(({ id, name, description, children }) =>
  ({ id, name, description: description ?? '', children: children.map(child => ({ id: child.id, name: child.name })) }));
const toItems = tree => tree.flatMap(parent => [
  { id: parent.id, name: parent.name.trim(), parent: null, description: parent.description.trim() },
  ...parent.children.map(child => ({ id: child.id, name: child.name.trim(), parent: parent.id }))
]);
const swap = (list, index, step) => {
  const next = [...list];
  [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
};
const ICON = { size: 16, 'aria-hidden': true };

function Row({ item, child, first, last, autoFocus, onRename, onDescribe, onMove, onRemove, onAddChild }) {
  const name = item.name.trim() || (child ? '새 하위 카테고리' : '새 카테고리');
  return <div className={child ? 'category-row child' : 'category-row'}>
    {child && <CornerDownRight className="category-branch" {...ICON} />}
    <span className="category-fields">
      <input value={item.name} maxLength={30} autoFocus={autoFocus} required
        placeholder={child ? '하위 카테고리 이름' : '카테고리 이름'} aria-label={child ? '하위 카테고리 이름' : '카테고리 이름'}
        onChange={event => onRename(event.target.value)} />
      {onDescribe && <input className="category-description" value={item.description} maxLength={60}
        placeholder="부제 (선택)" aria-label={name + ' 부제'} onChange={event => onDescribe(event.target.value)} />}
    </span>
    <span className="category-tools">
      <button type="button" title="위로" aria-label={name + ' 위로'} disabled={first} onClick={() => onMove(-1)}><ChevronUp {...ICON} /></button>
      <button type="button" title="아래로" aria-label={name + ' 아래로'} disabled={last} onClick={() => onMove(1)}><ChevronDown {...ICON} /></button>
      {onAddChild && <button type="button" className="add-child" title="하위 카테고리 추가" onClick={onAddChild}>
        <Plus {...ICON} /><span>하위</span></button>}
      <button type="button" className="danger" title="삭제" aria-label={name + ' 삭제'} onClick={onRemove}><Trash2 {...ICON} /></button>
    </span>
  </div>;
}

export default function CategoryManager({ initial }) {
  const [tree, setTree] = useState(() => toTree(initial.items));
  const [revision, setRevision] = useState(initial.revision);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [added, setAdded] = useState(null);
  const box = useRef(null);
  useEffect(() => { if (location.hash === '#categories') box.current?.scrollIntoView(); }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change(next) { setTree(next); setDirty(true); setMessage(''); }
  const updateParent = (index, patch) => change(tree.map((parent, i) => i === index ? { ...parent, ...patch(parent) } : parent));
  function addParent() {
    const id = newId(); setAdded(id);
    change([...tree, { id, name: '', description: '', children: [] }]);
  }
  function addChild(index) {
    const id = newId(); setAdded(id);
    updateParent(index, parent => ({ children: [...parent.children, { id, name: '' }] }));
  }
  function removeParent(index) {
    const parent = tree[index];
    const note = parent.children.length ? `하위 카테고리 ${parent.children.length}개도 함께 삭제돼요. ` : '';
    if (parent.name.trim() && !window.confirm(`'${parent.name.trim()}' 카테고리를 삭제할까요? ${note}이 카테고리의 글은 미분류가 돼요.`)) return;
    change(tree.filter((_, i) => i !== index));
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      const saved = await requestJson('/api/categories', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: toItems(tree), revision })
      });
      setTree(toTree(saved.items)); setRevision(saved.revision); setDirty(false);
      setMessage('카테고리를 저장했어요.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  const incomplete = tree.some(parent => !parent.name.trim() || parent.children.some(child => !child.name.trim()));

  return <form id="categories" ref={box} className="category-manager" onSubmit={save}>
    <fieldset disabled={busy}>
      <legend>카테고리</legend>
      <p className="hint">글 페이지 왼쪽 메뉴에 이 순서대로 보여요. 상위 카테고리를 누르면 하위 카테고리 글까지 함께 보여요.</p>
      {tree.length === 0 && <p className="empty-note">아직 카테고리가 없어요. 아래 버튼으로 첫 카테고리를 만들어 보세요.</p>}
      <ul className="category-list">{tree.map((parent, index) => <li key={parent.id}>
        <Row item={parent} first={index === 0} last={index === tree.length - 1} autoFocus={parent.id === added}
          onRename={name => updateParent(index, () => ({ name }))}
          onDescribe={description => updateParent(index, () => ({ description }))}
          onMove={step => change(swap(tree, index, step))}
          onRemove={() => removeParent(index)} onAddChild={() => addChild(index)} />
        {parent.children.length > 0 && <ul>{parent.children.map((child, childIndex) => <li key={child.id}>
          <Row item={child} child first={childIndex === 0} last={childIndex === parent.children.length - 1}
            autoFocus={child.id === added}
            onRename={name => updateParent(index, p => ({ children: p.children.map((c, i) => i === childIndex ? { ...c, name } : c) }))}
            onMove={step => updateParent(index, p => ({ children: swap(p.children, childIndex, step) }))}
            onRemove={() => updateParent(index, p => ({ children: p.children.filter((_, i) => i !== childIndex) }))} />
        </li>)}</ul>}
      </li>)}</ul>
      <button type="button" className="add-category" onClick={addParent}><Plus {...ICON} />카테고리 추가</button>
      <div className="profile-actions">
        <button className="primary" disabled={!dirty || incomplete}>{busy ? '저장 중…' : '카테고리 저장'}</button>
        {dirty && <small>{incomplete ? '이름이 비어 있는 카테고리가 있어요.' : '저장하지 않은 변경 사항'}</small>}
      </div>
    </fieldset>
    <p role="status">{message}</p>
  </form>;
}
