const DB_NAME = 'gurupro_rpp_files_v1';
const STORE_NAME = 'files';
const DB_VERSION = 1;

export interface StoredRppFile {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  blob: Blob;
  savedAt: number;
}

function openFileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka penyimpanan file lokal.'));
  });
}

export async function saveLocalFile(id: string, file: File): Promise<void> {
  const db = await openFileDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredRppFile = {
      id,
      fileName: file.name,
      fileType: file.type || 'application/octet-stream',
      fileSize: file.size,
      blob: file,
      savedAt: Date.now(),
    };
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Gagal menyimpan file RPP.'));
    tx.oncomplete = () => db.close();
  });
}

export async function getLocalFile(id: string): Promise<StoredRppFile | null> {
  const db = await openFileDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve((req.result as StoredRppFile | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca file RPP lokal.'));
    tx.oncomplete = () => db.close();
  });
}

export async function deleteLocalFile(id: string): Promise<void> {
  const db = await openFileDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Gagal menghapus file RPP lokal.'));
    tx.oncomplete = () => db.close();
  });
}

export async function getLocalStorageSummary(): Promise<{ count: number; totalBytes: number }> {
  try {
    const db = await openFileDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredRppFile[]) || [];
        const totalBytes = items.reduce((acc, item) => acc + (item.fileSize || 0), 0);
        resolve({ count: items.length, totalBytes });
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
