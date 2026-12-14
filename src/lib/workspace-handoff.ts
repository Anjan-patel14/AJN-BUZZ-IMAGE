'use client';

const DB_NAME = 'ajn-buzz-handoff-v1';
const STORE_NAME = 'pending';
const RECORD_KEY = 'active-file';

let memoryHandoff: { file: File; timestamp: number } | null = null;

function openHandoffDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise(resolve => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setHandoffFile(file: File): Promise<void> {
  memoryHandoff = { file, timestamp: Date.now() };
  const db = await openHandoffDb();
  if (!db) return;
  try {
    await new Promise<void>(resolve => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(
        { file, timestamp: Date.now() },
        RECORD_KEY
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage quota errors; memoryHandoff still preserves same-tab SPA handoff
  } finally {
    db.close();
  }
}

export async function consumeHandoffFile(maxAgeMs = 5 * 60 * 1000): Promise<File | null> {
  if (memoryHandoff) {
    const item = memoryHandoff;
    memoryHandoff = null;
    if (Date.now() - item.timestamp <= maxAgeMs) {
      void clearHandoffDb();
      return item.file;
    }
  }
  const db = await openHandoffDb();
  if (!db) return null;
  try {
    const record = await new Promise<{ file?: File; timestamp?: number } | null>(resolve => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(RECORD_KEY);
      getReq.onsuccess = () => {
        store.delete(RECORD_KEY);
        resolve((getReq.result as { file?: File; timestamp?: number } | undefined) || null);
      };
      getReq.onerror = () => resolve(null);
    });
    if (record?.file && record.timestamp && Date.now() - record.timestamp <= maxAgeMs) {
      return record.file;
    }
    return null;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

async function clearHandoffDb(): Promise<void> {
  const db = await openHandoffDb();
  if (!db) return;
  try {
    await new Promise<void>(resolve => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  } finally {
    db.close();
  }
}
