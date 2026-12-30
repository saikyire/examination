const DB_NAME = 'vvit_exam_offline';
const STORE_NAME = 'pending_responses';

export interface PendingResponse {
  key: string; // `${attemptId}:${questionId}`
  attemptId: string;
  questionId: string;
  selectedAnswer: string | null;
  isVisited: boolean;
  isMarkedForReview: boolean;
  currentQuestion: number;
  revision: number;
  queuedAt: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueuePendingResponse(item: PendingResponse): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(item);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // IndexedDB unavailable in private browsing; ignore gracefully
  }
}

export async function getPendingResponses(attemptId: string): Promise<PendingResponse[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    const all = await new Promise<PendingResponse[]>((res, rej) => {
      req.onsuccess = () => res(req.result as PendingResponse[]);
      req.onerror = () => rej(req.error);
    });
    return all.filter((item) => item.attemptId === attemptId);
  } catch {
    return [];
  }
}

export async function removePendingResponse(key: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
  } catch {
    // ignore
  }
}
