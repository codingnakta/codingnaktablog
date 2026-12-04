const defaults = require('./profile-defaults.json');
const { BlogError } = require('./repository');

function homepageProfile(db) {
  const ref = db.collection('settings').doc('homepage');
  return {
    async read() {
      const snapshot = await ref.get();
      return snapshot.data() ?? defaults;
    },
    async save(input) {
      const { headline, description, revision } = input ?? {};
      if (typeof headline !== 'string' || !headline.trim() || headline.length > 100 ||
          typeof description !== 'string' || !description.trim() || description.length > 600 ||
          !Number.isSafeInteger(revision) || revision < 0) {
        throw new BlogError(400, '제목과 소개글을 확인해 주세요.');
      }
      return db.runTransaction(async tx => {
        const current = (await tx.get(ref)).data() ?? defaults;
        if (current.revision !== revision) {
          throw new BlogError(409, '다른 창에서 소개를 수정했어요. 내용을 복사한 뒤 새로고침해 주세요.');
        }
        const next = { headline: headline.trim(), description: description.trim(), revision: revision + 1 };
        tx.set(ref, next);
        return next;
      });
    }
  };
}

module.exports = { homepageProfile };
