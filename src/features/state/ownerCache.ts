import type { LifeOSState } from '../../types/lifeos';
import type { Row } from './sync';

export type Draft = {state: LifeOSState; base: Row | null};

// A single transaction stores the draft and its merge base. Older unowned
// nap_life_os_v2 / nap_lifeos_v1 data is never exposed or reassigned on login.
let opening: Promise<IDBDatabase> | undefined;
function open() {
  if (opening) return opening;
  opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('life-os-private', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  opening.catch(() => { opening = undefined; });
  return opening;
}

// Write once, before normalization. Never overwrite the first recoverable bytes.
export async function snapshot(owner: string, source: 'device' | 'cloud', raw: unknown) {
  const db = await open();
  const key = owner + ':original:' + source;
  return new Promise<void>((resolve,reject) => {
    const tx = db.transaction('drafts','readwrite');
    const store = tx.objectStore('drafts');
    const exists = store.count(key);
    exists.onsuccess = () => { if (!exists.result) store.add(raw,key); };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export async function readDraft(owner: string): Promise<Draft | undefined> {
  const db = await open();
  return new Promise((resolve,reject) => {
    const read = db.transaction('drafts').objectStore('drafts').get(owner);
    read.onsuccess = () => resolve(read.result);
    read.onerror = () => reject(read.error);
  });
}

export async function saveDraft(owner: string, draft: Draft, backup?: unknown) {
  const db = await open();
  return new Promise<void>((resolve,reject) => {
    const tx = db.transaction('drafts','readwrite');
    const store = tx.objectStore('drafts');
    if (backup) store.put(backup, owner + ':recovery:' + crypto.randomUUID());
    store.put(draft,owner);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
