// Note Renderer - ES Module
// Rendering functions for different note types (mines, holds, taps)

import { ARROW_WIDTH, TARGETS_Y, CANVAS_THEME } from './config.js';
import { CanvasManager } from './canvasManager.js?v=song-start-cache-reuse-20261212-1';

const { mine: MINE, hold: HOLD } = CANVAS_THEME;
const BUNNY_HOLD_CARROT_ROTATIONS = [-4, 3, -1, 5, -3, 1, 4, -5];
const BUNNY_HOLD_CARROT_CACHE_SIZE = 96;
let bunnyHoldCarrotCanvas = null;
let bunnyHoldCarrotLoading = false;

function loadBunnyHoldCarrotCache() {
  if (
    bunnyHoldCarrotCanvas ||
    bunnyHoldCarrotLoading ||
    typeof Image === 'undefined' ||
    typeof document === 'undefined'
  ) {
    return;
  }

  bunnyHoldCarrotLoading = true;
  const carrotMask = new Image();
  carrotMask.onload = () => {
    const cache = document.createElement('canvas');
    cache.width = BUNNY_HOLD_CARROT_CACHE_SIZE;
    cache.height = BUNNY_HOLD_CARROT_CACHE_SIZE;
    const cacheContext = cache.getContext('2d');
    if (!cacheContext) {
      bunnyHoldCarrotLoading = false;
      return;
    }

    cacheContext.imageSmoothingEnabled = true;
    cacheContext.imageSmoothingQuality = 'high';
    cacheContext.drawImage(carrotMask, 0, 0, cache.width, cache.height);
    cacheContext.globalCompositeOperation = 'source-in';
    cacheContext.fillStyle = '#fff';
    cacheContext.fillRect(0, 0, cache.width, cache.height);
    bunnyHoldCarrotCanvas = cache;
    bunnyHoldCarrotLoading = false;
  };
  carrotMask.onerror = () => {
    bunnyHoldCarrotLoading = false;
  };
  carrotMask.src = new URL('../img/bunny-hold-carrot.png?v=bunny-hold-carrot-mask-cache-20261126-1', import.meta.url).href;
}

/**
 * Draw a mine note
 * @param {number} x - X position
 * @param {number} y - Y position
 * @param {number} currentTime - Current playback time
 * @param {number} beatUntilNote - Beats until note reaches target
 * @param {number} alpha - Opacity (0-1)
 */
export function drawMine(x, y, currentTime, beatUntilNote, alpha) {
  const arrowSize = ARROW_WIDTH;
  const minePulse = Math.sin(currentTime * 8) * 0.3 + 0.7;
  const mineSize = arrowSize * 0.6;
  const pulseAlpha = alpha * minePulse;

  // Outer glow
  const glowGradient = CanvasManager.createRadialGradient(x, y, 0, mineSize * 0.8, [
    [0, 'rgba(255, 0, 0, 0.8)'],
    [0.5, 'rgba(255, 0, 0, 0.4)'],
    [1, 'rgba(255, 0, 0, 0)']
  ]);
  CanvasManager.fillCircle(x, y, mineSize * 0.8, glowGradient, pulseAlpha);

  // Core
  CanvasManager.fillCircle(x, y, mineSize * 0.6, MINE.fill, pulseAlpha);

  // Inner highlight
  CanvasManager.fillCircle(x, y, mineSize * 0.4, MINE.innerFill, pulseAlpha);

  // Spinning arc
  const rotation = currentTime * 2;
  CanvasManager.strokeArc(x, y, mineSize * 0.5, rotation, rotation + Math.PI * 1.5, {
    stroke: MINE.stroke,
    lineWidth: 3,
    alpha: pulseAlpha
  });

  // Danger warning (when approaching)
  if (beatUntilNote < 2.0 && beatUntilNote > 0.5) {
    const dangerPulse = Math.sin(currentTime * 12) * 0.5 + 0.5;
    CanvasManager.strokeArc(x, y, mineSize * 0.9, 0, Math.PI * 2, {
      stroke: MINE.dangerColor.replace('1)', dangerPulse + ')'),
      lineWidth: 2,
      alpha: pulseAlpha,
      lineDash: [5, 5]
    });
  }

  // Exclamation mark
  CanvasManager.drawText('!', x, y, {
    alpha: pulseAlpha,
    font: mineSize * 0.3 + 'px ' + MINE.font,
    fill: MINE.text
  });
}

/**
 * Draw a hold note body
 * @param {number} x - X position (center)
 * @param {number} headY - Y position of hold head
 * @param {number} endY - Y position of hold end
 * @param {Object} options - Drawing options
 * @param {boolean} options.isActive - Whether hold is currently active
 * @param {boolean} options.wasDropped - Whether hold was dropped
 * @param {number} options.currentTime - Current playback time (for pulse effect)
 * @param {number} options.arrowSize - Arrow size used to scale the body
 */
export function drawHoldBody(x, headY, endY, options = {}) {
  const {
    isActive = false,
    wasDropped = false,
    isBunnySkin = false,
    isTomatoSkin = false,
    currentTime = 0,
    arrowSize = ARROW_WIDTH
  } = options;

  const bodyHeight = Math.abs(endY - headY);
  if (bodyHeight <= 0) return;

  const ctx = CanvasManager.getContext();
  if (!ctx) return;

  const bodyWidth = Math.max(16, Math.min(ARROW_WIDTH * 0.62, arrowSize * 0.62));
  const halfWidth = bodyWidth / 2;
  const headRadius = Math.min(halfWidth, bodyHeight * 0.48);
  const tailRadius = headRadius;
  const scrollSign = endY >= headY ? 1 : -1;
  const holdBodyAlpha = wasDropped ? 0.5 : 0.9;

  // Determine gradient colors based on state
  let colorStops;
  if (isBunnySkin) {
    colorStops = [
      [0, '#fff8ef'],
      [0.5, '#ffc27b'],
      [1, '#f28c28']
    ];
  } else if (isTomatoSkin) {
    colorStops = [
      [0, '#ff382d'],
      [1, '#48d65a']
    ];
  } else if (wasDropped) {
    colorStops = [
      [0, HOLD.droppedGradient.start],
      [0.5, HOLD.droppedGradient.mid],
      [1, HOLD.droppedGradient.end]
    ];
  } else if (isActive) {
    const pulse = Math.sin(currentTime * 8) * 0.2 + 0.8;
    const startColor = HOLD.activeGradient.start.replace(/[\d.]+\)$/, pulse + ')');
    colorStops = [
      [0, startColor],
      [0.5, HOLD.activeGradient.mid],
      [1, HOLD.activeGradient.end]
    ];
  } else {
    colorStops = [
      [0, HOLD.gradient.start],
      [0.5, HOLD.gradient.mid],
      [1, HOLD.gradient.end]
    ];
  }

  // Standard holds use green, tomato holds use red-to-green, and bunny holds
  // fade from white to orange.
  const gradientTop = Math.min(headY, endY);
  const gradientBottom = Math.max(headY, endY);
  const holdGradient = CanvasManager.createLinearGradient(
    x,
    gradientTop,
    x,
    gradientBottom,
    colorStops
  );
  const traceBody = () => {
    ctx.beginPath();
    if (scrollSign > 0) {
      ctx.moveTo(x - halfWidth, headY + headRadius);
      ctx.lineTo(x - halfWidth, endY - tailRadius);
      ctx.quadraticCurveTo(x - halfWidth, endY, x, endY);
      ctx.quadraticCurveTo(x + halfWidth, endY, x + halfWidth, endY - tailRadius);
      ctx.lineTo(x + halfWidth, headY + headRadius);
      ctx.quadraticCurveTo(x + halfWidth, headY, x, headY);
      ctx.quadraticCurveTo(x - halfWidth, headY, x - halfWidth, headY + headRadius);
    } else {
      ctx.moveTo(x - halfWidth, headY - headRadius);
      ctx.lineTo(x - halfWidth, endY + tailRadius);
      ctx.quadraticCurveTo(x - halfWidth, endY, x, endY);
      ctx.quadraticCurveTo(x + halfWidth, endY, x + halfWidth, endY + tailRadius);
      ctx.lineTo(x + halfWidth, headY - headRadius);
      ctx.quadraticCurveTo(x + halfWidth, headY, x, headY);
      ctx.quadraticCurveTo(x - halfWidth, headY, x - halfWidth, headY - headRadius);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.globalAlpha = holdBodyAlpha;
  ctx.fillStyle = holdGradient;
  traceBody();
  ctx.fill();

  // Draw outline
  ctx.lineJoin = 'round';
  ctx.strokeStyle = isBunnySkin
    ? wasDropped
      ? '#d9781f'
      : '#ffc067'
    : isActive
      ? HOLD.activeStroke
      : HOLD.inactiveStroke;
  ctx.lineWidth = isActive ? 2.25 : 1.5;
  ctx.stroke();

  // Repeat the original carrot silhouette in translucent white for bunny holds.
  ctx.clip();
  if (isBunnySkin) {
    loadBunnyHoldCarrotCache();
    const carrotSpacing = Math.max(82, arrowSize * 1.24);
    const travelDistance = currentTime * 34 * scrollSign;
    const motionPhase = ((travelDistance % carrotSpacing) + carrotSpacing) % carrotSpacing;
    const firstCarrotY = gradientTop - carrotSpacing + motionPhase;
    const lastCarrotY = gradientBottom + carrotSpacing;
    const carrotDrawWidth = bodyWidth * 1.72;
    const carrotDrawHeight = carrotSpacing * 0.74;
    const carrotCycle = Math.floor(travelDistance / carrotSpacing);
    const rotationCount = BUNNY_HOLD_CARROT_ROTATIONS.length;
    let carrotStep = 0;

    for (
      let carrotY = firstCarrotY;
      carrotY <= lastCarrotY;
      carrotY += carrotSpacing, carrotStep++
    ) {
      const rotationIndex =
        (((carrotStep - carrotCycle) % rotationCount) + rotationCount) % rotationCount;
      if (bunnyHoldCarrotCanvas) {
        ctx.save();
        ctx.translate(x, carrotY);
        ctx.rotate((BUNNY_HOLD_CARROT_ROTATIONS[rotationIndex] * Math.PI) / 180);
        ctx.globalAlpha = holdBodyAlpha * 0.82;
        ctx.drawImage(
          bunnyHoldCarrotCanvas,
          -carrotDrawWidth / 2,
          -carrotDrawHeight / 2,
          carrotDrawWidth,
          carrotDrawHeight
        );
        ctx.restore();
      }
    }
  } else {
    const labelFontSize = Math.max(15, Math.min(40, bodyWidth * 0.94));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `italic 900 ${labelFontSize}px "Oxanium", "Segoe UI", system-ui, sans-serif`;
    const labelMetrics = ctx.measureText('HOLD');
    const labelBaselineY =
      (labelMetrics.actualBoundingBoxAscent - labelMetrics.actualBoundingBoxDescent) / 2;
    const labelSpacing = Math.max(54, arrowSize * 0.84, labelMetrics.width * 1.14);
    const motionPhase =
      (((currentTime * 34 * scrollSign) % labelSpacing) + labelSpacing) % labelSpacing;
    const firstLabelY = gradientTop - labelSpacing + motionPhase;
    const lastLabelY = gradientBottom + labelSpacing;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let labelY = firstLabelY; labelY <= lastLabelY; labelY += labelSpacing) {
      ctx.save();
      ctx.translate(x, labelY);
      ctx.rotate(Math.PI / 2);
      ctx.transform(1, 0, 0.42, 1, 0, 0);
      ctx.scale(1, 1.12);
      ctx.fillText('HOLD', 0, labelBaselineY);
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * Calculate note frame index based on beat timing
 * @param {number} musicBeat - Current music beat
 * @param {number} noteBeat - Beat of the note
 * @param {number} numFrames - Number of animation frames (default 16)
 * @returns {number} Frame index
 */
export function calculateNoteFrameIndex(musicBeat, noteBeat, numFrames = 16) {
  const animateOverBeats = 4;
  // JS `%` keeps the dividend's sign. A negative #OFFSET lead-in makes
  // musicBeat negative, and a negative frame makes drawImage clip the arrow
  // to nothing until the beat clock crosses 0.
  const musicBeatRemainder = ((musicBeat % animateOverBeats) + animateOverBeats) % animateOverBeats;
  const percentThroughAnimation = musicBeatRemainder / animateOverBeats;
  const noteFrameIndex = percentThroughAnimation * numFrames;

  const beatFraction = noteBeat - Math.floor(noteBeat);
  const frameOffset = beatFraction * numFrames;

  const raw = Math.round(noteFrameIndex + frameOffset);
  return ((raw % numFrames) + numFrames) % numFrames;
}

/** Frames in the snap-colored arrow strip. A 192nd shares the last one. */
const NOTE_COLOR_COUNT = 8;

/** StepMania quantizes a measure as 4 beats × 48 rows. */
const ROWS_PER_MEASURE = 192;

/**
 * Arrow frame for a chart row. Same cascade as StepMania `GetNoteType`
 * (`NoteTypes.cpp`): quarter, eighth, twelfth, sixteenth, twenty-fourth,
 * thirty-second, forty-eighth, sixty-fourth. A 192nd uses the last frame.
 * A row that is not a finite integer draws as a quarter.
 * @param {number} row
 * @returns {number}
 */
export function noteColorIndex(row) {
  if (!Number.isInteger(row)) return 0;
  const measure = ROWS_PER_MEASURE;
  // 192nd sits one past the strip and clamps onto the sixty-fourth.
  let color = NOTE_COLOR_COUNT;
  if (row % (measure / 4) === 0) color = 0;
  else if (row % (measure / 8) === 0) color = 1;
  else if (row % (measure / 12) === 0) color = 2;
  else if (row % (measure / 16) === 0) color = 3;
  else if (row % (measure / 24) === 0) color = 4;
  else if (row % (measure / 32) === 0) color = 5;
  else if (row % (measure / 48) === 0) color = 6;
  else if (row % (measure / 64) === 0) color = 7;
  return Math.min(color, NOTE_COLOR_COUNT - 1);
}

/**
 * Check if a note is on screen
 * @param {number} beatUntilNote - Beats until note reaches target
 * @param {number} beatUntilNoteEnd - Beats until note end (for holds)
 * @param {number} scrollSpeed - Current scroll speed
 * @returns {boolean} Whether note should be drawn
 */
export function isNoteOnScreen(beatUntilNote, beatUntilNoteEnd, scrollSpeed) {
  return (
    beatUntilNote < 6.2 / scrollSpeed &&
    (beatUntilNote > -0.6 / scrollSpeed || beatUntilNoteEnd > -0.1 / scrollSpeed)
  );
}

/**
 * Calculate Y position for a note
 * @param {number} beatUntilNote - Beats until note reaches target
 * @param {number} arrowSize - Size of arrows
 * @param {number} scrollSpeed - Current scroll speed
 * @returns {number} Y position
 */
/**
 * @param {unknown} direction
 * @returns {'up' | 'down'}
 */
export function normalizeScrollDirection(direction) {
  return direction === 'down' ? 'down' : 'up';
}

/**
 * Receptor center. Upscroll defaults to the top but accepts a lower target for
 * the mobile HUD. Downscroll parks arrows above the health bar.
 * @param {'up' | 'down'} direction
 * @param {number} canvasHeight
 * @param {number} [targetsY]
 * @param {number} [arrowSize]
 * @returns {number}
 */
export function receptorY(direction, canvasHeight, targetsY = TARGETS_Y, arrowSize = ARROW_WIDTH) {
  if (normalizeScrollDirection(direction) !== 'down') return targetsY;
  const height = Number(canvasHeight) || 0;
  return Math.max(targetsY, height - arrowSize / 2 - 24);
}

/**
 * Positive distance is time still ahead of the receptor. Upscroll draws
 * that below the receptor; downscroll draws it above.
 * @param {number} distanceAhead
 * @param {number} pxPerUnit
 * @param {number} originY
 * @param {'up' | 'down'} [direction]
 * @returns {number}
 */
export function noteFieldY(distanceAhead, pxPerUnit, originY, direction = 'up') {
  const sign = normalizeScrollDirection(direction) === 'down' ? -1 : 1;
  return originY + sign * distanceAhead * pxPerUnit;
}

/**
 * @param {number} y1
 * @param {number} y2
 * @param {number} canvasHeight
 * @param {number} [margin]
 * @returns {boolean}
 */
export function noteSpanOnScreen(y1, y2, canvasHeight, margin = 100) {
  const top = Math.min(y1, y2);
  const bottom = Math.max(y1, y2);
  return bottom > -margin && top < canvasHeight + margin;
}

export function calculateNoteY(
  beatUntilNote,
  arrowSize,
  scrollSpeed,
  originY = TARGETS_Y,
  direction = 'up'
) {
  return noteFieldY(beatUntilNote, arrowSize * scrollSpeed, originY, direction);
}
