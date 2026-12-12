const STORAGE_KEY = 'stepmaniaw.playSettings.v1';
const LEGACY_SCROLL_DIRECTION_KEY = 'stepmaniaw.scrollDirection.v1';

function readLegacyScrollDirection() {
  try {
    return globalThis.localStorage?.getItem(LEGACY_SCROLL_DIRECTION_KEY) === 'down' ? 'down' : 'up';
  } catch {
    return 'up';
  }
}

export const DEFAULT_PLAY_SETTINGS = Object.freeze({
  arrowSkin: 'classic',
  laneSkin: 'black',
  scrollDirection: 'up',
  scrollMode: 'xmod',
  scrollSpeed: 2,
  scrollBPM: 300,
  autoplay: false,
  loadBackgroundVideos: true,
  loadBackgroundImages: true,
  backgroundOpacity: 30,
  highwayOpacity: 50,
  musicVisualizer: 'off',
  musicVisualizerOpacity: 100,
  musicVisualizerBlendMode: 'normal',
  milkdropPreset: 'off',
  milkdropReaction: 'music',
  milkdropMusicInfluence: 100,
  milkdropArrowInfluence: 50,
  threeJsThemeOptions: {},
  milkdropIntensity: 80,
  milkdropScale: 100,
  milkdropBackgroundDim: 35,
  milkdropQuality: 'medium',
  milkdropFPS: 60,
  milkdropReduceFlashes: false
});

const VOLATILE_STATE_KEY = Symbol.for('stepmaniaw.playSettings.v1');
const THREEJS_THEME_IDS = [
  'nebula',
  'warp',
  'horizon',
  'soundsystem',
  'smoke',
  'kaleidoscope',
  'paint',
  'liquid',
  'origins',
  'sponge',
  'crystal',
  'tangle',
  'ocean'
];
const THREEJS_PRESET_IDS = THREEJS_THEME_IDS.map((id) => `threejs-${id}`);
const LEGACY_MILKDROP_PRESET_IDS = new Set([
  'hyperspace',
  'plasma',
  'kaleidoscope',
  'neon-pulse',
  'cosmic-drift',
  'fractal',
  'digital-wave',
  'vortex',
  'cyber-grid',
  'dreamscape',
  'lightning',
  'liquid-fire',
  'layer-tunnel',
  'mandala',
  'laser-show',
  'crystal-palace',
  'iris-storm',
  'painterly-wave'
]);
const volatileState =
  globalThis[VOLATILE_STATE_KEY] ||
  (globalThis[VOLATILE_STATE_KEY] = {
    settings: { ...DEFAULT_PLAY_SETTINGS, scrollDirection: readLegacyScrollDirection() }
  });

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeSettings(settings = {}) {
  const scrollSpeed = Number(settings.scrollSpeed);
  const scrollBPM = Number(settings.scrollBPM);
  const backgroundOpacity = Number(settings.backgroundOpacity);
  const highwayOpacity = Number(settings.highwayOpacity);
  const musicVisualizerOpacity = Number(settings.musicVisualizerOpacity);
  const milkdropIntensity = Number(settings.milkdropIntensity);
  const milkdropMusicInfluence = Number(settings.milkdropMusicInfluence);
  const milkdropArrowInfluence = Number(settings.milkdropArrowInfluence);
  const milkdropScale = Number(settings.milkdropScale);
  const milkdropBackgroundDim = Number(settings.milkdropBackgroundDim);
  const savedThemeOptions = settings.threeJsThemeOptions;
  const visualizerPresets = ['off', 'random', ...THREEJS_PRESET_IDS];
  const musicVisualizerBlendModes = [
    'normal',
    'screen',
    'multiply',
    'overlay',
    'lighten',
    'difference'
  ];
  const musicVisualizerBlendMode = musicVisualizerBlendModes.includes(
    settings.musicVisualizerBlendMode
  )
    ? settings.musicVisualizerBlendMode
    : DEFAULT_PLAY_SETTINGS.musicVisualizerBlendMode;
  const threeJsThemeOptions = {};
  if (
    savedThemeOptions &&
    typeof savedThemeOptions === 'object' &&
    !Array.isArray(savedThemeOptions)
  ) {
    for (const themeId of THREEJS_THEME_IDS) {
      const options = savedThemeOptions[themeId];
      if (!options || typeof options !== 'object' || Array.isArray(options)) continue;
      const values = Object.fromEntries(
        Object.entries(options)
          .filter(([key, value]) => /^[a-z0-9-]{1,32}$/.test(key) && typeof value === 'string')
          .map(([key, value]) => [key, value.slice(0, 40)])
      );
      if (Object.keys(values).length) threeJsThemeOptions[themeId] = values;
    }
  }

  return {
    arrowSkin: ['tomatoes', 'bunny', 'dropout', 'pastel', 'diva'].includes(settings.arrowSkin)
      ? settings.arrowSkin
      : 'classic',
    laneSkin: settings.laneSkin === 'dirt' ? 'dirt' : 'black',
    scrollDirection: ['up', 'down'].includes(settings.scrollDirection)
      ? settings.scrollDirection
      : readLegacyScrollDirection(),
    scrollMode: settings.scrollMode === 'cmod' ? 'cmod' : 'xmod',
    scrollSpeed: Number.isFinite(scrollSpeed)
      ? Math.round(clamp(scrollSpeed, 0.5, 8) * 4) / 4
      : DEFAULT_PLAY_SETTINGS.scrollSpeed,
    scrollBPM: Number.isFinite(scrollBPM)
      ? clamp(Math.round(clamp(scrollBPM, 100, 1000) / 50) * 50, 100, 1000)
      : DEFAULT_PLAY_SETTINGS.scrollBPM,
    autoplay: settings.autoplay === true,
    loadBackgroundVideos: settings.loadBackgroundVideos !== false,
    loadBackgroundImages: settings.loadBackgroundImages !== false,
    backgroundOpacity: Number.isFinite(backgroundOpacity)
      ? Math.round(clamp(backgroundOpacity, 0, 100) / 5) * 5
      : DEFAULT_PLAY_SETTINGS.backgroundOpacity,
    highwayOpacity: Number.isFinite(highwayOpacity)
      ? Math.round(clamp(highwayOpacity, 0, 100))
      : DEFAULT_PLAY_SETTINGS.highwayOpacity,
    musicVisualizer: DEFAULT_PLAY_SETTINGS.musicVisualizer,
    musicVisualizerOpacity: Number.isFinite(musicVisualizerOpacity)
      ? Math.round(clamp(musicVisualizerOpacity, 0, 100))
      : DEFAULT_PLAY_SETTINGS.musicVisualizerOpacity,
    musicVisualizerBlendMode,
    milkdropPreset: visualizerPresets.includes(settings.milkdropPreset)
      ? settings.milkdropPreset
      : LEGACY_MILKDROP_PRESET_IDS.has(settings.milkdropPreset)
        ? 'random'
        : DEFAULT_PLAY_SETTINGS.milkdropPreset,
    milkdropReaction: ['music', 'mixed', 'arrows'].includes(settings.milkdropReaction)
      ? settings.milkdropReaction
      : DEFAULT_PLAY_SETTINGS.milkdropReaction,
    milkdropMusicInfluence: Number.isFinite(milkdropMusicInfluence)
      ? Math.round(clamp(milkdropMusicInfluence, 0, 100))
      : DEFAULT_PLAY_SETTINGS.milkdropMusicInfluence,
    milkdropArrowInfluence: Number.isFinite(milkdropArrowInfluence)
      ? Math.round(clamp(milkdropArrowInfluence, 0, 100))
      : DEFAULT_PLAY_SETTINGS.milkdropArrowInfluence,
    threeJsThemeOptions,
    milkdropIntensity: Number.isFinite(milkdropIntensity)
      ? Math.round(clamp(milkdropIntensity, 0, 100))
      : DEFAULT_PLAY_SETTINGS.milkdropIntensity,
    milkdropScale: Number.isFinite(milkdropScale)
      ? Math.round(clamp(milkdropScale, 60, 100) / 5) * 5
      : DEFAULT_PLAY_SETTINGS.milkdropScale,
    milkdropBackgroundDim: Number.isFinite(milkdropBackgroundDim)
      ? Math.round(clamp(milkdropBackgroundDim, 0, 100))
      : DEFAULT_PLAY_SETTINGS.milkdropBackgroundDim,
    milkdropQuality: ['low', 'medium', 'high'].includes(settings.milkdropQuality)
      ? settings.milkdropQuality
      : DEFAULT_PLAY_SETTINGS.milkdropQuality,
    milkdropFPS: [30, 60].includes(Number(settings.milkdropFPS))
      ? Number(settings.milkdropFPS)
      : DEFAULT_PLAY_SETTINGS.milkdropFPS,
    milkdropReduceFlashes: settings.milkdropReduceFlashes === true
  };
}

export function readPlaySettings() {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (saved) {
      volatileState.settings = normalizeSettings(JSON.parse(saved));
      return { ...volatileState.settings };
    }
    volatileState.settings = normalizeSettings(volatileState.settings);
    return { ...volatileState.settings };
  } catch {
    volatileState.settings = normalizeSettings(volatileState.settings);
    return { ...volatileState.settings };
  }
}

export function updatePlaySettings(patch = {}) {
  const settings = normalizeSettings({ ...readPlaySettings(), ...patch });
  volatileState.settings = settings;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* Keep the in-memory preference even when storage is unavailable. */
  }
  return settings;
}
