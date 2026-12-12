// Canvas Manager - ES Module
// Centralized canvas state and drawing operations

import { ARROW_WIDTH, TARGETS_Y, CANVAS_THEME } from './config.js';
import {
  COMBO_DIGIT_DESIGNS,
  DEFAULT_COMBO_DIGIT_DESIGN,
  readComboDigitDesign
} from './comboDigitDesigns.js?v=dropout-combo-digits-20261127-1';

/** Canvas padding in pixels */
const CANVAS_PADDING = 64;

/** Logical width of the four-lane field; drawing code assumes this coordinate space. */
const FIELD_WIDTH = ARROW_WIDTH * 4 + CANVAS_PADDING;

/**
 * Logical height the field keeps before it starts scaling up. Scaling past
 * this would trade visible beats for bigger arrows.
 */
const MIN_FIELD_HEIGHT = 480;

const MAX_STAGE_SCALE = 2.5;

/** Left, down, up, right — white on the outer lanes, blue in the center. */
const LANE_COLORS = ['#ffffff', '#4da3ff', '#4da3ff', '#ffffff'];
const HIGHWAY_RAIL_COLOR = '#ffd23f';
// The stage is magnified separately by CSS pixels per logical pixel. Capping
// the backing store at 1.5× keeps full-screen clears and redraws affordable on
// high-density displays while preserving crisp arrows.
const MAX_PIXEL_RATIO = 1.5;

/** Width beside the lanes the stage HUD needs, in CSS pixels. */
const STAGE_SIDE_ROOM = 140;

let activeComboDigitDesign = readComboDigitDesign();
const comboDigitImageCache = new Map();
let dirtLaneBackground = null;

function loadDirtLaneBackground() {
  if (dirtLaneBackground || typeof Image === 'undefined') return dirtLaneBackground;

  const image = new Image();
  image.decoding = 'async';
  const entry = { image, ready: false };
  dirtLaneBackground = entry;
  const markReady = () => {
    entry.ready = image.naturalWidth > 0;
  };
  if (typeof image.decode === 'function') {
    image.src = new URL('../img/lane-dirt-garden.png?v=pastel-arrow-skin-20261127-1', import.meta.url).href;
    void image.decode().then(markReady).catch(() => {});
  } else {
    image.addEventListener('load', markReady, { once: true });
    image.src = new URL('../img/lane-dirt-garden.png?v=pastel-arrow-skin-20261127-1', import.meta.url).href;
  }
  return entry;
}

/** @param {string} designId */
function loadComboDigitDesign(designId) {
  const design = COMBO_DIGIT_DESIGNS[designId];
  if (!design || typeof Image === 'undefined') return null;

  const cached = comboDigitImageCache.get(designId);
  if (cached) return cached;

  const image = new Image();
  image.decoding = 'async';
  const entry = { image, ready: false };
  comboDigitImageCache.set(designId, entry);

  const finishLoad = () => {
    if (design.tintColor && typeof document !== 'undefined') {
      const tintedSheet = document.createElement('canvas');
      tintedSheet.width = image.naturalWidth;
      tintedSheet.height = image.naturalHeight;
      const tintContext = tintedSheet.getContext('2d');
      if (tintContext) {
        tintContext.drawImage(image, 0, 0);
        tintContext.globalCompositeOperation = 'source-in';
        tintContext.fillStyle = design.tintColor;
        tintContext.fillRect(0, 0, tintedSheet.width, tintedSheet.height);
        entry.image = tintedSheet;
      }
    }
    entry.ready = true;
  };

  if (typeof image.decode === 'function') {
    image.src = design.src;
    void image.decode().then(finishLoad).catch(() => {});
  } else {
    image.addEventListener('load', finishLoad, { once: true });
    image.src = design.src;
  }

  return entry;
}

// Start decoding while the remaining play modules load. If it is not ready
// at the first combo, the text fallback is drawn until the bitmap is decoded.
loadComboDigitDesign(activeComboDigitDesign);

/**
 * How much the logical field is magnified to fill a stage of this size.
 * @param {number} innerWidth
 * @param {number} innerHeight
 * @returns {number}
 */
export function stageScale(innerWidth, innerHeight) {
  const fit = Math.min(innerWidth / FIELD_WIDTH, innerHeight / MIN_FIELD_HEIGHT);
  if (!Number.isFinite(fit)) return 1;
  return Math.max(1, Math.min(MAX_STAGE_SCALE, fit));
}

// ============================================================================
// CANVAS MANAGER SINGLETON
// ============================================================================

/**
 * CanvasManager - centralized canvas state and operations
 * Single source of truth for canvas element, context, and dimensions
 */
export const CanvasManager = {
  /** @type {HTMLCanvasElement|null} */
  element: null,

  /** @type {CanvasRenderingContext2D|null} */
  ctx: null,

  /** Canvas width in pixels */
  width: 320,

  /** Canvas height in pixels */
  height: 400,

  /** CSS pixels per logical pixel */
  scale: 1,

  /** Select a registered combo digit sheet. Returns false for unknown IDs. */
  setComboDigitDesign(designId) {
    if (!Object.prototype.hasOwnProperty.call(COMBO_DIGIT_DESIGNS, designId)) return false;
    activeComboDigitDesign = designId;
    loadComboDigitDesign(designId);
    return true;
  },

  /**
   * Initialize the canvas in a container element
   * @param {string} containerId - ID of the container element
   * @returns {CanvasRenderingContext2D} The 2D context
   */
  init(containerId) {
    const container = document.getElementById(containerId);
    if (!container) {
      console.error(`CanvasManager: Container '${containerId}' not found`);
      return null;
    }

    // Remove existing canvas if present
    if (this.element) {
      this.element.remove();
    }

    // Calculate dimensions
    this._calculateDimensions(container);

    // Create canvas element
    this.element = document.createElement('canvas');
    this.element.id = 'sm-micro-canvas';
    container.prepend(this.element);

    // Get 2D context
    this.ctx = this.element.getContext('2d');
    this._applyDimensions();

    // Ensure roundRect is available (polyfill for older browsers)
    this._ensureRoundRect(this.ctx);

    return this.ctx;
  },

  /**
   * Polyfill CanvasRenderingContext2D.roundRect for browsers that don't support it
   * (e.g. older Safari/iOS, older Chromium).
   * @param {CanvasRenderingContext2D} ctx
   * @private
   */
  _ensureRoundRect(ctx) {
    if (!ctx || typeof ctx.roundRect === 'function') return;
    const proto = Object.getPrototypeOf(ctx);
    if (!proto || typeof proto.roundRect === 'function') return;

    proto.roundRect = function (x, y, w, h, radii) {
      let tl, tr, br, bl;
      if (typeof radii === 'number') {
        tl = tr = br = bl = radii;
      } else if (Array.isArray(radii)) {
        if (radii.length === 1) tl = tr = br = bl = radii[0];
        else if (radii.length === 2) {
          tl = br = radii[0];
          tr = bl = radii[1];
        } else if (radii.length === 3) {
          tl = radii[0];
          tr = bl = radii[1];
          br = radii[2];
        } else {
          [tl, tr, br, bl] = radii;
        }
      } else {
        tl = tr = br = bl = 0;
      }

      // Clamp radii so they don't exceed half of width/height
      const maxR = Math.min(Math.abs(w), Math.abs(h)) / 2;
      tl = Math.min(tl, maxR);
      tr = Math.min(tr, maxR);
      br = Math.min(br, maxR);
      bl = Math.min(bl, maxR);

      this.moveTo(x + tl, y);
      this.lineTo(x + w - tr, y);
      this.quadraticCurveTo(x + w, y, x + w, y + tr);
      this.lineTo(x + w, y + h - br);
      this.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
      this.lineTo(x + bl, y + h);
      this.quadraticCurveTo(x, y + h, x, y + h - bl);
      this.lineTo(x, y + tl);
      this.quadraticCurveTo(x, y, x + tl, y);
      this.closePath();
    };
  },

  /**
   * Calculate canvas dimensions based on container
   * @param {HTMLElement} container - Container element
   * @private
   */
  _calculateDimensions(container) {
    const style = getComputedStyle(container);
    const innerWidth =
      container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const innerHeight =
      container.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);

    this.scale = stageScale(innerWidth, innerHeight);
    this.width = Math.max(1, Math.floor(Math.min(innerWidth / this.scale, FIELD_WIDTH)));
    this.height = Math.max(120, Math.floor(innerHeight / this.scale));

    const sideRoom = (innerWidth - this.width * this.scale) / 2;
    container.classList.toggle('sm-stage-roomy', sideRoom >= STAGE_SIDE_ROOM);
    container.classList.toggle('sm-stage-artwork-roomy', sideRoom >= 320);
    container.style.setProperty('--sm-stage-side-room', `${sideRoom}px`);
  },

  /**
   * Size the backing store for the stage scale and device pixel ratio, and
   * map logical coordinates onto it. Resizing a canvas resets its transform.
   * @private
   */
  _applyDimensions() {
    if (!this.element) return;
    const ratio = Math.min(MAX_PIXEL_RATIO, globalThis.devicePixelRatio || 1);
    const pixels = this.scale * ratio;
    this.element.width = Math.round(this.width * pixels);
    this.element.height = Math.round(this.height * pixels);
    this.element.style.width = `${Math.round(this.width * this.scale)}px`;
    this.element.style.height = `${Math.round(this.height * this.scale)}px`;
    if (this.ctx) {
      this.ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
    }
  },

  /**
   * Handle window resize - recalculate dimensions and resize canvas
   * @param {string} containerId - ID of the container element
   */
  resize(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    this._calculateDimensions(container);
    this._applyDimensions();
  },

  /**
   * Clear the entire canvas
   */
  clear() {
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  },

  /**
   * Get the 2D rendering context
   * @returns {CanvasRenderingContext2D|null}
   */
  getContext() {
    return this.ctx;
  },

  /**
   * Get canvas dimensions
   * @returns {{width: number, height: number}}
   */
  getDimensions() {
    return { width: this.width, height: this.height };
  },

  /**
   * Get canvas center point
   * @returns {{x: number, y: number}}
   */
  getCenter() {
    return { x: this.width / 2, y: this.height / 2 };
  },

  /**
   * Calculate column positions based on current width
   * @returns {Array<{x: number, y: number, rotation: number}>}
   */
  getColumnInfos() {
    const colWidth = this.width / 5;
    return [
      { x: colWidth * 1, y: TARGETS_Y, rotation: 90 }, // Left
      { x: colWidth * 2, y: TARGETS_Y, rotation: 0 }, // Down
      { x: colWidth * 3, y: TARGETS_Y, rotation: 180 }, // Up
      { x: colWidth * 4, y: TARGETS_Y, rotation: -90 } // Right
    ];
  },

  // ==========================================================================
  // DRAWING UTILITIES
  // ==========================================================================

  /**
   * Execute drawing operations within a save/restore context
   * @param {Function} fn - Drawing function to execute
   */
  withContext(fn) {
    if (!this.ctx) return;
    this.ctx.save();
    fn(this.ctx);
    this.ctx.restore();
  },

  /**
   * Draw text with styling options
   * @param {string} text - Text to draw
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {Object} options - Styling options
   * @param {number} options.alpha - Opacity (0-1)
   * @param {number} options.scale - Scale factor
   * @param {string} options.font - Font string
   * @param {string} options.fill - Fill color
   * @param {string} options.align - Text alignment
   * @param {string} options.baseline - Text baseline
   * @param {Object} options.shadow - Shadow options { color, blur, offsetX, offsetY }
   */
  drawText(text, x, y, options = {}) {
    if (!this.ctx) return;

    const {
      alpha = 1,
      scale = 1,
      font = '24px Arial',
      fill = '#ffffff',
      align = 'center',
      baseline = 'middle',
      shadow = null
    } = options;

    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.font = font;
    this.ctx.fillStyle = fill;
    this.ctx.textAlign = align;
    this.ctx.textBaseline = baseline;

    if (shadow) {
      this.ctx.shadowColor = shadow.color || 'black';
      this.ctx.shadowBlur = shadow.blur || 0;
      this.ctx.shadowOffsetX = shadow.offsetX || 0;
      this.ctx.shadowOffsetY = shadow.offsetY || 0;
    }

    if (scale !== 1) {
      this.ctx.scale(scale, scale);
      this.ctx.fillText(text, x / scale, y / scale);
    } else {
      this.ctx.fillText(text, x, y);
    }

    this.ctx.restore();
  },

  /**
   * Draw a filled circle
   * @param {number} x - Center X
   * @param {number} y - Center Y
   * @param {number} radius - Circle radius
   * @param {string|CanvasGradient} fill - Fill style
   * @param {number} alpha - Opacity
   */
  fillCircle(x, y, radius, fill, alpha = 1) {
    if (!this.ctx) return;
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = fill;
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  },

  /**
   * Draw a stroked arc
   * @param {number} x - Center X
   * @param {number} y - Center Y
   * @param {number} radius - Arc radius
   * @param {number} startAngle - Start angle in radians
   * @param {number} endAngle - End angle in radians
   * @param {Object} options - Stroke options
   */
  strokeArc(x, y, radius, startAngle, endAngle, options = {}) {
    if (!this.ctx) return;
    const { stroke = '#ffffff', lineWidth = 1, alpha = 1, lineDash = null } = options;

    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.strokeStyle = stroke;
    this.ctx.lineWidth = lineWidth;
    if (lineDash) this.ctx.setLineDash(lineDash);
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, startAngle, endAngle);
    this.ctx.stroke();
    if (lineDash) this.ctx.setLineDash([]);
    this.ctx.restore();
  },

  /**
   * Draw a filled rectangle
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} width - Rectangle width
   * @param {number} height - Rectangle height
   * @param {string|CanvasGradient} fill - Fill style
   * @param {number} alpha - Opacity
   */
  fillRect(x, y, width, height, fill, alpha = 1) {
    if (!this.ctx) return;
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = fill;
    this.ctx.fillRect(x, y, width, height);
    this.ctx.restore();
  },

  /**
   * Draw a stroked rectangle
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} width - Rectangle width
   * @param {number} height - Rectangle height
   * @param {Object} options - Stroke options
   */
  strokeRect(x, y, width, height, options = {}) {
    if (!this.ctx) return;
    const { stroke = '#ffffff', lineWidth = 1, alpha = 1 } = options;

    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.strokeStyle = stroke;
    this.ctx.lineWidth = lineWidth;
    this.ctx.strokeRect(x, y, width, height);
    this.ctx.restore();
  },

  /**
   * Create a radial gradient
   * @param {number} x - Center X
   * @param {number} y - Center Y
   * @param {number} innerRadius - Inner radius
   * @param {number} outerRadius - Outer radius
   * @param {Array<[number, string]>} colorStops - Array of [position, color] pairs
   * @returns {CanvasGradient}
   */
  createRadialGradient(x, y, innerRadius, outerRadius, colorStops) {
    if (!this.ctx) return null;
    const gradient = this.ctx.createRadialGradient(x, y, innerRadius, x, y, outerRadius);
    colorStops.forEach(([position, color]) => gradient.addColorStop(position, color));
    return gradient;
  },

  /**
   * Create a linear gradient
   * @param {number} x1 - Start X
   * @param {number} y1 - Start Y
   * @param {number} x2 - End X
   * @param {number} y2 - End Y
   * @param {Array<[number, string]>} colorStops - Array of [position, color] pairs
   * @returns {CanvasGradient}
   */
  createLinearGradient(x1, y1, x2, y2, colorStops) {
    if (!this.ctx) return null;
    const gradient = this.ctx.createLinearGradient(x1, y1, x2, y2);
    colorStops.forEach(([position, color]) => gradient.addColorStop(position, color));
    return gradient;
  },

  /**
   * Draw judgment text (styled text with shadow, centered)
   * @param {string} text - Text to display
   * @param {number} y - Y position
   * @param {number} alpha - Opacity (0-1)
   * @param {number} scale - Scale factor
   */
  drawJudgmentText(text, y, alpha, scale) {
    const { judgment } = CANVAS_THEME;
    this.drawText(text, this.width / 2, y, {
      alpha,
      scale,
      font: judgment.font,
      fill: judgment.fill,
      shadow: {
        color: judgment.shadowColor,
        blur: judgment.shadowBlur,
        offsetX: judgment.shadowOffset,
        offsetY: judgment.shadowOffset
      }
    });
  },

  /**
   * Draw the lane highway behind the receptors. Black lanes use the standard
   * dividers and glowing rails; custom lane art replaces those details.
   * @param {{ receptor: number, direction: 'up' | 'down', lit: boolean, held: boolean[], opacity?: number, laneSkin?: 'black' | 'dirt' }} state
   */
  drawHighway({ receptor, direction, lit, held, opacity = 0.5, laneSkin = 'black' }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const colWidth = this.width / 5;
    const left = colWidth * 0.5;
    const right = colWidth * 4.5;
    const farY = direction === 'down' ? 0 : this.height;

    ctx.save();

    const stripOpacity = Number.isFinite(opacity) ? Math.max(0, Math.min(1, opacity)) : 0.5;
    const dirtBackground = laneSkin === 'dirt' ? loadDirtLaneBackground() : null;
    if (dirtBackground?.ready) {
      ctx.globalAlpha = stripOpacity;
      ctx.drawImage(dirtBackground.image, left, 0, right - left, this.height);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = `rgba(0, 0, 0, ${stripOpacity})`;
      ctx.fillRect(left, 0, right - left, this.height);
    }

    for (let col = 0; col < 4; col++) {
      if (!held[col]) continue;
      const x = colWidth * (col + 0.5);
      const beam = ctx.createLinearGradient(0, receptor, 0, farY);
      beam.addColorStop(0, `${LANE_COLORS[col]}66`);
      beam.addColorStop(0.55, `${LANE_COLORS[col]}00`);
      ctx.fillStyle = beam;
      ctx.fillRect(x, 0, colWidth, this.height);
    }

    if (laneSkin !== 'dirt') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      for (let col = 1; col < 4; col++) {
        ctx.fillRect(colWidth * (col + 0.5) - 0.5, 0, 1, this.height);
      }

      const railGlow = lit ? 16 : 8;
      const railAlpha = lit ? 1 : 0.65;
      ctx.globalAlpha = railAlpha;
      ctx.shadowBlur = railGlow;
      ctx.shadowColor = HIGHWAY_RAIL_COLOR;
      ctx.fillStyle = HIGHWAY_RAIL_COLOR;
      ctx.fillRect(left - 2, 0, 2, this.height);
      ctx.shadowColor = HIGHWAY_RAIL_COLOR;
      ctx.fillStyle = HIGHWAY_RAIL_COLOR;
      ctx.fillRect(right, 0, 2, this.height);
    }

    ctx.restore();
  },

  /**
   * Draw the vertical health meter beside the left edge of the note field.
   * @param {number} health - Health value (0-100)
   */
  drawHealthBar(health) {
    if (!this.ctx) return;

    const barWidth = 10;
    const marginY = Math.min(20, this.height * 0.08);
    const barHeight = Math.max(40, this.height - marginY * 2);
    const x = 8;
    const y = (this.height - barHeight) / 2;
    const inset = 2;
    const innerX = x + inset;
    const innerY = y + inset;
    const innerWidth = barWidth - inset * 2;
    const innerHeight = barHeight - inset * 2;
    const healthPercent = Math.max(0, Math.min(100, health)) / 100;
    const fillHeight = innerHeight * healthPercent;
    const fillY = innerY + innerHeight - fillHeight;

    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 24, 0.9)';
    ctx.fillRect(x, y, barWidth, barHeight);

    if (fillHeight > 0) {
      const pulse = health <= 20 ? Math.sin(Date.now() / 200) * 0.3 + 0.7 : 1;
      const fill = ctx.createLinearGradient(0, innerY + innerHeight, 0, innerY);
      if (health > 60) {
        fill.addColorStop(0, '#22d3ee');
        fill.addColorStop(1, '#a855f7');
        ctx.shadowColor = '#22d3ee';
      } else if (health > 30) {
        fill.addColorStop(0, '#facc15');
        fill.addColorStop(1, '#fb923c');
        ctx.shadowColor = '#facc15';
      } else {
        fill.addColorStop(0, '#fb7185');
        fill.addColorStop(1, '#ef4444');
        ctx.shadowColor = '#fb7185';
      }
      ctx.globalAlpha = pulse;
      ctx.shadowBlur = 10;
      ctx.fillStyle = fill;
      ctx.fillRect(innerX, fillY, innerWidth, fillHeight);
    }

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#22d3ee';
    const frame = ctx.createLinearGradient(x, y + barHeight, x, y);
    frame.addColorStop(0, '#22d3ee');
    frame.addColorStop(1, '#a855f7');
    ctx.strokeStyle = frame;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x + 0.5, y + 0.5, barWidth - 1, barHeight - 1);
    ctx.restore();

  },

  /**
   * Draw song playback progress vertically beside the right edge of the note field.
   * @param {number} currentTime - Current audio position in seconds
   * @param {number} duration - Audio duration in seconds
   */
  drawSongProgress(currentTime, duration) {
    if (!this.ctx) return;

    const barWidth = 10;
    const marginY = Math.min(20, this.height * 0.08);
    const barHeight = Math.max(40, this.height - marginY * 2);
    const x = this.width - 18;
    const y = (this.height - barHeight) / 2;
    const inset = 2;
    const innerX = x + inset;
    const innerY = y + inset;
    const innerWidth = barWidth - inset * 2;
    const innerHeight = barHeight - inset * 2;
    const hasDuration = Number.isFinite(duration) && duration > 0;
    const progress = hasDuration ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
    const fillHeight = innerHeight * progress;
    const ctx = this.ctx;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 24, 0.9)';
    ctx.fillRect(x, y, barWidth, barHeight);

    if (fillHeight > 0) {
      const fill = ctx.createLinearGradient(0, innerY, 0, innerY + innerHeight);
      fill.addColorStop(0, '#22d3ee');
      fill.addColorStop(1, '#a855f7');
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.fillStyle = fill;
      ctx.fillRect(innerX, innerY, innerWidth, fillHeight);
    }

    ctx.shadowBlur = 8;
    ctx.shadowColor = '#22d3ee';
    const frame = ctx.createLinearGradient(x, y + barHeight, x, y);
    frame.addColorStop(0, '#22d3ee');
    frame.addColorStop(1, '#a855f7');
    ctx.strokeStyle = frame;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x + 0.5, y + 0.5, barWidth - 1, barHeight - 1);
    ctx.restore();
  },

  /**
   * Draw autoplay indicator
   */
  drawAutoplayIndicator() {
    if (!this.ctx) return;

    this.drawText('🤖 AUTOPLAY', this.width / 2, this.height - 24, {
      font: 'bold 12px Arial',
      fill: '#60a5fa',
      shadow: {
        color: 'rgba(0, 0, 0, 0.8)',
        blur: 2,
        offsetX: 1,
        offsetY: 1
      }
    });
  },

  // Combo animation state
  _lastCombo: 0,
  _comboIncreaseTime: 0,

  /**
   * Draw combo counter on screen
   * @param {number} combo - Current combo count
   */
  drawCombo(combo) {
    if (!this.ctx || combo < 4) return; // Only show after 4+ combo

    const now = performance.now();

    // Track combo increases for animation
    if (combo > this._lastCombo && this._lastCombo > 0) {
      this._comboIncreaseTime = now;
    }
    this._lastCombo = combo;

    const centerX = this.width / 2;
    const comboY = this.height * 0.59;

    // Pop animation on combo increase
    const timeSinceIncrease = now - this._comboIncreaseTime;
    let scale = 1;
    if (timeSinceIncrease < 150) {
      const progress = timeSinceIncrease / 150;
      scale = 1 + 0.25 * (1 - progress); // Pop from 1.25x to 1x
    }

    const baseSize = combo >= 100 ? 44 : combo >= 50 ? 40 : 36;
    const fontSize = Math.round(baseSize * scale);
    const digits = combo.toString();

    const design = COMBO_DIGIT_DESIGNS[activeComboDigitDesign];
    const sheet = loadComboDigitDesign(activeComboDigitDesign);
    if (design && sheet?.ready) {
      const image = sheet.image;
      const sourceCellWidth = (image.naturalWidth || image.width) / design.columns;
      const sourceCellHeight = (image.naturalHeight || image.height) / design.rows;
      const cellSize = Math.min(
        Math.round(fontSize * design.cellScale),
        (this.width * 0.76) / digits.length
      );
      const digitAdvance = cellSize * (design.digitAdvanceScale ?? 0.88);
      const digitWidth = cellSize + digitAdvance * (digits.length - 1);
      const startX = centerX - digitWidth / 2;
      const startY = comboY - cellSize / 2;

      this.ctx.save();
      for (let index = 0; index < digits.length; index++) {
        const digit = Number(digits[index]);
        const column = digit % design.columns;
        const row = Math.floor(digit / design.columns);
        this.ctx.drawImage(
          image,
          column * sourceCellWidth + design.inset,
          row * sourceCellHeight + design.inset,
          sourceCellWidth - design.inset * 2,
          sourceCellHeight - design.inset * 2,
          startX + index * digitAdvance,
          startY,
          cellSize,
          cellSize
        );
      }
      this.ctx.restore();
    } else {
      this.ctx.save();
      this.ctx.font = `italic 800 ${fontSize}px "Oxanium", "Segoe UI", system-ui, sans-serif`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      const numberFill = this.ctx.createLinearGradient(
        0,
        comboY - fontSize * 0.55,
        0,
        comboY + fontSize * 0.55
      );
      numberFill.addColorStop(0, '#ffffff');
      numberFill.addColorStop(0.62, '#f6f7fa');
      numberFill.addColorStop(1, '#c4c9d2');
      this.ctx.fillStyle = numberFill;
      this.ctx.shadowColor = 'rgba(255, 255, 255, 0.62)';
      this.ctx.shadowBlur = combo >= 50 ? 14 : 10;
      this.ctx.fillText(digits, centerX, comboY);
      this.ctx.restore();
    }
  },

  /**
   * Draw game over overlay
   */
  drawGameOver() {
    if (!this.ctx) return;

    // Darken the screen
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Draw "FAILED" text
    this.drawText('FAILED', this.width / 2, this.height / 2 - 20, {
      font: 'bold 48px Arial',
      fill: '#ef4444',
      shadow: {
        color: 'rgba(0, 0, 0, 0.8)',
        blur: 4,
        offsetX: 2,
        offsetY: 2
      }
    });

    this.drawText('Health Depleted', this.width / 2, this.height / 2 + 20, {
      font: '16px Arial',
      fill: '#ffffff',
      alpha: 0.8
    });

    this.ctx.restore();
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('stepmania-combo-digit-design-change', (event) => {
    CanvasManager.setComboDigitDesign(event.detail);
  });
}

export default CanvasManager;
