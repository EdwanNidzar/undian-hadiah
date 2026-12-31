import type { AppState } from '../types';

const DB_NAME = 'undian-hadiah-db';
const DB_VERSION = 1;
const STORE_NAME = 'app-state';
const STATE_KEY = 'current';
const FALLBACK_LS_KEY = 'undian_hadiah_state_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadAppState(): Promise<AppState | null> {
  try {
    const db = await openDatabase();
    return await new Promise<AppState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as AppState) ?? null);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      return raw ? (JSON.parse(raw) as AppState) : null;
    } catch {
      return null;
    }
  }
}

export async function saveAppState(state: AppState): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors on fallback
    }
  }
}

export async function clearAppState(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // Ignore
  }
}

export interface ProcessedImageResult {
  dataUrl: string;
  width: number;
  height: number;
}

const MAX_RAW_IMAGE_BYTES = 4 * 1024 * 1024;

export function processImageFile(
  file: File,
  maxDim = 900
): Promise<ProcessedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      // Preserve SVGs directly
      if (file.type === 'image/svg+xml') {
        resolve({ dataUrl, width: 0, height: 0 });
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid'));
      img.onload = () => {
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;

        // Keep original file bytes untouched when already within maxDim & size cap
        if (
          naturalWidth <= maxDim &&
          naturalHeight <= maxDim &&
          file.size <= MAX_RAW_IMAGE_BYTES
        ) {
          resolve({ dataUrl, width: naturalWidth, height: naturalHeight });
          return;
        }

        let width = naturalWidth;
        let height = naturalHeight;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl, width: naturalWidth, height: naturalHeight });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
        const output = keepAlpha
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.92);
        resolve({ dataUrl: output, width, height });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function compressImageFile(file: File, maxDim = 900): Promise<string> {
  const result = await processImageFile(file, maxDim);
  return result.dataUrl;
}
