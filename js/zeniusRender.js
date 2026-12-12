import {
  getFavorites,
  isFavoriteSimfileId,
  toggleFavorite,
  isFavoriteCollection,
  toggleFavoriteCollection,
  blockReasonForSong
} from './zeniusLibraryStorage.js?v=search-favorites-difficulties-20261128-1';
import { fetchTopSimfilesFromListUrl } from './zeniusFetch.js?v=search-favorites-difficulties-20261128-1';
import { SPOTLIGHT_TOP_N } from './zeniusParsers.js?v=search-favorites-difficulties-20261128-1';
import { difficultyLabel as localizeDifficultyLabel, difficultyPaletteKey } from './difficultyLabels.js';

const CARD_BATCH = 16;

const songTitleResizeObserver = typeof ResizeObserver === 'undefined'
  ? null
  : new ResizeObserver((entries) => {
      for (const { target } of entries) {
        const title = target.matches?.('.song-card-title')
          ? target
          : target.closest?.('.song-card-title');
        const text = title?.querySelector('.song-card-title-text');
        if (!title || !text) continue;

        const overflow = Math.ceil(text.getBoundingClientRect().width - title.clientWidth);
        title.classList.toggle('is-overflowing', overflow > 1);
        if (overflow > 1) {
          title.style.setProperty('--song-title-shift', `${-overflow}px`);
        } else {
          title.style.removeProperty('--song-title-shift');
        }
      }
    });

function releaseSongTitleObservers(root) {
  if (!songTitleResizeObserver || !root) return;
  root.querySelectorAll('.song-card-title').forEach((title) => {
    songTitleResizeObserver.unobserve(title);
    const text = title.querySelector('.song-card-title-text');
    if (text) songTitleResizeObserver.unobserve(text);
  });
}

function prioritizeFavoriteCollections(items) {
  const favorites = [];
  const remaining = [];
  for (const item of items) {
    if (item.type === 'directory' && isFavoriteCollection(item.categoryId)) {
      favorites.push(item);
    } else {
      remaining.push(item);
    }
  }
  return [...favorites, ...remaining];
}

function sortItemsByName(items) {
  return items
    .map((item) => ({ ...item }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

// The first batch stays in the current turn. The rest wait for a paint so a
// tap during a long category is not stuck behind every card.
function appendCardsInTurns(browser, gridEl, items, path, done) {
  const generation = browser._gridRenderGeneration;
  let index = 0;
  function step() {
    if (generation !== browser._gridRenderGeneration) return;
    const end = Math.min(items.length, index + CARD_BATCH);
    for (; index < end; index++) {
      const item = items[index];
      const card = createZeniusContentCard(browser, item, path);
      gridEl.appendChild(card);
      if (item.type === 'directory') browser.observeCollectionCard?.(card, item);
    }
    if (index < items.length) {
      const again = () => step();
      if (typeof window.afterNextPaint === 'function') void window.afterNextPaint().then(again);
      else setTimeout(again, 0);
      return;
    }
    if (done) done();
  }
  step();
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resetZeniusMainScroll(browser) {
  const pane = browser.shadowRoot.getElementById('zenius-main-scroll');
  if (pane) {
    pane.scrollTop = 0;
  }
}

export function isZeniusSearchHome(browser) {
  return (
    browser._searchMode === 'zenius' &&
    browser.currentPath === '' &&
    !browser._favoritesViewActive &&
    browser._lastListPath !== 'search'
  );
}

export function updateZeniusBrowserLayout(browser) {
  const body = browser.shadowRoot.querySelector('.modal-body');
  const stats = browser.shadowRoot.getElementById('stats');
  const helperPanel = browser.shadowRoot.getElementById('zenius-helper-panel');
  const isHome = isZeniusSearchHome(browser);
  const isCollectionView = browser._searchMode === 'local';
  const isFavoritesView = browser._favoritesViewActive;

  if (helperPanel) {
    helperPanel.hidden = isCollectionView || isFavoritesView;
    if (isCollectionView || isFavoritesView) {
      helperPanel.style.setProperty('display', 'none', 'important');
    } else {
      helperPanel.style.removeProperty('display');
    }
  }
  if (body) {
    body.classList.toggle('is-search-home', isHome);
    body.classList.toggle('is-collection-view', isCollectionView);
    body.classList.toggle('is-favorites-view', isFavoritesView);
  }
  if (isCollectionView) {
    browser.setZeniusSpotlightUiVisible(false);
    const sections = browser.shadowRoot.getElementById('zenius-spotlight-sections');
    releaseSongTitleObservers(sections);
    sections?.replaceChildren();
  }
  if (stats) {
    stats.classList.toggle('hidden', isHome);
  }
}

export const ZENIUS_BROWSER_SHADOW_HTML = `      <style>
        /* Critical FOUC guard — must keep the modal OUT OF FLOW before
           adoptSharedStyles() finishes. opacity/visibility alone still
           size the host (~460px) and crush #sm-micro (lab CLS ~0.57). */
        :host { display: inline-block; vertical-align: middle; }
        .zenius-browser-container { display: flex; }
        .modal {
          position: fixed;
          inset: 0;
          display: flex;
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
          z-index: 100;
        }
        .modal.inline-picker {
          position: absolute;
          inset: 0;
          z-index: 1;
          align-items: stretch;
          justify-content: stretch;
          background: transparent;
          backdrop-filter: none;
          transition: none;
        }
        .modal.inline-picker .modal-content {
          width: 100%;
          height: 100%;
          max-width: none;
          max-height: none;
          border: 0;
          border-radius: 0;
          box-shadow: none;
        }
        .modal.inline-picker .modal-close {
          display: none;
        }
        .modal.inline-picker .modal-body {
          min-height: 0;
        }
        .modal.show {
          opacity: 1;
          visibility: visible;
          pointer-events: auto;
        }
      </style>
      <div class="zenius-browser-container">
        <button
          type="button"
          class="zenius-browser-btn"
          id="open-zenius-browser"
          tabindex="-1"
          aria-hidden="true"
        >
          <span class="icon-only">🎵</span>
          <span class="text-label">Songs</span>
        </button>
      </div>
      
      <div
        class="modal"
        id="zenius-browser-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="zenius-browser-title"
      >
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title" id="zenius-browser-title">¡Elige tu música!</h2>
            <div class="cache-header-actions">
              <button
                type="button"
                class="cache-limit-toggle"
                id="song-cache-limit-toggle"
                title="Cambiar límite de caché"
                aria-label="Cambiar límite de caché"
                aria-controls="song-cache-limit-controls"
                aria-expanded="false"
              >
                ⚙
              </button>
              <button type="button" class="cache-toggle" id="song-cache-toggle">
                <span class="cache-toggle-label" id="song-cache-toggle-label">Cache: 0 / 200 MB</span>
              </button>
            </div>
            <button type="button" class="modal-close" id="close-zenius-browser">Close</button>
          </div>

          <section class="song-cache-panel" id="song-cache-panel" hidden aria-label="Downloaded songs">
            <div class="song-cache-heading">
              <div>
                <strong>Downloaded music</strong>
                <span id="song-cache-summary">0 MB used</span>
              </div>
              <div class="song-cache-actions">
                <button type="button" id="clear-song-cache">Clear all</button>
                <button type="button" id="close-song-cache">Close</button>
              </div>
            </div>
            <div class="song-cache-limit-controls" id="song-cache-limit-controls" hidden>
              <label for="song-cache-limit">Límite de caché</label>
              <select id="song-cache-limit">
                <option value="52428800">50 MB</option>
                <option value="104857600">100 MB</option>
                <option value="209715200">200 MB</option>
                <option value="524288000">500 MB</option>
                <option value="1073741824">1 GB</option>
                <option value="unlimited">Ilimitado</option>
              </select>
              <button type="button" id="apply-song-cache-limit">Aplicar</button>
            </div>
            <div class="song-cache-list" id="song-cache-list"></div>
          </section>
          
          <div class="modal-body">
            <div class="search-container">
              <div class="search-controls-row">
                <div class="search-tabs">
                  <button class="search-tab active" id="zenius-search-tab" data-mode="zenius">
                    <span class="search-tab-label">Buscar</span>
                  </button>
                  <button class="search-tab" id="local-search-tab" data-mode="local">
                    <span class="search-tab-label">Colecciones</span>
                  </button>
                  <button class="search-tab" id="favorites-tab" data-mode="favorites">
                    <span class="search-tab-label">Favoritos</span>
                  </button>
                </div>
                <div class="search-fields" id="zenius-search-fields">
                  <input
                    type="text"
                    class="search-input"
                    id="zenius-search-query"
                    aria-label="Song title or artist"
                    placeholder="Song title or artist..."
                  >
                </div>
                <div class="search-fields hidden" id="local-search-query-fields">
                  <input
                    type="text"
                    class="search-input"
                    id="search-input"
                    aria-label="Filter this list"
                    placeholder="Filter this list"
                  >
                </div>
              </div>
              <div class="search-fields hidden" id="local-search-fields">
                <div class="breadcrumb" id="breadcrumb" hidden></div>
                <div class="collection-page-banner" id="collection-page-banner" aria-hidden="true" hidden>
                  <img id="collection-page-banner-image" alt="" decoding="async" />
                </div>
              </div>
            </div>

            <p class="sr-only" id="search-status" role="status"></p>

            <div class="zenius-main-scroll" id="zenius-main-scroll">
              <div class="stats" id="stats">
                <span id="item-count">0 items</span>
                <span id="current-path">Home</span>
              </div>

              <div class="content-grid" id="content-grid">
                <!-- Content will be populated here -->
              </div>

              <div class="loading-indicator" id="loading-indicator" aria-busy="false">
                <div class="spinner" aria-hidden="true"></div>
                <p class="loading-text" id="loading-text" role="status" aria-live="polite">Loading content...</p>
                <div class="loading-progress" aria-hidden="true">
                  <div class="loading-progress-bar" id="loading-progress-bar"></div>
                </div>
              </div>
            </div>

            <div class="zenius-helper-panel" id="zenius-helper-panel">
              <div class="zenius-spotlight" id="zenius-spotlight" hidden>
                <p class="zenius-spotlight-hint" id="zenius-spotlight-hint" hidden>Loading lists…</p>
                <div id="zenius-spotlight-sections" class="zenius-spotlight-sections"></div>
              </div>

            </div>
          </div>
        </div>
      </div>`;

export function createZeniusContentCard(browser, item, currentPath) {
  if (item.type === 'simfile') {
    const fullZeniusUrl = item.url.startsWith('http')
      ? item.url
      : `https://zenius-i-vanisher.com/v5.2/${item.url}`;
    const qs = new URLSearchParams();
    qs.set('zenius', fullZeniusUrl);
    const gameUrl = `${window.location.origin}${window.location.pathname}?${qs.toString()}`;

    const card = document.createElement('div');
    card.className = 'content-item simfile-card';
    card.dataset.simfileId = String(item.simfileId);
    const isSelected =
      String(browser._selectedSongItem?.simfileId ?? '') === String(item.simfileId);
    if (isSelected) card.classList.add('is-selected');
    const blocked = blockReasonForSong(item);
    if (blocked) card.classList.add('is-unplayable');

    // Check cached metadata for this simfile (set when song was loaded)
    const cachedMeta = browser.constructor.getSimfileMetadata(item.simfileId);

    // Use cached data if available, otherwise use what we parsed from the category page
    const icon = '🎵';
    const difficulties = (cachedMeta?.difficulties?.length ? cachedMeta.difficulties : item.difficulties || [])
      .map((difficulty) => {
        const rating = Number.parseInt(String(difficulty.rating ?? ''), 10);
        if (!Number.isFinite(rating) || rating < 1 || rating > 99) return null;
        const name = String(difficulty.name || difficulty.difficulty || '');
        return { rating, name, palette: difficultyPaletteKey(name) };
      })
      .filter(Boolean);
    const difficultiesMarkup = difficulties.length
      ? `<div class="song-card-difficulties" aria-hidden="true">${difficulties
          .map(
            ({ rating, name, palette }) =>
              `<span class="song-card-difficulty" data-difficulty="${palette}" title="${escapeHtml(`${name} ${rating}`)}">${rating}</span>`,
          )
          .join('')}</div>`
      : '';

    // Chart difficulties are chosen in the selected-song details panel instead.
    let badges = '';
    if (blocked) {
      badges = `<span class="badge badge-unplayable">${escapeHtml(blocked)}</span>`;
    }

    const mainLink = document.createElement('button');
    mainLink.type = 'button';
    mainLink.disabled = !!blocked;
    mainLink.className = 'content-item-body';
    if (isSelected) mainLink.setAttribute('aria-current', 'true');
    const difficultyDescription = difficulties
      .map(({ name, rating }) => `${localizeDifficultyLabel(name) || 'Difficulty'} ${rating}`)
      .join(', ');
    mainLink.setAttribute(
      'aria-label',
      `Preview ${item.name}${difficultyDescription ? `. ${difficultyDescription}` : ''}`,
    );
    mainLink.innerHTML = `
    <div class="content-info">
      <h3 class="song-card-title" title="${escapeHtml(item.name)}">
        <span class="song-card-title-text">${escapeHtml(item.name)}</span>
      </h3>
      ${difficultiesMarkup}
      ${badges ? `<div class="simfile-badges">${badges}</div>` : ''}
    </div>
  `;
    const songTitle = mainLink.querySelector('.song-card-title');
    const songTitleText = mainLink.querySelector('.song-card-title-text');
    if (songTitleResizeObserver && songTitle && songTitleText) {
      songTitleResizeObserver.observe(songTitle);
      songTitleResizeObserver.observe(songTitleText);
    }
    const cover = document.createElement('span');
    cover.className = 'song-card-cover';
    cover.dataset.fallback = icon;
    cover.setAttribute('aria-hidden', 'true');
    const fallbackArtwork = browser.getSongCardFallbackArtwork?.() || '';
    const fallbackUrl = fallbackArtwork
      ? new URL(fallbackArtwork, document.baseURI).href
      : '';
    const artwork =
      browser.getSongCardArtwork?.(item.simfileId) ||
      browser.getSongBackground?.(item.simfileId) ||
      item.backgroundUrl ||
      browser.getSongArtwork?.(item.simfileId) ||
      item.artwork ||
      browser.getSongCardFallbackArtwork?.() ||
      '';
    if (artwork) {
      const image = document.createElement('img');
      image.src = artwork;
      image.alt = '';
      image.loading = 'lazy';
      image.onerror = () => {
        if (fallbackUrl && image.src !== fallbackUrl) {
          image.src = fallbackUrl;
        } else {
          cover.textContent = icon;
        }
      };
      cover.appendChild(image);
    } else {
      cover.textContent = icon;
    }
    mainLink.prepend(cover);

    mainLink.addEventListener('click', (e) => {
      if (blocked) {
        e.preventDefault();
        return;
      }
      if (browser.currentPath.startsWith('categoryid=')) {
        browser.lastBrowsedCategoryId = browser.currentPath.replace('categoryid=', '');
        browser.lastBrowsedCategoryName = browser.currentCategoryName;
      } else {
        // Do not carry over a previous song's collection when this result
        // does not identify its own category. The simfile loader can fill it
        // in later if the source page provides that metadata.
        browser.lastBrowsedCategoryId = item.categoryId || null;
        browser.lastBrowsedCategoryName = item.categoryId ? item.category || 'Category' : null;
      }
      // The gameplay loader expects the original Zenius URL, not the local
      // page URL that wraps it in a `?zenius=` query parameter.
      void browser.previewSong(item, fullZeniusUrl);
    });

    const favorited = isFavoriteSimfileId(item.simfileId);
    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'fav-btn';
    favBtn.setAttribute('aria-label', `Save ${item.name}`);
    favBtn.setAttribute('aria-pressed', favorited ? 'true' : 'false');
    favBtn.textContent = favorited ? '★' : '☆';
    favBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nowOn = toggleFavorite({
        simfileId: item.simfileId,
        zeniusUrl: fullZeniusUrl,
        title: item.name,
        difficulties: difficulties.map(({ rating, name }) => ({ rating, name }))
      });
      favBtn.setAttribute('aria-pressed', nowOn ? 'true' : 'false');
      favBtn.textContent = nowOn ? '★' : '☆';
      updateZeniusSavedButtonLabel(browser);
      if (nowOn) void browser.cacheFavoriteSong?.({ ...item, simfileId: item.simfileId });
      if (browser._favoritesViewActive && !nowOn) {
        browser.displayFavoritesList();
      }
    });
    card.appendChild(mainLink);
    card.appendChild(favBtn);

    return card;
  } else {
    const itemEl = document.createElement('div');
    itemEl.className = 'content-item collection-card';
    itemEl.tabIndex = 0;

    itemEl.innerHTML = `
    <div class="collection-banner" aria-hidden="true">
      <span class="collection-banner-placeholder">${escapeHtml(item.icon || '📁')}</span>
      <img alt="" loading="lazy" decoding="async" />
    </div>
    <div class="content-info collection-info">
      <h3>${escapeHtml(item.name)}</h3>
      <p>Collection</p>
    </div>
  `;

    if (item.categoryId) {
      const favorited = isFavoriteCollection(item.categoryId);
      const favoriteButton = document.createElement('button');
      favoriteButton.type = 'button';
      favoriteButton.className = 'fav-btn collection-fav-btn';
      favoriteButton.setAttribute(
        'aria-label',
        `${favorited ? 'Remove' : 'Add'} ${item.name} ${favorited ? 'from' : 'to'} favorite collections`
      );
      favoriteButton.setAttribute('aria-pressed', favorited ? 'true' : 'false');
      favoriteButton.title = favorited ? 'Remove from favorite collections' : 'Add to favorite collections';
      favoriteButton.textContent = favorited ? '★' : '☆';
      favoriteButton.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleFavoriteCollection({ categoryId: item.categoryId, name: item.name });

        // Rebuild the visible list so the favorite rises to the top now, and
        // cards still loading in later batches use the same ordering.
        const scroll = browser.shadowRoot.getElementById('zenius-main-scroll');
        const scrollTop = scroll?.scrollTop || 0;
        const filteredCollections =
          browser._searchMode === 'local' && browser._lastListPath === 'search';
        let rerendered = false;
        if (filteredCollections) {
          // Keep the current filtered collection results on screen.
          browser.displaySearchResults(browser._lastSimfileListForSort, browser.currentPath);
          rerendered = true;
        } else {
          const content = browser.cache.get(browser.getCurrentUrl());
          if (content) {
            browser.displayContent(content, browser.currentPath);
            rerendered = true;
          }
        }
        if (rerendered && scroll && !filteredCollections) {
          scroll.scrollTop = scrollTop;
        }
        if (!rerendered) {
          const nowFavorited = isFavoriteCollection(item.categoryId);
          favoriteButton.setAttribute('aria-pressed', nowFavorited ? 'true' : 'false');
          favoriteButton.textContent = nowFavorited ? '★' : '☆';
        }
      });
      itemEl.appendChild(favoriteButton);
    }

    itemEl.addEventListener('click', () => {
      if (item.type === 'directory') {
        itemEl.classList.add('loading');
        itemEl.innerHTML = `
        <div class="content-icon">⏳</div>
        <div class="content-info">
          <h3>${escapeHtml(item.name)}</h3>
          <p>Loading...</p>
        </div>
      `;

        if (item.categoryId) {
          browser.currentCategoryName = item.name;
          browser.navigateToPath(`categoryid=${item.categoryId}`);
        }
      }
    });

    return itemEl;
  }
}

export async function runZeniusSpotlight(browser, sourceLinks) {
  const wrap = browser.shadowRoot.getElementById('zenius-spotlight');
  const sections = browser.shadowRoot.getElementById('zenius-spotlight-sections');
  const hint = browser.shadowRoot.getElementById('zenius-spotlight-hint');
  if (!wrap || !sections) {
    return;
  }
  if (browser._searchMode !== 'zenius') {
    wrap.hidden = true;
    wrap.style.setProperty('display', 'none', 'important');
    return;
  }
  browser._spotlightAbort?.abort();
  browser._spotlightAbort = new AbortController();
  const { signal } = browser._spotlightAbort;

  const toLoad = sourceLinks;
  if (!toLoad || toLoad.length === 0) {
    wrap.hidden = true;
    return;
  }

  wrap.hidden = false;
  wrap.style.removeProperty('display');
  releaseSongTitleObservers(sections);
  sections.innerHTML = '';
  if (hint) {
    hint.hidden = false;
    hint.textContent = 'Loading latest & top lists…';
  }
  try {
    const results = await Promise.all(
      toLoad.map(async ({ href, label }) => {
        const items = await fetchTopSimfilesFromListUrl(href, SPOTLIGHT_TOP_N, signal);
        return { href, label, items };
      })
    );
    if (signal.aborted) {
      return;
    }
    if (hint) {
      hint.hidden = true;
    }
    for (const { href, label, items } of results) {
      if (typeof window.afterNextPaint === 'function') await window.afterNextPaint();
      else await new Promise((resolve) => setTimeout(resolve, 0));
      const sec = document.createElement('section');
      sec.className = 'zenius-spotlight-section';
      const h = document.createElement('h3');
      h.className = 'zenius-spotlight-title';
      const link = document.createElement('a');
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'zenius-spotlight-title-link';
      link.textContent = label;
      h.appendChild(link);
      sec.appendChild(h);
      if (items.length === 0) {
        const p = document.createElement('p');
        p.className = 'zenius-spotlight-empty';
        p.textContent = 'No rows parsed for this list.';
        sec.appendChild(p);
      } else {
        const grid = document.createElement('div');
        grid.className = 'zenius-spotlight-grid';
        for (const item of items) {
          if (item && item.type === 'simfile') {
            grid.appendChild(
              createZeniusContentCard(
                browser,
                /** @type {Record<string, unknown>} */ (item),
                'spotlight'
              )
            );
          }
        }
        sec.appendChild(grid);
      }
      sections.appendChild(sec);
    }
    void browser.loadSongArtworks?.(results.flatMap(({ items }) => items));
  } catch (e) {
    if (e && /** @type {Error} */ (e).name === 'AbortError') {
      return;
    }
    console.error('Simfile spotlight load failed', e);
    if (hint) {
      hint.hidden = false;
      hint.textContent = 'Some Zenius lists could not load. Try again later.';
    }
  }
}

export function displayZeniusGridContent(browser, content, path) {
  browser._gridRenderGeneration += 1;
  browser.resetCollectionBannerObserver?.();
  updateCollectionPageBanner(browser, content, path);
  if (
    path === '' &&
    content &&
    content.spotlightSourceLinks &&
    browser._searchMode === 'zenius' &&
    content.spotlightSourceLinks.length > 0
  ) {
    browser._lastSpotlightSourceLinks = content.spotlightSourceLinks;
    void browser.startSimfileSpotlight(browser._lastSpotlightSourceLinks);
  } else if (path === '') {
    const s = browser.shadowRoot.getElementById('zenius-spotlight');
    if (s) {
      s.hidden = true;
    }
  }

  const gridEl = browser.shadowRoot.getElementById('content-grid');
  releaseSongTitleObservers(gridEl);
  gridEl.innerHTML = '';

  // Defensive check for missing or empty content
  const items = content?.items || [];
  if (items.length === 0) {
    gridEl.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">📂</div>
      <h3>No content found</h3>
      <p>This directory appears to be empty or the content couldn't be parsed.</p>
    </div>
  `;
    browser.updateStats();
    return;
  }

  const onlySimfiles = items.every((i) => i.type === 'simfile');
  const onlyDirs = items.length > 0 && items.every((i) => i.type === 'directory');

  if (path === '' && onlyDirs && browser._searchMode === 'zenius') {
    gridEl.innerHTML = '';
    browser._lastSimfileListForSort = [];
    browser._lastListPath = '';
    updateZeniusBrowserLayout(browser);
    browser.updateStats();
    return;
  }

  if (onlySimfiles) {
    browser._lastSimfileListForSort = items.map((i) => ({ ...i }));
    browser._lastListPath = path;
    const sorted = sortItemsByName(browser._lastSimfileListForSort);
    appendCardsInTurns(browser, gridEl, sorted, path, () => {
      browser.initGridRovingTabIndex();
      browser.updateStats();
      updateZeniusBrowserLayout(browser);
    });
    return;
  } else {
    browser._lastSimfileListForSort = [];
    browser._lastListPath = path;
    let sortedItems = [...items].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    );
    if (onlyDirs) sortedItems = prioritizeFavoriteCollections(sortedItems);
    appendCardsInTurns(browser, gridEl, sortedItems, path, () => {
      if (!onlyDirs) browser.initGridRovingTabIndex();
      browser.updateStats();
      updateZeniusBrowserLayout(browser);
    });
    return;
  }
}

function updateCollectionPageBanner(browser, content, path) {
  const panel = browser.shadowRoot.getElementById('collection-page-banner');
  const image = browser.shadowRoot.getElementById('collection-page-banner-image');
  if (!panel || !image) return;

  panel.hidden = true;
  browser.shadowRoot.getElementById('local-search-fields')?.classList.remove('has-collection-banner');
  image.onload = null;
  image.onerror = null;
  image.removeAttribute('src');

  const categoryMatch = String(path || '').match(/^categoryid=(.+)$/);
  if (!categoryMatch) return;
  const bannerUrl =
    content?.bannerUrl || browser._collectionBannerCache?.get(categoryMatch[1]) || null;
  if (!bannerUrl) return;

  image.onload = () => {
    panel.hidden = false;
    browser.shadowRoot.getElementById('local-search-fields')?.classList.add('has-collection-banner');
  };
  image.onerror = () => {
    panel.hidden = true;
  };
  image.src = bannerUrl;
  if (image.complete && image.naturalWidth > 0) {
    panel.hidden = false;
    browser.shadowRoot.getElementById('local-search-fields')?.classList.add('has-collection-banner');
  }
}

function hideCollectionPageBanner(browser) {
  const panel = browser.shadowRoot.getElementById('collection-page-banner');
  if (panel) panel.hidden = true;
  const image = browser.shadowRoot.getElementById('collection-page-banner-image');
  if (image) {
    image.onload = null;
    image.onerror = null;
  }
  browser.shadowRoot.getElementById('local-search-fields')?.classList.remove('has-collection-banner');
}

export function displayZeniusSearchResultsGrid(browser, results, itemPath = '') {
  browser._gridRenderGeneration += 1;
  browser.resetCollectionBannerObserver?.();
  if (!String(itemPath).startsWith('categoryid=')) hideCollectionPageBanner(browser);
  browser._favoritesViewActive = false;
  browser._lastSimfileListForSort = results.map((r) => ({ ...r }));
  browser._lastListPath = itemPath && itemPath.length > 0 ? itemPath : 'search';
  const gridEl = browser.shadowRoot.getElementById('content-grid');
  releaseSongTitleObservers(gridEl);
  gridEl.innerHTML = '';

  if (results.length === 0) {
    browser.setZeniusSpotlightUiVisible(false);
    gridEl.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">🔍</div>
      <h3>No results found</h3>
      <p>Try adjusting your search terms.</p>
    </div>
  `;
    browser.initGridRovingTabIndex();
    resetZeniusMainScroll(browser);
    updateZeniusBrowserLayout(browser);
    return;
  }

  let sortedResults = sortItemsByName(browser._lastSimfileListForSort);
  if (browser._searchMode === 'local') {
    sortedResults = prioritizeFavoriteCollections(sortedResults);
  }
  appendCardsInTurns(browser, gridEl, sortedResults, itemPath, () => {
    browser.initGridRovingTabIndex();
    browser.setZeniusSpotlightUiVisible(false);
    resetZeniusMainScroll(browser);
    updateZeniusBrowserLayout(browser);
  });
}

export function showZeniusLoadingOverlay(browser, text) {
  const loadingEl = browser.shadowRoot.getElementById('loading-indicator');
  const textEl = browser.shadowRoot.getElementById('loading-text');
  const progressBar = browser.shadowRoot.getElementById('loading-progress-bar');

  textEl.textContent = text;
  loadingEl.classList.add('show');
  loadingEl.setAttribute('aria-busy', 'true');
  progressBar.style.removeProperty('width');
}

export function hideZeniusLoadingOverlay(browser) {
  const loadingEl = browser.shadowRoot.getElementById('loading-indicator');
  loadingEl.classList.remove('show');
  loadingEl.setAttribute('aria-busy', 'false');
}

export function showZeniusGridError(browser, message, retryCallback = null) {
  browser._gridRenderGeneration += 1;
  const gridEl = browser.shadowRoot.getElementById('content-grid');
  releaseSongTitleObservers(gridEl);

  let errorHtml = `
  <div class="error-message">
    <strong>Error:</strong> ${message}
`;

  if (retryCallback) {
    errorHtml += `
    <div style="margin-top: 1rem;">
      <button class="retry-btn" id="retry-btn">
        🔄 Retry
      </button>
    </div>
  `;
  }

  errorHtml += `</div>`;

  gridEl.innerHTML = errorHtml;

  if (retryCallback) {
    const retryBtn = gridEl.querySelector('#retry-btn');
    if (retryBtn) {
      retryBtn.addEventListener('click', retryCallback);
    }
  }
}

export function showZeniusSearchEmptyState(browser, message) {
  browser._gridRenderGeneration += 1;
  browser.setZeniusSpotlightUiVisible(false);
  browser._lastSimfileListForSort = [];
  browser._lastListPath = 'search';
  const gridEl = browser.shadowRoot.getElementById('content-grid');
  gridEl.innerHTML = `
  <div class="empty-state">
    <div class="empty-state-icon">🔍</div>
    <h3>No results</h3>
    <p class="search-empty-msg"></p>
  </div>
`;
  const p = gridEl.querySelector('.search-empty-msg');
  if (p) p.textContent = message;
  browser.initGridRovingTabIndex();
  resetZeniusMainScroll(browser);
  updateZeniusBrowserLayout(browser);
}

export function displayZeniusFavoritesGrid(browser) {
  browser._favoritesViewActive = true;
  browser.currentPath = '';
  browser.setZeniusSpotlightUiVisible(false);
  browser.setSearchMode('favorites');
  browser._gridRenderGeneration += 1;
  browser.resetCollectionBannerObserver?.();
  hideCollectionPageBanner(browser);
  const favs = getFavorites();
  browser._lastSimfileListForSort = favs.map((f) => ({
    type: 'simfile',
    name: f.title,
    url: f.zeniusUrl,
    icon: '🎵',
    simfileId: f.simfileId,
    hasVideo: false,
    difficulties: Array.isArray(f.difficulties) ? f.difficulties : []
  }));
  browser._lastListPath = 'favorites';
  browser.shadowRoot.getElementById('item-count').textContent = `${favs.length} items`;
  browser.shadowRoot.getElementById('current-path').textContent = 'Favorites';
  const gridEl = browser.shadowRoot.getElementById('content-grid');
  releaseSongTitleObservers(gridEl);
  gridEl.innerHTML = '';
  browser.shadowRoot.getElementById('breadcrumb').innerHTML =
    '<button type="button" class="breadcrumb-item" data-path="">🏠 Home</button>';

  if (favs.length === 0) {
    browser.shadowRoot.getElementById('content-grid').innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">⭐</div>
        <h3>No favorite songs yet</h3>
        <p>Star a song to add it to your favorites. They stay on this device only.</p>
    </div>
  `;
    browser.initGridRovingTabIndex();
    updateZeniusBrowserLayout(browser);
    return;
  }

  sortItemsByName(browser._lastSimfileListForSort).forEach((item) => {
    gridEl.appendChild(createZeniusContentCard(browser, item, ''));
  });
  browser.initGridRovingTabIndex();
  updateZeniusBrowserLayout(browser);
}

export function renderZeniusHomeExtras(browser) {
  updateZeniusSavedButtonLabel(browser);
}

export function updateZeniusSavedButtonLabel(browser) {
  const n = getFavorites().length;
  const btn = browser.shadowRoot.getElementById('favorites-tab');
  if (btn) {
    const label = btn.querySelector('.search-tab-label');
    if (label) label.textContent = n > 0 ? `Favoritos (${n})` : 'Favoritos';
    btn.setAttribute('aria-label', n === 1 ? 'Favoritos, 1 canción' : `Favoritos, ${n} canciones`);
  }
}
