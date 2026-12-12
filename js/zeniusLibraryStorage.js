// Recent plays and favorites (localStorage) for the Zenius song browser
const RECENT_KEY = 'stepmania_zenius_recent_v1';
const FAV_KEY = 'stepmania_zenius_favorites_v1';
const COLLECTION_FAV_KEY = 'stepmania_zenius_collection_favorites_v1';
const UNPLAYABLE_KEY = 'stepmania_zenius_unplayable_v1';
const MAX_RECENT = 20;

/**
 * @typedef {{ zeniusUrl: string, title: string, simfileId: string, at: number }} ZeniusRecentEntry
 * @typedef {{ simfileId: string, zeniusUrl: string, title: string, at: number, difficulties: Array<{ rating: number, name: string, short: string }> }} ZeniusFavoriteEntry
 */

/**
 * @param {string} key
 * @param {unknown} fallback
 * @returns {unknown}
 */
function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * @param {string} key
 * @param {unknown} value
 */
function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('zeniusLibraryStorage: save failed', e);
  }
}

function normalizeFavoriteDifficulties(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((difficulty) => difficulty && typeof difficulty === 'object')
    .map((difficulty) => ({
      rating: Number.parseInt(String(difficulty.rating ?? ''), 10),
      name: String(difficulty.name || difficulty.difficulty || '').trim().slice(0, 40),
      short: String(difficulty.short || '').trim().slice(0, 8)
    }))
    .filter((difficulty) => difficulty.rating >= 1 && difficulty.rating <= 99 && difficulty.name);
}

/**
 * @returns {ZeniusRecentEntry[]}
 */
export function getRecentSongs() {
  const v = loadJson(RECENT_KEY, []);
  return Array.isArray(v) ? v : [];
}

/**
 * @param {{ zeniusUrl: string, title: string, simfileId: string }} play
 */
export function recordRecentPlay(play) {
  if (!play.zeniusUrl || !play.simfileId) return;
  const title = play.title && play.title.trim() ? play.title.trim() : 'Unknown song';
  const next = getRecentSongs().filter((r) => r.zeniusUrl !== play.zeniusUrl);
  next.unshift({
    zeniusUrl: play.zeniusUrl,
    title,
    simfileId: play.simfileId,
    at: Date.now()
  });
  const trimmed = next.slice(0, MAX_RECENT);
  saveJson(RECENT_KEY, trimmed);
}

/**
 * @returns {ZeniusFavoriteEntry[]}
 */
export function getFavorites() {
  const v = loadJson(FAV_KEY, []);
  if (!Array.isArray(v)) return [];
  const favorites = v
    .filter((entry) => entry && typeof entry === 'object' && !Array.isArray(entry))
    .map((entry) => ({
      simfileId: String(entry.simfileId || ''),
      zeniusUrl: String(entry.zeniusUrl || ''),
      title: String(entry.title || 'Unknown song'),
      at: Number.isFinite(Number(entry.at)) ? Number(entry.at) : 0,
      difficulties: normalizeFavoriteDifficulties(entry.difficulties)
    }))
    .filter((entry) => entry.simfileId && entry.zeniusUrl);
  // Favorite records contain only song identifiers and display metadata.
  // Strip any stale media fields so no video payload or URL is retained.
  if (JSON.stringify(v) !== JSON.stringify(favorites)) saveJson(FAV_KEY, favorites);
  return favorites;
}

/**
 * @param {string} simfileId
 * @returns {boolean}
 */
export function isFavoriteSimfileId(simfileId) {
  const id = String(simfileId || '').replace(/[^\d]/g, '');
  if (!id) return false;
  return getFavorites().some(
    (favorite) => String(favorite?.simfileId || '').replace(/[^\d]/g, '') === id
  );
}

/**
 * @returns {Array<{ categoryId: string, name: string, at: number }>}
 */
export function getFavoriteCollections() {
  const entries = loadJson(COLLECTION_FAV_KEY, []);
  return Array.isArray(entries)
    ? entries.filter((entry) => entry && typeof entry.categoryId === 'string')
    : [];
}

/**
 * @param {string|number} categoryId
 * @returns {boolean}
 */
export function isFavoriteCollection(categoryId) {
  const id = String(categoryId || '').trim();
  if (!id) return false;
  return getFavoriteCollections().some((entry) => entry.categoryId === id);
}

/**
 * @param {{ categoryId: string|number, name: string }} collection
 * @returns {boolean} new favorite state (true = now favorited)
 */
export function toggleFavoriteCollection(collection) {
  const categoryId = String(collection?.categoryId || '').trim();
  if (!categoryId) return false;

  const entries = getFavoriteCollections();
  const existingIndex = entries.findIndex((entry) => entry.categoryId === categoryId);
  if (existingIndex >= 0) {
    entries.splice(existingIndex, 1);
  } else {
    entries.unshift({
      categoryId,
      name: String(collection.name || 'Collection').trim(),
      at: Date.now()
    });
  }
  saveJson(COLLECTION_FAV_KEY, entries);
  return existingIndex < 0;
}

/**
 * Remember a song the loader refused for a reason that will not change on
 * retry: doubles, a missing chart, a deleted simfile.
 * @param {string} simfileId
 * @param {string} reason
 */
export function rememberUnplayable(simfileId, reason) {
  const id = String(simfileId || '').replace(/[^\d]/g, '');
  const why = String(reason || '').trim();
  if (!id || !why) return;
  const current = loadJson(UNPLAYABLE_KEY, {});
  const map = current && typeof current === 'object' && !Array.isArray(current) ? current : {};
  map[id] = why.slice(0, 160);
  saveJson(UNPLAYABLE_KEY, map);
}

/**
 * @param {string} simfileId
 * @returns {string}
 */
export function unplayableReason(simfileId) {
  const id = String(simfileId || '').replace(/[^\d]/g, '');
  if (!id) return '';
  const current = loadJson(UNPLAYABLE_KEY, {});
  if (!current || typeof current !== 'object' || Array.isArray(current)) return '';
  const reason = current[id];
  return typeof reason === 'string' ? reason : '';
}

/**
 * Listing verdict first, then a refusal we learned by opening the file.
 * @param {{ simfileId?: string, playable?: boolean, unplayableReason?: string }} item
 * @returns {string}
 */
export function blockReasonForSong(item) {
  const stored = unplayableReason(item?.simfileId || '');
  if (stored) return stored;
  if (item?.playable === false) return item.unplayableReason || 'Not a 4-arrow chart';
  return '';
}

/**
 * @param {{ simfileId: string, zeniusUrl: string, title: string, difficulties?: Array<{ rating: number, name: string, short?: string }> }} entry
 * @returns {boolean} new favorite state (true = now favorited)
 */
export function toggleFavorite(entry) {
  if (!entry.simfileId) return false;
  const list = getFavorites();
  const i = list.findIndex((f) => f.simfileId === entry.simfileId);
  if (i >= 0) {
    list.splice(i, 1);
  } else {
    const title = entry.title && entry.title.trim() ? entry.title.trim() : 'Unknown song';
    list.unshift({
      simfileId: entry.simfileId,
      zeniusUrl: entry.zeniusUrl,
      title,
      at: Date.now(),
      difficulties: normalizeFavoriteDifficulties(entry.difficulties)
    });
  }
  saveJson(FAV_KEY, list);
  return i < 0;
}

/**
 * Add chart labels to an existing favorite without retaining media data.
 * @param {string} simfileId
 * @param {Array<{ rating: number, name: string, short?: string }>} difficulties
 * @returns {boolean}
 */
export function updateFavoriteDifficulties(simfileId, difficulties) {
  const id = String(simfileId || '').replace(/[^\d]/g, '');
  const favorite = getFavorites().find((entry) => entry.simfileId === id);
  if (!favorite) return false;
  favorite.difficulties = normalizeFavoriteDifficulties(difficulties);
  saveJson(FAV_KEY, getFavorites().map((entry) => (entry.simfileId === id ? favorite : entry)));
  return favorite.difficulties.length > 0;
}
