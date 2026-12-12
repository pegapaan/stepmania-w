// StepMania Game Engine - ES Module
// Main game rendering and input handling

import { Sprite } from './sprite.js?v=judgefont-vertical-20261125-1';
import { Actor } from './Actor.js?v=song-start-cache-reuse-20261212-1';
import { CanvasManager } from './canvasManager.js?v=song-start-cache-reuse-20261212-1';
import gameState from './gameState.js?v=diva-arrow-skin-20261212-1';
import { songManager } from './songManager.js?v=song-download-progress-20261212-1';
import { isVideoFileName } from './simfileParser.js';
import { ARROW_WIDTH, TARGETS_Y } from './config.js';
import { TAP_NOTE_POINTS, TIMING_WINDOWS, MISS_TIMING_INDEX } from './judgmentPolicy.js';
import { adjudicateColumnPress, advanceHold, startHold } from './columnPressAdjudication.js';
import { ScorePanel } from './score-panel.js?v=score-panel-visibility-20261212-1';
import { LoadingOverlay } from './loading-overlay.js?v=tomato-combo-digits-20261126-1';
import { secondsToBeats, beatsToSeconds } from './timing.js?v=diva-arrow-skin-20261212-1';
import { beatToNoteRow } from './timingData.js';
import { songClock } from './songClock.js';
import { GameOverModal } from './game-over-modal.js?v=song-download-progress-20261212-1';
import {
  drawMine,
  drawHoldBody,
  noteColorIndex,
  calculateNoteY,
  noteFieldY,
  noteSpanOnScreen,
  receptorY
} from './noteRenderer.js?v=song-start-cache-reuse-20261212-1';
import Judgment from './judgment.js?v=song-start-cache-reuse-20261212-1';
import { audioManager } from './audioManager.js?v=milkdrop-audio-tap-20261211-1';
import { musicVisualizer } from './musicVisualizer.js?v=milkdrop-visualizer-20261212-1';
import { inputManager } from './inputManager.js?v=milkdrop-visualizer-20261212-1';
import { readPlaySettings } from './playSettings.js?v=diva-arrow-skin-20261212-1';
import {
  difficultyLabel,
  difficultyPaletteKey
} from './difficultyLabels.js?v=tomato-combo-digits-20261126-1';

let milkdropVisualizerImport = null;
let milkdropVisualizerInstance = null;
let milkdropArrowReactionActive = false;

function ensureMilkdropVisualizer() {
  milkdropVisualizerImport ||= import('./milkdropVisualizer.js?v=diva-arrow-skin-20261212-1')
    .then((module) => {
      milkdropVisualizerInstance = module.milkdropVisualizer;
      return module;
    })
    .catch((error) => {
      milkdropVisualizerImport = null;
      throw error;
    });
  return milkdropVisualizerImport;
}

function configureMilkdropVisualizer(settings) {
  milkdropArrowReactionActive =
    settings.milkdropPreset !== 'off' && settings.milkdropReaction !== 'music';
  if (!milkdropArrowReactionActive) clearArrowVisualizerActivity();
  if (settings.milkdropPreset === 'off' && !milkdropVisualizerImport) return;
  void ensureMilkdropVisualizer()
    .then(({ milkdropVisualizer }) => milkdropVisualizer.configure(settings))
    .catch((error) => {
      console.warn('El visualizador no se pudo cargar; se conserva el fondo normal.', error);
      window.dispatchEvent(
        new CustomEvent('stepmania-milkdrop-status', {
          detail: 'No se pudo cargar el visualizador; el fondo normal seguirá disponible.'
        })
      );
    });
}

function setMilkdropGameplayActive(active, trackToken) {
  if (!milkdropVisualizerImport && readPlaySettings().milkdropPreset === 'off') return;
  void ensureMilkdropVisualizer()
    .then(({ milkdropVisualizer }) => milkdropVisualizer.setGameplayActive(active, trackToken))
    .catch((error) => {
      console.warn('El visualizador no se pudo cargar; se conserva el fondo normal.', error);
    });
}

function setMilkdropArrowActivity(activity) {
  milkdropVisualizerInstance?.setArrowActivity(activity);
}

// ============================================================================
// LOCAL STATE (rendering-specific, not shared)
// ============================================================================

/**
 * Current chart position in seconds, from songClock. Chart-relative: the
 * simfile #OFFSET is already applied, so this feeds secondsToBeats directly.
 */
let currentTime = 0;
const ARROW_VISUALIZER_PULSE_SECONDS = 0.16;
const arrowVisualizerActivity = { bass: 0, mid: 0, high: 0 };
const arrowVisualizerPeakActivity = { bass: 0, mid: 0, high: 0 };
// Score order: Marvelous, Perfect, Great, Good, Bad, Miss.
const ARROW_JUDGMENT_INFLUENCE = [1, 0.82, 0.62, 0.42, 0, 0];
let arrowVisualizerPulseElapsedSeconds = ARROW_VISUALIZER_PULSE_SECONDS;
const ARROW_LANE_BANDS = [
  [1, 0.2, 0.05],
  [0.25, 1, 0.12],
  [0.1, 0.3, 1],
  [0.7, 0.35, 0.8]
];

function registerArrowVisualizerHit(lane, tapNoteScore) {
  const judgmentInfluence = ARROW_JUDGMENT_INFLUENCE[tapNoteScore];
  if (!milkdropArrowReactionActive || !Number.isInteger(lane) || !judgmentInfluence) return;

  const laneIndex =
    ((lane % ARROW_LANE_BANDS.length) + ARROW_LANE_BANDS.length) % ARROW_LANE_BANDS.length;
  const laneInfluence = ARROW_LANE_BANDS[laneIndex];
  arrowVisualizerPeakActivity.bass = Math.max(
    arrowVisualizerPeakActivity.bass,
    laneInfluence[0] * judgmentInfluence
  );
  arrowVisualizerPeakActivity.mid = Math.max(
    arrowVisualizerPeakActivity.mid,
    laneInfluence[1] * judgmentInfluence
  );
  arrowVisualizerPeakActivity.high = Math.max(
    arrowVisualizerPeakActivity.high,
    laneInfluence[2] * judgmentInfluence
  );
  arrowVisualizerPulseElapsedSeconds = 0;
  updateArrowVisualizerPulse();
}

function updateArrowVisualizerActivity(deltaSeconds) {
  arrowVisualizerPulseElapsedSeconds = Math.min(
    ARROW_VISUALIZER_PULSE_SECONDS,
    arrowVisualizerPulseElapsedSeconds + Math.max(0, deltaSeconds)
  );
  updateArrowVisualizerPulse();
}

function updateArrowVisualizerPulse() {
  const intensity = Math.max(
    0,
    1 - arrowVisualizerPulseElapsedSeconds / ARROW_VISUALIZER_PULSE_SECONDS
  );
  arrowVisualizerActivity.bass = arrowVisualizerPeakActivity.bass * intensity;
  arrowVisualizerActivity.mid = arrowVisualizerPeakActivity.mid * intensity;
  arrowVisualizerActivity.high = arrowVisualizerPeakActivity.high * intensity;
  if (intensity === 0) {
    arrowVisualizerPeakActivity.bass = 0;
    arrowVisualizerPeakActivity.mid = 0;
    arrowVisualizerPeakActivity.high = 0;
  }
  setMilkdropArrowActivity(arrowVisualizerActivity);
}

function clearArrowVisualizerActivity() {
  arrowVisualizerPulseElapsedSeconds = ARROW_VISUALIZER_PULSE_SECONDS;
  arrowVisualizerPeakActivity.bass = 0;
  arrowVisualizerPeakActivity.mid = 0;
  arrowVisualizerPeakActivity.high = 0;
  updateArrowVisualizerPulse();
}

/** Speed overlay display timer (seconds remaining to show) */
let speedOverlayTimer = 0;
const SPEED_OVERLAY_DURATION = 1.5;

// ============================================================================
// CANVAS/RENDERING SETUP
// ============================================================================

// Frame timing
let lastFrameWallSeconds = 0;
let fpsWindowStartMs = 0;
let fpsWindowFrames = 0;

/** Cached, time-sorted chart index used by miss, autoplay and draw passes. */
let indexedNoteData = null;
let indexedTiming = null;
let chartNoteIndex = null;
let missNoteCursor = 0;
let autoplayNoteCursor = 0;
let lastMissThresholdBeat = -Infinity;
let lastAutoplayTime = -Infinity;

function lowerBound(values, target) {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (values[middle] < target) low = middle + 1;
    else high = middle;
  }
  return low;
}

function upperBound(values, target) {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (values[middle] <= target) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Build the chart's searchable timing index once when its data changes. */
function ensureChartNoteIndex(noteData = gameState.getNoteData()) {
  const timing = gameState.getTiming();
  if (indexedNoteData === noteData && indexedTiming === timing && chartNoteIndex) {
    return chartNoteIndex;
  }

  const source = Array.isArray(noteData) ? noteData : [];
  let notes = source;
  let isSorted = true;
  let previousBeat = Number.isFinite(Number(source[0]?.[0])) ? Number(source[0][0]) : -Infinity;
  for (let index = 1; index < source.length; index++) {
    const beat = Number(source[index][0]);
    if (!Number.isFinite(beat)) continue;
    if (beat < previousBeat) {
      isSorted = false;
      break;
    }
    previousBeat = beat;
  }
  if (!isSorted) {
    notes = source.slice().sort((left, right) => {
      const leftBeat = Number(left[0]);
      const rightBeat = Number(right[0]);
      if (!Number.isFinite(leftBeat)) return Number.isFinite(rightBeat) ? 1 : 0;
      if (!Number.isFinite(rightBeat)) return -1;
      return leftBeat - rightBeat;
    });
  }
  // Malformed beats were never visible or judgeable; omit them from the hot
  // loops so they cannot interfere with the monotonic search arrays.
  notes = notes.filter((note) => Number.isFinite(Number(note?.[0])));

  const beats = new Float64Array(notes.length);
  const endBeats = new Float64Array(notes.length);
  const prefixEndBeats = new Float64Array(notes.length);
  const seconds = new Float64Array(notes.length);
  const endSeconds = new Float64Array(notes.length);
  const prefixEndSeconds = new Float64Array(notes.length);
  let maxEndBeat = -Infinity;
  let maxEndSeconds = -Infinity;

  for (let index = 0; index < notes.length; index++) {
    const note = notes[index];
    const beat = Number(note[0]);
    const props = note[2] || {};
    const duration = Number(props.Duration);
    const endBeat =
      props.Type === 2 && Number.isFinite(duration) && duration > 0 ? beat + duration / 48 : beat;
    const noteSeconds = beatsToSeconds(beat);
    const noteEndSeconds = endBeat === beat ? noteSeconds : beatsToSeconds(endBeat);

    beats[index] = beat;
    endBeats[index] = endBeat;
    seconds[index] = noteSeconds;
    endSeconds[index] = noteEndSeconds;
    maxEndBeat = Math.max(maxEndBeat, endBeat);
    maxEndSeconds = Math.max(maxEndSeconds, noteEndSeconds);
    prefixEndBeats[index] = maxEndBeat;
    prefixEndSeconds[index] = maxEndSeconds;
  }

  indexedNoteData = noteData;
  indexedTiming = timing;
  chartNoteIndex = {
    notes,
    beats,
    endBeats,
    prefixEndBeats,
    seconds,
    endSeconds,
    prefixEndSeconds
  };
  missNoteCursor = 0;
  autoplayNoteCursor = 0;
  lastMissThresholdBeat = -Infinity;
  lastAutoplayTime = -Infinity;
  return chartNoteIndex;
}

function visibleNoteRange(index, options) {
  const { isCmod, musicBeat, musicSeconds, scrollSpeed, scrollBPM, direction, receptor, height } =
    options;
  const margin = 100;
  const sign = direction === 'down' ? -1 : 1;
  let values;
  let prefixEnds;
  let minVisible;
  let maxVisible;

  if (isCmod) {
    const pixelsPerSecond = Math.max(1, (scrollBPM / 60) * ARROW_WIDTH) * sign;
    const firstSeconds = musicSeconds + (-margin - receptor) / pixelsPerSecond;
    const lastSeconds = musicSeconds + (height + margin - receptor) / pixelsPerSecond;
    minVisible = Math.min(firstSeconds, lastSeconds);
    maxVisible = Math.max(firstSeconds, lastSeconds);
    values = index.seconds;
    prefixEnds = index.prefixEndSeconds;
  } else {
    const pixelsPerBeat = Math.max(1, ARROW_WIDTH * scrollSpeed) * sign;
    const firstBeat = musicBeat + (-margin - receptor) / pixelsPerBeat;
    const lastBeat = musicBeat + (height + margin - receptor) / pixelsPerBeat;
    minVisible = Math.min(firstBeat, lastBeat);
    maxVisible = Math.max(firstBeat, lastBeat);
    values = index.beats;
    prefixEnds = index.prefixEndBeats;
  }

  return {
    start: lowerBound(prefixEnds, minVisible),
    end: upperBound(values, maxVisible)
  };
}

// The play view can resize the stage without resizing the browser window.
// Keep the canvas backing store in sync with that layout change.
let stageResizeObserver = null;

// Column info will be set after canvas initialization
let colInfos = [];

// Hold note tracking
/** @type {Object<number, Object>} */
const activeHolds = {};

/**
 * Health lost when a hold is dropped. Native dance
 * LifePercentChangeLetGo is -8%, and that drop does not break the combo
 * or rewrite the head judgment.
 */
const HOLD_LET_GO_HEALTH = 8;

const imgDir = new URL('../img/', import.meta.url).href;

// ============================================================================
// SCORING
// ============================================================================

/**
 * Handle a tap note score judgment
 * @param {number} tapNoteScore - Judgment index: 0=Marvelous, 1=Perfect, 2=Great,
 *   3=Good, 4=Bad, 5=Miss.
 * @param {number} lane - Chart lane: 0=left, 1=down, 2=up, 3=right.
 */
function handleTapNoteScore(tapNoteScore, lane) {
  registerArrowVisualizerHit(lane, tapNoteScore);

  // Update gameState scores
  gameState.incrementScore(tapNoteScore);
  gameState.addPoints(TAP_NOTE_POINTS[tapNoteScore]);

  // Apply judgment for combo and gamified score
  const { combo, multiplier } = gameState.applyJudgment(tapNoteScore);

  // Apply health change based on judgment
  gameState.applyHealthChange(tapNoteScore);

  // Update score panel component
  const scores = gameState.getTapNoteScores();
  const noteData = gameState.getNoteData();
  ScorePanel.update(tapNoteScore, scores, gameState.getActualPoints(), noteData.length, {
    combo,
    multiplier,
    score: gameState.getScore(),
    maxCombo: gameState.getMaxCombo()
  });

  // Show judgment via Judgment module
  Judgment.showTapNote(tapNoteScore);
}

let targets = [];
let explosions = [];
let explosionFrameElapsed = [];
const receptorImageUrls = {
  classic: imgDir + 'down-note.png?v=down-note-default-20261124-1',
  tomatoes: imgDir + 'down-target-tomatoes.png?v=tomato-receptor-20261124-1',
  pastel: imgDir + 'down-note-pastel.png?v=pastel-arrow-skin-20261127-1',
  dropout: imgDir + 'down-note-dropout.png?v=dropout-arrow-skin-20261127-1',
  diva: imgDir + 'arrow-skin-diva.png?v=diva-arrow-skin-20261212-1'
};
const DROPOUT_RECEPTOR_FRAME = 2;
const GRAY_ARROW_RECEPTOR_SKINS = new Set(['classic', 'pastel']);
const RECEPTOR_OUTLINE_SCALE = 1.16;
const DIVA_FRAME_SIZE = 512;

function receptorBaseScale() {
  return activeArrowSkin === 'diva' ? ARROW_WIDTH / DIVA_FRAME_SIZE : 1;
}

/**
 * Initialize actors after canvas is ready
 */
function initializeActors() {
  colInfos = CanvasManager.getColumnInfos();

  targets = [];
  colInfos.forEach(function (colInfo, col) {
    const targetProps =
      activeArrowSkin === 'tomatoes' || activeArrowSkin === 'diva'
        ? { ...colInfo, rotation: 0 }
        : { ...colInfo };
    if (activeArrowSkin === 'dropout') targetProps.frameIndex = DROPOUT_RECEPTOR_FRAME;
    if (activeArrowSkin === 'diva') {
      targetProps.frameIndex = col;
      targetProps.scaleX = receptorBaseScale();
      targetProps.scaleY = receptorBaseScale();
    }
    const receptorFrameCount =
      activeArrowSkin === 'diva'
        ? 4
        : ['classic', 'pastel', 'dropout'].includes(activeArrowSkin)
          ? 8
          : 3;
    targets.push(
      new Actor(
        receptorImageUrls[activeArrowSkin] || receptorImageUrls.classic,
        {
          frameWidth: activeArrowSkin === 'diva' ? DIVA_FRAME_SIZE : 64,
          frameHeight: activeArrowSkin === 'diva' ? DIVA_FRAME_SIZE : 64,
          numFrames: receptorFrameCount
        },
        targetProps
      )
    );
  });

  explosions = [];
  explosionFrameElapsed = [];
  colInfos.forEach(function (colInfo) {
    const isBunnySkin = activeArrowSkin === 'bunny';
    const isTomatoSkin = activeArrowSkin === 'tomatoes';
    const hasAnimatedExplosion = isBunnySkin || isTomatoSkin;
    const explosion = new Actor(
      isBunnySkin
        ? imgDir + 'bunny-hit-explosion.png?v=bunny-hit-explosion-20261126-1'
        : isTomatoSkin
          ? imgDir + 'tomato-hit-explosion.png?v=tomato-hit-explosion-20261127-1'
          : imgDir + 'down-explosion.png',
      hasAnimatedExplosion
        ? {
            frameWidth: isBunnySkin ? BUNNY_EXPLOSION_FRAME_SIZE : TOMATO_EXPLOSION_FRAME_SIZE,
            frameHeight: isBunnySkin ? BUNNY_EXPLOSION_FRAME_SIZE : TOMATO_EXPLOSION_FRAME_SIZE,
            numFrames: 8,
            framesPerRow: 4
          }
        : { frameWidth: 64, frameHeight: 64, numFrames: 1 },
      hasAnimatedExplosion ? { ...colInfo, rotation: 0 } : colInfo
    );
    explosions.push(explosion);
    explosionFrameElapsed.push(0);
    const explosionScale = getExplosionBaseScale();
    explosion.set({ alpha: 0, scaleX: explosionScale, scaleY: explosionScale });
  });

  // Update judgment position
  Judgment.updatePosition();
}

const SKIN_EXPLOSION_FPS = 24;
const SKIN_EXPLOSION_DURATION = 8 / SKIN_EXPLOSION_FPS;
const BUNNY_EXPLOSION_FRAME_SIZE = 512;
const TOMATO_EXPLOSION_FRAME_SIZE = 443.5;

function getExplosionBaseScale() {
  if (activeArrowSkin === 'bunny') {
    return (ARROW_WIDTH * 1.25) / BUNNY_EXPLOSION_FRAME_SIZE;
  }
  if (activeArrowSkin === 'tomatoes') {
    return (ARROW_WIDTH * 1.25) / TOMATO_EXPLOSION_FRAME_SIZE;
  }
  return 1;
}

function triggerExplosion(col, { scale = 1.1, expandSeconds = 0.1, fadeSeconds = 0.1 } = {}) {
  const explosion = explosions[col];
  if (!explosion) return;

  const baseScale = getExplosionBaseScale();
  explosion
    .stop()
    .set({ scaleX: baseScale, scaleY: baseScale, alpha: 1, frameIndex: 0 })
    .animate({ scaleX: baseScale * scale, scaleY: baseScale * scale }, expandSeconds)
    .animate({ alpha: 0 }, fadeSeconds);
  explosionFrameElapsed[col] = 0;
}

const BUNNY_FRAME_SIZE = 443.5;
const BUNNY_ANIMATION_FPS = 12;
const BURROW_RECEPTOR_FRAME_SIZE = 1254;
const BURROW_RECEPTOR_SIZE = 72;
const burrowReceptorSprite = Sprite(
  imgDir + 'rabbit-burrow-receptor.png?v=burrow-receptor-20261126-1',
  {
    frameWidth: BURROW_RECEPTOR_FRAME_SIZE,
    frameHeight: BURROW_RECEPTOR_FRAME_SIZE,
    numFrames: 1
  }
);
const noteSprites = {
  classic: Sprite(imgDir + 'down-note.png?v=down-note-default-20261124-1', {
    frameWidth: 64,
    frameHeight: 64,
    numFrames: 8
  }),
  tomatoes: Sprite(imgDir + 'down-note-tomatoes.png?v=arrow-tomatoes-20261124-1', {
    frameWidth: 64,
    frameHeight: 64,
    numFrames: 8
  }),
  pastel: Sprite(imgDir + 'down-note-pastel.png?v=pastel-arrow-skin-20261127-1', {
    frameWidth: 64,
    frameHeight: 64,
    numFrames: 8
  }),
  dropout: Sprite(imgDir + 'down-note-dropout.png?v=dropout-arrow-skin-20261127-1', {
    frameWidth: 64,
    frameHeight: 64,
    numFrames: 8
  }),
  diva: Sprite(imgDir + 'arrow-skin-diva.png?v=diva-arrow-skin-20261212-1', {
    frameWidth: DIVA_FRAME_SIZE,
    frameHeight: DIVA_FRAME_SIZE,
    numFrames: 4
  }),
  bunny: Sprite(imgDir + 'running-bunny.png?v=running-bunny-20261126-1', {
    frameWidth: BUNNY_FRAME_SIZE,
    frameHeight: BUNNY_FRAME_SIZE,
    numFrames: 8,
    framesPerRow: 4
  })
};

// The classic and pastel note strips share a green arrow in frame three.
// Hold heads use that frame regardless of the chart's snap color.
const GREEN_HOLD_ARROW_FRAME = 2;
let activeArrowSkin = readPlaySettings().arrowSkin;
let activeLaneSkin = readPlaySettings().laneSkin;
let highwayOpacity = readPlaySettings().highwayOpacity / 100;

function bunnyAnimationFrame(seconds) {
  return Math.floor(Math.max(0, seconds) * BUNNY_ANIMATION_FPS) % 8;
}

function arrowSpriteScale() {
  if (activeArrowSkin === 'bunny') return ARROW_WIDTH / BUNNY_FRAME_SIZE;
  if (activeArrowSkin === 'diva') return ARROW_WIDTH / DIVA_FRAME_SIZE;
  return 1;
}

export function applyPlaySettings(settings = readPlaySettings()) {
  const nextArrowSkin = ['tomatoes', 'bunny', 'dropout', 'pastel', 'diva'].includes(
    settings.arrowSkin
  )
    ? settings.arrowSkin
    : 'classic';
  const arrowSkinChanged = nextArrowSkin !== activeArrowSkin;
  activeArrowSkin = nextArrowSkin;
  activeLaneSkin = settings.laneSkin === 'dirt' ? 'dirt' : 'black';
  if (arrowSkinChanged && targets.length > 0) initializeActors();
  const highwayOpacityValue = Number(settings.highwayOpacity);
  highwayOpacity = Number.isFinite(highwayOpacityValue)
    ? Math.max(0, Math.min(100, highwayOpacityValue)) / 100
    : 0.5;
  const opacityValue = Number(settings.backgroundOpacity);
  const backgroundOpacity = Number.isFinite(opacityValue)
    ? Math.max(0, Math.min(100, opacityValue)) / 100
    : 0.3;
  const gameArea = document.getElementById('sm-micro');
  if (gameArea) {
    gameArea.style.setProperty('--sm-background-opacity', String(backgroundOpacity));
    gameArea.style.setProperty('--sm-background-dim-opacity', String(1 - backgroundOpacity));
  }
  musicVisualizer.setMode(settings.musicVisualizer);
  musicVisualizer.setAppearance(settings.musicVisualizerOpacity, settings.musicVisualizerBlendMode);
  configureMilkdropVisualizer(settings);
  gameState.setScrollMode(settings.scrollMode);
  gameState.setScrollDirection(settings.scrollDirection);
  gameState.setScrollSpeed(settings.scrollSpeed);
  gameState.setScrollBPM(settings.scrollBPM);
  gameState.setAutoplay(settings.autoplay);
  updateSpeedChips();
}

window.addEventListener('stepmania-play-settings-change', (event) => {
  applyPlaySettings(event.detail || readPlaySettings());
});

function getBrowserAlertText() {
  const userAgent = navigator.userAgent;
  const isFirefox = userAgent.indexOf('Firefox') !== -1;
  const firefoxVersion = userAgent.match(/Firefox\/(\d+)/);

  if (isFirefox && firefoxVersion && parseInt(firefoxVersion[1]) < 20) {
    return 'Your version of Firefox is known to have incorrect audio sync. More info...';
  }
  const supportsAudio = !!document.createElement('audio').canPlayType;
  if (!supportsAudio) {
    return "Your browser doesn't support the HTML5 audio tag. More info...";
  }
  return '';
}

// Canvas is managed by CanvasManager

/**
 * Chart position in seconds, extrapolated to this instant instead of the
 * last rendered frame. Input arrives between frames, and judging it against
 * a stale frame time costs up to a frame of accuracy.
 *
 * @returns {number}
 */
function chartSecondsNow() {
  return songClock.timeAt(performance.now() / 1000) + gameState.getMusicOffset();
}

/**
 * Process player input for a column
 * @param {number} col - Column index (0=left, 1=down, 2=up, 3=right)
 */
function step(col) {
  const songSeconds = chartSecondsNow();
  const songBeats = secondsToBeats(songSeconds);
  const noteData = gameState.getNoteData();

  const { mineHitCount, hit, tapNoteScore } = adjudicateColumnPress({
    songSeconds,
    col,
    noteData,
    activeHolds,
    beatToSeconds: beatsToSeconds
  });

  for (let m = 0; m < mineHitCount; m++) {
    gameState.incrementMineHits();

    const currentPoints = gameState.getActualPoints();
    gameState.setActualPoints(Math.max(0, currentPoints - 10));

    gameState.breakCombo();

    ScorePanel.updatePercent(gameState.getActualPoints(), noteData.length, {
      combo: 0,
      score: gameState.getScore(),
      maxCombo: gameState.getMaxCombo()
    });

    gameState.applyDamage(15);
  }

  if (mineHitCount > 0) {
    triggerExplosion(col, { scale: 1.5, expandSeconds: 0.2, fadeSeconds: 0.3 });

    Judgment.showMineHit();
  } else if (hit) {
    handleTapNoteScore(tapNoteScore, col);

    triggerExplosion(col, {
      scale: 1.1,
      expandSeconds: 0.1,
      fadeSeconds: ['bunny', 'tomatoes'].includes(activeArrowSkin)
        ? SKIN_EXPLOSION_DURATION - 0.1
        : 0.1
    });
  } else {
    const target = targets[col];
    const receptorScale = receptorBaseScale();
    target
      .stop()
      .set({ scaleX: receptorScale * 0.5, scaleY: receptorScale * 0.5 })
      .animate({ scaleX: receptorScale, scaleY: receptorScale }, 0.2);

    let mineNearby = false;
    noteData.forEach(function (note) {
      const noteBeat = note[0];
      const noteCol = note[1];
      const noteProps = note[2];

      if (noteProps.Type === 'M' && noteCol === col) {
        const diff = Math.abs(noteBeat - songBeats);
        if (diff < 1.0 && diff > 0.1) {
          mineNearby = true;
        }
      }
    });

    if (mineNearby) {
      Judgment.showMineWarning();
    }
  }
}

// Function to add visual feedback to buttons
function addButtonFeedback(buttonId) {
  const button = document.getElementById(buttonId);
  if (button && button.addPressedFeedback) {
    button.addPressedFeedback();
  }
}

// Functions exported at end of file

/**
 * Update active hold notes (called each frame).
 * The head was already scored. This only decides Held vs LetGo.
 * @param {number} deltaSeconds
 */
function updateHolds(deltaSeconds) {
  const songBeats = secondsToBeats(currentTime);

  for (const col in activeHolds) {
    const hold = activeHolds[col];
    const keyHeld = inputManager.isColumnHeld(parseInt(col, 10));
    const { letGo, finished } = advanceHold(hold, { keyHeld, deltaSeconds, songBeats });

    if (letGo) {
      gameState.applyDamage(HOLD_LET_GO_HEALTH);
    }

    if (finished) {
      hold.note[2].holdCompleted = true;
      delete activeHolds[col];
    }
  }
}

/**
 * Main update loop - called each frame
 * @param {number} deltaSeconds - Time since last frame
 * @param {number} wallSeconds - Monotonic frame timestamp in seconds
 */
function update(deltaSeconds, wallSeconds) {
  const audioSeconds = songClock.update({
    audioTime: audioManager.currentTime,
    wallSeconds,
    paused: audioManager.paused,
    rate: audioManager.playbackRate
  });
  currentTime = audioSeconds + gameState.getMusicOffset();

  // Do not trigger video BGCHANGES while the ready overlay is paused. Loading
  // and resetting the chart can otherwise start the same conversion multiple
  // times before gameplay begins.
  if (!audioManager.paused) updateBackgroundChanges();

  const noteIndex = ensureChartNoteIndex(gameState.getNoteData());
  if (milkdropArrowReactionActive) updateArrowVisualizerActivity(deltaSeconds);

  // Process autoplay if enabled
  if (gameState.isAutoplay()) {
    processAutoplay(noteIndex);
  }

  updateHolds(deltaSeconds);

  targets.forEach(function (target) {
    target.update(deltaSeconds);
  });
  explosions.forEach(function (target) {
    target.update(deltaSeconds);
  });
  if (['bunny', 'tomatoes'].includes(activeArrowSkin)) {
    explosions.forEach(function (target, index) {
      if (target.props.alpha <= 0) {
        explosionFrameElapsed[index] = 0;
        target.props.frameIndex = 0;
        return;
      }

      explosionFrameElapsed[index] = Math.min(
        SKIN_EXPLOSION_DURATION,
        explosionFrameElapsed[index] + deltaSeconds
      );
      target.props.frameIndex = Math.min(
        7,
        Math.floor(explosionFrameElapsed[index] * SKIN_EXPLOSION_FPS)
      );
    });
  }
  Judgment.update(deltaSeconds);

  // The chart is sorted by beat, so only advance through newly overdue notes
  // instead of rescanning every note on every frame.
  const missIfOlderThanSeconds = currentTime - TIMING_WINDOWS[MISS_TIMING_INDEX];
  const missIfOlderThanBeat = secondsToBeats(missIfOlderThanSeconds);
  if (missIfOlderThanBeat < lastMissThresholdBeat) {
    missNoteCursor = lowerBound(noteIndex.beats, missIfOlderThanBeat);
  }
  lastMissThresholdBeat = missIfOlderThanBeat;
  while (
    missNoteCursor < noteIndex.notes.length &&
    noteIndex.beats[missNoteCursor] < missIfOlderThanBeat
  ) {
    const missedNote = noteIndex.notes[missNoteCursor];
    const noteProps = missedNote[2] || {};
    if (!gameState.isAutoplay() && !('tapNoteScore' in noteProps)) {
      noteProps.tapNoteScore = 5;
      if (noteProps.Type !== 'M') handleTapNoteScore(5, Number(missedNote[1]));
    }
    missNoteCursor++;
  }
}

/**
 * Process autoplay - auto-hit notes at perfect timing
 */
function processAutoplay(noteIndex) {
  const songSeconds = currentTime;
  if (songSeconds < lastAutoplayTime) {
    autoplayNoteCursor = lowerBound(noteIndex.seconds, songSeconds);
  }
  lastAutoplayTime = songSeconds;

  while (
    autoplayNoteCursor < noteIndex.notes.length &&
    noteIndex.seconds[autoplayNoteCursor] <= songSeconds
  ) {
    const note = noteIndex.notes[autoplayNoteCursor];
    const noteBeat = noteIndex.beats[autoplayNoteCursor];
    const noteCol = note[1];
    const noteProps = note[2];
    autoplayNoteCursor++;

    // Skip already judged notes
    if ('tapNoteScore' in noteProps) continue;

    // Skip mines in autoplay (don't hit them!)
    if (noteProps.Type === 'M') continue;

    // A hitch can make several notes due at once, so drain the whole overdue
    // range instead of processing just the nearest note.
    noteProps.tapNoteScore = 0; // Perfect

    if (noteProps.Type === 2 && noteProps.Duration) {
      startHold(activeHolds, noteCol, note, songSeconds, 0, true);
    }
    handleTapNoteScore(0, noteCol);

    triggerExplosion(noteCol, {
      scale: 1.1,
      expandSeconds: 0.1,
      fadeSeconds: ['bunny', 'tomatoes'].includes(activeArrowSkin)
        ? SKIN_EXPLOSION_DURATION - 0.1
        : 0.1
    });
  }
}

/**
 * Initialize managers (called once on startup)
 */
function initManagers(audioElement = null) {
  audioManager.init(audioElement);

  // Initialize InputManager and wire up game callbacks
  inputManager.init();
  inputManager.onStep((col) => {
    step(col);
    addButtonFeedback(col);
  });
  inputManager.onSpeedChange(changeScrollSpeed);
  inputManager.onScrollModeChange(() => {
    gameState.toggleScrollMode();
    showSpeedOverlay();
  });
  inputManager.onRateChange((direction) => {
    // 0.05× per press matches ITGmania's "rate mod" granularity. Clamping
    // happens inside audioManager.setPlaybackRate.
    const next = audioManager.playbackRate + direction * 0.05;
    audioManager.setPlaybackRate(next);
    showSpeedOverlay();
  });
  inputManager.onTogglePitchPreserve(() => {
    audioManager.setPlaybackRate(audioManager.playbackRate, !audioManager.preservesPitch);
    showSpeedOverlay();
  });
}

/**
 * Check and apply background changes based on current beat
 */
function updateBackgroundChanges() {
  const bgChanges = gameState.getBgChanges();
  if (!bgChanges || bgChanges.length === 0) return;

  const musicBeat = secondsToBeats(currentTime);

  for (let i = 0; i < bgChanges.length; i++) {
    const bgChange = bgChanges[i];
    if (bgChange.beat <= musicBeat && !bgChange.triggered) {
      bgChange.triggered = true;
      applyBackgroundChange(bgChange);
    }
  }
}

/**
 * Resolve a BGCHANGES filename against the song's music URL. Local packs hand
 * us blob: URLs that are already complete — appending them to a blob: base
 * yields an unfetchable URL.
 * @param {string} file
 * @returns {string}
 */
function resolveBgChangeUrl(file) {
  if (/^(https?:|blob:|data:)/i.test(file)) return file;
  const currentSongData = songManager.getCurrentSongData();
  if (!currentSongData || !currentSongData.url) return file;
  if (/^blob:/i.test(currentSongData.url)) return file;
  const baseUrl = currentSongData.url.substring(0, currentSongData.url.lastIndexOf('/') + 1);
  return baseUrl + file;
}

async function applyBackgroundChange(bgChange) {
  const gameArea = document.getElementById('sm-micro');
  const settings = readPlaySettings();
  gameArea.classList.toggle('no-background-images', !settings.loadBackgroundImages);

  if (bgChange.isNoBackground) {
    gameArea.style.backgroundImage = 'none';
  } else if (bgChange.isVideo || isVideoFileName(bgChange.file)) {
    if (!settings.loadBackgroundImages) gameArea.style.backgroundImage = 'none';
    return;
  } else {
    if (!settings.loadBackgroundImages) {
      gameArea.style.backgroundImage = 'none';
      return;
    }
    const imageUrl = resolveBgChangeUrl(bgChange.file);
    gameArea.style.backgroundImage =
      'linear-gradient(rgba(0, 0, 0, var(--sm-background-dim-opacity, 0.7)), ' +
      `rgba(0, 0, 0, var(--sm-background-dim-opacity, 0.7))), url(${imageUrl})`;
  }
}

/**
 * Step the scroll speed: 0.25× in XMod, 50 BPM in CMod.
 * @param {number} direction - -1 slower, +1 faster
 */
function changeScrollSpeed(direction) {
  if (gameState.getScrollMode() === 'cmod') {
    gameState.setScrollBPM(gameState.getScrollBPM() + direction * 50);
  } else {
    const newSpeed = Math.max(0.5, Math.min(8, gameState.getScrollSpeed() + direction * 0.25));
    gameState.setScrollSpeed(newSpeed);
  }
  showSpeedOverlay();
}

function updateSpeedChips() {
  const label = gameState.getScrollSpeedLabel();
  document.querySelectorAll('[data-speed-value]').forEach((el) => {
    el.textContent = label;
  });
}

function bindSpeedChips() {
  document.querySelectorAll('[data-speed-step]').forEach((btn) => {
    // Keep focus off the chip so Space still means play / pause.
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', () => {
      changeScrollSpeed(btn.getAttribute('data-speed-step') === 'down' ? -1 : 1);
    });
  });
  updateSpeedChips();
}

function showSpeedOverlay() {
  if (!gameplayActive) return;
  speedOverlayTimer = SPEED_OVERLAY_DURATION;
  updateSpeedChips();
}

function drawSpeedOverlay(deltaSeconds) {
  if (speedOverlayTimer <= 0) return;
  speedOverlayTimer -= deltaSeconds;

  const ctx = CanvasManager.ctx;
  const alpha = Math.min(1, speedOverlayTimer / 0.3);
  const scrollLabel = gameState.getScrollSpeedLabel();
  const canvasWidth = CanvasManager.width;

  // Show rate on a second line when it isn't 1.0×. The "pp" suffix means
  // pitch-preserved (Chrome/Safari/Firefox time-stretch); without it the
  // pitch slides up/down with the rate (classic chipmunk effect).
  const rate = audioManager.playbackRate;
  const showRate = Math.abs(rate - 1.0) > 0.001;
  const rateLabel = showRate
    ? `${rate.toFixed(2)}× ${audioManager.preservesPitch ? 'pp' : 'free'}`
    : null;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';

  const scrollWidth = ctx.measureText(scrollLabel).width;
  const rateWidth = rateLabel ? ctx.measureText(rateLabel).width : 0;
  const boxWidth = Math.max(scrollWidth, rateWidth) + 14;
  const boxHeight = rateLabel ? 60 : 30;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(canvasWidth - boxWidth - 20, 6, boxWidth + 6, boxHeight);

  ctx.fillStyle = gameState.getScrollMode() === 'cmod' ? '#4fc3f7' : '#fff';
  ctx.fillText(scrollLabel, canvasWidth - 10, 10);

  if (rateLabel) {
    ctx.fillStyle = audioManager.preservesPitch ? '#fbbf24' : '#f87171';
    ctx.fillText(rateLabel, canvasWidth - 10, 40);
  }

  ctx.restore();
}

/**
 * @param {number} deltaSeconds - Time since the previous frame
 */
let mobileReceptorLayoutKey = '';
let mobileReceptorTargetY = TARGETS_Y;

/** Place mobile upscroll receptors below the compact gameplay HUD. */
function getMobileReceptorTargetY() {
  const body = document.body;
  const isMobile = body.classList.contains('mobile');
  const isPlaying = body.classList.contains('is-playing');
  const layoutKey = [
    isMobile,
    isPlaying,
    window.innerWidth,
    window.innerHeight,
    CanvasManager.height,
    CanvasManager.scale
  ].join(':');
  if (layoutKey === mobileReceptorLayoutKey) return mobileReceptorTargetY;

  mobileReceptorLayoutKey = layoutKey;
  mobileReceptorTargetY = TARGETS_Y;
  if (!isMobile || !isPlaying) return mobileReceptorTargetY;

  const hud = document.getElementById('fullscreen-score');
  const canvas = CanvasManager.element;
  if (!hud || !canvas || CanvasManager.height <= 0) return mobileReceptorTargetY;

  const hudRect = hud.getBoundingClientRect();
  const canvasRect = canvas.getBoundingClientRect();
  const scaleY = canvasRect.height / CanvasManager.height;
  if (!Number.isFinite(scaleY) || scaleY <= 0) return mobileReceptorTargetY;

  const gap = 8;
  const arrowHalfHeight = (ARROW_WIDTH * scaleY) / 2;
  mobileReceptorTargetY = Math.max(
    TARGETS_Y,
    (hudRect.bottom + gap + arrowHalfHeight - canvasRect.top) / scaleY
  );
  return mobileReceptorTargetY;
}

function playfieldReceptorY() {
  const direction = gameState.getScrollDirection();
  const targetsY = direction !== 'down' ? getMobileReceptorTargetY() : TARGETS_Y;
  return receptorY(direction, CanvasManager.height, targetsY);
}

function drawGrayArrowReceptor(target) {
  const ctx = CanvasManager.ctx;
  const { x, y, scaleX, scaleY, rotation, alpha } = target.props;

  ctx.save();
  ctx.filter = 'grayscale(1) brightness(0) invert(1)';
  target.sprite.draw(
    ctx,
    0,
    x,
    y,
    scaleX * RECEPTOR_OUTLINE_SCALE,
    scaleY * RECEPTOR_OUTLINE_SCALE,
    rotation,
    alpha
  );
  ctx.restore();

  ctx.save();
  ctx.filter = 'grayscale(1)';
  target.draw();
  ctx.restore();
}

function draw(deltaSeconds) {
  if (!CanvasManager.ctx) return;

  const receptor = playfieldReceptorY();
  for (let i = 0; i < targets.length; i++) {
    if (targets[i]) targets[i].props.y = receptor;
    if (explosions[i]) explosions[i].props.y = receptor;
  }

  CanvasManager.clear();
  if (!stepmaniaInitOptions.embedded) {
    musicVisualizer.draw(currentTime, secondsToBeats(currentTime));
  }

  const musicBeat = secondsToBeats(currentTime);
  const lit = Math.abs(musicBeat - Math.round(musicBeat)) < 0.1;
  targets.forEach((target, col) => {
    target.props.frameIndex =
      activeArrowSkin === 'diva'
        ? col
        : GRAY_ARROW_RECEPTOR_SKINS.has(activeArrowSkin)
          ? 0
          : activeArrowSkin === 'dropout'
            ? DROPOUT_RECEPTOR_FRAME
            : lit
              ? 0
              : 1;
  });
  CanvasManager.drawHighway({
    receptor,
    direction: gameState.getScrollDirection(),
    lit,
    laneSkin: activeLaneSkin,
    opacity: highwayOpacity,
    held: [0, 1, 2, 3].map(
      (col) =>
        inputManager.isColumnHeld(col) || (!!activeHolds[col] && !activeHolds[col].wasDropped)
    )
  });

  targets.forEach(function (target) {
    if (activeArrowSkin === 'bunny') {
      const burrowScale = BURROW_RECEPTOR_SIZE / BURROW_RECEPTOR_FRAME_SIZE;
      burrowReceptorSprite.draw(
        CanvasManager.ctx,
        0,
        target.props.x,
        target.props.y,
        burrowScale * target.props.scaleX,
        burrowScale * target.props.scaleY,
        0,
        target.props.alpha
      );
    } else {
      if (activeArrowSkin === 'diva') {
        const ctx = CanvasManager.ctx;
        ctx.save();
        ctx.filter = 'grayscale(1)';
        target.draw();
        ctx.restore();
      } else if (GRAY_ARROW_RECEPTOR_SKINS.has(activeArrowSkin)) {
        drawGrayArrowReceptor(target);
      } else if (activeArrowSkin === 'dropout') {
        const ctx = CanvasManager.ctx;
        ctx.save();
        ctx.filter = 'grayscale(1)';
        target.draw();
        ctx.restore();
      } else {
        target.draw();
      }
    }
  });
  explosions.forEach(function (target) {
    target.draw();
  });

  drawNoteField();

  Judgment.draw();

  updateGameplayHud();

  // Draw autoplay indicator if enabled
  if (gameState.isAutoplay()) {
    CanvasManager.drawAutoplayIndicator();
  }

  // Draw combo counter
  CanvasManager.drawCombo(gameState.getCombo());

  // Draw speed overlay (fades out after speed change)
  drawSpeedOverlay(deltaSeconds);
}

let gameplayHudMetadataKey = null;
let gameplayHudElements = null;

function getGameplayHudElements() {
  if (gameplayHudElements) return gameplayHudElements;
  const panel = document.getElementById('fullscreen-score');
  if (!panel) return null;
  gameplayHudElements = {
    panel,
    title: document.getElementById('fs-song-title'),
    artist: document.getElementById('fs-song-artist'),
    lifeFill: document.getElementById('fs-life-fill'),
    progress: document.getElementById('fs-song-progress'),
    progressFill: document.getElementById('fs-progress-fill'),
    difficulty: document.getElementById('fs-difficulty-name'),
    level: document.getElementById('fs-difficulty-level')
  };
  return gameplayHudElements;
}

function updateGameplayHud() {
  const hud = getGameplayHudElements();
  if (!hud) return;

  const metadataKey = `${
    songManager.getCurrentSongKey() || ''
  }:${songManager.getCurrentDifficulty()}`;
  if (metadataKey !== gameplayHudMetadataKey) {
    gameplayHudMetadataKey = metadataKey;
    const song = songManager.getCurrentSongData() || {};
    const parsed = songManager.getCurrentParsedData() || {};
    const chart = songManager.getCurrentChart();
    if (hud.title) hud.title.textContent = parsed.title || song.title || '—';
    if (hud.artist) hud.artist.textContent = parsed.artist || song.artist || '';
    if (hud.difficulty)
      hud.difficulty.textContent = difficultyLabel(chart?.difficulty) || 'Dificultad';
    if (hud.level) hud.level.textContent = chart?.rating ?? chart?.meter ?? '—';
    if (hud.progress) hud.progress.dataset.difficulty = difficultyPaletteKey(chart?.difficulty);
  }

  const health = Math.max(0, Math.min(100, Number(gameState.getHealth()) || 0));
  if (hud.lifeFill) {
    hud.lifeFill.style.transform = `scaleX(${health / 100})`;
    hud.lifeFill.classList.toggle('is-full', health >= 100);
  }

  const duration = Number(audioManager.duration);
  const elapsed = Number(audioManager.currentTime);
  const progress =
    Number.isFinite(duration) && duration > 0 && Number.isFinite(elapsed)
      ? Math.max(0, Math.min(1, elapsed / duration))
      : 0;
  if (hud.progressFill) hud.progressFill.style.transform = `scaleX(${progress})`;
}

function updateGameplayHudLayout() {
  const hud = document.getElementById('fullscreen-score');
  const canvas = CanvasManager.element;
  const stage = canvas?.parentElement;
  if (!hud || !stage || !canvas) return;

  if (window.innerWidth <= 520) {
    hud.style.removeProperty('width');
    return;
  }

  const stageRect = stage.getBoundingClientRect();
  const canvasRect = canvas.getBoundingClientRect();
  // drawHighway uses 10% of the canvas width for the outer lane margin.
  const laneLeft = canvasRect.left + canvasRect.width * 0.1;
  const available = laneLeft - stageRect.left - 32;
  const width = Math.max(240, Math.min(window.innerWidth - 32, available));
  hud.style.width = `${width}px`;
}

/**
 * Draw the note field with all notes
 */
function drawNoteField() {
  const musicBeat = secondsToBeats(currentTime);
  const musicSeconds = currentTime;
  const scrollSpeed = gameState.getScrollSpeed();
  const scrollMode = gameState.getScrollMode();
  const scrollDirection = gameState.getScrollDirection();
  const receptor = playfieldReceptorY();
  const noteIndex = ensureChartNoteIndex(gameState.getNoteData());
  const arrowSize = ARROW_WIDTH;
  const isCmod = scrollMode === 'cmod';

  let cmodPxPerSec;
  if (isCmod) {
    // CMod spaces notes by clock time, so it reads the position directly
    // rather than converting through the beat. Going via the beat would
    // freeze the field for the length of every stop, because every moment
    // inside a stop maps back to the beat the stop began on.
    cmodPxPerSec = (gameState.getScrollBPM() / 60) * arrowSize;
  }

  const canvasHeight = CanvasManager.height;
  const range = visibleNoteRange(noteIndex, {
    isCmod,
    musicBeat,
    musicSeconds,
    scrollSpeed,
    scrollBPM: gameState.getScrollBPM(),
    direction: scrollDirection,
    receptor,
    height: canvasHeight
  });

  // The searchable window includes any earlier hold whose tail still reaches
  // the visible area, while taps and mines outside it never enter this loop.
  for (let i = range.start; i < range.end; i++) {
    const note = noteIndex.notes[i];
    const beat = noteIndex.beats[i];
    const col = note[1];
    const noteProps = note[2];
    if (!colInfos[col]) continue;
    const colInfo = colInfos[col];
    const beatUntilNote = beat - musicBeat;

    // Calculate note end beat for holds
    const noteEndBeat = noteIndex.endBeats[i];
    const beatUntilNoteEnd = noteEndBeat - musicBeat;

    let y, currentScrollSpeed, cmodInfo;

    if (isCmod) {
      const secondsUntilNote = noteIndex.seconds[i] - musicSeconds;
      y = noteFieldY(secondsUntilNote, cmodPxPerSec, receptor, scrollDirection);

      // Pixel-based culling for CMod. Downscroll puts upcoming notes above
      // the receptor, so either end of a hold can be the on-screen one.
      let noteEndY = y;
      if (noteEndBeat !== beat) {
        noteEndY = noteFieldY(
          noteIndex.endSeconds[i] - musicSeconds,
          cmodPxPerSec,
          receptor,
          scrollDirection
        );
      }
      if (!noteSpanOnScreen(y, noteEndY, canvasHeight)) continue;

      currentScrollSpeed = 0;
      cmodInfo = {
        musicSeconds,
        pxPerSec: cmodPxPerSec,
        noteEndSeconds: noteIndex.endSeconds[i]
      };
    } else {
      // XMod spacing is measured in beats and nothing else. The field
      // already scrolls faster through a fast section because beats pass
      // faster there; scaling the spacing by the live BPM on top of that
      // double-counts it and teleports every arrow on screen the instant
      // the BPM changes.
      currentScrollSpeed = scrollSpeed;
      y = calculateNoteY(beatUntilNote, arrowSize, currentScrollSpeed, receptor, scrollDirection);
      const noteEndY =
        noteEndBeat === beat
          ? y
          : calculateNoteY(
              beatUntilNoteEnd,
              arrowSize,
              currentScrollSpeed,
              receptor,
              scrollDirection
            );
      if (!noteSpanOnScreen(y, noteEndY, canvasHeight)) continue;
      cmodInfo = null;
    }

    // Diva binds the four circles to lanes left, down, up, and right.
    const frameIndex =
      activeArrowSkin === 'diva'
        ? col
        : activeArrowSkin === 'bunny'
          ? bunnyAnimationFrame(currentTime)
          : noteColorIndex(beatToNoteRow(beat));

    // Determine alpha (hide if already hit)
    let alpha = 1;
    if ('tapNoteScore' in noteProps && noteProps.tapNoteScore < 5) {
      alpha = 0;
    }

    // Draw based on note type
    if (noteProps.Type === 'M') {
      // Mine
      drawMine(colInfo.x, y, currentTime, beatUntilNote, alpha);
    } else if (noteProps.Type === 2 && noteProps.Duration) {
      // Hold note
      drawHoldNote(
        note,
        col,
        colInfo,
        y,
        musicBeat,
        arrowSize,
        currentScrollSpeed,
        frameIndex,
        alpha,
        cmodInfo,
        receptor,
        scrollDirection
      );
    } else {
      // Regular tap note
      noteSprites[activeArrowSkin].draw(
        CanvasManager.ctx,
        frameIndex,
        colInfo.x,
        y,
        arrowSpriteScale(),
        arrowSpriteScale(),
        ['tomatoes', 'bunny', 'diva'].includes(activeArrowSkin) ? 0 : colInfo.rotation,
        alpha
      );
    }
  }
}

/**
 * Draw a hold note (body and head)
 */
function drawHoldNote(
  note,
  col,
  colInfo,
  y,
  musicBeat,
  arrowSize,
  scrollSpeed,
  frameIndex,
  alpha,
  cmodInfo,
  receptor,
  scrollDirection
) {
  const noteProps = note[2];
  const holdDurationBeats = noteProps.Duration / 48;

  const isActiveHold = activeHolds[col] && activeHolds[col].note === note;
  const wasDropped = isActiveHold && activeHolds[col].wasDropped;

  // Calculate hold head position
  let holdHeadY = y;
  if (isActiveHold && !wasDropped) {
    holdHeadY = receptor;
  }

  // Calculate hold end position. The tail sits further ahead of the head
  // along the scroll, which is downward on upscroll and upward on downscroll.
  let holdEndY;
  if (cmodInfo) {
    const endSecondsUntil = cmodInfo.noteEndSeconds - cmodInfo.musicSeconds;
    holdEndY = noteFieldY(endSecondsUntil, cmodInfo.pxPerSec, receptor, scrollDirection);
    if (isActiveHold && !wasDropped) {
      const remainingSeconds = cmodInfo.noteEndSeconds - cmodInfo.musicSeconds;
      holdEndY = noteFieldY(remainingSeconds, cmodInfo.pxPerSec, receptor, scrollDirection);
    }
  } else {
    holdEndY = noteFieldY(holdDurationBeats, arrowSize * scrollSpeed, holdHeadY, scrollDirection);
    if (isActiveHold && !wasDropped) {
      const remainingBeats = activeHolds[col].endBeat - musicBeat;
      holdEndY = noteFieldY(remainingBeats, arrowSize * scrollSpeed, receptor, scrollDirection);
    }
  }

  // Check visibility. A downscroll tail is above the head, so either end
  // can be the one still on screen.
  const holdTop = Math.min(holdHeadY, holdEndY);
  const holdBottom = Math.max(holdHeadY, holdEndY);
  const holdVisible =
    holdBottom > -50 && holdTop < CanvasManager.height + 50 && !noteProps.holdCompleted;

  if (holdVisible) {
    drawHoldBody(colInfo.x, holdHeadY, holdEndY, {
      isActive: isActiveHold,
      wasDropped,
      isBunnySkin: activeArrowSkin === 'bunny',
      isTomatoSkin: activeArrowSkin === 'tomatoes',
      currentTime,
      arrowSize
    });
  }

  // Keep the selected arrow skin visible over the hold body. While the hold is
  // active, holdHeadY stays anchored at the receptor until the note completes.
  if (!noteProps.holdCompleted) {
    const holdHeadAlpha = isActiveHold ? 1 : alpha;
    const holdFrameIndex = ['classic', 'pastel'].includes(activeArrowSkin)
      ? GREEN_HOLD_ARROW_FRAME
      : frameIndex;
    noteSprites[activeArrowSkin].draw(
      CanvasManager.ctx,
      holdFrameIndex,
      colInfo.x,
      holdHeadY,
      arrowSpriteScale(),
      arrowSpriteScale(),
      ['tomatoes', 'bunny', 'diva'].includes(activeArrowSkin) ? 0 : colInfo.rotation,
      holdHeadAlpha
    );
  }
}

// ============================================================================
// GAME RESET
// ============================================================================

/**
 * Reset game state for a new song or restart
 */
function resetGame() {
  ensureChartNoteIndex(gameState.getNoteData());
  missNoteCursor = 0;
  autoplayNoteCursor = 0;
  lastMissThresholdBeat = -Infinity;
  lastAutoplayTime = -Infinity;

  // Reset scores in gameState (single source of truth)
  gameState.resetScores();

  // Clear local hold tracking
  for (const col in activeHolds) {
    delete activeHolds[col];
  }
  // Reset input state
  inputManager.resetHeldKeys();

  // Update score panel component
  ScorePanel.reset();

  // Reset background change triggers
  gameState.resetBgChanges();
  const bgChanges = gameState.getBgChanges();
  if (bgChanges) {
    bgChanges.forEach(function (bgChange) {
      bgChange.triggered = false;
    });
  }

  currentTime = 0;
  songClock.reset(0);
  audioManager.reset();

  Judgment.reset();
}

// ============================================================================
// BOOT (explicit entry from main.js — after mainPageController import for exports)
// ============================================================================

let stepmaniaDomInitDone = false;
let stepmaniaStartRequested = false;
let gameplayActive = true;
let stepmaniaInitOptions = {};

function applyBrowserCapabilityAlert() {
  const text = getBrowserAlertText();
  if (text) {
    const alertMessage = document.getElementById('alert-message');
    const logo = document.getElementById('logo');
    const alert = document.getElementById('alert');

    if (alertMessage) alertMessage.textContent = text;
    if (logo) logo.classList.add('hidden');
    if (alert) alert.classList.remove('hidden');
  } else {
    const logo = document.getElementById('logo');
    const alert = document.getElementById('alert');

    if (logo) logo.classList.remove('hidden');
    if (alert) alert.classList.add('hidden');
  }
}

function initStepmaniaDomAndLoop() {
  if (stepmaniaDomInitDone) return;
  stepmaniaDomInitDone = true;

  const {
    containerId = 'sm-micro',
    audioElement = null,
    embedded = false,
    active = true,
    onEnded = null
  } = stepmaniaInitOptions;
  gameplayActive = active;

  if (!embedded) applyBrowserCapabilityAlert();

  function isMobile() {
    return window.innerWidth <= 768 || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  if (!embedded && isMobile()) {
    document.body.classList.add('mobile');
  }

  window.addEventListener('resize', function () {
    if (!embedded && isMobile()) {
      document.body.classList.add('mobile');
    } else if (!embedded) {
      document.body.classList.remove('mobile');
    }
    setTimeout(() => {
      if (embedded) CanvasManager.resize(containerId);
      else initializeCanvas();
    }, 100);
  });

  function initializeCanvas() {
    if (!embedded) {
      const playSettings = readPlaySettings();
      musicVisualizer.initialize(containerId);
      musicVisualizer.setMode(playSettings.musicVisualizer);
      musicVisualizer.setAppearance(
        playSettings.musicVisualizerOpacity,
        playSettings.musicVisualizerBlendMode
      );
      configureMilkdropVisualizer(playSettings);
    }
    CanvasManager.init(containerId);
    initializeActors();
    updateGameplayHudLayout();
  }

  initializeCanvas();

  if (typeof ResizeObserver === 'function') {
    stageResizeObserver?.disconnect();
    const stage = document.getElementById(containerId);
    if (stage) {
      stageResizeObserver = new ResizeObserver(() => {
        CanvasManager.resize(containerId);
        musicVisualizer.resize();
        updateGameplayHudLayout();
      });
      stageResizeObserver.observe(stage);
    }
  }

  // #sm-micro is now `flex-1` and sized from leftover space in the game
  // column. Web components (difficulty-selector, zenius-browser, etc.)
  // upgrade after this script first runs and can shift sibling heights,
  // which means the height we just read may be stale. Re-read the
  // container after the next paint — `resize` only updates dimensions
  // and does not recreate the canvas or reset actors.
  requestAnimationFrame(() => {
    setTimeout(() => {
      CanvasManager.resize(containerId);
      initializeActors();
    }, 50);
  });

  const scoreToggle = document.getElementById('scoreToggle');
  if (scoreToggle) {
    scoreToggle.addEventListener('click', function () {
      const scorePanel = document.querySelector('.score-panel');
      if (scorePanel) {
        scorePanel.classList.toggle('show');
        const isVisible = scorePanel.classList.contains('show');
        this.textContent = isVisible ? '✕ Close' : '📊 Score';
      }
    });
  }

  initManagers(audioElement);
  if (!embedded) {
    const playSettings = readPlaySettings();
    musicVisualizer.setMode(playSettings.musicVisualizer);
    musicVisualizer.setAppearance(
      playSettings.musicVisualizerOpacity,
      playSettings.musicVisualizerBlendMode
    );
  }
  if (embedded) inputManager.disable();
  else bindSpeedChips();

  audioManager.onPlay(() => {
    if (!embedded) {
      LoadingOverlay.hide();
    }
  });

  audioManager.onEnded(() => {
    if (embedded) {
      if (typeof onEnded === 'function') onEnded();
      return;
    }
    GameOverModal.show({
      failed: gameState.hasFailed(),
      onRestart: function () {
        resetGame();
        audioManager.seek(0);
        audioManager.play();
      },
      onClose: function () {
        resetGame();
      },
      onSelectMusic: function () {
        window.dispatchEvent(new Event('stepmania-select-music'));
      }
    });
  });

  window.CanvasManager = CanvasManager;

  startRenderLoop();
}

/**
 * Drive the game from the display's own frame callback.
 *
 * A fixed-rate timer cannot line up with the refresh rate: at 90 ticks per
 * second against a 60Hz display, some frames get two updates and some get
 * none, which reads as stutter no matter how accurate the note timing is.
 */
function startRenderLoop() {
  lastFrameWallSeconds = performance.now() / 1000;

  function frame(timestampMs) {
    requestAnimationFrame(frame);

    const wallSeconds = timestampMs / 1000;
    // Clamp so a backgrounded tab (which pauses rAF) doesn't come back with
    // a multi-second delta and fast-forward every animation at once.
    const deltaSeconds = Math.min(0.25, Math.max(0, wallSeconds - lastFrameWallSeconds));
    lastFrameWallSeconds = wallSeconds;

    if (gameplayActive) {
      update(deltaSeconds, wallSeconds);
      draw(deltaSeconds);

      fpsWindowFrames++;
      if (fpsWindowStartMs === 0) fpsWindowStartMs = timestampMs;
      const elapsedMs = timestampMs - fpsWindowStartMs;
      if (elapsedMs >= 750) {
        const fps = Math.round((fpsWindowFrames * 1000) / elapsedMs);
        const frameMs = elapsedMs / fpsWindowFrames;
        const fpsElement = document.getElementById('game-fps');
        if (fpsElement) {
          fpsElement.textContent = `FPS ${fps} · ${frameMs.toFixed(1)} ms`;
        }
        fpsWindowStartMs = timestampMs;
        fpsWindowFrames = 0;
      }
    } else {
      fpsWindowStartMs = 0;
      fpsWindowFrames = 0;
    }
  }

  requestAnimationFrame(frame);
}

/**
 * Start canvas, input/audio managers, and the render loop.
 * Call once from play.js after the play modules have been imported.
 * Safe if DOM is still loading.
 * @param {{containerId?: string, audioElement?: HTMLAudioElement|null, embedded?: boolean, active?: boolean, onEnded?: (() => void)|null}} [options]
 */
export function startStepmania(options = {}) {
  applyPlaySettings();
  if (stepmaniaStartRequested) return;
  stepmaniaStartRequested = true;
  stepmaniaInitOptions = options;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStepmaniaDomAndLoop, { once: true });
  } else {
    initStepmaniaDomAndLoop();
  }
}

/** Pause or resume the portable renderer without destroying its canvas. */
export function setGameplayActive(active) {
  gameplayActive = !!active;
  if (!gameplayActive) speedOverlayTimer = 0;
  if (gameplayActive) inputManager.enable();
  else inputManager.disable();
  setMilkdropGameplayActive(gameplayActive, songManager.getCurrentSongKey());
}

// ============================================================================
// EXPORTS
// ============================================================================

// Export functions for other modules
export { step, addButtonFeedback, resetGame };

// Export getters for score data (read from gameState)
export function getScores() {
  return gameState.getTapNoteScores();
}

export function getPoints() {
  return gameState.getActualPoints();
}
