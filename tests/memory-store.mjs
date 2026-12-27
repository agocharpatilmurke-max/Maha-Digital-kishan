export function memoryStore() {
  const m = new Map(); let v = 0;
  return {
    read: async (k) => m.has(k) ? { data: structuredClone(m.get(k).data), etag: m.get(k).etag } : null,
    write: async (k, data, o = {}) => {
      if (o.onlyIfNew && m.has(k)) return false;
      if (o.onlyIfMatch && m.get(k)?.etag !== o.onlyIfMatch) return false;
      m.set(k, { data: structuredClone(data), etag: String(++v) }); return true;
    },
    putBytes: async (k, b) => void m.set(k, { bytes: Buffer.from(b) }),
    getBytes: async (k) => m.get(k)?.bytes ?? null,
    keys: async (p) => [...m.keys()].filter((k) => k.startsWith(p)),
    remove: async (k) => void m.delete(k),
  };
}
