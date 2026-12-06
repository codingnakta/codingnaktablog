const { BlogError } = require('./repository');

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_ITEMS = 60;
const EMPTY = { items: [], revision: 0 };

// Categories are a flat, ordered list. A child names a top-level parent that appears before it,
// so the menu is at most two levels deep and can be rendered in stored order.
function cleanCategories(items) {
  if (!Array.isArray(items) || items.length > MAX_ITEMS) throw new BlogError(400, '카테고리는 최대 60개까지 만들 수 있어요.');
  const seen = new Map();
  const names = new Set();
  return items.map(item => {
    const id = item?.id, parent = item?.parent ?? null;
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (typeof id !== 'string' || id.length > 40 || !ID.test(id) || seen.has(id)) throw new BlogError(400, '카테고리 정보를 확인해 주세요.');
    if (!name || name.length > 30) throw new BlogError(400, '카테고리 이름은 1~30자로 입력해 주세요.');
    if (parent !== null && (typeof parent !== 'string' || !seen.has(parent) || seen.get(parent).parent !== null))
      throw new BlogError(400, '하위 카테고리는 상위 카테고리 아래에만 만들 수 있어요.');
    const key = (parent ?? '') + '\n' + name.toLocaleLowerCase();
    if (names.has(key)) throw new BlogError(400, `같은 위치에 '${name}' 카테고리가 이미 있어요.`);
    names.add(key);
    const description = typeof item?.description === 'string' ? item.description.trim() : '';
    if ((item?.description !== undefined && item.description !== null && typeof item.description !== 'string') || description.length > 60)
      throw new BlogError(400, '카테고리 부제는 60자까지 입력할 수 있어요.');
    if (description && parent !== null) throw new BlogError(400, '부제는 상위 카테고리에만 달 수 있어요.');
    const clean = description ? { id, name, parent, description } : { id, name, parent };
    seen.set(id, clean);
    return clean;
  });
}

function categoryStore(db) {
  const ref = db.collection('settings').doc('categories');
  return {
    async read() {
      return (await ref.get()).data() ?? EMPTY;
    },
    async save(input) {
      if (!Number.isSafeInteger(input?.revision) || input.revision < 0) throw new BlogError(400, '저장 요청을 확인해 주세요.');
      const items = cleanCategories(input.items);
      return db.runTransaction(async tx => {
        const current = (await tx.get(ref)).data() ?? EMPTY;
        if (current.revision !== input.revision)
          throw new BlogError(409, '다른 창에서 카테고리를 수정했어요. 새로고침한 뒤 다시 시도해 주세요.');
        const next = { items, revision: input.revision + 1 };
        tx.set(ref, next);
        return next;
      });
    }
  };
}

module.exports = { categoryStore, cleanCategories };
