import { audioManager } from './audioManager.js?v=milkdrop-audio-tap-20261211-1';

const MODES = new Set(['bars', 'waves']);
const BLEND_MODES = new Set(['normal', 'screen', 'multiply', 'overlay', 'lighten', 'difference']);
const FREQUENCY_BINS = 128;
const WAVEFORM_SAMPLES = 256;
const VISUALIZER_FRAME_INTERVAL_MS = 1000 / 24;

/** A transparent stage layer for music-reactive background visualizations. */
class MusicVisualizer {
  constructor() {
    this.mode = 'off';
    this.opacity = 1;
    this.blendMode = 'normal';
    this.canvas = null;
    this.context = null;
    this.width = 0;
    this.height = 0;
    this.pixelRatio = 1;
    this.lastDrawAt = 0;
    this.frequencies = new Uint8Array(FREQUENCY_BINS);
    this.waveform = new Uint8Array(WAVEFORM_SAMPLES);
  }

  initialize(containerId = 'sm-micro') {
    if (containerId !== 'sm-micro') return;
    const container = document.getElementById(containerId);
    if (!container) return;
    if (this.mode === 'bars' || this.mode === 'waves') {
      this.ensureCanvas(container);
      this.resize();
    }
  }

  setAppearance(opacity, blendMode) {
    const opacityValue = Number(opacity);
    this.opacity = Number.isFinite(opacityValue)
      ? Math.max(0, Math.min(100, opacityValue)) / 100
      : 1;
    this.blendMode = BLEND_MODES.has(blendMode) ? blendMode : 'normal';
    this.applyCanvasAppearance();
  }

  applyCanvasAppearance() {
    if (!this.canvas) return;
    this.canvas.style.opacity = String(this.opacity);
    this.canvas.style.mixBlendMode = this.blendMode;
  }

  ensureCanvas(container = document.getElementById('sm-micro')) {
    if (!container || (this.canvas?.isConnected && this.context)) return;
    this.canvas?.remove();
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'sm-music-visualizer';
    this.canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(this.canvas);
    this.context = this.canvas.getContext('2d');
    this.applyCanvasAppearance();
    this.resize();
  }

  releaseCanvas() {
    this.canvas?.remove();
    this.canvas = null;
    this.context = null;
    this.width = 0;
    this.height = 0;
  }

  setMode(mode) {
    const nextMode = MODES.has(mode) ? mode : 'off';
    if (nextMode !== this.mode && this.context) {
      this.context.clearRect(0, 0, this.width, this.height);
    }
    this.mode = nextMode;
    this.lastDrawAt = 0;
    if (this.mode !== 'off') {
      audioManager.prepareAudioAnalysis();
    }
    if (this.mode === 'bars' || this.mode === 'waves') this.ensureCanvas();
    else this.releaseCanvas();
  }

  resize() {
    if (!this.canvas?.isConnected) return;
    const bounds = this.canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    // The visualizer is decorative and covers the whole stage. Keeping it at
    // CSS-pixel resolution avoids an expensive second high-density backing store.
    const pixelRatio = 1;
    if (width === this.width && height === this.height && pixelRatio === this.pixelRatio) return;

    this.width = width;
    this.height = height;
    this.pixelRatio = pixelRatio;
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
    this.context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  draw(timeSeconds, beatPosition) {
    if (this.mode === 'off') return;
    const now = performance.now();
    if (now - this.lastDrawAt < VISUALIZER_FRAME_INTERVAL_MS) return;
    this.lastDrawAt = now;

    if (!this.canvas?.isConnected || !this.context) return;
    const hasAudio = audioManager.getAudioAnalysis(this.frequencies, this.waveform);

    const ctx = this.context;
    const width = this.width;
    const height = this.height;
    const clearTop = this.mode === 'bars' ? height * 0.68 : height * 0.25;
    ctx.clearRect(0, clearTop, width, height - clearTop);

    if (this.mode === 'bars')
      this.drawBars(ctx, width, height, timeSeconds, beatPosition, hasAudio);
    if (this.mode === 'waves') {
      this.drawWaves(ctx, width, height, timeSeconds, beatPosition, hasAudio);
    }
  }

  drawBars(ctx, width, height, time, beatPosition, hasAudio) {
    const count = Math.max(24, Math.min(64, Math.round(width / 24)));
    const gap = Math.max(2, (width / count) * 0.22);
    const barWidth = width / count - gap;
    const maxHeight = height * 0.28;
    const beatPulse = 0.5 + 0.5 * Math.max(0, Math.cos(beatPosition * Math.PI * 2));
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (let index = 0; index < count; index++) {
      const bin = Math.floor((index / count) * (FREQUENCY_BINS * 0.82));
      const sample = hasAudio ? this.frequencies[bin] / 255 : 0;
      const synthetic = 0.12 + 0.38 * Math.abs(Math.sin(index * 0.37 + time * 3.2));
      const heightRatio = hasAudio
        ? Math.max(0.035, sample * (0.72 + beatPulse * 0.35))
        : synthetic * (0.28 + beatPulse * 0.48);
      const barHeight = Math.max(3, heightRatio * maxHeight);
      const x = index * (barWidth + gap);
      ctx.globalAlpha = 0.38 + Math.min(0.48, heightRatio * 0.55);
      ctx.fillRect(x, height - barHeight, barWidth, barHeight);
    }
    ctx.restore();
  }

  drawWaves(ctx, width, height, time, beatPosition, hasAudio) {
    const colors = [
      'rgba(34, 211, 238, 0.58)',
      'rgba(168, 85, 247, 0.48)',
      'rgba(244, 114, 182, 0.36)'
    ];
    const bases = [0.68, 0.78, 0.88];
    const boosts = [0.8, 0.56, 0.4];

    ctx.save();
    ctx.lineWidth = Math.max(2, Math.min(4, width / 420));
    ctx.lineCap = 'round';
    colors.forEach((color, waveIndex) => {
      const amplitude =
        height *
        (hasAudio ? 0.035 + this.bandEnergy(waveIndex * 8, 12) * boosts[waveIndex] * 0.12 : 0.06);
      const base = height * bases[waveIndex];
      ctx.beginPath();
      for (let point = 0; point <= 72; point++) {
        const progress = point / 72;
        const sampleIndex = Math.floor(progress * (WAVEFORM_SAMPLES - 1));
        const audioSample = hasAudio ? (this.waveform[sampleIndex] - 128) / 128 : 0;
        const fallback = Math.sin(
          progress * Math.PI * 10 + beatPosition * Math.PI * (2 + waveIndex * 0.5)
        );
        const sample = hasAudio ? audioSample * 1.8 : fallback;
        const layered = Math.sin(progress * Math.PI * (5 + waveIndex) - time * 1.1) * 0.36;
        const y = base + (sample + layered) * amplitude;
        const x = progress * width;
        if (point === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.shadowBlur = 7;
      ctx.shadowColor = color;
      ctx.stroke();
    });
    ctx.restore();
  }

  bandEnergy(start, length) {
    let total = 0;
    for (let index = start; index < Math.min(FREQUENCY_BINS, start + length); index++) {
      total += this.frequencies[index] / 255;
    }
    return total / Math.max(1, length);
  }
}

export const musicVisualizer = new MusicVisualizer();
