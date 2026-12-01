export interface StorageBackend { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void> }
export interface StorageCipher { seal(value: string, context: string): Promise<string>; open(value: string, context: string): Promise<string> }
const prefix = 'zvault1:';
export function createPrivateStorage(backend: StorageBackend, cipher: StorageCipher): StorageBackend {
 const queues = new Map<string, Promise<void>>();
 function serial<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const result = (queues.get(key) || Promise.resolve()).catch(() => {}).then(operation);
  const completed = result.then(() => {}, () => {}); queues.set(key, completed);
  void completed.then(() => { if (queues.get(key) === completed) queues.delete(key); }); return result;
 }
 const encode = async (key: string, value: string) => {
  if (value.length > 2 * 1024 * 1024) throw new Error('Private cache is too large to save safely.');
  return prefix + await cipher.seal(value, key);
 };
 return {
  getItem: key => serial(key, async () => {
   const raw = await backend.getItem(key); if (raw === null) return null;
   if (raw.startsWith(prefix)) return cipher.open(raw.slice(prefix.length), key);
   if (raw.startsWith('zvault')) throw new Error('Unsupported private cache format.');
   // Migrate in place only after encryption succeeds. This operation shares the write/delete queue.
   await backend.setItem(key, await encode(key, raw)); return raw;
  }),
  setItem: (key, value) => serial(key, async () => { await backend.setItem(key, await encode(key, value)); }),
  removeItem: key => serial(key, () => backend.removeItem(key)),
 };
}
