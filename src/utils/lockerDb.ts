const DB_NAME = 'radian_fx_store_v1';
const DB_VERSION = 1;

export type FileCategory = 'all' | 'documents' | 'images' | 'media' | 'notes';

export interface LockerFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface LockerFileRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  category: Exclude<FileCategory, 'all' | 'notes'>;
  folderId: string | null;
  createdAt: number;
  updatedAt: number;
  encrypted: boolean;
  iv?: ArrayBuffer;
  data: Blob | ArrayBuffer; // Blob if unencrypted, ArrayBuffer (AES-GCM ciphertext) if encrypted
}

export interface LockerNoteRecord {
  id: string;
  title: string;
  content: string; // ciphertext base64 if encrypted
  folderId: string | null;
  createdAt: number;
  updatedAt: number;
  encrypted: boolean;
  iv?: string; // base64
}

export interface LockerSettings {
  id: 'primary';
  encryptionEnabled: boolean;
  passphraseSalt?: string; // base64
  passphraseVerifier?: string; // base64 SHA-256 derived check
  autoLockOnHide: boolean;
  autoLockMinutes: number; // 0 = disabled
}

export interface CalcHistoryEntry {
  id: string;
  expression: string;
  result: string;
  numericValue: number;
  angleMode: 'DEG' | 'RAD' | 'GRAD';
  timestamp: number;
}

export function categorizeMime(mime: string, name: string): Exclude<FileCategory, 'all' | 'notes'> {
  const m = mime.toLowerCase();
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (m.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)) {
    return 'images';
  }
  if (m.startsWith('video/') || m.startsWith('audio/') || ['mp4', 'webm', 'mov', 'mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(ext)) {
    return 'media';
  }
  return 'documents';
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val < 10 && i > 0 ? val.toFixed(1) : Math.round(val)} ${units[i]}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

/* ---------- Web Crypto AES-256-GCM (100% offline native browser API) ---------- */

export function generateSaltBase64(): string {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return bytesToBase64(salt);
}

export async function deriveAesKey(passphrase: string, saltBase64: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey', 'deriveBits']
  );
  const salt = base64ToBytes(saltBase64);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations: 120000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function createPassphraseVerifier(passphrase: string, saltBase64: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const salt = base64ToBytes(saltBase64);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations: 120000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

export async function encryptBuffer(
  plain: ArrayBuffer,
  key: CryptoKey
): Promise<{ ciphertext: ArrayBuffer; iv: ArrayBuffer }> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const ivBuf = toArrayBuffer(iv);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivBuf }, key, plain);
  return { ciphertext, iv: ivBuf };
}

export async function decryptBuffer(
  ciphertext: ArrayBuffer,
  iv: ArrayBuffer,
  key: CryptoKey
): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
}

export async function encryptText(
  plain: string,
  key: CryptoKey
): Promise<{ ciphertext: string; iv: string }> {
  const bytes = new TextEncoder().encode(plain);
  const { ciphertext, iv } = await encryptBuffer(toArrayBuffer(bytes), key);
  return {
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
    iv: bytesToBase64(new Uint8Array(iv)),
  };
}

export async function decryptText(
  ciphertextB64: string,
  ivB64: string,
  key: CryptoKey
): Promise<string> {
  const cipher = toArrayBuffer(base64ToBytes(ciphertextB64));
  const iv = toArrayBuffer(base64ToBytes(ivB64));
  const plain = await decryptBuffer(cipher, iv, key);
  return new TextDecoder().decode(plain);
}

/* ---------- IndexedDB Wrapper ---------- */

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('files')) {
        db.createObjectStore('files', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('notes')) {
        db.createObjectStore('notes', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('history')) {
        db.createObjectStore('history', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function putOne<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function getOne<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function deleteOne(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export const lockerDb = {
  getFiles: () => getAll<LockerFileRecord>('files'),
  saveFile: (rec: LockerFileRecord) => putOne('files', rec),
  deleteFile: (id: string) => deleteOne('files', id),

  getNotes: () => getAll<LockerNoteRecord>('notes'),
  saveNote: (note: LockerNoteRecord) => putOne('notes', note),
  deleteNote: (id: string) => deleteOne('notes', id),

  getFolders: () => getAll<LockerFolder>('folders'),
  saveFolder: (folder: LockerFolder) => putOne('folders', folder),
  deleteFolder: (id: string) => deleteOne('folders', id),

  getSettings: async (): Promise<LockerSettings> => {
    const existing = await getOne<LockerSettings>('settings', 'primary');
    return (
      existing ?? {
        id: 'primary',
        encryptionEnabled: false,
        autoLockOnHide: false,
        autoLockMinutes: 0,
      }
    );
  },
  saveSettings: (settings: LockerSettings) => putOne('settings', settings),

  getHistory: () => getAll<CalcHistoryEntry>('history'),
  saveHistoryEntry: (entry: CalcHistoryEntry) => putOne('history', entry),
  deleteHistoryEntry: (id: string) => deleteOne('history', id),
  clearHistory: () => clearStore('history'),
};

export async function requestPersistentStorage(): Promise<{
  persisted: boolean;
  usage: number;
  quota: number;
}> {
  let persisted = false;
  let usage = 0;
  let quota = 0;
  if (typeof navigator !== 'undefined' && navigator.storage) {
    try {
      if (navigator.storage.persisted) {
        persisted = await navigator.storage.persisted();
      }
      if (!persisted && navigator.storage.persist) {
        persisted = await navigator.storage.persist();
      }
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usage = est.usage ?? 0;
        quota = est.quota ?? 0;
      }
    } catch {
      // Ignore storage estimate errors in restricted contexts
    }
  }
  return { persisted, usage, quota };
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
