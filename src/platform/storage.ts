const DB_NAME = 'horizon_studio_db';
const DB_VERSION = 3;
export const PROJECTS_STORE = 'projects';
export const VIDEO_PROJECTS_STORE = 'video_projects';
export const MEDIA_BLOBS_STORE = 'media_blobs';
export const CONTENT_PLANS_STORE = 'content_plans';

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;

/**
 * Safe synchronous key-value preference store (localStorage on web; @capacitor/preferences ready).
 */
export function getPref(key: string): string | null {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setPref(key: string, value: string): boolean {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removePref(key: string): void {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors in restricted modes
  }
}

export function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof indexedDB !== 'undefined';
}

function openStudioDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) {
    return Promise.resolve(null);
  }
  if (cachedDbPromise) {
    return cachedDbPromise;
  }

  cachedDbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
          db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(VIDEO_PROJECTS_STORE)) {
          db.createObjectStore(VIDEO_PROJECTS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(MEDIA_BLOBS_STORE)) {
          db.createObjectStore(MEDIA_BLOBS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(CONTENT_PLANS_STORE)) {
          db.createObjectStore(CONTENT_PLANS_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          cachedDbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          cachedDbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        cachedDbPromise = null;
        resolve(null);
      };
      request.onblocked = () => {
        cachedDbPromise = null;
        resolve(null);
      };
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });

  return cachedDbPromise;
}

export async function readAllFromDb<T>(storeName: string): Promise<T[] | null> {
  const db = await openStudioDatabase();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve(null);
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });
}

export async function readOneFromDb<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openStudioDatabase();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) || null);
      req.onerror = () => resolve(null);
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });
}

export async function putInDb<T>(storeName: string, value: T): Promise<boolean> {
  const db = await openStudioDatabase();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(value);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      cachedDbPromise = null;
      resolve(false);
    }
  });
}

export async function deleteFromDb(storeName: string, key: string): Promise<boolean> {
  const db = await openStudioDatabase();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      cachedDbPromise = null;
      resolve(false);
    }
  });
}

export interface StoredMediaBlob {
  id: string;
  blob: Blob;
  mimeType: string;
  updatedAt: number;
}

export async function putMediaBlobInDb(id: string, blob: Blob, mimeType: string): Promise<boolean> {
  const record: StoredMediaBlob = { id, blob, mimeType, updatedAt: Date.now() };
  return putInDb(MEDIA_BLOBS_STORE, record);
}

export async function readMediaBlobFromDb(id: string): Promise<Blob | null> {
  const record = await readOneFromDb<StoredMediaBlob>(MEDIA_BLOBS_STORE, id);
  return record?.blob || null;
}

export async function deleteMediaBlobFromDb(id: string): Promise<boolean> {
  return deleteFromDb(MEDIA_BLOBS_STORE, id);
}
