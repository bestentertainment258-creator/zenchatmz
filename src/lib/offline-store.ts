/** Local replicas only. Cloud remains authoritative; no session or signed URLs live here. */
export interface LocalRecord { key: string; account: string; value: unknown; savedAt: number }
export interface QueuedText {
  id: string; account: string; conversation_id: string; body: string;
  created_at: string; reply_to_id: string | null; failure?: string;
}
const DATABASE = "zenchat-offline-v1";
async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("records", { keyPath: "key" });
      request.result.createObjectStore("outbox", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function operation<T>(store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = run(transaction.objectStore(store));
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onerror = transaction.onabort = () => { db.close(); reject(transaction.error ?? request.error); };
  });
}
export const localRecords = () => operation<LocalRecord[]>("records", "readonly", (s) => s.getAll());
export const saveRecord = (record: LocalRecord) => operation("records", "readwrite", (s) => s.put(record));
export const readRecord = (account: string, key: string) => operation<LocalRecord | undefined>("records", "readonly", (s) => s.get(`${account}:${key}`));
export const queuedTexts = async (account: string) => (await operation<QueuedText[]>("outbox", "readonly", (s) => s.getAll())).filter((m) => m.account === account).sort((a, b) => a.created_at.localeCompare(b.created_at));
export const saveQueuedText = (message: QueuedText) => operation("outbox", "readwrite", (s) => s.put(message));
export const removeQueuedText = (id: string) => operation("outbox", "readwrite", (s) => s.delete(id));
export async function clearLocalData() {
  await Promise.all([operation("records", "readwrite", (s) => s.clear()), operation("outbox", "readwrite", (s) => s.clear())]);
  if (typeof caches !== "undefined") {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith("zen-private-media-")).map((n) => caches.delete(n)));
  }
}