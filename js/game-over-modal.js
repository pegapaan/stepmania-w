// Game Over Modal Web Component - ES Module
// Encapsulates the end-of-song modal display and interactions

import { adoptSharedStyles } from './sharedStyles.js?v=ddr-results-style-20261127-1';
import { createComponentProxy } from './componentProxy.js';
import gameState from './gameState.js?v=diva-arrow-skin-20261212-1';
import { songManager } from './songManager.js?v=song-download-progress-20261212-1';
import { calculateGrade, ScorePanel } from './score-panel.js?v=score-panel-visibility-20261212-1';
import { getURLParam } from './urlUtils.js';
import { scoreboard } from './scoreboard.js';
import { observeTranslations } from './i18n.js?v=tomato-combo-digits-20261126-1';
import { difficultyLabel } from './difficultyLabels.js?v=tomato-combo-digits-20261126-1';

const SCOPE = 'stepmania';
const GRADE_SPRITESHEET_URL = new URL('../img/grade-spritesheet.png', import.meta.url).href;
const FALLBACK_BACKGROUND_URL = new URL('../img/background-fallback.png', import.meta.url).href;
const RESULT_JUDGMENTS = [
  { name: 'Marvelous', color: 'var(--sm-judgment-marvelous)' },
  { name: 'Perfect', color: 'var(--sm-judgment-perfect)' },
  { name: 'Great', color: 'var(--sm-judgment-great)' },
  { name: 'Good', color: 'var(--sm-judgment-good)' },
  { name: 'Boo', color: 'var(--sm-judgment-boo)' },
  { name: 'Miss', color: 'var(--sm-judgment-miss)' }
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/** @returns {Element|null} */
function deepActiveElement() {
  let node = document.activeElement;
  while (node && node.shadowRoot && node.shadowRoot.activeElement) {
    node = node.shadowRoot.activeElement;
  }
  return node;
}

/**
 * Get current score data from the ScorePanel/gameState
 * @returns {{scores: number[], totalNotes: number, percentage: string}}
 */
function getScoreDataInternal() {
  const percentage = ScorePanel.percentage || '0.00%';
  const scores = gameState.getTapNoteScores();
  const totalNotes = scores.reduce((sum, count) => sum + count, 0);
  return { scores, totalNotes, percentage };
}

/**
 * Get current score data for sharing/display
 * @returns {Object} Score data object
 */
export function getScoreData() {
  const { scores, totalNotes, percentage } = getScoreDataInternal();

  return {
    tapNoteScores: scores,
    actualPoints: gameState.getActualPoints(),
    totalNotes,
    percentage,
    score: gameState.getScore(),
    maxCombo: gameState.getMaxCombo()
  };
}

/**
 * Get current song info for display
 * @returns {Object} Song info object
 */
export function getCurrentSongInfo() {
  const song = getURLParam('song');

  let songTitle = song || 'Unknown Song';
  let difficultyName = 'Unknown';
  let difficultyRating = '';

  const currentSongData = songManager.getCurrentSongData();
  if (currentSongData) {
    songTitle = currentSongData.title || songTitle;

    const parsedData = songManager.getCurrentParsedData();
    const currentDifficulty = songManager.getCurrentDifficulty();
    if (parsedData && parsedData.charts && currentDifficulty !== null) {
      const chart = parsedData.charts[currentDifficulty];
      if (chart) {
        difficultyName = difficultyLabel(chart.difficulty) || difficultyName;
        difficultyRating = chart.rating ? ` (${chart.rating})` : '';
      }
    }
  }

  return {
    title: songTitle,
    difficulty: difficultyName,
    difficultyRating
  };
}

// ============================================================================
// WEB COMPONENT
// ============================================================================

class GameOverModalElement extends HTMLElement {
  /** @type {GameOverModalElement|null} */
  static _instance = null;

  /**
   * Get the singleton instance of the game over modal
   * @returns {GameOverModalElement|null}
   */
  static get() {
    if (!GameOverModalElement._instance) {
      GameOverModalElement._instance = document.getElementById('game-over-modal');
    }
    return GameOverModalElement._instance;
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    observeTranslations(this.shadowRoot);

    // Internal state
    this._visible = false;
    this._grade = { letter: 'A', color: '#10B981' };
    this._percentage = '0.00%';
    this._totalNotes = 0;
    this._scores = [0, 0, 0, 0, 0, 0];
    this._totalPoints = 0;
    this._songTitle = '';
    this._songBackground = '';

    /**
     * Scoreboard comparison populated in show(). Null when the song wasn't
     * eligible (no song key, failed run, autoplay).
     * @type {{ isNewPB: boolean, previousPB: import('./scoreboard.js').ScoreEntry|null }|null}
     */
    this._pbResult = null;

    // Callbacks
    this._onRestart = null;
    this._onClose = null;
    this._onSelectMusic = null;

    /** @type {Element|null} */
    this._returnFocus = null;
    this._onWindowKey = (event) => this._handleKey(event);
  }

  connectedCallback() {
    this.render();
  }

  disconnectedCallback() {
    window.removeEventListener('keydown', this._onWindowKey, true);
  }

  /** @param {KeyboardEvent} event */
  _handleKey(event) {
    if (!this._visible) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.hide();
      return;
    }
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = [...this.shadowRoot.querySelectorAll('.buttons button')];
    if (buttons.length === 0) return;
    const active = this.shadowRoot.activeElement;
    const index = buttons.indexOf(/** @type {HTMLButtonElement} */ (active));
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (index === -1) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && index === 0) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && index === buttons.length - 1) {
      event.preventDefault();
      first.focus();
    }
  }

  render() {
    // Toggle visibility via CSS class (styles in screen.css)
    this.classList.toggle('visible', this._visible);

    const title = 'Resultado';
    const titleColor = this._failed ? 'color: var(--danger);' : '';
    const failedBadge = this._failed
      ? '<div class="failed-badge" style="background: var(--danger); color: var(--text-on-accent); padding: 4px 12px; border-radius: 999px; font-size: 12px; margin-bottom: 8px;">Health Depleted</div>'
      : '';

    const pbBadge = this._renderPBBadge();

    // Host animation styles; content styles from components/game-over.css via adoptSharedStyles
    this.shadowRoot.innerHTML = `
      <style>
        :host { animation: gameOverFadeIn 0.3s ease-out; }
        @keyframes gameOverFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .stats-row {
          display: flex;
          justify-content: center;
          gap: 1rem;
          margin-top: 0.5rem;
        }
        .stat-item {
          text-align: center;
        }
        .stat-label {
          font-size: 0.75rem;
          color: rgba(255, 255, 255, 0.6);
          text-transform: uppercase;
        }
        .stat-value {
          font-size: 1.25rem;
          font-weight: bold;
        }
        .stat-value.score { color: #60a5fa; }
        .stat-value.combo { color: #fbbf24; }
        .pb-row {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          margin-top: 0.5rem;
          font-size: 0.75rem;
        }
        .pb-badge {
          background: linear-gradient(135deg, #fbbf24, #f59e0b);
          color: #1a1a1a;
          padding: 4px 12px;
          border-radius: 999px;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          animation: pbPulse 1.6s ease-in-out infinite;
        }
        @keyframes pbPulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.4); }
          50%      { transform: scale(1.04); box-shadow: 0 0 0 6px rgba(251, 191, 36, 0); }
        }
        .pb-previous {
          color: rgba(255, 255, 255, 0.65);
        }
        .pb-previous .pb-delta {
          color: #34d399;
          font-weight: 600;
          margin-left: 4px;
        }
        .pb-previous .pb-delta.negative {
          color: #f87171;
        }
        .game-over-song-title {
          margin: 0 0 1.25rem;
          color: var(--text-2);
          font-size: 1.1rem;
          overflow-wrap: anywhere;
        }
        .game-over-bg-image[hidden] {
          display: none;
        }
      </style>
      <div
        class="game-over-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-over-title"
      >
        <h2 id="game-over-title" style="${titleColor}">${title}</h2>
        <p class="game-over-song-title" id="game-over-song-title"></p>
        ${failedBadge}

        <div class="game-over-summary-layout">
          <div class="score-box">
            <div class="game-over-grade-column">
              <div class="grade">
                <span
                  class="grade-sprite grade-sprite--${this._grade.letter.toLowerCase()}"
                  style="background-image: url('${GRADE_SPRITESHEET_URL}')"
                  role="img"
                  aria-label="Nota ${this._grade.letter}"
                  title="Nota ${this._grade.letter}"
                ></span>
              </div>
              <div class="notes">${this._totalNotes} notas</div>
              ${pbBadge}
            </div>
            <div class="game-over-results">
              <div class="judgment-summary" role="list" aria-label="Resumen de juicios">
                ${RESULT_JUDGMENTS.map(
                  (judgment, index) => `
                  <div class="judgment-result-row" role="listitem">
                    <span class="judgment-result-name" style="color: ${judgment.color}">${
                    judgment.name
                  }</span>
                    <strong class="judgment-result-count">${this._scores[index] || 0}</strong>
                  </div>
                `
                ).join('')}
              </div>
              <div class="game-over-result-stats">
                <div class="game-over-result-stat">
                  <span>Combo obtenido</span>
                  <strong class="result-combo">${this._maxCombo || 0}</strong>
                </div>
                <div class="game-over-result-stat">
                  <span>Porcentaje</span>
                  <strong class="result-percentage">${this._percentage}</strong>
                </div>
                <div class="game-over-result-stat">
                  <span>Puntaje</span>
                  <strong class="result-score">${(this._score || 0).toLocaleString()}</strong>
                </div>
              </div>
            </div>
          </div>
          <figure class="game-over-bg" aria-label="Fondo de la canción">
            <img class="game-over-bg-image" id="game-over-bg-image" alt="" hidden />
          </figure>
        </div>

        <div class="buttons">
          <button class="restart-btn" type="button">
            <span>Jugar de nuevo</span>
          </button>
          <button class="select-music-btn" type="button">
            <span>Seleccionar música</span>
          </button>
        </div>
      </div>
    `;

    const songTitle = this.shadowRoot.querySelector('#game-over-song-title');
    if (songTitle) songTitle.textContent = this._songTitle;
    const backgroundImage = this.shadowRoot.querySelector('#game-over-bg-image');
    if (backgroundImage && this._songBackground) {
      backgroundImage.alt = `BG de ${this._songTitle}`;
      backgroundImage.hidden = false;
      backgroundImage.addEventListener('error', () => {
        if (backgroundImage.src !== FALLBACK_BACKGROUND_URL) {
          backgroundImage.src = FALLBACK_BACKGROUND_URL;
          return;
        }
        backgroundImage.hidden = true;
      });
      backgroundImage.src = this._songBackground;
    }

    adoptSharedStyles(this.shadowRoot);
    this._bindEvents();
  }

  /**
   * Render the PB row that sits between the percentage and the stats. Three
   * possible outputs:
   *   - "🏆 NEW PB!" pill + delta vs previous (when isNewPB and we had one)
   *   - "🏆 NEW PB!" pill only (first time playing this chart)
   *   - "PB: 94.2% · A   (+1.8%)" subtext (when we didn't beat it)
   *   - "" when the run wasn't scoreboard-eligible (failed/autoplay/no-song)
   *
   * @private
   * @returns {string}
   */
  _renderPBBadge() {
    if (!this._pbResult) return '';

    const { isNewPB, previousPB } = this._pbResult;
    const currentPercent = parseFloat(this._percentage);

    if (isNewPB) {
      if (!previousPB) {
        return `
          <div class="pb-row">
            <span class="pb-badge">🏆 First clear!</span>
          </div>
        `;
      }
      const delta = currentPercent - previousPB.percent;
      const deltaStr = delta >= 0 ? `+${delta.toFixed(2)}%` : `${delta.toFixed(2)}%`;
      return `
        <div class="pb-row">
          <span class="pb-badge">🏆 New PB!</span>
          <span class="pb-previous">
            Previous: ${previousPB.percent.toFixed(2)}% · ${previousPB.grade}
            <span class="pb-delta">${deltaStr}</span>
          </span>
        </div>
      `;
    }

    if (previousPB) {
      const delta = currentPercent - previousPB.percent;
      const deltaStr = delta >= 0 ? `+${delta.toFixed(2)}%` : `${delta.toFixed(2)}%`;
      const deltaClass = delta < 0 ? 'pb-delta negative' : 'pb-delta';
      return `
        <div class="pb-row">
          <span class="pb-previous">
            PB: ${previousPB.percent.toFixed(2)}% · ${previousPB.grade}
            <span class="${deltaClass}">${deltaStr}</span>
          </span>
        </div>
      `;
    }

    return '';
  }

  _bindEvents() {
    const restartBtn = this.shadowRoot.querySelector('.restart-btn');
    const selectMusicBtn = this.shadowRoot.querySelector('.select-music-btn');

    restartBtn?.addEventListener('click', () => this._restart());
    selectMusicBtn?.addEventListener('click', () => this._selectMusic());
  }

  _selectMusic() {
    this.hide();
    if (this._onSelectMusic) this._onSelectMusic();
  }

  _restart() {
    this.hide();
    if (this._onRestart) {
      this._onRestart();
    }
  }

  /**
   * Show the game over modal
   * @param {Object} options - Options object
   * @param {Function} options.onRestart - Callback when restart is clicked
   * @param {Function} options.onClose - Callback when modal is closed
   * @param {Function} options.onSelectMusic - Callback when song selection is requested
   * @param {boolean} options.failed - Whether the player failed (health depleted)
   */
  show(options = {}) {
    this._onRestart = options.onRestart || null;
    this._onClose = options.onClose || null;
    this._onSelectMusic = options.onSelectMusic || null;
    this._failed = options.failed || false;

    const songData = songManager.getCurrentSongData() || {};
    const songInfo = getCurrentSongInfo();
    this._songTitle = songData.title || songInfo.title || 'Canción desconocida';
    this._songBackground = songData.background || FALLBACK_BACKGROUND_URL;

    // Update score data
    const { scores, totalNotes, percentage } = getScoreDataInternal();
    this._grade = calculateGrade(scores, totalNotes);
    this._percentage = percentage;
    this._totalNotes = totalNotes;
    this._scores = scores.slice();
    this._totalPoints = gameState.getActualPoints();
    this._score = gameState.getScore();
    this._maxCombo = gameState.getMaxCombo();

    // Record the play in the scoreboard (and capture the PB delta for
    // render()). Skipped for failed runs and autoplay, both of which would
    // otherwise pollute the leaderboard.
    this._pbResult = this._recordToScoreboard({ scores, totalNotes, percentage });

    if (!this._visible) {
      const active = deepActiveElement();
      this._returnFocus = active && !this.shadowRoot.contains(active) ? active : null;
    }
    this._visible = true;
    document.body.classList.add('game-over-open');
    this.render();
    window.addEventListener('keydown', this._onWindowKey, true);
    this.shadowRoot.querySelector('.select-music-btn')?.focus({ focusVisible: true });
  }

  /**
   * @private
   * @param {{ scores: number[], totalNotes: number, percentage: string }} data
   * @returns {{ isNewPB: boolean, previousPB: import('./scoreboard.js').ScoreEntry|null}|null}
   */
  _recordToScoreboard({ scores, totalNotes, percentage }) {
    if (this._failed) return null;
    if (typeof gameState.isAutoplay === 'function' && gameState.isAutoplay()) return null;

    const songKey = songManager.getCurrentSongKey?.();
    if (!songKey) return null;

    const difficultyIndex = songManager.getCurrentDifficulty?.() ?? 0;
    const chart = songManager.getCurrentChart?.();
    const difficultyName = chart?.difficulty || '';

    const percentNumber = parseFloat(percentage);
    if (!Number.isFinite(percentNumber)) return null;

    const result = scoreboard.recordPlay(SCOPE, songKey, difficultyIndex, difficultyName, {
      percent: percentNumber,
      grade: this._grade.letter,
      score: this._score,
      maxCombo: this._maxCombo,
      judgments: scores.slice(),
      totalNotes
    });

    return { isNewPB: result.isNewPB, previousPB: result.previousPB };
  }

  /**
   * Hide the game over modal
   */
  hide() {
    const wasVisible = this._visible;
    this._visible = false;
    document.body.classList.remove('game-over-open');
    window.removeEventListener('keydown', this._onWindowKey, true);
    this.render();
    const target = this._returnFocus;
    this._returnFocus = null;
    if (wasVisible && target instanceof HTMLElement && target.isConnected) target.focus();

    if (this._onClose) {
      this._onClose();
    }
  }

  // Getters for external access
  get visible() {
    return this._visible;
  }
}

// Register the web component
customElements.define('game-over-modal', GameOverModalElement);

// Create proxy for singleton access
export const GameOverModal = createComponentProxy(GameOverModalElement);

export default GameOverModal;
