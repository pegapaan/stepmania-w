import { audioManager } from './audioManager.js?v=milkdrop-audio-tap-20261211-1';
import { THREEJS_THEME_OPTIONS } from './threeJsThemeOptions.js?v=diva-arrow-skin-20261212-1';

export const MILKDROP_PRESETS = Object.freeze([
  { id: 'hyperspace', name: 'Hiperspacio', credit: 'Rovastar' },
  { id: 'plasma', name: 'Plasma', credit: 'Geiss' },
  { id: 'kaleidoscope', name: 'Caleidoscopio', credit: 'Geiss' },
  { id: 'neon-pulse', name: 'Pulso neón', credit: 'shifter' },
  { id: 'cosmic-drift', name: 'Deriva cósmica', credit: 'Geiss' },
  { id: 'fractal', name: 'Fractal', credit: 'Rovastar' },
  { id: 'digital-wave', name: 'Onda digital', credit: 'Unchained & Rovastar' },
  { id: 'vortex', name: 'Vórtice', credit: 'Geiss' },
  { id: 'cyber-grid', name: 'Matriz', credit: 'cope' },
  { id: 'dreamscape', name: 'Paisaje onírico', credit: 'Rovastar' },
  { id: 'lightning', name: 'Descarga eléctrica', credit: 'Geiss' },
  { id: 'liquid-fire', name: 'Fuego líquido', credit: 'ORB' },
  { id: 'layer-tunnel', name: 'Túnel de capas', credit: 'Geiss' },
  { id: 'mandala', name: 'Mandala', credit: 'shifter' },
  { id: 'laser-show', name: 'Láseres', credit: 'GreatWho' },
  { id: 'crystal-palace', name: 'Palacio de cristal', credit: 'martin' },
  { id: 'iris-storm', name: 'Tormenta iris', credit: 'Geiss' },
  { id: 'painterly-wave', name: 'Ola pictórica', credit: 'Flexi, martin & Geiss' }
]);

const THREEJS_THEMES = Object.freeze([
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
]);
const THREEJS_THEME_IDS = new Set(THREEJS_THEMES);
const DYNAMIC_PRESET_IDS = Object.freeze([
  ...THREEJS_THEMES.map((id) => `threejs-${id}`)
]);

const QUALITY_SCALE = Object.freeze({ low: 0.75, medium: 1.25, high: 1.75 });
const PRESET_CACHE = new Map();
const ENGINE_URL = new URL('../vendor/butterchurn.min.js?v=butterchurn-2.6.7', import.meta.url);
const THREEJS_ENGINE_URL = new URL(
  '../vendor/threejs-visualisers.min.js?v=threejs-visualisers-0.5.0-3a4ea3f',
  import.meta.url
);
let engineLoad = null;
let threeJsEngineLoad = null;

function loadEngine() {
  if (globalThis.butterchurn?.default?.createVisualizer) {
    return Promise.resolve(globalThis.butterchurn.default);
  }
  if (!engineLoad) {
    engineLoad = import(ENGINE_URL.href)
      .then(() => {
        const api = globalThis.butterchurn?.default || globalThis.butterchurn;
        if (!api?.createVisualizer) throw new Error('Butterchurn no pudo inicializarse.');
        return api;
      })
      .catch((error) => {
        engineLoad = null;
        throw error;
      });
  }
  return engineLoad;
}

function loadThreeJsEngine() {
  if (!threeJsEngineLoad) {
    threeJsEngineLoad = import(THREEJS_ENGINE_URL.href)
      .then((api) => {
        if (typeof api.Visualizer !== 'function' || !Array.isArray(api.VISUALIZER_THEMES)) {
          throw new Error('La colección Three.js no pudo inicializarse.');
        }
        return api;
      })
      .catch((error) => {
        threeJsEngineLoad = null;
        throw error;
      });
  }
  return threeJsEngineLoad;
}

function loadPreset(id) {
  if (!PRESET_CACHE.has(id)) {
    const url = new URL(
      `../visualizer-presets/${id}.json?v=milkdrop-presets-20261211-2`,
      import.meta.url
    );
    const promise = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`No se pudo cargar el preset ${id}.`);
        return response.json();
      })
      .catch((error) => {
        PRESET_CACHE.delete(id);
        throw error;
      });
    PRESET_CACHE.set(id, promise);
  }
  return PRESET_CACHE.get(id).then((preset) => JSON.parse(JSON.stringify(preset)));
}

function audioContextClass() {
  return globalThis.AudioContext || globalThis.webkitAudioContext || null;
}

function rendererScale(quality) {
  const requestedScale = QUALITY_SCALE[quality] || QUALITY_SCALE.medium;
  const deviceRatio = Number(globalThis.devicePixelRatio) || 1;
  return Math.min(requestedScale, deviceRatio);
}

function threeJsQuality(quality) {
  return quality === 'low' ? 'low' : 'high';
}

function threeJsGameplayPixelRatio(quality) {
  const deviceRatio = Math.min(Number(globalThis.devicePixelRatio) || 1, 1);
  if (quality === 'low') return deviceRatio * 0.6;
  if (quality === 'medium') return deviceRatio * 0.8;
  return deviceRatio;
}

function configureThreeJsGameplay(visualizer, settings) {
  visualizer.setQuality(threeJsQuality(settings.milkdropQuality));
  // The upstream auto detector only reacts after sustained drops below ~30 FPS,
  // so it does not help when the combined game and visualizer settle near 45.
  visualizer.engine.setPixelRatio(threeJsGameplayPixelRatio(settings.milkdropQuality));
  visualizer.setFps(settings.milkdropReduceFlashes ? 30 : Math.min(30, settings.milkdropFPS));
}

/** A single Butterchurn renderer shared by gameplay and card previews. */
class MilkdropVisualizer {
  constructor() {
    this.settings = {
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
    };
    this.gameplayActive = false;
    this.previewActive = false;
    this.previewPresetId = '';
    this.trackToken = '';
    this.resolvedPresetId = '';
    this.renderMode = '';
    this.canvas = null;
    this.visualizer = null;
    this.threeJsVisualizer = null;
    this.arrowActivity = { bass: 0, mid: 0, high: 0 };
    this.arrowAnalyserContext = null;
    this.arrowAnalyser = null;
    this.mixedAnalyserContext = null;
    this.mixedAnalyserSource = null;
    this.mixedAnalyser = null;
    this.audioContext = null;
    this.audioSource = null;
    this.ownsAudioContext = false;
    this.previewUsesLiveAudio = false;
    this.previewOscillators = [];
    this.target = null;
    this.dimLayer = null;
    this.animationFrame = 0;
    this.lastRenderAt = 0;
    this.generation = 0;
    this.resizeObserver = null;
    this.boundResize = () => this.resize();

    audioManager.onPlay(() => {
      if (this.gameplayActive && !this.previewActive) void this.startGameplay();
    });
    audioManager.onPause(() => {
      if (this.renderMode === 'gameplay') this.stopRenderer();
      else if (this.renderMode === 'preview' && this.previewUsesLiveAudio) this.stopPreview();
    });
    audioManager.onEnded(() => {
      if (this.renderMode === 'gameplay') this.stopRenderer();
      else if (this.renderMode === 'preview' && this.previewUsesLiveAudio) this.stopPreview();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.renderMode === 'preview') this.stopPreview();
      else if (document.hidden && this.renderMode === 'gameplay') this.stopRenderer();
      else if (
        !document.hidden &&
        this.gameplayActive &&
        !this.previewActive &&
        !audioManager.paused
      ) {
        void this.startGameplay();
      }
    });
    window.addEventListener('pagehide', () => this.stopRenderer());
  }

  configure(settings = {}) {
    const previousPreset = this.settings.milkdropPreset;
    this.settings = {
      ...this.settings,
      milkdropPreset: settings.milkdropPreset || 'off',
      milkdropReaction: ['music', 'mixed', 'arrows'].includes(settings.milkdropReaction)
        ? settings.milkdropReaction
        : 'music',
      milkdropMusicInfluence: Number(
        settings.milkdropMusicInfluence ?? this.settings.milkdropMusicInfluence
      ),
      milkdropArrowInfluence: Number(
        settings.milkdropArrowInfluence ?? this.settings.milkdropArrowInfluence
      ),
      threeJsThemeOptions: settings.threeJsThemeOptions || this.settings.threeJsThemeOptions,
      milkdropIntensity: Number(settings.milkdropIntensity ?? this.settings.milkdropIntensity),
      milkdropScale: Number(settings.milkdropScale ?? this.settings.milkdropScale),
      milkdropBackgroundDim: Number(
        settings.milkdropBackgroundDim ?? this.settings.milkdropBackgroundDim
      ),
      milkdropQuality: settings.milkdropQuality || this.settings.milkdropQuality,
      milkdropFPS: Number(settings.milkdropFPS ?? this.settings.milkdropFPS),
      milkdropReduceFlashes: settings.milkdropReduceFlashes === true
    };

    const presetChanged = previousPreset !== this.settings.milkdropPreset;
    if (presetChanged) this.resolveSongPreset();
    if (this.threeJsVisualizer && this.resolvedPresetId.startsWith('threejs-')) {
      const themeId = this.resolvedPresetId.slice('threejs-'.length);
      for (const [optionId, valueId] of Object.entries(
        this.settings.threeJsThemeOptions[themeId] || {}
      )) {
        this.threeJsVisualizer.setOption(optionId, valueId);
      }
    }
    this.applyAppearance();
    if (this.previewActive) {
      if (
        presetChanged &&
        (this.settings.milkdropPreset === 'off' ||
          this.settings.milkdropPreset === 'random' ||
          this.settings.milkdropPreset !== this.previewPresetId)
      ) {
        this.stopPreview();
      }
      return;
    }
    if (!this.gameplayActive || this.settings.milkdropPreset === 'off' || audioManager.paused) {
      if (this.renderMode === 'gameplay') this.stopRenderer();
      return;
    }
    void this.startGameplay();
  }

  setGameplayActive(active, trackToken = '') {
    const nextTrackToken = String(trackToken || '');
    if (nextTrackToken && nextTrackToken !== this.trackToken) {
      this.trackToken = nextTrackToken;
      this.resolveSongPreset();
    }
    this.gameplayActive = Boolean(active);
    if (!this.gameplayActive) {
      this.previewActive = false;
      this.stopRenderer();
      return;
    }
    if (this.settings.milkdropPreset !== 'off' && !audioManager.paused) {
      void this.startGameplay();
    }
  }

  resolveSongPreset() {
    if (this.settings.milkdropPreset === 'random') {
      const index = Math.floor(Math.random() * DYNAMIC_PRESET_IDS.length);
      this.resolvedPresetId = DYNAMIC_PRESET_IDS[index];
    } else {
      this.resolvedPresetId = this.settings.milkdropPreset;
    }
  }

  getThreeJsThemeOptions(themeId) {
    if (!THREEJS_THEME_IDS.has(themeId)) return Promise.resolve([]);
    return Promise.resolve(THREEJS_THEME_OPTIONS[themeId] || []);
  }

  setThreeJsOption(optionId, valueId) {
    this.threeJsVisualizer?.setOption(optionId, valueId);
  }

  setArrowActivity(activity) {
    this.arrowActivity.bass = Math.max(0, Math.min(1, Number(activity?.bass) || 0));
    this.arrowActivity.mid = Math.max(0, Math.min(1, Number(activity?.mid) || 0));
    this.arrowActivity.high = Math.max(0, Math.min(1, Number(activity?.high) || 0));
  }

  getArrowAnalyser(context) {
    if (this.arrowAnalyserContext === context && this.arrowAnalyser) return this.arrowAnalyser;

    const frequencyBinCount = 1024;
    const activitySource = this;
    this.arrowAnalyserContext = context;
    this.arrowAnalyser = {
      context,
      frequencyBinCount,
      getByteFrequencyData(frequencyData) {
        frequencyData.fill(0);
        const nyquist = context.sampleRate / 2;
        const fillBand = (lowHz, highHz, value) => {
          const start = Math.max(0, Math.floor((lowHz / nyquist) * frequencyData.length));
          const end = Math.min(
            frequencyData.length,
            Math.ceil((highHz / nyquist) * frequencyData.length)
          );
          frequencyData.fill(Math.round(value * 255), start, end);
        };
        const activity = activitySource.arrowActivity;
        fillBand(20, 250, activity.bass);
        fillBand(250, 4000, activity.mid);
        fillBand(4000, 16000, activity.high);
      }
    };
    return this.arrowAnalyser;
  }

  getMixedAnalyser(context, musicAnalyser) {
    if (
      this.mixedAnalyserContext === context &&
      this.mixedAnalyserSource === musicAnalyser &&
      this.mixedAnalyser
    ) {
      return this.mixedAnalyser;
    }

    const activitySource = this;
    const frequencyBinCount = musicAnalyser.frequencyBinCount || 1024;
    const nyquist = context.sampleRate / 2;
    const bassStart = Math.ceil((20 / nyquist) * frequencyBinCount);
    const bassEnd = Math.ceil((250 / nyquist) * frequencyBinCount);
    const midEnd = Math.ceil((4000 / nyquist) * frequencyBinCount);
    const highEnd = Math.ceil((16000 / nyquist) * frequencyBinCount);
    this.mixedAnalyserContext = context;
    this.mixedAnalyserSource = musicAnalyser;
    this.mixedAnalyser = {
      context,
      frequencyBinCount,
      getByteFrequencyData(frequencyData) {
        musicAnalyser.getByteFrequencyData(frequencyData);
        const musicGain = Math.max(
          0,
          Math.min(1, Number(activitySource.settings.milkdropMusicInfluence) / 100)
        );
        const arrowGain = Math.max(
          0,
          Math.min(1, Number(activitySource.settings.milkdropArrowInfluence) / 100)
        );
        const activity = activitySource.arrowActivity;

        for (let index = 0; index < frequencyData.length; index++) {
          let arrowValue = 0;
          if (index >= bassStart && index < bassEnd) arrowValue = activity.bass;
          else if (index >= bassEnd && index < midEnd) arrowValue = activity.mid;
          else if (index >= midEnd && index < highEnd) arrowValue = activity.high;
          frequencyData[index] = Math.round(
            Math.min(255, frequencyData[index] * musicGain + arrowValue * 255 * arrowGain)
          );
        }
      }
    };
    return this.mixedAnalyser;
  }

  getGameplayAnalyser(context, musicAnalyser) {
    if (this.settings.milkdropReaction === 'arrows') return this.getArrowAnalyser(context);
    if (this.settings.milkdropReaction === 'mixed') {
      return this.getMixedAnalyser(context, musicAnalyser);
    }
    return musicAnalyser;
  }

  async startGameplay() {
    if (
      !this.gameplayActive ||
      this.previewActive ||
      this.settings.milkdropPreset === 'off' ||
      audioManager.paused ||
      document.hidden
    ) {
      return;
    }
    const requestId = ++this.generation;
    if (!this.resolvedPresetId) this.resolveSongPreset();
    if (this.resolvedPresetId.startsWith('threejs-')) {
      void this.startThreeJsGameplay(this.resolvedPresetId.slice('threejs-'.length));
      return;
    }
    const stage = document.getElementById('sm-micro');
    const connection = audioManager.getAudioAnalysisConnection();
    if (!stage || !connection) {
      this.stopRenderer();
      return;
    }

    const presetId = this.resolvedPresetId;
    const reusable =
      this.renderMode === 'gameplay' &&
      this.visualizer &&
      this.audioContext === connection.context &&
      this.audioSource === connection.outputNode;
    if (reusable) {
      this.moveCanvasTo(stage, 'gameplay');
      this.applyAppearance();
      this.resize();
      if (this.currentPresetId !== presetId) {
        const preset = await loadPreset(presetId);
        if (
          requestId !== this.generation ||
          this.previewActive ||
          !this.gameplayActive ||
          audioManager.paused
        ) {
          return;
        }
        try {
          this.visualizer.loadPreset(preset, this.blendSeconds());
          this.currentPresetId = presetId;
        } catch (error) {
          this.handleFailure(error);
          return;
        }
      }
      this.startRenderLoop();
      return;
    }

    this.stopRenderer();
    const generation = ++this.generation;
    try {
      const [api, preset] = await Promise.all([loadEngine(), loadPreset(presetId)]);
      if (
        generation !== this.generation ||
        !this.gameplayActive ||
        this.previewActive ||
        audioManager.paused
      ) {
        return;
      }
      this.createRenderer({
        api,
        context: connection.context,
        source: connection.outputNode,
        target: stage,
        preset,
        presetId,
        mode: 'gameplay',
        ownsAudioContext: false
      });
    } catch (error) {
      if (generation === this.generation) this.handleFailure(error);
    }
  }

  async startThreeJsGameplay(themeId) {
    if (!THREEJS_THEME_IDS.has(themeId)) return;
    const stage = document.getElementById('sm-micro');
    const connection = audioManager.getAudioAnalysisConnection();
    if (!stage || !connection) {
      this.stopRenderer();
      return;
    }

    const presetId = `threejs-${themeId}`;
    const reusable =
      this.renderMode === 'gameplay' &&
      this.threeJsVisualizer &&
      this.audioContext === connection.context &&
      this.audioSource === connection.outputNode;
    if (reusable) {
      const themeOptions = this.settings.threeJsThemeOptions[themeId] || {};
      this.threeJsVisualizer.setAnalyser(
        this.getGameplayAnalyser(connection.context, connection.outputNode)
      );
      if (this.currentPresetId !== presetId) {
        this.threeJsVisualizer.setTheme(themeId, themeOptions);
      } else {
        for (const [optionId, valueId] of Object.entries(themeOptions)) {
          this.threeJsVisualizer.setOption(optionId, valueId);
        }
      }
      this.currentPresetId = presetId;
      configureThreeJsGameplay(this.threeJsVisualizer, this.settings);
      this.applyAppearance();
      this.setStatus('');
      return;
    }

    this.stopRenderer();
    const generation = ++this.generation;
    let visualizer = null;
    try {
      const api = await loadThreeJsEngine();
      if (
        generation !== this.generation ||
        !this.gameplayActive ||
        this.previewActive ||
        audioManager.paused ||
        document.hidden
      ) {
        return;
      }

      const pixelRatio = Math.min(Number(globalThis.devicePixelRatio) || 1, 1);
      visualizer = new api.Visualizer(stage, {
        analyser: this.getGameplayAnalyser(connection.context, connection.outputNode),
        theme: themeId,
        themeOptions: this.settings.threeJsThemeOptions[themeId] || {},
        pixelRatio,
        quality: threeJsQuality(this.settings.milkdropQuality),
        fps: this.settings.milkdropReduceFlashes ? 30 : Math.min(30, this.settings.milkdropFPS),
        autoStart: false
      });
      configureThreeJsGameplay(visualizer, this.settings);
      visualizer.start();
      this.canvas = visualizer.engine.canvas;
      this.canvas.className = 'sm-threejs-canvas is-threejs-gameplay';
      this.canvas.setAttribute('aria-hidden', 'true');
      this.threeJsVisualizer = visualizer;
      this.target = stage;
      this.renderMode = 'gameplay';
      this.audioContext = connection.context;
      this.audioSource = connection.outputNode;
      this.ownsAudioContext = false;
      this.currentPresetId = presetId;
      this.applyAppearance();
      this.setStatus('');
    } catch (error) {
      visualizer?.dispose();
      if (generation === this.generation) this.handleFailure(error);
    }
  }

  async preview(presetId, target) {
    if (!MILKDROP_PRESETS.some((preset) => preset.id === presetId) || !target) return;
    this.previewActive = true;
    this.stopRenderer();
    this.previewPresetId = presetId;
    const generation = ++this.generation;
    let context = null;
    let source = null;
    let ownsAudioContext = false;

    try {
      const liveConnection =
        this.gameplayActive && !audioManager.paused
          ? audioManager.getAudioAnalysisConnection()
          : null;
      if (liveConnection) {
        context = liveConnection.context;
        source = liveConnection.outputNode;
        this.previewUsesLiveAudio = true;
      } else {
        this.previewUsesLiveAudio = false;
        const AudioContext = audioContextClass();
        if (!AudioContext) throw new Error('AudioContext no está disponible.');
        context = new AudioContext();
        ownsAudioContext = true;
        const mix = context.createGain();
        mix.gain.value = 0.12;
        const tones = [55, 110, 165].map((frequency, index) => {
          const oscillator = context.createOscillator();
          oscillator.type = index === 1 ? 'triangle' : 'sawtooth';
          oscillator.frequency.value = frequency;
          oscillator.detune.value = index * 6;
          oscillator.connect(mix);
          oscillator.start();
          this.previewOscillators.push(oscillator);
          return oscillator;
        });
        source = mix;
        if (context.state === 'suspended') await context.resume();
        if (generation !== this.generation) {
          tones.forEach((oscillator) => oscillator.stop());
          await context.close();
          this.previewOscillators = [];
          return;
        }
      }

      const [api, preset] = await Promise.all([loadEngine(), loadPreset(presetId)]);
      if (generation !== this.generation || !this.previewActive) {
        if (ownsAudioContext && context?.state !== 'closed') await context.close();
        return;
      }
      this.createRenderer({
        api,
        context,
        source,
        target,
        preset,
        presetId,
        mode: 'preview',
        ownsAudioContext
      });
    } catch (error) {
      if (generation === this.generation) this.handleFailure(error);
      if (ownsAudioContext && context?.state !== 'closed') {
        try {
          await context.close();
        } catch {
          /* Closing a failed preview context is best effort. */
        }
      }
    }
  }

  async previewThreeJs(themeId, target) {
    if (!THREEJS_THEME_IDS.has(themeId) || !target) return;
    this.previewActive = true;
    this.stopRenderer();
    this.previewPresetId = `threejs:${themeId}`;
    const generation = ++this.generation;
    let context = null;
    let analyser = null;
    let ownsAudioContext = false;
    let oscillators = [];

    try {
      const liveConnection =
        this.gameplayActive && !audioManager.paused
          ? audioManager.getAudioAnalysisConnection()
          : null;
      if (liveConnection) {
        context = liveConnection.context;
        analyser = liveConnection.outputNode;
        this.previewUsesLiveAudio = true;
      } else {
        const AudioContext = audioContextClass();
        if (!AudioContext) throw new Error('AudioContext no está disponible.');
        context = new AudioContext();
        ownsAudioContext = true;
        analyser = context.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;

        const mix = context.createGain();
        const silence = context.createGain();
        mix.gain.value = 0.12;
        silence.gain.value = 0;
        const tones = [55, 110, 165].map((frequency, index) => {
          const oscillator = context.createOscillator();
          oscillator.type = index === 1 ? 'triangle' : 'sawtooth';
          oscillator.frequency.value = frequency;
          oscillator.detune.value = index * 6;
          oscillator.connect(mix);
          oscillator.start();
          oscillators.push(oscillator);
          return oscillator;
        });
        mix.connect(analyser);
        analyser.connect(silence);
        silence.connect(context.destination);
        if (context.state === 'suspended') await context.resume();
        if (generation !== this.generation) {
          tones.forEach((oscillator) => oscillator.stop());
          await context.close();
          return;
        }
        this.previewUsesLiveAudio = false;
        this.previewOscillators = oscillators;
      }

      this.audioContext = context;
      this.audioSource = analyser;
      this.ownsAudioContext = ownsAudioContext;
      this.target = target;
      this.renderMode = 'preview';

      const api = await loadThreeJsEngine();
      if (generation !== this.generation || !this.previewActive) {
        if (ownsAudioContext && context?.state !== 'closed') {
          oscillators.forEach((oscillator) => {
            try {
              oscillator.stop();
            } catch {
              /* The oscillator may already have stopped. */
            }
          });
          await context.close();
        }
        return;
      }

      const visualizer = new api.Visualizer(target, {
        analyser,
        theme: themeId,
        themeOptions: this.settings.threeJsThemeOptions[themeId] || {},
        pixelRatio: Math.min(Number(globalThis.devicePixelRatio) || 1, 1),
        quality: 'low',
        fps: 24
      });
      this.canvas = visualizer.engine.canvas;
      this.canvas.className = 'sm-threejs-canvas is-threejs-preview';
      this.canvas.setAttribute('aria-hidden', 'true');
      this.threeJsVisualizer = visualizer;
      this.applyAppearance();
      this.setStatus('');
    } catch (error) {
      if (generation === this.generation) this.handleFailure(error);
      if (ownsAudioContext && context?.state !== 'closed') {
        oscillators.forEach((oscillator) => {
          try {
            oscillator.stop();
          } catch {
            /* The oscillator may already have stopped. */
          }
        });
        try {
          await context.close();
        } catch {
          /* Closing a failed preview context is best effort. */
        }
      }
    }
  }

  stopPreview() {
    if (!this.previewActive) return;
    this.previewActive = false;
    this.previewPresetId = '';
    this.stopRenderer();
    if (this.gameplayActive && !audioManager.paused) void this.startGameplay();
  }

  createRenderer({ api, context, source, target, preset, presetId, mode, ownsAudioContext }) {
    const canvas = document.createElement('canvas');
    canvas.className = 'sm-milkdrop-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    target.appendChild(canvas);
    if (!canvas.getContext('webgl2')) {
      canvas.remove();
      throw new Error('WebGL 2 no está disponible en este dispositivo.');
    }

    const bounds = target.getBoundingClientRect();
    const scale = rendererScale(this.settings.milkdropQuality);
    const width = Math.max(1, Math.round(bounds.width * scale));
    const height = Math.max(1, Math.round(bounds.height * scale));
    const meshSize = mode === 'preview' ? 32 : 48;
    this.canvas = canvas;
    this.target = target;
    this.renderMode = mode;
    this.audioContext = context;
    this.audioSource = source;
    this.ownsAudioContext = ownsAudioContext;
    const visualizer = api.createVisualizer(context, canvas, {
      width,
      height,
      // Butterchurn's screen viewport ignores pixelRatio; scale both renderer dimensions instead.
      pixelRatio: 1,
      textureRatio: 1,
      meshWidth: meshSize,
      meshHeight: meshSize
    });

    this.visualizer = visualizer;
    this.currentPresetId = presetId;
    visualizer.connectAudio(source);
    visualizer.loadPreset(preset, this.blendSeconds());
    this.moveCanvasTo(target, mode);
    this.applyAppearance();
    this.resize();
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(this.boundResize);
      this.resizeObserver.observe(target);
    }
    window.addEventListener('resize', this.boundResize, { passive: true });
    this.startRenderLoop();
    if (mode === 'preview') this.setStatus('');
  }

  moveCanvasTo(target, mode) {
    if (!this.canvas || !target) return;
    this.target?.classList.remove('is-milkdrop-preview');
    this.target = target;
    this.renderMode = mode;
    this.canvas.classList.toggle('is-milkdrop-gameplay', mode === 'gameplay');
    target.appendChild(this.canvas);
    if (mode === 'preview') target.classList.add('is-milkdrop-preview');
  }

  resize() {
    if (!this.canvas || !this.visualizer || !this.target) return;
    const bounds = this.target.getBoundingClientRect();
    const scale = rendererScale(this.settings.milkdropQuality);
    const width = bounds.width;
    const height = bounds.height;

    if (this.renderMode === 'gameplay' && width > 0 && height > 0) {
      // Match the drawing buffer to the full playfield. Butterchurn derives
      // aspectx/aspecty from these dimensions; forcing a 4:3 buffer shrank
      // widescreen output and gave circular elements the wrong correction.
      this.canvas.style.inset = '0';
      this.canvas.style.left = '';
      this.canvas.style.top = '';
      this.canvas.style.width = '';
      this.canvas.style.height = '';
    } else {
      this.canvas.style.inset = '';
      this.canvas.style.left = '';
      this.canvas.style.top = '';
      this.canvas.style.width = '';
      this.canvas.style.height = '';
    }

    this.visualizer.setRendererSize(
      Math.max(1, Math.round(width * scale)),
      Math.max(1, Math.round(height * scale))
    );
  }

  applyAppearance() {
    if (this.canvas) {
      this.canvas.style.opacity = String(
        Math.max(0, Math.min(100, this.settings.milkdropIntensity)) / 100
      );
      this.canvas.style.filter = this.settings.milkdropReduceFlashes
        ? 'saturate(0.65) contrast(0.82)'
        : 'none';
      this.canvas.style.setProperty(
        '--sm-milkdrop-display-scale',
        String(Math.max(60, Math.min(100, this.settings.milkdropScale)) / 100)
      );
      this.canvas.style.setProperty(
        '--sm-threejs-display-scale',
        String(Math.max(60, Math.min(100, this.settings.milkdropScale)) / 100)
      );
    }
    const stage = document.getElementById('sm-micro');
    this.dimLayer = document.getElementById('milkdrop-background-dim');
    if (this.dimLayer) {
      const activeInStage = this.renderMode === 'gameplay' && this.target === stage;
      this.dimLayer.style.opacity = activeInStage
        ? String(Math.max(0, Math.min(100, this.settings.milkdropBackgroundDim)) / 100)
        : '0';
    }
  }

  blendSeconds() {
    return this.settings.milkdropReduceFlashes ? 3.5 : 1.6;
  }

  startRenderLoop() {
    if (this.animationFrame || !this.visualizer) return;
    this.lastRenderAt = 0;
    const renderFrame = (timestamp) => {
      this.animationFrame = requestAnimationFrame(renderFrame);
      const requestedFPS = this.settings.milkdropReduceFlashes
        ? Math.min(30, this.settings.milkdropFPS)
        : this.settings.milkdropFPS;
      const interval = 1000 / (requestedFPS === 30 ? 30 : 60);
      if (timestamp - this.lastRenderAt < interval) return;
      this.lastRenderAt = timestamp;
      try {
        this.visualizer?.render();
      } catch (error) {
        this.handleFailure(error);
      }
    };
    this.animationFrame = requestAnimationFrame(renderFrame);
  }

  stopRenderer() {
    this.generation += 1;
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.boundResize);
    this.target?.classList.remove('is-milkdrop-preview');
    this.dimLayer?.style.setProperty('opacity', '0');
    const hadThreeJsVisualizer = Boolean(this.threeJsVisualizer);
    try {
      this.threeJsVisualizer?.dispose();
    } catch {
      /* The renderer may already be disposed after a WebGL failure. */
    }
    this.threeJsVisualizer = null;

    if (this.visualizer && this.audioSource) {
      try {
        this.visualizer.disconnectAudio(this.audioSource);
      } catch {
        /* The audio context may already have been closed by the browser. */
      }
    }
    this.previewOscillators.forEach((oscillator) => {
      try {
        oscillator.stop();
        oscillator.disconnect();
      } catch {
        /* The oscillator may already have stopped. */
      }
    });
    this.previewOscillators = [];

    if (this.canvas) {
      if (!hadThreeJsVisualizer) {
        const gl = this.canvas.getContext('webgl2');
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
      }
      this.canvas.remove();
    }
    if (this.ownsAudioContext && this.audioContext?.state !== 'closed') {
      this.audioContext?.close().catch(() => {});
    }
    this.canvas = null;
    this.visualizer = null;
    this.audioContext = null;
    this.audioSource = null;
    this.ownsAudioContext = false;
    this.previewUsesLiveAudio = false;
    this.target = null;
    this.renderMode = '';
    this.currentPresetId = '';
    this.dimLayer = null;
  }

  handleFailure(error) {
    console.warn('El visualizador quedó desactivado; continúa el fondo normal.', error);
    this.setStatus('No se pudo iniciar el visualizador; el fondo normal seguirá disponible.');
    const wasPreview = this.previewActive;
    this.previewActive = false;
    this.stopRenderer();
    if (wasPreview && this.gameplayActive && !audioManager.paused) {
      void this.startGameplay();
    }
  }

  setStatus(message) {
    window.dispatchEvent(new CustomEvent('stepmania-music-visualizer-status', { detail: message }));
  }
}

export const milkdropVisualizer = new MilkdropVisualizer();
