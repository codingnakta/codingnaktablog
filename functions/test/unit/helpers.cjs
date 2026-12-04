// A deterministic transaction store for unit tests; Firestore integration is tested separately.
function memoryDb() {
  const rows=new Map();
  let pending=Promise.resolve();
  const snapshot=id=>({id,data:()=>structuredClone(rows.get(id))});
  return {
    collection:()=>({
      doc:id=>({id,get:async()=>snapshot(id)}),
      get:async()=>({docs:[...rows.keys()].map(snapshot)})
    }),
    runTransaction(work) {
      const task=pending.then(async()=>{
        const writes=[];
        const result=await work({get:async ref=>snapshot(ref.id),set:(ref,data,options)=>{
          writes.push(()=>rows.set(ref.id,structuredClone(options ? {...rows.get(ref.id),...data}:data)));
        }});
        writes.forEach(write=>write());
        return result;
      });
      pending=task.catch(()=>{});
      return task;
    }
  };
}
module.exports={memoryDb};
