// Judgment Module - ES Module
// Handles all judgment display (tap notes, mines, holds)

import { Actor } from './Actor.js?v=song-start-cache-reuse-20261212-1';
import { CanvasManager } from './canvasManager.js?v=song-start-cache-reuse-20261212-1';

const IMG_DIR = new URL('../img/', import.meta.url).href;
const JUDGMENT_SCALE = 0.14;
const JUDGMENT_POP_SCALE = JUDGMENT_SCALE * 1.4;

function getJudgmentPosition() {
  const center = CanvasManager.getCenter();
  return { x: center.x, y: center.y - CanvasManager.height * 0.02 };
}

const MINE_MESSAGES = [
  '💥 BOOM!',
  '💣 MINE!',
  '⚠️ DANGER!',
  "🚫 DON'T STEP!",
  '💥 EXPLOSION!',
  '💣 AVOID!',
  '💥 KABOOM!',
  '💣 OUCH!',
  '⚠️ WATCH OUT!',
  '🚫 NO STEP!',
  '💥 BLAST!',
  '💣 HURT!'
];

/**
 * Judgment class - handles all judgment display (tap notes, mines, holds)
 * Exported as a singleton instance
 */
class Judgment {
  constructor() {
    /** @type {Actor|null} The judgment sprite Actor */
    this.actor = null;

    /** Text judgment state */
    this.textState = {
      text: '',
      alpha: 0,
      y: 0,
      scale: 1
    };
  }

  /**
   * Initialize the judgment Actor (called lazily)
   * @private
   */
  _ensureInitialized() {
    if (!this.actor) {
      const position = getJudgmentPosition();
      this.actor = new Actor(
        IMG_DIR + 'judgment.png?v=judgefont-vertical-20261125-1',
        { frameWidth: 724, frameHeight: 362, numFrames: 6, framesPerRow: 1 },
        { ...position, scaleX: JUDGMENT_SCALE, scaleY: JUDGMENT_SCALE }
      );
      this.actor.set({ alpha: 0 });
    }
  }

  /**
   * Update judgment actor position based on current canvas dimensions
   * Call this after canvas resize
   */
  updatePosition() {
    if (this.actor) {
      this.actor.set(getJudgmentPosition());
    }
  }

  /**
   * Show judgment for a tap note score
   *
   * Position is anchored to the current canvas center on every call.
   * That matters on mobile: the canvas height is bounded by `max-height:
   * 40vh / 50vh / 55vh` (see `stepmania/css/screen.css`), so on a small
   * phone in landscape the playfield can be ~100px tall and the old
   * hardcoded `y: 160 → 210` floated entirely below the visible region.
   * It also prevents non-miss judgments from inheriting a leftover
   * `y ≈ 210` from a prior miss animation (which made every subsequent
   * Perfect/Great/Good/etc. invisible on mobile after the first miss).
   *
   * @param {number} tapNoteScore - Score index (0=perfect, 1=great, 2=good, 3=bad, 4=almost, 5=miss)
   */
  showTapNote(tapNoteScore) {
    this._ensureInitialized();
    const position = getJudgmentPosition();

    if (tapNoteScore === 5) {
      // Miss - drift slightly downward through center and fade
      this.actor
        .stop()
        .set({
          frameIndex: tapNoteScore,
          x: position.x,
          y: position.y - 25,
          scaleX: JUDGMENT_SCALE,
          scaleY: JUDGMENT_SCALE,
          alpha: 1
        })
        .animate({ y: position.y + 25 }, 0.5)
        .animate({ alpha: 0 }, 0);
    } else {
      // Other judgments - pop in and fade at canvas center
      this.actor
        .stop()
        .set({
          frameIndex: tapNoteScore,
          x: position.x,
          y: position.y,
          scaleX: JUDGMENT_SCALE,
          scaleY: JUDGMENT_SCALE
        })
        .animate({ scaleX: JUDGMENT_POP_SCALE, scaleY: JUDGMENT_POP_SCALE, alpha: 1 }, 0)
        .animate({ scaleX: JUDGMENT_SCALE, scaleY: JUDGMENT_SCALE }, 0.1)
        .animate({ scaleX: JUDGMENT_SCALE, scaleY: JUDGMENT_SCALE }, 0.5)
        .animate({ alpha: 0 }, 0.2);
    }
  }

  /**
   * Show a text-based judgment (used for mines and hold messages).
   * Starts slightly above center; `update()` drifts it downward as it
   * fades, same as the old behavior but anchored to live canvas size.
   *
   * @param {string} text - Message to display
   */
  showText(text) {
    const position = getJudgmentPosition();
    this.textState.text = text;
    this.textState.alpha = 1;
    this.textState.y = position.y - 25;
    this.textState.scale = 1.4;
  }

  /**
   * Show judgment for hold note completion. Same center-anchored
   * positioning as `showTapNote`; see that method for the mobile
   * rationale.
   *
   * @param {string} judgmentText - Hold judgment description
   * @param {number} scoreIndex - Score index for sprite display
   */
  showHold(judgmentText, scoreIndex) {
    this._ensureInitialized();
    const position = getJudgmentPosition();

    if (scoreIndex >= 0 && scoreIndex < 6) {
      if (scoreIndex === 5) {
        this.actor
          .stop()
          .set({
            frameIndex: scoreIndex,
            x: position.x,
            y: position.y - 25,
            scaleX: JUDGMENT_SCALE,
            scaleY: JUDGMENT_SCALE,
            alpha: 1
          })
          .animate({ y: position.y + 25 }, 0.5)
          .animate({ alpha: 0 }, 0);
      } else {
        this.actor
          .stop()
          .set({
            frameIndex: scoreIndex,
            x: position.x,
            y: position.y,
            scaleX: JUDGMENT_SCALE,
            scaleY: JUDGMENT_SCALE
          })
          .animate({ scaleX: JUDGMENT_POP_SCALE, scaleY: JUDGMENT_POP_SCALE, alpha: 1 }, 0)
          .animate({ scaleX: JUDGMENT_SCALE, scaleY: JUDGMENT_SCALE }, 0.1)
          .animate({ scaleX: JUDGMENT_SCALE, scaleY: JUDGMENT_SCALE }, 0.5)
          .animate({ alpha: 0 }, 0.2);
      }
    }
  }

  /**
   * Show a random mine hit message
   */
  showMineHit() {
    const randomMessage = MINE_MESSAGES[Math.floor(Math.random() * MINE_MESSAGES.length)];
    this.showText(randomMessage);
  }

  /**
   * Show mine nearby warning
   */
  showMineWarning() {
    this.showText('⚠️ MINE NEARBY!');
  }

  /**
   * Update judgment animations
   * @param {number} deltaSeconds - Time since last frame
   */
  update(deltaSeconds) {
    this._ensureInitialized();

    // Update sprite judgment
    this.actor.update(deltaSeconds);

    // Update text judgment
    if (this.textState.alpha > 0) {
      this.textState.y += 50 * deltaSeconds;
      this.textState.scale = Math.max(1, this.textState.scale - 0.4 * deltaSeconds);
      this.textState.alpha = Math.max(0, this.textState.alpha - 0.5 * deltaSeconds);
    }
  }

  /**
   * Draw all judgments to canvas
   */
  draw() {
    this._ensureInitialized();

    // Draw sprite judgment
    this.actor.draw();

    // Draw text judgment using CanvasManager
    if (this.textState.alpha > 0) {
      CanvasManager.drawJudgmentText(
        this.textState.text,
        this.textState.y,
        this.textState.alpha,
        this.textState.scale
      );
    }
  }

  /**
   * Reset judgment state
   */
  reset() {
    this.textState.alpha = 0;
    this.textState.text = '';
    this.textState.y = 0;
    this.textState.scale = 1;

    if (this.actor) {
      this.actor.stop().set({ alpha: 0 });
    }
  }
}

// Export singleton instance
export default new Judgment();
