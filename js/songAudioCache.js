import { getFavorites } from './zeniusLibraryStorage.js';

const DB_NAME = 'stepmania-song-cache';
const DB_VERSION = 1;
const META_STORE = 'metadata';
const AUDIO_STORE = 'audio';
const CACHE_LIMIT_KEY = 'stepmania_song_audio_cache_limit_v1';
const DEFAULT_AUDIO_CACHE_BYTES = 200 * 1024 * 1024;
const AUDIO_CACHE_LIMIT_OPTIONS = new Set([
  50 * 1024 * 1024,
  100 * 1024 * 1024,
  200 * 1024 * 1024,
  500 * 1024 * 1024,
  1024 * 1024 * 1024
]);

function readAudioCacheLimit() {
  try {
    const stored = globalThis.localStorage?.getItem(CACHE_LIMIT_KEY);
    if (stored === 'unlimited') return Infinity;
    const parsed = Number(stored);
    if (AUDIO_CACHE_LIMIT_OPTIONS.has(parsed)) return parsed;
  } catch {
    // Keep the default when browser storage is unavailable.
  }
  return DEFAULT_AUDIO_CACHE_BYTES;
}

export let MAX_AUDIO_CACHE_BYTES = readAudioCacheLimit();

let dbPromise;

function openDatabase() {
  if (!globalThis.indexedDB) return Promise.reject(new Error('IndexedDB is not available.'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'simfileId' });
      }
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE, { keyPath: 'simfileId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open the song cache.'));
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('Song cache write failed.'));
    transaction.onabort = () => reject(transaction.error || new Error('Song cache write was aborted.'));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Song cache read failed.'));
  });
}

export async function getCachedSongAudio(simfileId) {
  const db = await openDatabase();
  const transaction = db.transaction([META_STORE, AUDIO_STORE], 'readwrite');
  const done = transactionDone(transaction);
  const metadataStore = transaction.objectStore(META_STORE);
  const [metadata, audio] = await Promise.all([
    requestResult(metadataStore.get(String(simfileId))),
    requestResult(transaction.objectStore(AUDIO_STORE).get(String(simfileId)))
  ]);
  if (!metadata || !audio?.blob) {
    await done;
    return null;
  }
  metadata.lastUsedAt = Date.now();
  metadataStore.put(metadata);
  await done;
  return { ...metadata, blob: audio.blob };
}

export async function cacheSongAudio(simfileId, blob, details = {}) {
  const id = String(simfileId || '').replace(/[^\d]/g, '');
  if (!id || !(blob instanceof Blob) || blob.size === 0) {
    return { cached: false, reason: 'invalid-audio' };
  }
  if (blob.size > MAX_AUDIO_CACHE_BYTES) {
    return { cached: false, reason: 'song-too-large' };
  }

  const db = await openDatabase();
  const read = db.transaction(META_STORE, 'readonly');
  const readDone = transactionDone(read);
  const existing = await requestResult(read.objectStore(META_STORE).getAll());
  await readDone;
  const current = existing.find((entry) => entry.simfileId === id);
  let used = existing.reduce((sum, entry) => sum + (entry.size || 0), 0) - (current?.size || 0);
  const favoriteIds = new Set(
    getFavorites().map((entry) => String(entry.simfileId || '').replace(/[^\d]/g, ''))
  );
  const evictions = existing
    .filter((entry) => entry.simfileId !== id && !favoriteIds.has(entry.simfileId))
    .sort((a, b) => (a.lastUsedAt || 0) - (b.lastUsedAt || 0));
  const evicted = [];
  while (used + blob.size > MAX_AUDIO_CACHE_BYTES && evictions.length) {
    const oldest = evictions.shift();
    used -= oldest.size || 0;
    evicted.push(oldest.simfileId);
  }
  if (used + blob.size > MAX_AUDIO_CACHE_BYTES) {
    return { cached: false, reason: 'cache-full' };
  }

  const now = Date.now();
  const metadata = {
    simfileId: id,
    title: String(details.title || current?.title || `Song ${id}`),
    artist: Object.hasOwn(details, 'artist') ? String(details.artist || '') : String(current?.artist || ''),
    artwork: String(details.artwork || current?.artwork || ''),
    backgroundUrl: Object.hasOwn(details, 'backgroundUrl')
      ? String(details.backgroundUrl || '')
      : String(current?.backgroundUrl || ''),
    simfileText: Object.hasOwn(details, 'simfileText')
      ? String(details.simfileText || '')
      : String(current?.simfileText || ''),
    type: String(details.type || blob.type || 'audio/mpeg'),
    size: blob.size,
    savedAt: current?.savedAt || now,
    lastUsedAt: now
  };

  const transaction = db.transaction([META_STORE, AUDIO_STORE], 'readwrite');
  const done = transactionDone(transaction);
  const metadataStore = transaction.objectStore(META_STORE);
  const audioStore = transaction.objectStore(AUDIO_STORE);
  for (const evictedId of evicted) {
    metadataStore.delete(evictedId);
    audioStore.delete(evictedId);
  }
  metadataStore.put(metadata);
  audioStore.put({ simfileId: id, blob });
  await done;
  return { cached: true, evicted };
}

export function setAudioCacheLimitBytes(bytes) {
  const nextLimit = bytes === Infinity ? Infinity : Number(bytes);
  if (nextLimit !== Infinity && !AUDIO_CACHE_LIMIT_OPTIONS.has(nextLimit)) {
    throw new RangeError('Choose one of the available cache sizes.');
  }
  try {
    if (!globalThis.localStorage) throw new Error('Storage is unavailable.');
    globalThis.localStorage.setItem(
      CACHE_LIMIT_KEY,
      nextLimit === Infinity ? 'unlimited' : String(nextLimit)
    );
  } catch {
    throw new Error('Could not save the cache limit on this device.');
  }
  MAX_AUDIO_CACHE_BYTES = nextLimit;
}

export async function pruneSongAudioCache() {
  if (!Number.isFinite(MAX_AUDIO_CACHE_BYTES)) return [];
  const db = await openDatabase();
  const read = db.transaction(META_STORE, 'readonly');
  const readDone = transactionDone(read);
  const existing = await requestResult(read.objectStore(META_STORE).getAll());
  await readDone;

  let used = existing.reduce((sum, entry) => sum + (entry.size || 0), 0);
  const favoriteIds = new Set(
    getFavorites().map((entry) => String(entry.simfileId || '').replace(/[^\d]/g, ''))
  );
  const evictions = existing
    .filter((entry) => !favoriteIds.has(entry.simfileId))
    .sort((a, b) => (a.lastUsedAt || 0) - (b.lastUsedAt || 0));
  const evicted = [];
  while (used > MAX_AUDIO_CACHE_BYTES && evictions.length) {
    const oldest = evictions.shift();
    used -= oldest.size || 0;
    evicted.push(oldest.simfileId);
  }
  if (!evicted.length) return evicted;

  const transaction = db.transaction([META_STORE, AUDIO_STORE], 'readwrite');
  const done = transactionDone(transaction);
  for (const id of evicted) {
    transaction.objectStore(META_STORE).delete(id);
    transaction.objectStore(AUDIO_STORE).delete(id);
  }
  await done;
  return evicted;
}

export async function listCachedSongs() {
  const db = await openDatabase();
  const transaction = db.transaction(META_STORE, 'readonly');
  const done = transactionDone(transaction);
  const entries = await requestResult(transaction.objectStore(META_STORE).getAll());
  await done;
  return entries.sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0));
}

export async function deleteCachedSong(simfileId) {
  const db = await openDatabase();
  const transaction = db.transaction([META_STORE, AUDIO_STORE], 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(META_STORE).delete(String(simfileId));
  transaction.objectStore(AUDIO_STORE).delete(String(simfileId));
  await done;
}

export async function clearSongAudioCache() {
  const db = await openDatabase();
  const transaction = db.transaction([META_STORE, AUDIO_STORE], 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(META_STORE).clear();
  transaction.objectStore(AUDIO_STORE).clear();
  await done;
}

export function formatCacheBytes(bytes) {
  if (bytes === Infinity) return '∞';
  if (!bytes) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
