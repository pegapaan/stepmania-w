// Play entry. Loaded with import() once a song, a pack, or a song URL
// needs the engine. The engine is about 480 KB of modules. Evaluating that
// in one import() is one long task, and a key pressed while it runs waits
// for the whole thing. PLAY_CHUNKS is dependency order, each group small
// enough to evaluate on its own, with a yield between groups.

/** @type {Promise<import('./mainPageController.js').MainPageController> | null} */
let playReady = null;

// Each group's files, plus the outside modules they import, stay under 40 KB.
// A dependency is always in an earlier group, or earlier in the same group.
export const PLAY_CHUNKS = [
  [
    'componentProxy.js',
    'jszipLoader.js',
    'urlUtils.js',
    'sharedStyles.js?v=cache-limit-20261212-1',
    'judgmentPolicy.js',
    'sprite.js?v=judgefont-vertical-20261125-1',
    'localPackStore.js',
    'msd.js',
    'songProxyTransport.js?v=song-download-progress-20261212-1',
    'config.js',
    'gamepad-map.js',
    'songClock.js',
    'zeniusLibraryStorage.js',
    'difficultyPreference.js?v=last-played-difficulty-20261125-1',
    'playSettings.js?v=diva-arrow-skin-20261212-1'
  ],
  [
    'columnPressAdjudication.js',
    'step-button.js?v=tomato-combo-digits-20261126-1',
    'scoreboard.js',
    'difficulty-selector.js?v=tomato-combo-digits-20261126-1',
    'dwi.js'
  ],
  ['homeScreen.js'],
  [
    'score-panel.js?v=score-panel-visibility-20261212-1',
    'audioManager.js?v=milkdrop-audio-tap-20261211-1'
  ],
  ['timingData.js', 'noteGrid.js', 'simfileWriter.js'],
  ['simfileParser.js', 'songFromPack.js', 'packIo.js'],
  ['gameState.js?v=diva-arrow-skin-20261212-1', 'timing.js?v=diva-arrow-skin-20261212-1'],
  [
    'loadError.js',
    'songLoader.js?v=song-download-progress-20261212-1',
    'songManager.js?v=song-download-progress-20261212-1'
  ],
  ['game-over-modal.js?v=song-download-progress-20261212-1'],
  [
    'canvasManager.js?v=song-start-cache-reuse-20261212-1',
    'Actor.js?v=song-start-cache-reuse-20261212-1',
    'judgment.js?v=song-start-cache-reuse-20261212-1'
  ],
  [
    'noteRenderer.js?v=song-start-cache-reuse-20261212-1',
    'inputManager.js?v=milkdrop-visualizer-20261212-1',
    'fullscreen.js?v=milkdrop-visualizer-20261212-1'
  ],
  [
    'settings-sheet.js?v=milkdrop-visualizer-20261212-1',
    'gamepad.js?v=milkdrop-visualizer-20261212-1'
  ],
  [
    'loading-overlay.js?v=tomato-combo-digits-20261126-1',
    'videoLoadLogging.js',
    'videoContextCopy.js',
    'zeniusEntry.js?v=song-download-progress-20261212-1'
  ],
  ['stepmania.js?v=song-start-cache-reuse-20261212-1'],
  ['mainPageController.js?v=game-bg-artwork-panel-20261212-1']
];

function yieldForInput() {
  // scheduler.yield() runs before queued input, so a tap during this load
  // waited for every remaining chunk. A paint gap lets that tap in first.
  if (typeof window !== 'undefined' && typeof window.afterNextPaint === 'function') {
    return window.afterNextPaint();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * @param {string} name file in this directory
 */
function loadModule(name) {
  return import('./' + name);
}

async function loadPlayChunks() {
  for (const chunk of PLAY_CHUNKS) {
    await Promise.all(chunk.map((name) => loadModule(name)));
    await yieldForInput();
  }
}

/**
 * Start the canvas and the page controller. Later calls share one promise.
 * @returns {Promise<import('./mainPageController.js').MainPageController>}
 */
export function ensurePlay() {
  if (!playReady) {
    playReady = loadPlayChunks()
      .then(async () => {
        const { startStepmania } = await loadModule(
          'stepmania.js?v=song-start-cache-reuse-20261212-1'
        );
        const { startMainPageController } = await loadModule(
          'mainPageController.js?v=game-bg-artwork-panel-20261212-1'
        );
        startStepmania();
        await yieldForInput();
        return startMainPageController();
      })
      .catch((error) => {
        playReady = null;
        throw error;
      });
  }
  return playReady;
}
