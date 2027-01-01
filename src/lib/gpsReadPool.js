// Shared lifetime mechanics only. Each reader retains its own authority/query contract.
// No completed cache, persistent storage, retries or logging of scope keys/credentials.
export function createGpsReadPool({maxPending = 16, overflow = 'unshared', defer = false} = {}) {
  if (!Number.isInteger(maxPending) || maxPending < 1 || maxPending > 64) throw Error('invalid_gps_read_capacity');
  const pending = new Map();
  return async function read({key, check, load}) {
    let work = key === null ? null : pending.get(key);
    if (!work) {
      const shared = key !== null && pending.size < maxPending;
      if (key !== null && !shared && overflow === 'reject') throw Error('gps_read_capacity');
      // Preserve lazy DB snapshots and immediate HTTP-page startup respectively.
      work = defer ? Promise.resolve().then(load) : (async () => load())();
      if (shared) {
        pending.set(key, work);
        const release = () => { if (pending.get(key) === work) pending.delete(key); };
        work.then(release, release);
      }
    }
    const rows = await work;
    check();
    return rows.map(row => ({...row}));
  };
}
