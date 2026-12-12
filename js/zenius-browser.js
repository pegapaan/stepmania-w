// Zenius Browser Web Component - ES Module
import { adoptSharedStyles } from './sharedStyles.js?v=collection-loading-visual-20261212-1';
import { createComponentProxy } from './componentProxy.js';
import {
  parseZeniusHtmlContent,
  parseZeniusCollectionBanner,
  parseZeniusSearchResults,
  simfileItemsFromHtml
} from './zeniusParsers.js?v=search-favorites-difficulties-20261128-1';
import {
  ZENIUS_BROWSER_SHADOW_HTML,
  createZeniusContentCard,
  displayZeniusGridContent,
  runZeniusSpotlight,
  displayZeniusSearchResultsGrid,
  showZeniusLoadingOverlay,
  hideZeniusLoadingOverlay,
  showZeniusGridError,
  showZeniusSearchEmptyState,
  displayZeniusFavoritesGrid,
  renderZeniusHomeExtras,
  updateZeniusSavedButtonLabel,
  updateZeniusBrowserLayout
} from './zeniusRender.js?v=collection-loading-visual-20261212-1';
import { formatLoadError } from './loadError.js';
import { getBeatFromElapsedTime, getBpmAtBeat } from './timingData.js';
import { matchesSearchText } from './searchText.js';
import { scoreboard } from './scoreboard.js';
import {
  getFavorites,
  isFavoriteSimfileId,
  updateFavoriteDifficulties
} from './zeniusLibraryStorage.js?v=search-favorites-difficulties-20261128-1';
import { getRememberedDifficultyIndex } from './difficultyPreference.js?v=last-played-difficulty-20261125-1';
import {
  difficultyLabel,
  difficultyPaletteKey
} from './difficultyLabels.js?v=tomato-combo-digits-20261126-1';
import { observeTranslations } from './i18n.js?v=cache-limit-20261212-1';
import {
  fetchZeniusSimfile,
  fetchZeniusImageUrls,
  fetchZeniusAudioFromZip,
  inspectZeniusPage,
  parseZeniusSimfile
} from './songLoader.js?v=song-download-progress-20261212-1';
import {
  AUDIO_PROXY_MAX_RETRIES,
  AUDIO_PROXY_TIMEOUT,
  createDefaultSongProxyTransport,
  playableAudioMime
} from './songProxyTransport.js?v=song-download-progress-20261212-1';
import {
  clearSongAudioCache,
  cacheSongAudio,
  deleteCachedSong,
  formatCacheBytes,
  getCachedSongAudio,
  listCachedSongs,
  MAX_AUDIO_CACHE_BYTES,
  pruneSongAudioCache,
  setAudioCacheLimitBytes
} from './songAudioCache.js?v=cache-limit-20261212-1';

const FALLBACK_BACKGROUND_URL = new URL('../img/background-fallback.png', import.meta.url).href;
const FAVORITE_AUDIO_CACHE_BACKFILL_KEY = 'stepmania_zenius_favorite_audio_cache_backfill_v1';
const DIFFICULTY_CHANGE_SOUND_URL = new URL(
  '../img/difficulty-change.mp3?v=difficulty-panel-sfx-20261125-1',
  import.meta.url
).href;
const PLAY_BUTTON_SOUND_URL = new URL(
  '../img/play-button.mp3?v=play-button-sfx-20261125-1',
  import.meta.url
).href;

function showSongDownloadProgress(progress) {
  document.dispatchEvent(
    new CustomEvent('stepmania-selected-song-download-progress', { detail: progress })
  );
}

function finishSongDownloadProgress() {
  document.dispatchEvent(new Event('stepmania-selected-song-download-complete'));
}

async function downloadSongAudioBlob(simfileId, simfile, transport, onProgress = null) {
  if (simfile.audioBlob) {
    return {
      blob: simfile.audioBlob,
      type: simfile.audioType || simfile.audioBlob.type || 'audio/mpeg'
    };
  }

  let blob = null;
  let type = '';
  let lastError = null;
  const urls = [simfile.audioUrl, simfile.alternateAudioUrl].filter(Boolean);
  for (const [index, url] of urls.entries()) {
    const stage = index === 0 ? 'audio' : 'alternateAudio';
    const options = {
      skipDirect: true,
      headers: {
        Referer: 'https://zenius-i-vanisher.com/',
        Origin: 'https://zenius-i-vanisher.com'
      },
      cache: false,
      timeout: AUDIO_PROXY_TIMEOUT,
      maxRetries: AUDIO_PROXY_MAX_RETRIES
    };
    try {
      let data;
      if (typeof transport.fetchBinaryStream === 'function') {
        try {
          const streamed = await transport.fetchBinaryStream(url, {
            ...options,
            onProgress: (progress) => onProgress?.({ stage, ...progress })
          });
          data = new Uint8Array(await streamed.arrayBuffer());
        } catch (error) {
          if (error?.name === 'AbortError') throw error;
          onProgress?.({ stage });
          data = await transport.fetchBinary(url, options);
        }
      } else {
        data = await transport.fetchBinary(url, options);
      }
      type = playableAudioMime(data) || '';
      if (!type) throw new Error('The download was not a playable audio file.');
      blob = new Blob([data], { type });
      break;
    } catch (error) {
      lastError = error;
    }
  }

  if (!blob) {
    const zipAudio = await fetchZeniusAudioFromZip(simfileId, transport, onProgress);
    if (zipAudio) {
      blob = zipAudio.audioBlob;
      type = zipAudio.audioType || blob.type || 'audio/mpeg';
    } else if (lastError) {
      throw lastError;
    }
  }
  if (!blob) throw new Error('No audio file was available for this song.');
  return { blob, type };
}

/**
 * Letters stay in the field so they don't hit game shortcuts. Arrows,
 * Escape, and Tab leave so the dialog can move focus or close.
 * @param {KeyboardEvent} event
 */
function leaveFieldKeys(event) {
  if (event.key === 'Escape' || event.key === 'Tab') return;
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') return;
  event.stopPropagation();
}

function formatDurationMmSs(durationSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds < 0) return '--:--';
  const totalSeconds = Math.floor(durationSeconds);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

class ZeniusBrowserElement extends HTMLElement {
  /** @type {ZeniusBrowserElement|null} */
  static _instance = null;

  /** @type {Map<string, {hasVideo: boolean, difficulties: Array}>} */
  static simfileMetadataCache = new Map();

  /**
   * Get the singleton instance of the zenius browser
   * @returns {ZeniusBrowserElement|null}
   */
  static get() {
    if (!ZeniusBrowserElement._instance) {
      ZeniusBrowserElement._instance = document.querySelector('zenius-browser');
    }
    return ZeniusBrowserElement._instance;
  }

  /**
   * Update metadata cache for a simfile (called when a song is loaded)
   * @param {string} simfileId - The simfile ID
   * @param {Object} metadata - Metadata object with hasVideo, difficulties, etc.
   */
  static updateSimfileMetadata(simfileId, metadata) {
    ZeniusBrowserElement.simfileMetadataCache.set(simfileId, metadata);
  }

  /**
   * Get cached metadata for a simfile
   * @param {string} simfileId - The simfile ID
   * @returns {Object|null}
   */
  static getSimfileMetadata(simfileId) {
    return ZeniusBrowserElement.simfileMetadataCache.get(simfileId) || null;
  }

  /**
   * Remember a category so the browser can navigate to it when reopened
   * @param {string} categoryId - The category ID
   * @param {string} categoryName - The category name
   */
  static rememberCategory(categoryId, categoryName) {
    const instance = ZeniusBrowserElement.get();
    if (instance && categoryId) {
      instance.lastBrowsedCategoryId = categoryId;
      instance.lastBrowsedCategoryName = categoryName || 'Category';
    }
  }

  constructor() {
    super();
    this.currentPath = '';
    this.breadcrumbs = [];
    this.currentCategoryName = '';
    this.cache = new Map();
    this._collectionBannerCache = new Map();
    this._collectionPageRequests = new Map();
    this._collectionBannerQueue = [];
    this._collectionBannerQueued = new Set();
    this._collectionBannerInFlight = new Set();
    this._collectionBannerWaiters = new Map();
    this._collectionBannerObserver = null;
    this.lastBrowsedCategoryId = null;
    this.lastBrowsedCategoryName = null;
    /** @type {AbortController|null} */
    this._searchAbortController = null;
    this._searchDebounceTimer = null;
    this._localFilterDebounceTimer = null;
    /** @type {HTMLElement|null} */
    this._previouslyFocused = null;
    this._favoritesViewActive = false;
    this._onModalKeydownBound = (e) => this.handleModalKeydown(e);
    this._onGridKeydownBound = (e) => this.handleGridKeydown(e);
    this._onDocFocusBound = () => this.keepFocusInModal();
    this._lastSimfileListForSort = [];
    this._lastListPath = '';
    this._searchReqId = 0;
    this._favoriteDifficultyAttempts = new Set();
    this._favoriteDifficultyEnrichment = null;
    this._previewGeneration = 0;
    this._previewObjectUrl = null;
    this._previewSimfileId = null;
    this._previewBpmTiming = null;
    this._previewBpmFallback = null;
    this._previewBpmCurrent = null;
    this._previewBpmTarget = null;
    this._previewBpmTransition = null;
    this._previewBpmFrame = null;
    this._selectedGameUrl = '';
    this._selectedDifficultyIndex = 0;
    this._selectedDifficultyChosen = false;
    this._selectedCharts = [];
    this._pendingDifficultyDelta = 0;
    this._lastHorizontalKeyPress = null;
    this._selectedSongItem = null;
    this._selectedSongPlayData = null;
    this._difficultyAnimationTimer = null;
    this._difficultyChangeAudio = new Audio(DIFFICULTY_CHANGE_SOUND_URL);
    this._difficultyChangeAudio.preload = 'auto';
    this._difficultyChangeAudio.volume = 1;
    this._playButtonAudio = new Audio(PLAY_BUTTON_SOUND_URL);
    this._playButtonAudio.preload = 'auto';
    this._playButtonAudio.volume = 0.4;
    this._onSelectMusicBound = () => this.updateSelectedSongGrade();
    this._contentRequestId = 0;
    this._gridRenderGeneration = 0;
    this._songArtwork = new Map();
    this._songBackgrounds = new Map();
    this._imageUrlResolved = new Set();
    this._imageLookupGeneration = 0;
    this._imageLookupController = null;
    this._cachedSongs = [];
    this._favoriteCacheQueue = Promise.resolve();
    this._favoriteCacheTasks = new Map();
    /** @type {AbortController|null} */
    this._spotlightAbort = null;
    /** @type {Array<{ label: string, href: string }>|null} */
    this._lastSpotlightSourceLinks = null;
    /** @type {'zenius'|'local'} */
    this._searchMode = 'zenius';
    this.attachShadow({ mode: 'open' });
    observeTranslations(this.shadowRoot);
    this._onLanguageChangeBound = () => this.refreshSelectedSongDifficultyLabels();
    this.addEventListener('click', (e) => {
      if (this.hidden || document.body.classList.contains('is-playing')) return;
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      if (path[0] === this) this.shadowRoot.getElementById('open-zenius-browser')?.click();
    });
  }

  connectedCallback() {
    window.addEventListener('stepmania-language-change', this._onLanguageChangeBound);
    if (this.hasAttribute('inline')) {
      this.tabIndex = -1;
      this.removeAttribute('role');
      this.setAttribute('aria-label', 'Song selector');
    } else {
      this.setClosedStop(true);
    }
    this.render();
    this.shadowRoot
      .getElementById('zenius-browser-modal')
      .classList.toggle('inline-picker', this.hasAttribute('inline'));
    this.init();
    adoptSharedStyles(this.shadowRoot);
    window.removeEventListener('stepmania-select-music', this._onSelectMusicBound);
    window.addEventListener('stepmania-select-music', this._onSelectMusicBound);
  }

  disconnectedCallback() {
    window.removeEventListener('stepmania-select-music', this._onSelectMusicBound);
    window.removeEventListener('stepmania-language-change', this._onLanguageChangeBound);
  }

  init() {
    this.bindEvents();
    updateZeniusSavedButtonLabel(this);
    if (getFavorites().length > 0) {
      this.displayFavoritesList();
      if (this.hasAttribute('inline')) {
        const firstFavorite = this.shadowRoot.querySelector(
          '#content-grid .simfile-card:not(.is-unplayable) .content-item-body:not(:disabled)'
        );
        firstFavorite?.click();
      }
    } else {
      this.renderHomeExtras();
      this.loadInitialContent();
    }
    void this.restoreSongCacheMetadata();
  }

  bindEvents() {
    // Open browser
    const openButton = this.shadowRoot.getElementById('open-zenius-browser');
    openButton.addEventListener('click', () => {
      // Changing the host to a fixed full-screen element also hides this
      // button. Do that after click dispatch so the browser can finish the
      // button's activation/focus work against a stable event target.
      setTimeout(() => {
        void this.showBrowser();
      }, 0);
    });

    // Close browser
    this.shadowRoot.getElementById('close-zenius-browser').addEventListener('click', () => {
      this.hideBrowser();
    });

    // Close modal when clicking outside
    this.shadowRoot.getElementById('zenius-browser-modal').addEventListener('click', (e) => {
      if (!this.hasAttribute('inline') && e.target.id === 'zenius-browser-modal') {
        this.hideBrowser();
      }
    });

    // Search functionality - local search (cached pages only) — debounced
    const searchInput = this.shadowRoot.getElementById('search-input');
    searchInput.addEventListener('input', (e) => {
      if (this._localFilterDebounceTimer) {
        clearTimeout(this._localFilterDebounceTimer);
      }
      const q = e.target.value;
      this._localFilterDebounceTimer = setTimeout(() => {
        this._localFilterDebounceTimer = null;
        this.handleSearch(q);
      }, 300);
    });
    searchInput.addEventListener('keydown', (e) => leaveFieldKeys(e));

    // Search tabs
    this.shadowRoot.querySelectorAll('.search-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.mode;
        if (mode === 'local') {
          // Collections always opens the folder tree. A search result or a
          // remembered category can otherwise leave song cards in place and
          // make it look as though the tab switch reverted itself.
          if (this._searchDebounceTimer) {
            clearTimeout(this._searchDebounceTimer);
            this._searchDebounceTimer = null;
          }
          this._searchAbortController?.abort();
          this._searchAbortController = null;
          this._searchReqId += 1;
          this._contentRequestId += 1;
          this._gridRenderGeneration += 1;
          this._favoritesViewActive = false;
          this.currentPath = '';
          const root = this.cache.get(this.getCurrentUrl());
          const previousListWasSearch =
            this._lastListPath === 'search' || this._lastListPath === 'favorites';
          this.setSearchMode('local');

          if (root) {
            // setSearchMode already paints a cached root when possible. Only
            // replace search results here, which intentionally skip that path.
            if (previousListWasSearch) this.displayContent(root, '');
          } else {
            this.shadowRoot.getElementById('content-grid').replaceChildren();
            void this.loadContent('');
          }
          this.updateBreadcrumbs();
          this.updateStats();
          return;
        }
        if (mode === 'favorites') {
          if (this._searchDebounceTimer) {
            clearTimeout(this._searchDebounceTimer);
            this._searchDebounceTimer = null;
          }
          this._searchAbortController?.abort();
          this._searchAbortController = null;
          this._searchReqId += 1;
          this._contentRequestId += 1;
          this._gridRenderGeneration += 1;
          this.hideLoading();
          this.displayFavoritesList();
          return;
        }
        if (mode === 'zenius' && (this.currentPath || this._favoritesViewActive)) {
          const leavingFavorites = this._favoritesViewActive;
          if (this._localFilterDebounceTimer) {
            clearTimeout(this._localFilterDebounceTimer);
            this._localFilterDebounceTimer = null;
          }
          if (this._searchDebounceTimer) {
            clearTimeout(this._searchDebounceTimer);
            this._searchDebounceTimer = null;
          }
          this._searchAbortController?.abort();
          this._searchAbortController = null;
          this._searchReqId += 1;
          this._contentRequestId += 1;
          this._gridRenderGeneration += 1;
          this._favoritesViewActive = false;
          this.currentPath = '';
          this.currentCategoryName = '';
          this.setSearchMode('zenius');
          const query = zeniusSearchInput?.value.trim();
          this.resetZeniusSearch();
          if (query) {
            void this.runZeniusSearch();
          } else if (leavingFavorites) {
            this.renderHomeExtras();
            void this.loadContent('');
          }
          return;
        }
        this._favoritesViewActive = false;
        this.setSearchMode(mode);
      });
    });

    // Search by title or artist as the user types.
    const zeniusSearchInput = this.shadowRoot.getElementById('zenius-search-query');

    const debounceZeniusSearch = () => {
      if (this._searchDebounceTimer) {
        clearTimeout(this._searchDebounceTimer);
        this._searchDebounceTimer = null;
      }
      if (!zeniusSearchInput.value.trim()) {
        this.resetZeniusSearch();
        return;
      }
      this._searchDebounceTimer = setTimeout(() => {
        this._searchDebounceTimer = null;
        void this.runZeniusSearch();
      }, 450);
    };

    zeniusSearchInput.addEventListener('input', debounceZeniusSearch);
    zeniusSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.stopPropagation();
        if (this._searchDebounceTimer) {
          clearTimeout(this._searchDebounceTimer);
          this._searchDebounceTimer = null;
        }
        this.runZeniusSearch();
        return;
      }
      leaveFieldKeys(e);
    });

    this.shadowRoot.getElementById('song-cache-toggle').addEventListener('click', async () => {
      const panel = this.shadowRoot.getElementById('song-cache-panel');
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        await this.renderSongCache();
      } else {
        this.shadowRoot.getElementById('song-cache-limit-controls').hidden = true;
        this.shadowRoot
          .getElementById('song-cache-limit-toggle')
          .setAttribute('aria-expanded', 'false');
      }
    });
    const cacheLimitToggle = this.shadowRoot.getElementById('song-cache-limit-toggle');
    cacheLimitToggle.addEventListener('click', async (event) => {
      const panel = this.shadowRoot.getElementById('song-cache-panel');
      const controls = this.shadowRoot.getElementById('song-cache-limit-controls');
      const button = event.currentTarget;
      panel.hidden = false;
      controls.hidden = !controls.hidden;
      button.setAttribute('aria-expanded', String(!controls.hidden));
      if (!controls.hidden) {
        const select = this.shadowRoot.getElementById('song-cache-limit');
        select.value = Number.isFinite(MAX_AUDIO_CACHE_BYTES)
          ? String(MAX_AUDIO_CACHE_BYTES)
          : 'unlimited';
      }
      await this.renderSongCache();
    });
    const applyCacheLimit = this.shadowRoot.getElementById('apply-song-cache-limit');
    applyCacheLimit.addEventListener('click', async () => {
      const select = this.shadowRoot.getElementById('song-cache-limit');
      try {
        setAudioCacheLimitBytes(select.value === 'unlimited' ? Infinity : Number(select.value));
        await pruneSongAudioCache();
        await this.renderSongCache();
      } catch (error) {
        this.setCacheStatus(`No se pudo actualizar el límite de caché: ${error.message || error}`);
      }
    });
    this.shadowRoot.getElementById('close-song-cache').addEventListener('click', () => {
      this.shadowRoot.getElementById('song-cache-panel').hidden = true;
      this.shadowRoot.getElementById('song-cache-limit-controls').hidden = true;
      this.shadowRoot
        .getElementById('song-cache-limit-toggle')
        .setAttribute('aria-expanded', 'false');
    });
    this.shadowRoot.getElementById('clear-song-cache').addEventListener('click', async () => {
      if (!window.confirm('Remove all downloaded songs from this browser?')) return;
      this.stopSongPreview();
      try {
        await clearSongAudioCache();
        this._cachedSongs = [];
        await this.renderSongCache();
      } catch (error) {
        this.setCacheStatus(`Could not clear cache: ${error.message || error}`);
      }
    });
    document.getElementById('selected-song-play')?.addEventListener('click', () => {
      if (!this._selectedGameUrl) return;
      this.playButtonSound();
      this.dispatchEvent(
        new CustomEvent('stepmania-play-selected-song', {
          bubbles: true,
          detail: {
            zeniusUrl: this._selectedGameUrl,
            difficulty: this._selectedDifficultyIndex,
            preloadedSong:
              this._selectedSongPlayData?.simfileId === String(this._selectedSongItem?.simfileId)
                ? this._selectedSongPlayData
                : null
          }
        })
      );
    });
    const previewAudio = document.getElementById('selected-song-audio');
    const previewToggle = document.getElementById('selected-song-preview-toggle');
    const previewIcon = document.getElementById('selected-song-preview-icon');
    const previewCurrentTime = document.getElementById('selected-song-current-time');
    const previewDuration = document.getElementById('selected-song-player-duration');
    const previewSeek = document.getElementById('selected-song-seek');
    const previewMute = document.getElementById('selected-song-mute');
    const previewVolume = document.getElementById('selected-song-volume');
    const formatPlayerTime = (seconds) => {
      if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
      const wholeSeconds = Math.floor(seconds);
      const minutes = Math.floor(wholeSeconds / 60);
      const remainingSeconds = wholeSeconds % 60;
      return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
    };
    const updatePreviewTransport = () => {
      if (!previewAudio) return;
      const isPlaying = !previewAudio.paused && !previewAudio.ended;
      if (previewIcon) previewIcon.textContent = isPlaying ? 'Ⅱ' : '▶';
      if (previewToggle) {
        previewToggle.setAttribute(
          'aria-label',
          isPlaying ? 'Pausar vista previa' : 'Reproducir vista previa'
        );
        previewToggle.setAttribute('aria-pressed', String(isPlaying));
      }
    };
    const updatePreviewTimeline = () => {
      if (!previewAudio) return;
      const duration = previewAudio.duration;
      const currentTime = Number.isFinite(previewAudio.currentTime) ? previewAudio.currentTime : 0;
      const progress =
        Number.isFinite(duration) && duration > 0
          ? Math.min(100, (currentTime / duration) * 100)
          : 0;
      if (previewCurrentTime) previewCurrentTime.textContent = formatPlayerTime(currentTime);
      if (previewDuration) previewDuration.textContent = formatPlayerTime(duration);
      if (previewSeek) {
        previewSeek.value = String(Math.round(progress * 10));
        previewSeek.style.setProperty('--range-progress', `${progress}%`);
        previewSeek.setAttribute(
          'aria-valuetext',
          `${formatPlayerTime(currentTime)} / ${formatPlayerTime(duration)}`
        );
      }
    };
    const updatePreviewVolume = () => {
      if (!previewAudio) return;
      const isMuted = previewAudio.muted || previewAudio.volume === 0;
      if (previewVolume) {
        previewVolume.value = String(previewAudio.volume);
        previewVolume.style.setProperty('--range-progress', `${previewAudio.volume * 100}%`);
      }
      if (previewMute) {
        previewMute.dataset.muted = String(isMuted);
        previewMute.setAttribute('aria-pressed', String(isMuted));
        previewMute.setAttribute(
          'aria-label',
          isMuted ? 'Activar sonido' : 'Silenciar vista previa'
        );
      }
    };
    const updatePreviewDuration = () => {
      this.setSelectedSongDuration(previewAudio.duration);
      updatePreviewTimeline();
    };
    previewToggle?.addEventListener('click', async () => {
      if (!previewAudio) return;
      if (previewAudio.paused || previewAudio.ended) {
        if (previewAudio.ended) previewAudio.currentTime = 0;
        try {
          await previewAudio.play();
          this.setPreviewStatus('');
        } catch {
          this.setPreviewStatus('No se pudo reproducir la vista previa.');
        }
      } else {
        previewAudio.pause();
      }
    });
    previewSeek?.addEventListener('input', () => {
      if (!previewAudio || !Number.isFinite(previewAudio.duration)) return;
      previewAudio.currentTime = (Number(previewSeek.value) / 1000) * previewAudio.duration;
      updatePreviewTimeline();
    });
    previewMute?.addEventListener('click', () => {
      if (!previewAudio) return;
      if (previewAudio.muted || previewAudio.volume === 0) {
        previewAudio.muted = false;
        if (previewAudio.volume === 0) previewAudio.volume = this._previewLastVolume || 1;
      } else {
        this._previewLastVolume = previewAudio.volume;
        previewAudio.muted = true;
      }
      updatePreviewVolume();
    });
    previewVolume?.addEventListener('input', () => {
      if (!previewAudio) return;
      previewAudio.volume = Number(previewVolume.value);
      previewAudio.muted = previewAudio.volume === 0;
      if (previewAudio.volume > 0) this._previewLastVolume = previewAudio.volume;
      updatePreviewVolume();
    });
    previewAudio?.addEventListener('loadedmetadata', updatePreviewDuration);
    previewAudio?.addEventListener('durationchange', updatePreviewDuration);
    previewAudio?.addEventListener('timeupdate', updatePreviewTimeline);
    previewAudio?.addEventListener('seeked', updatePreviewTimeline);
    previewAudio?.addEventListener('play', updatePreviewTransport);
    previewAudio?.addEventListener('pause', updatePreviewTransport);
    previewAudio?.addEventListener('ended', updatePreviewTransport);
    previewAudio?.addEventListener('volumechange', updatePreviewVolume);
    updatePreviewTransport();
    updatePreviewTimeline();
    updatePreviewVolume();
    const updatePreviewBpm = () => this.updatePreviewBpmFromAudio();
    previewAudio?.addEventListener('timeupdate', updatePreviewBpm);
    previewAudio?.addEventListener('seeked', updatePreviewBpm);
    previewAudio?.addEventListener('pause', updatePreviewBpm);
    previewAudio?.addEventListener('ended', updatePreviewBpm);
    previewAudio?.addEventListener('play', () => this.schedulePreviewBpmFrame());

    const modal = this.shadowRoot.getElementById('zenius-browser-modal');
    modal.addEventListener('keydown', this._onModalKeydownBound, true);

    this.shadowRoot
      .getElementById('content-grid')
      .addEventListener('keydown', this._onGridKeydownBound);

    // Breadcrumb navigation
    this.shadowRoot.getElementById('breadcrumb').addEventListener('click', (e) => {
      if (e.target.classList.contains('breadcrumb-item')) {
        const path = e.target.dataset.path || '';
        this.navigateToPath(path);
      }
    });
  }

  async restoreSongCacheMetadata() {
    try {
      this._cachedSongs = await listCachedSongs();
      for (const song of this._cachedSongs) {
        if (song.artwork) this._songArtwork.set(song.simfileId, song.artwork);
        if (song.backgroundUrl) this._songBackgrounds.set(song.simfileId, song.backgroundUrl);
      }
      this.refreshSongCardArtworks();
      this.updateCacheButton();
      void this.backfillFavoriteAudioCache();
    } catch (error) {
      console.warn('Song cache is unavailable:', error);
      this.setCacheStatus('Browser audio cache is unavailable.');
    }
  }

  async backfillFavoriteAudioCache() {
    let processedIds = new Set();
    try {
      const savedIds = JSON.parse(localStorage.getItem(FAVORITE_AUDIO_CACHE_BACKFILL_KEY) || '[]');
      if (Array.isArray(savedIds)) {
        processedIds = new Set(
          savedIds.map((id) => String(id || '').replace(/[^\d]/g, '')).filter(Boolean)
        );
      }
    } catch {
      // Continue with the cache state if the local migration marker is unavailable.
    }

    for (const song of this._cachedSongs) {
      const id = String(song.simfileId || '').replace(/[^\d]/g, '');
      if (id) processedIds.add(id);
    }
    try {
      localStorage.setItem(FAVORITE_AUDIO_CACHE_BACKFILL_KEY, JSON.stringify([...processedIds]));
    } catch {
      // The songs remain cached even if this migration marker cannot be saved.
    }

    for (const favorite of getFavorites()) {
      const simfileId = String(favorite.simfileId || '').replace(/[^\d]/g, '');
      if (!simfileId || processedIds.has(simfileId)) continue;
      const cached = await this.cacheFavoriteSong({ simfileId, name: favorite.title });
      if (!cached) continue;
      processedIds.add(simfileId);
      try {
        localStorage.setItem(FAVORITE_AUDIO_CACHE_BACKFILL_KEY, JSON.stringify([...processedIds]));
      } catch {
        // The songs remain cached even if this migration marker cannot be saved.
      }
    }
  }

  updateFavoriteAudioCacheBackfillState(simfileId, cached) {
    const id = String(simfileId || '').replace(/[^\d]/g, '');
    if (!id) return;
    let ids = new Set();
    try {
      const savedIds = JSON.parse(localStorage.getItem(FAVORITE_AUDIO_CACHE_BACKFILL_KEY) || '[]');
      if (Array.isArray(savedIds)) {
        ids = new Set(
          savedIds.map((value) => String(value || '').replace(/[^\d]/g, '')).filter(Boolean)
        );
      }
    } catch {
      // The audio cache remains usable if localStorage is unavailable.
    }
    if (cached) ids.add(id);
    else ids.delete(id);
    try {
      localStorage.setItem(FAVORITE_AUDIO_CACHE_BACKFILL_KEY, JSON.stringify([...ids]));
    } catch {
      // The audio cache remains usable if localStorage is unavailable.
    }
  }

  cacheFavoriteSong(item) {
    const simfileId = String(item?.simfileId || '').replace(/[^\d]/g, '');
    if (!simfileId) return Promise.resolve(false);
    const existingTask = this._favoriteCacheTasks.get(simfileId);
    if (existingTask) return existingTask;
    this.updateFavoriteAudioCacheBackfillState(simfileId, false);

    const task = this._favoriteCacheQueue
      .then(() => this.storeFavoriteSongAudio({ ...item, simfileId }))
      .catch((error) => {
        console.warn(`Could not cache favorite song ${simfileId}:`, error);
        this.setCacheStatus(
          `Could not save ${item.name || `song ${simfileId}`} to cache: ${error.message || error}`
        );
        return false;
      })
      .finally(() => {
        if (this._favoriteCacheTasks.get(simfileId) === task) {
          this._favoriteCacheTasks.delete(simfileId);
        }
      });
    this._favoriteCacheTasks.set(simfileId, task);
    this._favoriteCacheQueue = task.then(
      () => undefined,
      () => undefined
    );
    return task;
  }

  async storeFavoriteSongAudio(item) {
    const simfileId = item.simfileId;
    if (!isFavoriteSimfileId(simfileId)) return false;
    this.setCacheStatus(`Saving ${item.name || `song ${simfileId}`} to cache…`);

    const cached = await getCachedSongAudio(simfileId);
    if (cached?.simfileText) {
      if (cached.artwork) this.updateSongArtwork(simfileId, cached.artwork);
      if (cached.backgroundUrl) this.updateSongBackground(simfileId, cached.backgroundUrl);
      this._cachedSongs = await listCachedSongs();
      this.updateCacheButton();
      this.updateFavoriteAudioCacheBackfillState(simfileId, true);
      return true;
    }

    const simfile = await fetchZeniusSimfile(simfileId);
    if (!simfile.simfileText) throw new Error('The song chart could not be saved.');
    const transport = createDefaultSongProxyTransport();
    const { blob, type } = await downloadSongAudioBlob(simfileId, simfile, transport);
    if (!isFavoriteSimfileId(simfileId)) return false;
    const title = simfile.title || item.name || `Song ${simfileId}`;
    const result = await cacheSongAudio(simfileId, blob, {
      title,
      artist: simfile.artist || item.artist || '',
      artwork: simfile.artworkUrl || item.artwork || '',
      backgroundUrl: simfile.backgroundUrl || item.backgroundUrl || '',
      simfileText: simfile.simfileText,
      type
    });

    if (!result.cached) {
      const reason =
        result.reason === 'cache-full'
          ? 'The cache is full, so this favorite could not be saved.'
          : result.reason === 'song-too-large'
            ? 'This song is larger than the cache limit.'
            : 'The audio could not be saved.';
      this.setCacheStatus(reason);
      return false;
    }

    if (simfile.artworkUrl) this.updateSongArtwork(simfileId, simfile.artworkUrl);
    if (simfile.backgroundUrl) this.updateSongBackground(simfileId, simfile.backgroundUrl);
    this._cachedSongs = await listCachedSongs();
    this.updateCacheButton();
    this.updateFavoriteAudioCacheBackfillState(simfileId, true);
    if (!this.shadowRoot.getElementById('song-cache-panel')?.hidden) {
      await this.renderSongCache();
    }
    this.setCacheStatus(`${title} saved to cache.`);
    return true;
  }

  getSongArtwork(simfileId) {
    return this._songArtwork.get(String(simfileId)) || '';
  }

  getSongCardArtwork(simfileId) {
    return this.getSongBackground(simfileId) || this.getSongArtwork(simfileId);
  }

  getSongCardFallbackArtwork() {
    return FALLBACK_BACKGROUND_URL;
  }

  updateSongArtwork(simfileId, artwork) {
    if (!simfileId || !artwork) return;
    const id = String(simfileId);
    this._songArtwork.set(id, artwork);
    this.refreshSongCardArtworks(id);
  }

  getSongBackground(simfileId) {
    return this._songBackgrounds.get(String(simfileId)) || '';
  }

  updateSongBackground(simfileId, backgroundUrl) {
    if (!simfileId || !backgroundUrl) return;
    const id = String(simfileId);
    this._songBackgrounds.set(id, backgroundUrl);
    if (this._previewSimfileId === id) this.setSelectedSongBackground(backgroundUrl);
    this.refreshSongCardArtworks(id);
  }

  refreshSongCardArtworks(simfileId = null) {
    const cards = this.shadowRoot.querySelectorAll('.simfile-card[data-simfile-id]');
    for (const card of cards) {
      const id = card.dataset.simfileId;
      if (simfileId && id !== String(simfileId)) continue;
      const cover = card.querySelector('.song-card-cover');
      const fallbackArtwork = this.getSongCardFallbackArtwork();
      const fallbackUrl = new URL(fallbackArtwork, document.baseURI).href;
      const artwork = this.getSongCardArtwork(id) || fallbackArtwork;
      if (!cover) continue;

      cover.replaceChildren();
      const image = document.createElement('img');
      image.src = artwork;
      image.alt = '';
      image.loading = 'lazy';
      image.onerror = () => {
        if (image.src !== fallbackUrl) {
          image.src = fallbackUrl;
          return;
        }
        image.remove();
        cover.textContent = cover.dataset.fallback || '♫';
      };
      cover.appendChild(image);
    }
  }

  async renderSongCache() {
    const list = this.shadowRoot.getElementById('song-cache-list');
    if (!list) return;
    list.replaceChildren();
    try {
      this._cachedSongs = await listCachedSongs();
      const total = this._cachedSongs.reduce((sum, song) => sum + (song.size || 0), 0);
      this.updateCacheButton(total);
      this.setCacheStatus(
        `${formatCacheBytes(total)} used of ${formatCacheBytes(MAX_AUDIO_CACHE_BYTES)}`
      );
      for (const song of this._cachedSongs) {
        if (song.artwork) this._songArtwork.set(song.simfileId, song.artwork);
        if (song.backgroundUrl) this._songBackgrounds.set(song.simfileId, song.backgroundUrl);
        const row = document.createElement('div');
        row.className = 'song-cache-row';
        if (song.artwork) {
          const image = document.createElement('img');
          image.src = song.artwork;
          image.alt = '';
          row.appendChild(image);
        }
        const copy = document.createElement('div');
        copy.className = 'song-cache-row-copy';
        const title = document.createElement('strong');
        title.textContent = song.title || `Song ${song.simfileId}`;
        const details = document.createElement('span');
        details.textContent = `${song.artist ? `${song.artist} · ` : ''}${formatCacheBytes(song.size || 0)}`;
        copy.append(title, details);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.setAttribute(
          'aria-label',
          `Remove ${song.title || `song ${song.simfileId}`} from cache`
        );
        remove.addEventListener('click', async () => {
          if (this._previewSimfileId === song.simfileId) this.stopSongPreview();
          await deleteCachedSong(song.simfileId);
          await this.renderSongCache();
        });
        row.append(copy, remove);
        list.appendChild(row);
      }
      if (this._cachedSongs.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'song-cache-empty';
        empty.textContent = 'No downloaded songs are being kept.';
        list.appendChild(empty);
      }
    } catch (error) {
      this.setCacheStatus(`Could not read cache: ${error.message || error}`);
    }
  }

  updateCacheButton(
    totalBytes = this._cachedSongs.reduce((sum, song) => sum + (song.size || 0), 0)
  ) {
    const label = this.shadowRoot.getElementById('song-cache-toggle-label');
    if (label) {
      label.textContent = `Cache: ${formatCacheBytes(totalBytes)} / ${formatCacheBytes(MAX_AUDIO_CACHE_BYTES)}`;
    }
  }

  setCacheStatus(message) {
    const summary = this.shadowRoot.getElementById('song-cache-summary');
    if (summary) summary.textContent = message;
  }

  setPreviewStatus(message) {
    const status = document.getElementById('selected-song-status');
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  }

  setSelectedSongDuration(durationSeconds) {
    const duration = document.getElementById('selected-song-duration');
    if (duration) duration.textContent = formatDurationMmSs(durationSeconds);
  }

  setPreviewBpmTiming(parsedData) {
    const timing = parsedData?.timing;
    this._previewBpmTiming = timing?.bpms?.length
      ? {
          timing,
          offset:
            (Number.isFinite(Number(parsedData.offset)) ? Number(parsedData.offset) : 0) +
            (Number.isFinite(Number(timing.beat0OffsetDelta)) ? Number(timing.beat0OffsetDelta) : 0)
        }
      : null;
    const fallback = Number(parsedData?.bpm);
    this._previewBpmFallback = Number.isFinite(fallback) && fallback > 0 ? fallback : null;
    this._previewBpmCurrent = null;
    this._previewBpmTarget = null;
    this._previewBpmTransition = null;

    const bpm = this.getPreviewBpmAtCurrentTime();
    if (bpm != null) this.setPreviewBpmTarget(bpm, true);
    else this.renderPreviewBpm();
  }

  getPreviewBpmAtCurrentTime() {
    if (!this._previewBpmTiming) return this._previewBpmFallback;
    const audio = document.getElementById('selected-song-audio');
    const audioTime = Number.isFinite(audio?.currentTime) ? audio.currentTime : 0;
    const elapsed = audioTime + this._previewBpmTiming.offset;
    const beat = getBeatFromElapsedTime(this._previewBpmTiming.timing, elapsed).beat;
    const bpm = getBpmAtBeat(this._previewBpmTiming.timing, beat);
    return Number.isFinite(bpm) && bpm > 0 ? bpm : this._previewBpmFallback;
  }

  setPreviewBpmTarget(bpm, immediate = false, now = performance.now()) {
    if (!Number.isFinite(bpm) || bpm <= 0) return;
    const target = bpm;
    const previousTarget = this._previewBpmTarget;
    if (immediate || this._previewBpmCurrent == null) {
      this._previewBpmCurrent = target;
      this._previewBpmTarget = target;
      this._previewBpmTransition = null;
      this.renderPreviewBpm(now);
      this.updateLogoBeat(target);
      return;
    }
    if (previousTarget != null && Math.abs(target - previousTarget) < 0.01) return;

    const from = this._previewBpmCurrent;
    this._previewBpmTarget = target;
    this._previewBpmTransition = {
      from,
      to: target,
      startedAt: now,
      duration: Math.min(1800, Math.max(500, Math.abs(target - from) * 8))
    };
    this.updateLogoBeat(target);
    this.renderPreviewBpm(now);
    this.schedulePreviewBpmFrame();
  }

  renderPreviewBpm(now = performance.now()) {
    const transition = this._previewBpmTransition;
    if (transition) {
      const progress = Math.min(1, Math.max(0, (now - transition.startedAt) / transition.duration));
      const easedProgress = 1 - (1 - progress) ** 3;
      this._previewBpmCurrent = transition.from + (transition.to - transition.from) * easedProgress;
      if (progress >= 1) {
        this._previewBpmCurrent = transition.to;
        this._previewBpmTransition = null;
      }
    }

    const indicator = document.getElementById('selected-song-bpm');
    if (!indicator) return;
    const display =
      Number.isFinite(this._previewBpmCurrent) && this._previewBpmCurrent > 0
        ? String(Math.round(this._previewBpmCurrent))
        : '—';
    if (indicator.textContent !== display) indicator.textContent = display;
  }

  updateLogoBeat(bpm) {
    const logo = document.getElementById('sm-brand-logo');
    if (!logo || !Number.isFinite(bpm) || bpm <= 0) return;
    const clampedBpm = Math.min(400, Math.max(30, bpm));
    logo.style.setProperty('--sm-logo-beat-duration', `${60 / clampedBpm}s`);
    logo.dataset.bpm = String(Math.round(bpm));
  }

  updatePreviewBpmFromAudio(now = performance.now()) {
    const bpm = this.getPreviewBpmAtCurrentTime();
    if (bpm != null) this.setPreviewBpmTarget(bpm, false, now);
    this.renderPreviewBpm(now);
    if (this._previewBpmTransition) this.schedulePreviewBpmFrame();
  }

  schedulePreviewBpmFrame() {
    if (this._previewBpmFrame != null) return;
    const tick = (now) => {
      this._previewBpmFrame = null;
      const audio = document.getElementById('selected-song-audio');
      if (audio && !audio.paused && !audio.ended) {
        const bpm = this.getPreviewBpmAtCurrentTime();
        if (bpm != null) this.setPreviewBpmTarget(bpm, false, now);
      }
      this.renderPreviewBpm(now);
      if ((audio && !audio.paused && !audio.ended) || this._previewBpmTransition) {
        this._previewBpmFrame = requestAnimationFrame(tick);
      }
    };
    this._previewBpmFrame = requestAnimationFrame(tick);
  }

  setSelectedSongBackground(backgroundUrl) {
    const image = document.getElementById('selected-song-background');
    const placeholder = document.getElementById('selected-song-background-placeholder');
    if (!image || !placeholder) return;
    const requestedUrl = backgroundUrl
      ? new URL(backgroundUrl, document.baseURI).href
      : FALLBACK_BACKGROUND_URL;
    image.onerror = () => {
      if (image.src !== requestedUrl) return;
      if (requestedUrl !== FALLBACK_BACKGROUND_URL) {
        image.src = FALLBACK_BACKGROUND_URL;
      } else {
        image.hidden = true;
        placeholder.hidden = false;
      }
    };
    image.src = requestedUrl;
    image.hidden = false;
    placeholder.hidden = true;
  }

  renderSelectedSongPanel(item, gameUrl, simfileData = null, parsedData = null) {
    const empty = document.getElementById('selected-song-empty');
    const content = document.getElementById('selected-song-content');
    const play = document.getElementById('selected-song-play');
    if (!empty || !content || !play) return;

    this.clearDifficultyChangeAnimation();
    this._selectedGameUrl = gameUrl || '';
    this._selectedSongItem = item;
    this.setSelectedSongBackground(
      simfileData?.backgroundUrl ||
        this.getSongBackground(item.simfileId) ||
        item.backgroundUrl ||
        ''
    );
    empty.hidden = true;
    content.hidden = false;
    document.getElementById('selected-song-title').textContent =
      parsedData?.title || simfileData?.title || item.name || 'Canción desconocida';
    document.getElementById('selected-song-artist').textContent =
      parsedData?.artist || simfileData?.artist || item.artist || 'Artista desconocido';

    if (parsedData) this.setPreviewBpmTiming(parsedData);
    else document.getElementById('selected-song-bpm').textContent = '—';

    const charts =
      parsedData?.charts?.length > 0
        ? parsedData.charts
        : (Array.isArray(item.difficulties) ? item.difficulties : []).map((difficulty) => ({
            difficulty: difficulty.name || 'Dificultad',
            rating: difficulty.rating || 0,
            radarValues: ''
          }));
    this._selectedCharts = charts;
    if (!this._selectedDifficultyChosen && parsedData?.charts?.length) {
      this._selectedDifficultyIndex = getRememberedDifficultyIndex(charts);
      this._selectedDifficultyChosen = true;
    } else if (!this._selectedDifficultyChosen && charts.length > 0) {
      this._selectedDifficultyIndex = getRememberedDifficultyIndex(charts);
    } else {
      this._selectedDifficultyIndex = Math.min(
        this._selectedDifficultyIndex,
        Math.max(0, charts.length - 1)
      );
    }
    const applyPendingDifficulty = charts.length > 0 && this._pendingDifficultyDelta !== 0;
    if (applyPendingDifficulty) {
      this._selectedDifficultyIndex = Math.max(
        0,
        Math.min(charts.length - 1, this._selectedDifficultyIndex + this._pendingDifficultyDelta)
      );
      this._selectedDifficultyChosen = true;
      this._pendingDifficultyDelta = 0;
    }
    this.updateSelectedSongGrade(this._selectedDifficultyIndex);
    const chartList = document.getElementById('selected-song-difficulties');
    const chartPicker = document.getElementById('selected-song-difficulty-picker');
    const chartTitle = document.getElementById('selected-song-difficulties-title');
    chartList.replaceChildren();

    if (charts.length === 0) {
      chartPicker.dataset.difficulty = 'unknown';
      chartTitle.textContent = 'Dificultades';
      chartList.textContent = 'No hay dificultades disponibles.';
    } else {
      const updateDifficultyPresentation = (index) => {
        const chart = charts[index];
        chartTitle.textContent = difficultyLabel(chart?.difficulty) || 'Dificultad';
        chartPicker.dataset.difficulty = difficultyPaletteKey(chart?.difficulty);
      };
      updateDifficultyPresentation(this._selectedDifficultyIndex);
      charts.forEach((chart, index) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'song-difficulty-chip';
        chip.setAttribute(
          'aria-pressed',
          index === this._selectedDifficultyIndex ? 'true' : 'false'
        );
        const rating = Number.parseInt(String(chart.rating ?? ''), 10);
        chip.setAttribute(
          'aria-label',
          `${difficultyLabel(chart.difficulty) || 'Dificultad'} ${Number.isFinite(rating) ? rating : ''}`.trim()
        );
        const level = document.createElement('span');
        level.className = 'song-difficulty-level';
        level.textContent = Number.isFinite(rating) ? String(rating) : '—';
        chip.append(level);
        chip.addEventListener('click', () => {
          const difficultyChanged = this._selectedDifficultyIndex !== index;
          this._selectedDifficultyIndex = index;
          this._selectedDifficultyChosen = true;
          updateDifficultyPresentation(index);
          this.updateSelectedSongGrade(index);
          chartList.querySelectorAll('.song-difficulty-chip').forEach((button, buttonIndex) => {
            button.setAttribute('aria-pressed', buttonIndex === index ? 'true' : 'false');
          });
          if (difficultyChanged) this.animateDifficultyChange(index);
        });
        chartList.appendChild(chip);
      });
      if (applyPendingDifficulty) this.animateDifficultyChange(this._selectedDifficultyIndex);
    }

    const backgroundUrl =
      simfileData?.backgroundUrl ||
      this.getSongBackground(item.simfileId) ||
      item.backgroundUrl ||
      '';
    this.setSelectedSongBackground(backgroundUrl);
    play.disabled = !this._selectedGameUrl;
  }

  animateDifficultyChange(index) {
    const picker = document.getElementById('selected-song-difficulty-picker');
    const chartList = document.getElementById('selected-song-difficulties');
    const selectedChip = chartList?.children[index];
    if (!picker || !selectedChip) return;

    this.clearDifficultyChangeAnimation();
    // Reflow restarts the effect even when two difficulty changes happen
    // before the previous pulse has finished.
    void picker.offsetWidth;
    void selectedChip.offsetWidth;
    picker.classList.add('is-changing');
    selectedChip.classList.add('is-changing');
    this.playDifficultyChangeSound();

    this._difficultyAnimationTimer = window.setTimeout(() => {
      picker.classList.remove('is-changing');
      selectedChip.classList.remove('is-changing');
      this._difficultyAnimationTimer = null;
    }, 820);
  }

  refreshSelectedSongDifficultyLabels() {
    const chartTitle = document.getElementById('selected-song-difficulties-title');
    const chartList = document.getElementById('selected-song-difficulties');
    const charts = this._selectedCharts || [];
    if (!chartTitle || !chartList) return;
    if (!charts.length) {
      chartTitle.textContent = 'Dificultades';
      chartList.textContent = 'No hay dificultades disponibles.';
      return;
    }
    const selected = charts[this._selectedDifficultyIndex] || charts[0];
    chartTitle.textContent = difficultyLabel(selected?.difficulty) || 'Dificultad';
    charts.forEach((chart, index) => {
      const chip = chartList.children[index];
      if (!chip) return;
      const rating = Number.parseInt(String(chart.rating ?? ''), 10);
      chip.setAttribute(
        'aria-label',
        `${difficultyLabel(chart.difficulty) || 'Dificultad'} ${Number.isFinite(rating) ? rating : ''}`.trim()
      );
    });
  }

  playDifficultyChangeSound() {
    this.playUiSound(this._difficultyChangeAudio);
  }

  playButtonSound() {
    this.playUiSound(this._playButtonAudio);
  }

  playUiSound(audio) {
    const otherAudio =
      audio === this._playButtonAudio ? this._difficultyChangeAudio : this._playButtonAudio;
    otherAudio.pause();
    audio.pause();
    audio.currentTime = 0;
    const playback = audio.play();
    if (playback && typeof playback.catch === 'function') {
      playback.catch(() => {});
    }
  }

  clearDifficultyChangeAnimation() {
    if (this._difficultyAnimationTimer !== null) {
      clearTimeout(this._difficultyAnimationTimer);
    }
    this._difficultyAnimationTimer = null;
    document.getElementById('selected-song-difficulty-picker')?.classList.remove('is-changing');
    document.querySelectorAll('.song-difficulty-chip.is-changing').forEach((chip) => {
      chip.classList.remove('is-changing');
    });
  }

  updateSelectedSongGrade(index = this._selectedDifficultyIndex) {
    const badge = document.getElementById('selected-song-grade');
    if (!badge) return;

    const chart = this._selectedCharts[index];
    const simfileId = this._selectedSongItem?.simfileId;
    const personalBest =
      chart && simfileId != null
        ? scoreboard.getPB('stepmania', `zenius_${simfileId}`, index, chart.difficulty || '')
        : null;
    if (!personalBest) {
      badge.hidden = true;
      badge.removeAttribute('aria-label');
      badge.removeAttribute('title');
      return;
    }

    const grade = personalBest.grade || '—';
    const percent = `${personalBest.percent.toFixed(2)}%`;
    const gradeKeys = { AAAA: 'aaaa', AA: 'aa', A: 'a', B: 'b', C: 'c', D: 'd', F: 'f' };
    const gradeKey = gradeKeys[grade];
    if (!gradeKey) {
      badge.hidden = true;
      badge.removeAttribute('aria-label');
      badge.removeAttribute('title');
      return;
    }
    badge.querySelector('.selected-song-grade-icon').className =
      `grade-sprite grade-sprite--${gradeKey} selected-song-grade-icon`;
    badge.querySelector('.selected-song-grade-percent').textContent = percent;
    badge.setAttribute('aria-label', `Mejor nota: ${grade}, ${percent}`);
    badge.title = `Mejor nota en esta dificultad: ${grade} · ${percent}`;
    badge.hidden = false;
  }

  stopSongPreview() {
    finishSongDownloadProgress();
    this._previewGeneration += 1;
    if (this._previewBpmFrame != null) cancelAnimationFrame(this._previewBpmFrame);
    this._previewBpmFrame = null;
    this._previewBpmTiming = null;
    this._previewBpmFallback = null;
    this._previewBpmCurrent = null;
    this._previewBpmTarget = null;
    this._previewBpmTransition = null;
    const bpmIndicator = document.getElementById('selected-song-bpm');
    if (bpmIndicator) bpmIndicator.textContent = '—';
    const logo = document.getElementById('sm-brand-logo');
    if (logo) {
      logo.style.removeProperty('--sm-logo-beat-duration');
      delete logo.dataset.bpm;
    }
    const audio = document.getElementById('selected-song-audio');
    const player = document.getElementById('selected-song-player');
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.hidden = true;
    }
    if (player) player.hidden = true;
    const seek = document.getElementById('selected-song-seek');
    if (seek) {
      seek.value = '0';
      seek.style.setProperty('--range-progress', '0%');
    }
    const currentTime = document.getElementById('selected-song-current-time');
    if (currentTime) currentTime.textContent = '00:00';
    const playerDuration = document.getElementById('selected-song-player-duration');
    if (playerDuration) playerDuration.textContent = '--:--';
    const previewToggle = document.getElementById('selected-song-preview-toggle');
    if (previewToggle) {
      previewToggle.setAttribute('aria-label', 'Reproducir vista previa');
      previewToggle.setAttribute('aria-pressed', 'false');
    }
    const previewIcon = document.getElementById('selected-song-preview-icon');
    if (previewIcon) previewIcon.textContent = '▶';
    this._selectedSongPlayData = null;
    if (this._previewObjectUrl) URL.revokeObjectURL(this._previewObjectUrl);
    this._previewObjectUrl = null;
    this._previewSimfileId = null;
    this.setSelectedSongDuration(Number.NaN);
  }

  async previewSong(item, gameUrl) {
    this.stopSongPreview();
    this._pendingDifficultyDelta = 0;
    this._lastHorizontalKeyPress = null;
    const generation = this._previewGeneration;
    this._previewSimfileId = String(item.simfileId);
    this.shadowRoot.querySelectorAll('.simfile-card[data-simfile-id]').forEach((card) => {
      const isSelected = card.dataset.simfileId === this._previewSimfileId;
      card.classList.toggle('is-selected', isSelected);
      card.classList.remove('is-selecting');
      const button = card.querySelector('.content-item-body');
      if (isSelected) {
        button?.setAttribute('aria-current', 'true');
        void card.offsetWidth;
        card.classList.add('is-selecting');
      } else {
        button?.removeAttribute('aria-current');
      }
    });
    this._selectedDifficultyIndex = 0;
    this._selectedDifficultyChosen = false;
    const audio = document.getElementById('selected-song-audio');
    if (!audio) return;
    audio.hidden = true;
    const player = document.getElementById('selected-song-player');
    if (player) player.hidden = true;
    this.renderSelectedSongPanel(item, gameUrl);
    this.setPreviewStatus('Cargando datos de la canción…');
    const playButton = document.getElementById('selected-song-play');
    if (playButton) playButton.disabled = true;

    try {
      let cacheEntry = null;
      try {
        cacheEntry = await getCachedSongAudio(item.simfileId);
      } catch (error) {
        console.warn('Could not inspect the selected song cache:', error);
      }
      if (generation !== this._previewGeneration) return;
      const alreadyCached = Boolean(cacheEntry?.blob && cacheEntry?.simfileText);
      const cachedChartAvailable = alreadyCached;
      if (!cachedChartAvailable) showSongDownloadProgress({ stage: 'preparing' });

      let artwork = this.getSongArtwork(item.simfileId) || item.artwork || '';
      let backgroundUrl = this.getSongBackground(item.simfileId) || item.backgroundUrl || '';
      if (backgroundUrl) this.updateSongBackground(item.simfileId, backgroundUrl);
      const knownArtist = (value) => {
        const artistName = String(value || '').trim();
        return /^unknown artist$/i.test(artistName) ? '' : artistName;
      };
      let songTitle = item.name || '';
      let songArtist = knownArtist(item.artist);

      this.setPreviewStatus('Cargando datos del chart…');
      const simfile = cachedChartAvailable
        ? {
            simfileText: cacheEntry.simfileText,
            title: cacheEntry.title || item.name || '',
            artist: cacheEntry.artist || item.artist || '',
            audioBlob: cacheEntry.blob,
            audioType: cacheEntry.type || cacheEntry.blob.type || 'audio/mpeg',
            backgroundUrl: cacheEntry.backgroundUrl || backgroundUrl,
            artworkUrl: cacheEntry.artwork || artwork
          }
        : await fetchZeniusSimfile(item.simfileId);
      if (generation !== this._previewGeneration) return;
      if (cacheEntry?.blob && !simfile.audioBlob) {
        simfile.audioBlob = cacheEntry.blob;
        simfile.audioType = cacheEntry.type || cacheEntry.blob.type || 'audio/mpeg';
      }
      const parsedSong = parseZeniusSimfile(simfile, item.simfileId);
      const parsed = parsedSong.parsedData;
      songTitle = parsed.title || simfile.title || songTitle;
      songArtist = knownArtist(parsed.artist) || knownArtist(simfile.artist) || songArtist;
      artwork = simfile.artworkUrl || simfile.backgroundUrl || artwork;
      backgroundUrl = simfile.backgroundUrl || backgroundUrl;
      this.renderSelectedSongPanel(item, gameUrl, simfile, parsed);
      if (playButton) playButton.disabled = true;
      if (!simfile.audioBlob) showSongDownloadProgress({ stage: 'audio' });
      const { blob, type } = await downloadSongAudioBlob(
        item.simfileId,
        simfile,
        createDefaultSongProxyTransport(),
        showSongDownloadProgress
      );

      if (generation !== this._previewGeneration) return;
      this.updateSongArtwork(item.simfileId, artwork);
      this.updateSongBackground(item.simfileId, backgroundUrl);

      const simfileData = { ...simfile, audioBlob: blob, audioType: type };
      const songData = { ...parsedSong.songData, audioBlob: blob, audioType: type };
      this._selectedSongPlayData = {
        simfileId: String(item.simfileId),
        songKey: parsedSong.songKey,
        songData,
        parsedData: parsedSong.parsedData,
        simfileData
      };

      let cacheMessage = '';
      if (!alreadyCached) {
        showSongDownloadProgress({ stage: 'saving' });
        try {
          const result = await cacheSongAudio(item.simfileId, blob, {
            title: songTitle,
            artist: songArtist,
            artwork,
            backgroundUrl,
            simfileText: simfile.simfileText,
            type
          });
          if (result.cached) {
            this._cachedSongs = await listCachedSongs();
            this.updateCacheButton();
            if (!this.shadowRoot.getElementById('song-cache-panel')?.hidden) {
              await this.renderSongCache();
            }
          } else {
            cacheMessage =
              'La canción está lista, pero no se pudo guardar en la caché configurada.';
          }
        } catch (error) {
          console.warn('Could not cache the selected song:', error);
          cacheMessage = 'La canción está lista, pero no se pudo guardar en la caché.';
        }
      }

      this._previewObjectUrl = URL.createObjectURL(blob);
      audio.src = this._previewObjectUrl;
      audio.hidden = true;
      audio.load();
      if (player) player.hidden = false;
      if (playButton) playButton.disabled = false;
      this.setPreviewStatus(cacheMessage);
      finishSongDownloadProgress();
      try {
        await audio.play();
      } catch {
        this.setPreviewStatus('Pulsa reproducir en los controles de vista previa.');
      }
    } catch (error) {
      if (generation !== this._previewGeneration) return;
      finishSongDownloadProgress();
      if (playButton) playButton.disabled = !this._selectedGameUrl;
      console.error('Could not play song preview:', error);
      this.setPreviewStatus(`Vista previa no disponible: ${error.message || error}`);
    }
  }

  /**
   * Closed, this host is one tab stop and Enter opens the library.
   * A button role while the dialog is open would hide that dialog, because
   * a button's descendants are presentational.
   * @param {boolean} closed
   */
  setClosedStop(closed) {
    if (closed) {
      this.tabIndex = 0;
      this.setAttribute('role', 'button');
      this.setAttribute('aria-label', 'Songs');
      return;
    }
    this.tabIndex = -1;
    this.removeAttribute('role');
    this.removeAttribute('aria-label');
  }

  async showBrowser() {
    const inline = this.hasAttribute('inline');
    const rememberedCategoryId = String(this.lastBrowsedCategoryId || '').trim();
    const rememberedCategoryPath = rememberedCategoryId ? `categoryid=${rememberedCategoryId}` : '';
    if (inline) {
      this.hidden = false;
      this.setAttribute('aria-label', 'Song selector');
      document.body.classList.add('song-selector-open');
    }
    this._previouslyFocused = /** @type {HTMLElement|null} */ (document.activeElement);
    this.setClosedStop(false);
    if (inline) {
      this.tabIndex = -1;
      this.removeAttribute('role');
      this.setAttribute('aria-label', 'Song selector');
    }
    this.classList.add('modal-open');
    const modal = this.shadowRoot.getElementById('zenius-browser-modal');
    // Establish the default tab before the modal becomes clickable. Doing this
    // after the first paint lets a fast Collections click get overwritten by
    // this opening routine when its await resumes.
    if (rememberedCategoryPath) {
      if (this._localFilterDebounceTimer) {
        clearTimeout(this._localFilterDebounceTimer);
        this._localFilterDebounceTimer = null;
      }
      if (this._searchDebounceTimer) {
        clearTimeout(this._searchDebounceTimer);
        this._searchDebounceTimer = null;
      }
      this._searchAbortController?.abort();
      this._searchAbortController = null;
      this._searchReqId += 1;
      this._contentRequestId += 1;
      this._gridRenderGeneration += 1;
      this._favoritesViewActive = false;
      this.currentPath = rememberedCategoryPath;
      this.currentCategoryName = this.lastBrowsedCategoryName || 'Category';
      this._lastListPath = '';
      this._lastSimfileListForSort = [];
      this.shadowRoot.getElementById('content-grid').replaceChildren();
      this.shadowRoot.getElementById('search-status').textContent = '';
      this.setSearchMode('local');
    } else if (this._searchMode === 'favorites' && getFavorites().length > 0) {
      this.displayFavoritesList();
    } else {
      this.setSearchMode('zenius');
    }
    if (inline) {
      modal.setAttribute('role', 'region');
      modal.removeAttribute('aria-modal');
    } else {
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      document.addEventListener('focusin', this._onDocFocusBound, true);
    }
    modal.classList.add('show');
    updateZeniusBrowserLayout(this);

    // Let the modal shell paint before rebuilding a potentially large cached
    // song grid. yieldToMain resumes before that paint, so the grid build
    // was still part of the click. Field INP for this page is about 1.8s.
    if (typeof window.afterNextPaint === 'function') await window.afterNextPaint();
    else await new Promise((resolve) => setTimeout(resolve, 0));
    if (!modal.classList.contains('show')) return;

    if (this._searchMode === 'zenius') this.renderHomeExtras();

    // Return to the collection that contained the last played song. The
    // collection view replaces Search results instead of sharing its grid.
    if (rememberedCategoryPath && this.currentPath === rememberedCategoryPath) {
      void this.navigateToPath(rememberedCategoryPath, true);
    }
    if (
      this._searchMode === 'zenius' &&
      this._lastSpotlightSourceLinks &&
      this._lastSpotlightSourceLinks.length > 0
    ) {
      void this.startSimfileSpotlight(this._lastSpotlightSourceLinks);
    }
    if (inline && this._selectedSongItem && this._selectedGameUrl && !this._previewSimfileId) {
      void this.previewSong(this._selectedSongItem, this._selectedGameUrl);
    }

    if (!inline) requestAnimationFrame(() => this.keepFocusInModal());
  }

  /**
   * Hiding the Songs button drops focus back on the page. Put it on the
   * title field unless the user is already inside the dialog.
   */
  keepFocusInModal() {
    if (this._focusingModal || !this.classList.contains('modal-open')) return;
    const modal = this.shadowRoot.getElementById('zenius-browser-modal');
    const active = this.shadowRoot.activeElement;
    if (active && modal.contains(active)) return;
    this._focusingModal = true;
    this.moveFocusIntoModal();
    this._focusingModal = false;
  }

  hideBrowser() {
    if (!this.hasAttribute('inline')) {
      document.removeEventListener('focusin', this._onDocFocusBound, true);
    }
    if (this._spotlightAbort) {
      this._spotlightAbort.abort();
      this._spotlightAbort = null;
    }
    if (this._searchAbortController) {
      this._searchAbortController.abort();
      this._searchAbortController = null;
    }
    this.stopSongPreview();
    this.shadowRoot.getElementById('song-cache-panel').hidden = true;
    this.classList.remove('modal-open');
    if (this.hasAttribute('inline')) {
      this.hidden = true;
      this.tabIndex = -1;
      this.removeAttribute('role');
      document.body.classList.remove('song-selector-open');
    } else {
      this.setClosedStop(true);
    }
    this.shadowRoot.getElementById('zenius-browser-modal').classList.remove('show');
    this.hideLoading();
    if (
      !this.hasAttribute('inline') &&
      this._previouslyFocused &&
      typeof this._previouslyFocused.focus === 'function'
    ) {
      this._previouslyFocused.focus();
    }
    this._previouslyFocused = null;
  }

  async loadInitialContent() {
    // Load the remote home list only when there are no local favorites to show.
    await this.navigateToPath('', false);
  }

  async navigateToPath(path, switchToCategory = true) {
    this._favoritesViewActive = false;
    this.currentPath = path;
    // When navigating to categories/home, ensure Category tab is active to show breadcrumbs
    if (switchToCategory) {
      this.setSearchMode('local');
    }
    this.updateBreadcrumbs();
    this.updateStats();
    await this.loadContent(path);
  }

  updateBreadcrumbs() {
    const breadcrumbEl = this.shadowRoot.getElementById('breadcrumb');
    const isRoot = this.currentPath === '';
    breadcrumbEl.hidden = isRoot;

    if (isRoot) {
      breadcrumbEl.replaceChildren();
      return;
    }

    let html = '<button type="button" class="breadcrumb-item" data-path="">🏠 Home</button>';

    if (this.currentPath.startsWith('categoryid=')) {
      html += `<span class="breadcrumb-separator">/</span><button type="button" class="breadcrumb-item" data-path="${
        this.currentPath
      }">${this.currentCategoryName || 'Category'}</button>`;
    }

    breadcrumbEl.innerHTML = html;
  }

  updateStats() {
    const itemCountEl = this.shadowRoot.getElementById('item-count');
    const currentPathEl = this.shadowRoot.getElementById('current-path');

    const currentContent = this.cache.get(this.getCurrentUrl());
    const count = currentContent ? currentContent.items.length : 0;

    itemCountEl.textContent = `${count} items`;

    // Show link to Zenius page when viewing a category
    if (this.currentPath.startsWith('categoryid=')) {
      const zeniusUrl = this.getCurrentUrl();
      const linkText = this.currentCategoryName || 'View on Zenius';
      // Create link element safely to avoid XSS from scraped category names
      const link = document.createElement('a');
      link.href = zeniusUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'zenius-link';
      link.title = 'Open on Zenius-I-Vanisher';
      link.textContent = `🔗 ${linkText}`;
      currentPathEl.innerHTML = '';
      currentPathEl.appendChild(link);
    } else {
      currentPathEl.textContent = this.currentPath || 'Home';
    }
  }

  getCurrentUrl() {
    if (this.currentPath === '') {
      return 'https://zenius-i-vanisher.com/v5.2/simfiles.php?category=simfiles';
    } else if (this.currentPath.startsWith('categoryid=')) {
      const categoryId = this.currentPath.replace('categoryid=', '');
      return `https://zenius-i-vanisher.com/v5.2/viewsimfilecategory.php?categoryid=${categoryId}`;
    } else {
      return `https://zenius-i-vanisher.com/v5.2/simfiles.php?category=${encodeURIComponent(
        this.currentPath
      )}`;
    }
  }

  async loadContent(path) {
    const requestId = ++this._contentRequestId;
    this.showLoading('Loading content...');
    // A cached category returns on a microtask, and building every card then
    // runs before the next paint. Wait for the loading state to paint first.
    if (typeof window.afterNextPaint === 'function') await window.afterNextPaint();
    else await new Promise((resolve) => setTimeout(resolve, 0));

    try {
      let url;
      if (path === '') {
        url = 'https://zenius-i-vanisher.com/v5.2/simfiles.php?category=simfiles';
      } else if (path.startsWith('categoryid=')) {
        const categoryId = path.replace('categoryid=', '');
        url = `https://zenius-i-vanisher.com/v5.2/viewsimfilecategory.php?categoryid=${categoryId}`;
      } else {
        url = `https://zenius-i-vanisher.com/v5.2/simfiles.php?category=${encodeURIComponent(
          path
        )}`;
      }

      const content = await this.fetchZeniusContent(url, path);
      if (requestId !== this._contentRequestId || this.currentPath !== path) return;
      this.displayContent(content, path);
    } catch (error) {
      if (requestId !== this._contentRequestId || this.currentPath !== path) return;
      console.error('Error loading content:', error);
      this.showError(`Could not load the song list: ${formatLoadError(error)}`, () => {
        this.loadContent(path);
      });
    } finally {
      if (requestId === this._contentRequestId) this.hideLoading();
    }
  }

  resetCollectionBannerObserver() {
    this._collectionBannerObserver?.disconnect();
    this._collectionBannerObserver = null;
  }

  observeCollectionCard(card, item) {
    const categoryId = String(item?.categoryId || '').trim();
    if (!categoryId || !card.querySelector('.collection-banner img')) return;

    card.dataset.categoryId = categoryId;
    if (this._collectionBannerCache.has(categoryId)) {
      this.applyCollectionBanner(card, this._collectionBannerCache.get(categoryId));
      return;
    }

    if (typeof IntersectionObserver !== 'function') {
      this.queueCollectionBanner(card, categoryId);
      return;
    }

    if (!this._collectionBannerObserver) {
      const scrollPane = this.shadowRoot.getElementById('zenius-main-scroll');
      const root =
        scrollPane && scrollPane.scrollHeight > scrollPane.clientHeight ? scrollPane : null;
      this._collectionBannerObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            this._collectionBannerObserver?.unobserve(entry.target);
            this.queueCollectionBanner(entry.target, entry.target.dataset.categoryId);
          }
        },
        { root, rootMargin: '320px 0px' }
      );
    }
    this._collectionBannerObserver.observe(card);
  }

  applyCollectionBanner(card, bannerUrl) {
    if (!bannerUrl) return;
    const image = card.querySelector('.collection-banner img');
    const placeholder = card.querySelector('.collection-banner-placeholder');
    if (!image) return;

    image.onerror = () => {
      image.hidden = true;
      if (placeholder) placeholder.hidden = false;
    };
    image.onload = () => {
      image.classList.add('is-loaded');
      if (placeholder) placeholder.hidden = true;
    };
    image.src = bannerUrl;
  }

  queueCollectionBanner(card, categoryId) {
    const id = String(categoryId || '').trim();
    if (!id) return;
    if (this._collectionBannerCache.has(id)) {
      this.applyCollectionBanner(card, this._collectionBannerCache.get(id));
      return;
    }

    let waiters = this._collectionBannerWaiters.get(id);
    if (!waiters) {
      waiters = new Set();
      this._collectionBannerWaiters.set(id, waiters);
    }
    waiters.add(card);
    if (!this._collectionBannerQueued.has(id) && !this._collectionBannerInFlight.has(id)) {
      this._collectionBannerQueue.push(id);
      this._collectionBannerQueued.add(id);
    }
    this.drainCollectionBannerQueue();
  }

  drainCollectionBannerQueue() {
    while (this._collectionBannerInFlight.size < 3 && this._collectionBannerQueue.length > 0) {
      const id = this._collectionBannerQueue.shift();
      this._collectionBannerQueued.delete(id);
      const waiters = this._collectionBannerWaiters.get(id);
      if (!waiters || !Array.from(waiters).some((card) => card.isConnected)) {
        this._collectionBannerWaiters.delete(id);
        continue;
      }

      this._collectionBannerInFlight.add(id);
      void this.fetchCollectionPageHtml(id)
        .then((html) => {
          const bannerUrl = parseZeniusCollectionBanner(html);
          this._collectionBannerCache.set(id, bannerUrl);
          for (const waitingCard of this._collectionBannerWaiters.get(id) || []) {
            if (waitingCard.isConnected) this.applyCollectionBanner(waitingCard, bannerUrl);
          }
        })
        .catch((error) => {
          console.debug(`Collection banner lookup failed for ${id}:`, error);
        })
        .finally(() => {
          this._collectionBannerInFlight.delete(id);
          this._collectionBannerWaiters.delete(id);
          this.drainCollectionBannerQueue();
        });
    }
  }

  async fetchCollectionPageHtml(categoryId) {
    const id = String(categoryId);
    const pending = this._collectionPageRequests.get(id);
    if (pending) return pending;

    const url = `https://zenius-i-vanisher.com/v5.2/viewsimfilecategory.php?categoryid=${encodeURIComponent(
      id
    )}`;
    const request = window.proxyService.fetchWithProxy(url, { skipDirect: true });
    this._collectionPageRequests.set(id, request);
    try {
      return await request;
    } finally {
      if (this._collectionPageRequests.get(id) === request) {
        this._collectionPageRequests.delete(id);
      }
    }
  }

  async fetchZeniusContent(url, path = this.currentPath) {
    if (this.cache.has(url)) {
      return this.cache.get(url);
    }

    try {
      // Use the global proxy service
      const categoryMatch = String(path).match(/^categoryid=(.+)$/);
      const html = categoryMatch
        ? await this.fetchCollectionPageHtml(categoryMatch[1])
        : await window.proxyService.fetchWithProxy(url, { skipDirect: true });
      const gap = () =>
        typeof window.afterNextPaint === 'function'
          ? window.afterNextPaint()
          : new Promise((resolve) => setTimeout(resolve, 0));
      await gap();
      let content;
      if (path === '') {
        content = parseZeniusHtmlContent(html, path);
      } else {
        let bannerUrl = null;
        if (categoryMatch) {
          bannerUrl = parseZeniusCollectionBanner(html);
          this._collectionBannerCache.set(categoryMatch[1], bannerUrl);
        }
        const items = await simfileItemsFromHtml(html, 0, gap);
        content = {
          type: items.length ? 'simfiles' : 'unknown',
          items,
          bannerUrl
        };
      }
      this.cache.set(url, content);
      return content;
    } catch (error) {
      console.error('Error fetching Zenius content:', error);
      throw error;
    }
  }

  handleSearch(query) {
    if (!query.trim()) {
      this.loadContent(this.currentPath);
      return;
    }

    // When in category or Zenius simfiles menu list, only search within the current list
    const inCategoryView = this.currentPath.startsWith('categoryid=');
    const currentUrl = this.getCurrentUrl();

    const searchResults = [];

    if (inCategoryView) {
      // Only search within current category
      const currentContent = this.cache.get(currentUrl);
      const items = currentContent?.items || [];
      items.forEach((item) => {
        const matchesSearch = matchesSearchText(item.name, query);
        if (item.type === 'simfile' && matchesSearch) {
          searchResults.push({ ...item, sourceUrl: currentUrl });
        }
      });
    } else {
      // Search all cached content
      this.cache.forEach((content, url) => {
        const items = content?.items || [];
        items.forEach((item) => {
          if (matchesSearchText(item.name, query)) {
            searchResults.push({ ...item, sourceUrl: url });
          }
        });
      });
    }

    this.displaySearchResults(searchResults, this.currentPath);
    this.announceResultCount(searchResults.length);
  }

  /** @param {number} count */
  announceResultCount(count) {
    const status = this.shadowRoot.getElementById('search-status');
    if (status) status.textContent = count === 1 ? '1 result' : `${count} results`;
  }

  /**
   * @param {boolean} visible
   */
  setZeniusSpotlightUiVisible(visible) {
    const el = this.shadowRoot.getElementById('zenius-spotlight');
    if (el) {
      const shouldShow = visible && this._searchMode === 'zenius';
      el.hidden = !shouldShow;
      if (shouldShow) {
        el.style.removeProperty('display');
      } else {
        el.style.setProperty('display', 'none', 'important');
      }
    }
  }

  setSearchMode(mode) {
    const localTab = this.shadowRoot.getElementById('local-search-tab');
    const zeniusTab = this.shadowRoot.getElementById('zenius-search-tab');
    const favoritesTab = this.shadowRoot.getElementById('favorites-tab');
    const localFields = this.shadowRoot.getElementById('local-search-fields');
    const localQueryFields = this.shadowRoot.getElementById('local-search-query-fields');
    const zeniusFields = this.shadowRoot.getElementById('zenius-search-fields');

    const selectedMode = ['local', 'favorites'].includes(mode) ? mode : 'zenius';
    this._searchMode = selectedMode;

    if (this._searchMode !== 'zenius') {
      // Featured Zenius lists belong to Search, not to the collection tree.
      // Cancel in-flight requests too, so they cannot repopulate the panel
      // after the user has switched to Collections.
      this._spotlightAbort?.abort();
      this._spotlightAbort = null;
      this.setZeniusSpotlightUiVisible(false);
    }

    zeniusTab.classList.toggle('active', selectedMode === 'zenius');
    localTab.classList.toggle('active', selectedMode === 'local');
    favoritesTab.classList.toggle('active', selectedMode === 'favorites');
    localFields.classList.toggle('hidden', selectedMode !== 'local');
    localQueryFields.classList.toggle('hidden', selectedMode !== 'local');
    zeniusFields.classList.toggle('hidden', selectedMode !== 'zenius');

    if (selectedMode === 'local' && this._favoritesViewActive) {
      this._favoritesViewActive = false;
      void this.loadContent(this.currentPath);
    } else if (
      this.currentPath === '' &&
      !this._favoritesViewActive &&
      this._lastListPath !== 'search'
    ) {
      const content = this.cache.get(this.getCurrentUrl());
      if (content) {
        this.displayContent(content, this.currentPath);
      }
    }

    updateZeniusBrowserLayout(this);
  }

  resetZeniusSearch() {
    this._searchAbortController?.abort();
    this._searchAbortController = null;
    this._searchReqId += 1;
    this._contentRequestId += 1;
    this._favoritesViewActive = false;
    this.currentPath = '';
    this._lastListPath = '';
    this._lastSimfileListForSort = [];
    this._gridRenderGeneration += 1;
    this.shadowRoot.getElementById('content-grid').replaceChildren();
    this.shadowRoot.getElementById('search-status').textContent = '';
    this.hideLoading();
    this.setZeniusSpotlightUiVisible(true);
    this.updateBreadcrumbs();
    this.updateStats();
    updateZeniusBrowserLayout(this);
  }

  async runZeniusSearch() {
    const searchQuery = this.shadowRoot.getElementById('zenius-search-query').value.trim();

    if (!searchQuery) {
      this.resetZeniusSearch();
      return;
    }

    if (this._searchAbortController) {
      this._searchAbortController.abort();
    }
    this._searchAbortController = new AbortController();
    const { signal } = this._searchAbortController;

    this._searchReqId += 1;
    this._contentRequestId += 1;
    const reqId = this._searchReqId;
    this._favoritesViewActive = false;
    this.setZeniusSpotlightUiVisible(false);
    this.showLoading('Searching…');

    try {
      const searchBy = ['songtitle', 'songartist'];
      const matches = await Promise.allSettled(
        searchBy.map(async (field) => {
          const params = new URLSearchParams();
          params.set('songtitle', field === 'songtitle' ? searchQuery : '');
          params.set('songartist', field === 'songartist' ? searchQuery : '');
          const url = `https://zenius-i-vanisher.com/v5.2/simfiles_search_ajax.php?${params.toString()}`;
          const html = await window.proxyService.fetchWithProxy(url, { skipDirect: true, signal });
          return parseZeniusSearchResults(html);
        })
      );

      if (reqId !== this._searchReqId) {
        return;
      }

      const successfulMatches = matches.filter((result) => result.status === 'fulfilled');
      if (successfulMatches.length === 0) {
        throw (
          matches.find((result) => result.status === 'rejected')?.reason ||
          new Error('Search failed.')
        );
      }
      const uniqueResults = new Map();
      for (const { value } of successfulMatches) {
        for (const result of value) {
          const key = String(
            result.simfileId ?? result.url ?? `${result.name || ''}|${result.artist || ''}`
          ).toLowerCase();
          if (!uniqueResults.has(key)) uniqueResults.set(key, result);
        }
      }
      const results = [...uniqueResults.values()];

      if (results.length === 0) {
        this.showSearchEmpty(
          `No results for “${searchQuery}”. Try another spelling or browse Collections.`
        );
        this.shadowRoot.getElementById('item-count').textContent = '0 results';
        this.announceResultCount(0);
        this.shadowRoot.getElementById('current-path').textContent = 'Search (no matches)';
      } else {
        this.displaySearchResults(results);
        this.shadowRoot.getElementById('item-count').textContent = `${results.length} results`;
        this.announceResultCount(results.length);
        this.shadowRoot.getElementById('current-path').textContent = `Search: “${searchQuery}”`;
      }
    } catch (error) {
      if (error && error.name === 'AbortError') {
        return;
      }
      console.error('Zenius search failed:', error);
      this.setZeniusSpotlightUiVisible(false);
      this.showError(`Search failed: ${formatLoadError(error)}. Try again shortly.`, () => {
        this.runZeniusSearch();
      });
    } finally {
      if (reqId === this._searchReqId) {
        this.hideLoading();
      }
    }
  }

  initGridRovingTabIndex() {
    const grid = this.shadowRoot.getElementById('content-grid');
    const items = /** @type {HTMLElement[]} */ (Array.from(grid.querySelectorAll('.content-item')));
    let firstFolder = true;
    items.forEach((el) => {
      // A song card's link, star, and Zenius link are the stops. A folder
      // is one stop, moved with the arrows below.
      if (el.classList.contains('is-unplayable') || el.querySelector('.content-item-body')) {
        el.removeAttribute('tabindex');
        return;
      }
      el.setAttribute('tabindex', firstFolder ? '0' : '-1');
      firstFolder = false;
    });
  }

  /**
   * @param {KeyboardEvent} e
   */
  handleGridKeydown(e) {
    const target = e.target;
    if (!(target instanceof HTMLElement) || e.altKey || e.ctrlKey || e.metaKey) {
      return;
    }
    const currentCard = target.closest('.content-item');
    if (!currentCard) return;
    const navKeys = [
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Enter',
      ' '
    ];
    if (!navKeys.includes(e.key)) {
      return;
    }
    const grid = this.shadowRoot.getElementById('content-grid');
    const items = /** @type {HTMLElement[]} */ (
      Array.from(grid.querySelectorAll('.content-item')).filter(
        (el) => !el.classList.contains('is-unplayable')
      )
    );
    if (items.length === 0) {
      return;
    }
    const i = items.indexOf(currentCard);
    if (i < 0) {
      return;
    }
    let horizontalPress = null;
    const isHorizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    if (isHorizontal && currentCard.querySelector('.content-item-body:not(:disabled)')) {
      const now = performance.now();
      const previous = this._lastHorizontalKeyPress;
      const isDoublePress =
        !e.repeat &&
        previous?.key === e.key &&
        now - previous.at <= 350 &&
        Boolean(this._selectedGameUrl);
      if (isDoublePress) {
        this._lastHorizontalKeyPress = null;
        e.preventDefault();
        e.stopPropagation();
        this.changeSelectedDifficulty(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (!e.repeat) {
        horizontalPress = { key: e.key, at: now };
        this._lastHorizontalKeyPress = horizontalPress;
      }
    } else {
      this._lastHorizontalKeyPress = null;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      const songButton = currentCard.querySelector('.content-item-body:not(:disabled)');
      const isFavoriteAction = Boolean(target.closest('.fav-btn'));
      if (songButton && !isFavoriteAction) {
        e.preventDefault();
        e.stopPropagation();
        const playButton = document.getElementById('selected-song-play');
        if (playButton && !playButton.disabled) playButton.click();
        return;
      }
      // Collection cards are focusable divs and need explicit activation.
      if (target === currentCard && !currentCard.querySelector('.content-item-body')) {
        e.preventDefault();
        e.stopPropagation();
        currentCard.click();
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    let next = i;
    if (e.key === 'Home') {
      next = 0;
    } else if (e.key === 'End') {
      next = items.length - 1;
    } else {
      const arrowTarget = this.findGridArrowTarget(currentCard, items, e.key);
      if (arrowTarget === null) return;
      next = arrowTarget;
    }
    const nextCard = items[next];
    const focusTarget = nextCard.querySelector('.content-item-body:not(:disabled)') || nextCard;
    if (focusTarget === nextCard) {
      items
        .filter((card) => !card.querySelector('.content-item-body:not(:disabled)'))
        .forEach((card) => card.setAttribute('tabindex', card === nextCard ? '0' : '-1'));
    }
    focusTarget.focus();
    if (nextCard !== currentCard) {
      const songButton = nextCard.querySelector('.content-item-body:not(:disabled)');
      songButton?.click();
      if (horizontalPress) this._lastHorizontalKeyPress = horizontalPress;
    }
  }

  changeSelectedDifficulty(direction) {
    if (!this._selectedSongItem || !this._selectedGameUrl) return;
    const chartList = document.getElementById('selected-song-difficulties');
    const chips = chartList?.querySelectorAll('.song-difficulty-chip');
    if (!chips?.length) {
      this._pendingDifficultyDelta += direction;
      return;
    }
    const nextIndex = Math.max(
      0,
      Math.min(chips.length - 1, this._selectedDifficultyIndex + direction)
    );
    if (nextIndex !== this._selectedDifficultyIndex) chips[nextIndex].click();
  }

  /**
   * Find the nearest card in the requested visual direction.
   * @param {HTMLElement} current
   * @param {HTMLElement[]} items
   * @param {string} key
   * @returns {number|null}
   */
  findGridArrowTarget(current, items, key) {
    const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
    const sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
    const currentRect = current.getBoundingClientRect();
    const currentX = currentRect.left + currentRect.width / 2;
    const currentY = currentRect.top + currentRect.height / 2;
    let bestIndex = null;
    let bestScore = Number.POSITIVE_INFINITY;

    items.forEach((candidate, index) => {
      if (candidate === current) return;
      const rect = candidate.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const primaryDistance = horizontal
        ? (centerX - currentX) * sign
        : (centerY - currentY) * sign;
      if (primaryDistance <= 0) return;

      const crossDistance = Math.abs(horizontal ? centerY - currentY : centerX - currentX);
      const score = primaryDistance + crossDistance * 2.5;
      if (score < bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    return bestIndex;
  }

  /**
   * @param {KeyboardEvent} e
   */
  handleModalKeydown(e) {
    const modal = this.shadowRoot.getElementById('zenius-browser-modal');
    if (this.hasAttribute('inline') || !modal.classList.contains('show')) {
      return;
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      this.hideBrowser();
      return;
    }
    if (e.key !== 'Tab') {
      return;
    }
    const focusables = this.getModalFocusableElements();
    if (focusables.length === 0) {
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = this.shadowRoot.activeElement;
    if (e.shiftKey) {
      if (active === first) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  getModalFocusableElements() {
    const modal = this.shadowRoot.getElementById('zenius-browser-modal');
    const sel =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(modal.querySelectorAll(sel)).filter(
      (el) =>
        el instanceof HTMLElement &&
        el.offsetWidth > 0 &&
        el.offsetHeight > 0 &&
        getComputedStyle(el).visibility !== 'hidden'
    );
  }

  moveFocusIntoModal() {
    const searchInput = this.shadowRoot.getElementById('zenius-search-query');
    if (searchInput) {
      searchInput.focus({ focusVisible: true });
      return;
    }
    const close = this.shadowRoot.getElementById('close-zenius-browser');
    if (close) close.focus();
  }

  render() {
    this.shadowRoot.innerHTML = ZENIUS_BROWSER_SHADOW_HTML;
  }

  async startSimfileSpotlight(sourceLinks) {
    await runZeniusSpotlight(this, sourceLinks);
  }

  displayContent(content, path) {
    displayZeniusGridContent(this, content, path);
    void this.loadSongArtworks(content?.items || []);
  }

  createContentItem(item, currentPath) {
    return createZeniusContentCard(this, item, currentPath);
  }

  displaySearchResults(results, itemPath = '') {
    displayZeniusSearchResultsGrid(this, results, itemPath);
    void this.loadSongArtworks(results);
  }

  showLoading(text) {
    showZeniusLoadingOverlay(this, text);
  }

  hideLoading() {
    hideZeniusLoadingOverlay(this);
  }

  showError(message, retryCallback = null) {
    showZeniusGridError(this, message, retryCallback);
  }

  showSearchEmpty(message) {
    showZeniusSearchEmptyState(this, message);
  }

  displayFavoritesList() {
    displayZeniusFavoritesGrid(this);
    void this.enrichFavoriteDifficulties();
  }

  enrichFavoriteDifficulties() {
    if (this._favoriteDifficultyEnrichment) return this._favoriteDifficultyEnrichment;
    const favorites = getFavorites().filter((favorite) => {
      const id = String(favorite.simfileId);
      if (favorite.difficulties?.length || this._favoriteDifficultyAttempts.has(id)) return false;
      this._favoriteDifficultyAttempts.add(id);
      return true;
    });
    if (!favorites.length) return Promise.resolve();

    const task = (async () => {
      let updated = false;
      for (const favorite of favorites) {
        if (!isFavoriteSimfileId(favorite.simfileId)) continue;
        try {
          const id = String(favorite.simfileId).replace(/[^\d]/g, '');
          const pageUrl = `https://zenius-i-vanisher.com/v5.2/viewsimfile.php?simfileid=${encodeURIComponent(id)}`;
          const pageHtml = await window.proxyService.fetchWithProxy(pageUrl, { skipDirect: true });
          const page = inspectZeniusPage(pageHtml, id);
          if (!page.simfileUrl) continue;
          const simfileText = await window.proxyService.fetchWithProxy(page.simfileUrl, {
            skipDirect: true
          });
          const parsed = parseZeniusSimfile(
            { simfileText, title: favorite.title, artist: '', audioUrl: '' },
            id
          ).parsedData;
          const difficulties = parsed.charts.map((chart) => ({
            rating: Number.parseInt(String(chart.rating ?? ''), 10),
            name: chart.difficulty || 'Unknown'
          }));
          if (!updateFavoriteDifficulties(favorite.simfileId, difficulties)) continue;
          const cachedMeta = this.constructor.getSimfileMetadata(String(favorite.simfileId));
          this.constructor.updateSimfileMetadata(String(favorite.simfileId), {
            hasVideo: Boolean(cachedMeta?.hasVideo || page.aviUrl),
            difficulties
          });
          updated = true;
        } catch (error) {
          console.warn(`Could not load difficulties for favorite ${favorite.simfileId}:`, error);
        }
      }
      if (updated && this._favoritesViewActive) displayZeniusFavoritesGrid(this);
    })().finally(() => {
      this._favoriteDifficultyEnrichment = null;
    });
    this._favoriteDifficultyEnrichment = task;
    return task;
  }

  async loadSongArtworks(items) {
    this._imageLookupController?.abort();
    const controller = new AbortController();
    this._imageLookupController = controller;
    const generation = ++this._imageLookupGeneration;
    const songs = [
      ...new Map(
        (Array.isArray(items) ? items : [])
          .filter((item) => item?.type === 'simfile' && item.simfileId)
          .map((item) => [String(item.simfileId), item])
      ).values()
    ].filter(
      (item) =>
        !this.getSongBackground(item.simfileId) &&
        !this._imageUrlResolved.has(String(item.simfileId))
    );
    if (!songs.length) return;

    const queue = [...songs];
    const worker = async () => {
      while (!controller.signal.aborted && generation === this._imageLookupGeneration) {
        const item = queue.shift();
        if (!item) return;
        const id = String(item.simfileId);
        try {
          const { artworkUrl, backgroundUrl } = await fetchZeniusImageUrls(
            id,
            undefined,
            controller.signal
          );
          if (controller.signal.aborted || generation !== this._imageLookupGeneration) return;
          if (artworkUrl) this.updateSongArtwork(id, artworkUrl);
          if (backgroundUrl) this.updateSongBackground(id, backgroundUrl);
          this._imageUrlResolved.add(id);
        } catch (error) {
          if (!controller.signal.aborted) {
            console.debug(`Song image lookup failed for ${id}:`, error);
          }
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, () => worker()));
  }

  renderHomeExtras() {
    renderZeniusHomeExtras(this);
  }

  updateSavedButtonLabel() {
    updateZeniusSavedButtonLabel(this);
  }
}

// Register the web component
customElements.define('zenius-browser', ZeniusBrowserElement);

// Create proxy for singleton access
export const ZeniusBrowser = createComponentProxy(ZeniusBrowserElement);

export default ZeniusBrowser;
