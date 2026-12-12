// Settings sheet — column keybinds. Persistence lives on InputManager.

import { adoptSharedStyles } from './sharedStyles.js';
import {
  COLUMNS,
  inputManager,
  isReservedActionKey,
  keyCodeLabel
} from './inputManager.js?v=milkdrop-visualizer-20261212-1';
import { observeTranslations } from './i18n.js?v=scroll-direction-options-20261127-1';

const COLUMN_META = [
  { id: COLUMNS.LEFT, name: 'Izquierda' },
  { id: COLUMNS.DOWN, name: 'Abajo' },
  { id: COLUMNS.UP, name: 'Arriba' },
  { id: COLUMNS.RIGHT, name: 'Derecha' }
];

const KEY_LABELS_ES = {
  8: 'Retroceso',
  9: 'Tabulador',
  13: 'Intro',
  16: 'Mayús',
  32: 'Espacio'
};

function localizedKeyCodeLabel(code) {
  if (KEY_LABELS_ES[code]) return KEY_LABELS_ES[code];
  const label = keyCodeLabel(code);
  if (label.startsWith('Num ')) return `Teclado numérico ${label.slice(4)}`;
  if (label.startsWith('Key ')) return `Tecla ${label.slice(4)}`;
  return label;
}

/** @returns {Element|null} */
function deepActiveElement() {
  let node = document.activeElement;
  while (node && node.shadowRoot && node.shadowRoot.activeElement) {
    node = node.shadowRoot.activeElement;
  }
  return node;
}

class SettingsSheetElement extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    observeTranslations(this.shadowRoot);
    /** @type {number|null} */
    this._listeningColumn = null;
    /** @type {Element|null} */
    this._returnFocus = null;
    this._onKeyDown = (ev) => this._handleCapture(ev);
    this._onDocKey = (ev) => {
      if (this.hidden) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.close();
      }
    };
  }

  connectedCallback() {
    this.hidden = true;
    this._refresh();
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this._onKeyDown, true);
    document.removeEventListener('keydown', this._onDocKey);
  }

  open() {
    if (this.hidden) {
      const active = deepActiveElement();
      this._returnFocus = active && active !== document.body ? active : null;
    }
    this.hidden = false;
    this._listeningColumn = null;
    this._refresh();
    document.addEventListener('keydown', this._onKeyDown, true);
    document.addEventListener('keydown', this._onDocKey);
    const closeBtn = this.shadowRoot.getElementById('close-btn');
    if (closeBtn) closeBtn.focus();
  }

  close() {
    this._listeningColumn = null;
    const inner = this.shadowRoot && this.shadowRoot.activeElement;
    if (inner && typeof inner.blur === 'function') inner.blur();
    this.hidden = true;
    if (document.activeElement === this) this.blur();
    document.removeEventListener('keydown', this._onKeyDown, true);
    document.removeEventListener('keydown', this._onDocKey);
    const target = this._returnFocus;
    this._returnFocus = null;
    if (target instanceof HTMLElement && target.isConnected) target.focus();
  }

  /** Re-render and keep focus on the equivalent control while the sheet is open. */
  _refresh() {
    const active = this.shadowRoot.activeElement;
    let selector = '';
    if (active instanceof HTMLElement) {
      if (active.id) selector = `#${active.id}`;
      else if (active.hasAttribute('data-add-col')) {
        selector = `[data-add-col="${active.getAttribute('data-add-col')}"]`;
      } else if (active.hasAttribute('data-unbind')) {
        const add = active.closest('.row')?.querySelector('[data-add-col]');
        if (add) selector = `[data-add-col="${add.getAttribute('data-add-col')}"]`;
      }
    }
    this.render();
    adoptSharedStyles(this.shadowRoot);
    this.bindEvents();
    if (this.hidden) return;
    const target =
      (selector && this.shadowRoot.querySelector(selector)) ||
      this.shadowRoot.getElementById('close-btn');
    if (target instanceof HTMLElement) target.focus();
  }

  toggle() {
    if (this.hidden) this.open();
    else this.close();
  }

  bindEvents() {
    const backdrop = this.shadowRoot.getElementById('backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', (ev) => {
        if (ev.target === backdrop) this.close();
      });
    }
    const closeBtn = this.shadowRoot.getElementById('close-btn');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
    const doneBtn = this.shadowRoot.getElementById('done-btn');
    if (doneBtn) doneBtn.addEventListener('click', () => this.close());
    const resetBtn = this.shadowRoot.getElementById('reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        inputManager.resetKeyBindings();
        this._listeningColumn = null;
        this._refresh();
      });
    }
    this.shadowRoot.querySelectorAll('[data-add-col]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._listeningColumn = Number(btn.getAttribute('data-add-col'));
        this._refresh();
      });
    });
    this.shadowRoot.querySelectorAll('[data-unbind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = Number(btn.getAttribute('data-unbind'));
        inputManager.unbindKey(code);
        this._refresh();
      });
    });
  }

  _handleCapture(ev) {
    if (this.hidden || this._listeningColumn == null) return;
    const keyCode = ev.which || ev.keyCode;
    if (!keyCode) return;
    if (ev.key === 'Escape') return;

    ev.preventDefault();
    ev.stopPropagation();

    if (isReservedActionKey(keyCode)) {
      return;
    }

    inputManager.bindKey(keyCode, this._listeningColumn);
    this._listeningColumn = null;
    this._refresh();
  }

  render() {
    const rows = COLUMN_META.map((col) => {
      const keys = inputManager.getKeysForColumn(col.id);
      const chips = keys
        .map(
          (code) =>
            `<button type="button" class="chip" data-unbind="${code}" title="Quitar ${escapeHtml(
              localizedKeyCodeLabel(code)
            )}">${escapeHtml(
              localizedKeyCodeLabel(code)
            )}<span aria-hidden="true">×</span></button>`
        )
        .join('');
      const listening = this._listeningColumn === col.id;
      return `
        <div class="row ${listening ? 'listening' : ''}">
          <div class="row-heading">
            <div class="col-name">
              <span class="direction-index">0${col.id + 1}</span>
              ${escapeHtml(col.name)}
            </div>
            <button type="button" class="add" data-add-col="${col.id}">${
        listening ? 'Escuchando…' : 'Añadir tecla'
      }</button>
          </div>
          <div class="chips">${chips || '<span class="empty">Sin teclas asignadas</span>'}</div>
        </div>`;
    }).join('');

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        :host([hidden]) { display: none !important; }
        .backdrop {
          position: fixed; inset: 0;
          background: rgb(3 5 14 / 68%);
          -webkit-backdrop-filter: blur(10px) saturate(125%);
          backdrop-filter: blur(10px) saturate(125%);
          z-index: 80;
          display: flex; align-items: center; justify-content: center;
          padding: 1rem;
          animation: backdrop-in 220ms ease both;
        }
        .panel {
          width: min(760px, 100%);
          max-height: min(88dvh, 48rem);
          overflow-y: auto;
          color: var(--text-1, #f1f5f9);
          border: 1px solid color-mix(in srgb, #22d3ee 38%, #a855f7 62%);
          border-radius: 0 1.25rem 0 1.25rem;
          corner-shape: square bevel square bevel;
          background:
            radial-gradient(ellipse at 100% 0%, rgb(168 85 247 / 15%), transparent 42%),
            radial-gradient(ellipse at 0% 100%, rgb(34 211 238 / 10%), transparent 45%),
            color-mix(in srgb, var(--surface-0, #0b1020) 90%, transparent);
          -webkit-backdrop-filter: blur(24px) saturate(140%);
          backdrop-filter: blur(24px) saturate(140%);
          box-shadow: 0 24px 70px rgb(5 6 17 / 70%), 0 0 36px rgb(168 85 247 / 18%),
            inset 0 1px 0 rgb(255 255 255 / 8%);
          padding: clamp(1rem, 4vw, 1.6rem);
          font-family: var(--font-ui, system-ui, sans-serif);
          animation: panel-in 300ms cubic-bezier(.2,.75,.35,1) both;
        }
        .header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 1rem;
          margin-bottom: 1.2rem;
        }
        h2 {
          margin: 0;
          font-size: clamp(1.3rem, 4vw, 1.7rem);
          line-height: 1.1;
          letter-spacing: -.025em;
        }
        .intro {
          max-width: 34rem;
          margin: .55rem 0 0;
          color: var(--text-2, #aab4c5);
          font-size: .88rem;
          line-height: 1.5;
        }
        .header > .close-btn {
          display: grid;
          flex: 0 0 2.5rem;
          width: 2.5rem;
          height: 2.5rem;
          place-items: center;
          padding: 0;
          border: 1px solid var(--hairline-accent, #475569);
          border-radius: 0;
          corner-shape: square;
          color: var(--text-1, #f1f5f9);
          background: color-mix(in srgb, white 8%, transparent);
          appearance: none;
          font: inherit;
          font-size: 1.5rem;
          line-height: 1;
          cursor: pointer;
        }
        .header > .close-btn:hover {
          border-color: #67e8f9;
          color: #67e8f9;
          background: rgb(34 211 238 / 9%);
          transform: none;
        }
        .section { margin-top: 1rem; }
        .section-label {
          margin: 0 0 .55rem;
          color: var(--text-1, #f1f5f9);
          font-size: .94rem;
          font-weight: 780;
        }
        .section-label::before {
          display: inline-block;
          width: .36rem;
          height: .78rem;
          margin-right: .5rem;
          background: linear-gradient(#67e8f9, #a855f7);
          content: '';
          vertical-align: -.08em;
        }
        .add, .footer button {
          min-height: 2.55rem;
          border: 1px solid var(--hairline-accent, #334155);
          color: var(--text-1, #f1f5f9);
          background: color-mix(in srgb, var(--surface-0, #0b1020) 50%, transparent);
          font: inherit;
          font-size: .84rem;
          font-weight: 730;
          cursor: pointer;
          transition:
            border-color 150ms ease,
            background-color 150ms ease,
            box-shadow 150ms ease,
            transform 150ms ease;
        }
        .add:hover, .footer button:hover { border-color: #67e8f9; background: rgb(34 211 238 / 9%); }
        .rows {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 0;
          margin-top: .65rem;
          border-top: 1px solid color-mix(in srgb, var(--hairline-accent, #334155) 65%, transparent);
        }
        .row {
          display: grid;
          grid-template-columns: minmax(7.5rem, .9fr) minmax(0, 1.5fr) auto;
          align-items: center;
          gap: .75rem;
          min-width: 0;
          padding: .38rem .35rem;
          border: 0;
          border-bottom: 1px solid color-mix(in srgb, var(--hairline-accent, #334155) 65%, transparent);
          background: transparent;
          transition:
            border-color 160ms ease,
            box-shadow 160ms ease,
            background-color 160ms ease;
        }
        .row.listening {
          border-color: #67e8f9;
          background: linear-gradient(110deg, rgb(34 211 238 / 13%), rgb(168 85 247 / 12%));
          box-shadow: inset 3px 0 #67e8f9, inset 0 0 22px rgb(34 211 238 / 5%);
        }
        .row-heading {
          display: contents;
        }
        .col-name {
          grid-column: 1;
          grid-row: 1;
          display: flex;
          align-items: center;
          gap: .5rem;
          min-width: 0;
          font-size: .84rem;
          font-weight: 780;
        }
        .direction-index {
          color: #67e8f9;
          font: 800 .65rem var(--font-mono, monospace);
          letter-spacing: .06em;
        }
        .chips {
          grid-column: 2;
          grid-row: 1;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: .3rem;
          min-height: 1.55rem;
        }
        .chip {
          display: inline-flex;
          align-items: center;
          gap: .3rem;
          min-height: 1.55rem;
          border: 1px solid color-mix(in srgb, #22d3ee 38%, var(--hairline-accent, #334155));
          color: #dffaff;
          background: rgb(34 211 238 / 8%);
          padding: .12rem .42rem;
          font: 750 .7rem var(--font-mono, ui-monospace, monospace);
          cursor: pointer;
        }
        .chip span {
          color: #67e8f9;
          font: 500 .95rem var(--font-ui, sans-serif);
        }
        .chip:hover { border-color: #67e8f9; background: rgb(34 211 238 / 16%); }
        .empty { color: var(--text-2, #94a3b8); font-size: .78rem; }
        .add {
          grid-column: 3;
          grid-row: 1;
          min-height: 1.75rem;
          padding: .2rem .5rem;
          color: #a5f3fc;
          font-size: .7rem;
          white-space: nowrap;
        }
        .footer {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: .65rem;
          margin-top: 1rem;
          padding-top: .85rem;
          border-top: 1px solid color-mix(in srgb, var(--hairline-accent, #334155) 60%, transparent);
        }
        .footer button { min-height: 2.45rem; padding: .45rem .8rem; }
        .footer .primary {
          border-color: color-mix(in srgb, #22d3ee 55%, #a855f7);
          color: #09111c;
          background: linear-gradient(110deg, #67e8f9, #a78bfa);
          box-shadow: 0 0 20px rgb(34 211 238 / 15%);
        }
        .footer .primary:hover {
          background: linear-gradient(110deg, #a5f3fc, #c4b5fd);
          box-shadow: 0 0 24px rgb(34 211 238 / 25%);
        }
        :is(button):focus-visible { outline: 2px solid #67e8f9; outline-offset: 3px; }
        @keyframes backdrop-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes panel-in {
          from { opacity: 0; transform: translateY(1.2rem) scale(.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (max-width: 600px) {
          .backdrop { padding: .65rem; }
          .panel { max-height: 92dvh; }
        }
        @media (max-width: 420px) {
          .row {
            grid-template-columns: minmax(5rem, .75fr) minmax(0, 1.25fr) auto;
            gap: .4rem;
            padding-inline: .2rem;
          }
          .col-name { gap: .35rem; font-size: .76rem; }
          .direction-index { font-size: .58rem; }
          .add { padding-inline: .35rem; font-size: .64rem; }
        }
        @media (prefers-reduced-motion: reduce) {
          .backdrop, .panel { animation: none; }
          .add, .footer button, .row { transition: none; }
        }
      </style>
      <div class="backdrop" id="backdrop">
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
          <header class="header">
            <div>
              <h2 id="settings-title">Configuración de teclas</h2>
          <p class="intro">Personaliza las teclas para cada dirección.</p>
            </div>
            <button type="button" class="close-btn" id="close-btn" aria-label="Cerrar configuración">×</button>
          </header>
          <section class="section" aria-labelledby="keys-label">
            <h3 class="section-label" id="keys-label">Asignación de teclas</h3>
            <div class="rows">${rows}</div>
          </section>
          <div class="footer">
            <button type="button" id="reset-btn">Restablecer</button>
            <button type="button" class="primary" id="done-btn">Listo</button>
          </div>
        </div>
      </div>
    `;
  }
}

/** @param {unknown} value */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

customElements.define('sm-settings-sheet', SettingsSheetElement);

export { SettingsSheetElement };
