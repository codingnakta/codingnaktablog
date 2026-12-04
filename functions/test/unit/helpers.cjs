// A deterministic transaction store for unit tests; Firestore integration is tested separately.
function memoryDb() {
  const collections = new Map();
  let pending = Promise.resolve();

  function collection(name) {
    if (!collections.has(name)) collections.set(name, new Map());
    const rows = collections.get(name);
    const snapshot = id => ({ id, data: () => structuredClone(rows.get(id)) });
    return {
      doc: id => ({ id, rows, get: async () => snapshot(id) }),
      get: async () => ({ docs: [...rows.keys()].map(snapshot) })
    };
  }

  return {
    collection,
    runTransaction(work) {
      const task = pending.then(async () => {
        const writes = [];
        const result = await work({
          get: ref => ref.get(),
          set(ref, data, options) {
            writes.push(() => ref.rows.set(ref.id, structuredClone(options ? {...ref.rows.get(ref.id), ...data} : data)));
          }
        });
        writes.forEach(write => write());
        return result;
      });
      pending = task.catch(() => {});
      return task;
    }
  };
}
module.exports = { memoryDb };
