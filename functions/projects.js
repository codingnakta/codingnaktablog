const { cleanRichText } = require('./rich-text');
const { BlogError } = require('./repository');

const STATUSES = ['planning', 'developing', 'ready', 'live', 'paused', 'done', 'ended'];
// Statuses saved before the detailed list existed.
const LEGACY = { active: 'developing', paused: 'paused', done: 'done' };
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Projects saved before series ordering existed have no list: their posts number by date.
const withStatus = data => ({ ...data, status: LEGACY[data.status] ?? data.status, series: data.series ?? [] });

// The owner's order for the project's series, as post ids. Posts missing from it follow
// in publishing order, so an empty list means "number them as they were written".
function seriesOrder(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 300 || value.some(id => typeof id !== 'string' || id.length > 100 || !ID.test(id)))
    throw new BlogError(400, '연재 순서를 확인해 주세요.');
  return [...new Set(value)];
}

function link(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > 300) throw new BlogError(400, '주소를 확인해 주세요.');
  let url;
  try { url = new URL(value.trim()); } catch { throw new BlogError(400, 'https://로 시작하는 주소를 입력해 주세요.'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new BlogError(400, 'https://로 시작하는 주소를 입력해 주세요.');
  return url.href;
}

function content(input) {
  for (const [key, max] of Object.entries({ title: 160, summary: 600, body: 120000 })) {
    if (typeof input?.[key] !== 'string' || input[key].length > max) throw new BlogError(400, '입력한 프로젝트 내용을 확인해 주세요.');
  }
  if (!Array.isArray(input.tags) || input.tags.length > 15 || input.tags.some(t => typeof t !== 'string' || t.length > 40))
    throw new BlogError(400, '기술 스택을 확인해 주세요.');
  if (!STATUSES.includes(input.status)) throw new BlogError(400, '진행 상태를 확인해 주세요.');
  if (typeof (input.period ?? '') !== 'string' || (input.period ?? '').length > 40) throw new BlogError(400, '기간은 40자까지 입력할 수 있어요.');
  if (!Number.isSafeInteger(input.revision) || input.revision < 0 || !['draft', 'publish', 'unpublish'].includes(input.action))
    throw new BlogError(400, '저장 요청을 확인해 주세요.');
  const data = {
    title: input.title.trim(), summary: input.summary.trim(), body: cleanRichText(input.body), bodyFormat: 'html',
    tags: [...new Set(input.tags.map(t => t.trim()).filter(Boolean))], status: input.status,
    period: (input.period ?? '').trim(), repoUrl: link(input.repoUrl), siteUrl: link(input.siteUrl),
    series: seriesOrder(input.series)
  };
  if (input.action === 'publish' && !data.title) throw new BlogError(400, '프로젝트 이름을 입력해 주세요.');
  return data;
}

const urlFor = id => '/project/?id=' + id;
function liveEntry(id, row) {
  if (!row?.published || row.deleted) return null;
  return { ...withStatus(row.published), id, url: urlFor(id), date: row.publishedAt.slice(0, 10) };
}

function projectRecords(db) {
  const projects = db.collection('projects');
  return {
    async list(editor) {
      const rows = (await projects.get()).docs.map(doc => [doc.id, doc.data()]).filter(([, row]) => !row.deleted);
      if (editor) return rows.map(([id, row]) => ({ id, title: row.draft.title, repoUrl: row.draft.repoUrl, revision: row.revision, live: !!row.published, updated: row.updatedAt }))
        .sort((a, b) => b.updated.localeCompare(a.updated));
      return rows.map(([id, row]) => liveEntry(id, row)).filter(Boolean)
        .map(({ body, ...meta }) => meta).sort((a, b) => b.date.localeCompare(a.date));
    },
    async read(id, editor) {
      const row = (await projects.doc(id).get()).data();
      if (!row || row.deleted) throw new BlogError(404, '프로젝트를 찾을 수 없습니다.');
      if (editor) return { ...withStatus(row.draft), id, revision: row.revision, live: !!row.published };
      const live = liveEntry(id, row);
      if (!live) throw new BlogError(404, '프로젝트를 찾을 수 없습니다.');
      return live;
    },
    async save(id, input) {
      const draft = content(input), ref = projects.doc(id);
      const live = await db.runTransaction(async tx => {
        const previous = (await tx.get(ref)).data();
        if (previous?.deleted) throw new BlogError(404, '삭제된 프로젝트입니다. 새로 만들어 주세요.');
        if ((previous?.revision ?? 0) !== input.revision) throw new BlogError(409, '다른 탭에서 변경된 프로젝트예요. 내용을 복사한 뒤 다시 열어 주세요.');
        const now = new Date().toISOString();
        const update = { draft, revision: input.revision + 1, updatedAt: now };
        if (input.action === 'publish') { update.published = draft; update.publishedAt = previous?.publishedAt ?? now; }
        if (input.action === 'unpublish') {
          if (!previous?.published) throw new BlogError(400, '발행된 프로젝트가 아닙니다.');
          update.published = null;
        }
        tx.set(ref, update, { mergeFields: Object.keys(update) });
        return input.action === 'publish' || (input.action !== 'unpublish' && !!previous?.published);
      });
      return { id, revision: input.revision + 1, url: urlFor(id), live };
    },
    async remove(id, input) {
      if (!Number.isSafeInteger(input?.revision) || input.revision < 0) throw new BlogError(400, '삭제 요청을 확인해 주세요.');
      const ref = projects.doc(id);
      await db.runTransaction(async tx => {
        const previous = (await tx.get(ref)).data();
        if (!previous || previous.deleted) throw new BlogError(404, '프로젝트를 찾을 수 없습니다.');
        if (previous.revision !== input.revision) throw new BlogError(409, '다른 탭에서 변경된 프로젝트예요. 다시 열어 확인한 뒤 삭제해 주세요.');
        // A tombstone stops an old tab from silently recreating the project.
        tx.set(ref, { deleted: true, revision: input.revision + 1, updatedAt: new Date().toISOString() });
      });
      return { id, deleted: true };
    }
  };
}

module.exports = { projectRecords, STATUSES };
