/**
 * Combo number sheets available in game options. Add future designs here and
 * they appear in the selector automatically.
 */
export const DEFAULT_COMBO_DIGIT_DESIGN = 'chrome';

const STORAGE_KEY = 'stepmaniaw.comboDigitDesign.v1';
const VOLATILE_STATE_KEY = Symbol.for('stepmaniaw.comboDigitDesign.v1');
const volatileState =
  globalThis[VOLATILE_STATE_KEY] ||
  (globalThis[VOLATILE_STATE_KEY] = { designId: DEFAULT_COMBO_DIGIT_DESIGN });

export const COMBO_DIGIT_DESIGNS = Object.freeze({
  chrome: Object.freeze({
    id: 'chrome',
    name: Object.freeze({ es: 'Blanco cromado', en: 'Chrome white', ja: 'クロームホワイト' }),
    description: Object.freeze({
      es: 'Números blancos con contornos cian y magenta.',
      en: 'White numbers with cyan and magenta outlines.',
      ja: 'シアンとマゼンタの縁取りがある白い数字。'
    }),
    src: new URL(
      '../img/combo-digits-chrome.png?v=combo-chrome-20261126-1',
      import.meta.url
    ).href,
    columns: 5,
    rows: 2,
    inset: 2,
    cellScale: 1.15,
    previewDigits: '0123'
  }),
  blue: Object.freeze({
    id: 'blue',
    name: Object.freeze({ es: 'Azul', en: 'Blue', ja: 'ブルー' }),
    description: Object.freeze({
      es: 'Números azules con contorno cian.',
      en: 'Blue numbers with cyan outlines.',
      ja: 'シアンの縁取りがある青い数字。'
    }),
    src: new URL(
      '../img/combo-digits-blue.png?v=combo-blue-20261126-1',
      import.meta.url
    ).href,
    columns: 5,
    rows: 2,
    inset: 2,
    cellScale: 1.45,
    previewDigits: '0123'
  }),
  ice: Object.freeze({
    id: 'ice',
    name: Object.freeze({ es: 'Hielo', en: 'Ice', ja: 'アイス' }),
    description: Object.freeze({
      es: 'Números de hielo con brillo azul y cian.',
      en: 'Icy blue numbers with a cyan glow.',
      ja: '青とシアンに輝く氷の数字。'
    }),
    src: new URL(
      '../img/combo-digits-ice.png?v=tomato-combo-digits-20261126-1',
      import.meta.url
    ).href,
    columns: 5,
    rows: 2,
    inset: 2,
    cellScale: 1.15,
    previewDigits: '0123'
  }),
  tomato: Object.freeze({
    id: 'tomato',
    name: Object.freeze({ es: 'Tomate', en: 'Tomato', ja: 'トマト' }),
    description: Object.freeze({
      es: 'Números de tomate con hojas verdes.',
      en: 'Juicy tomato numbers topped with green leaves.',
      ja: '緑の葉が付いた、みずみずしいトマトの数字。'
    }),
    src: new URL(
      '../img/combo-digits-tomato.png?v=tomato-combo-digits-20261126-1',
      import.meta.url
    ).href,
    columns: 5,
    rows: 2,
    inset: 2,
    cellScale: 1.15,
    previewDigits: '0123'
  }),
  carrot: Object.freeze({
    id: 'carrot',
    name: Object.freeze({ es: 'Zanahoria', en: 'Carrot', ja: 'にんじん' }),
    description: Object.freeze({
      es: 'Números naranja con hojas verdes.',
      en: 'Orange numbers with leafy green tops and bottoms.',
      ja: '上下に緑の葉が付いたオレンジ色の数字。'
    }),
    src: new URL(
      '../img/combo-digits-carrot.png?v=carrot-combo-digits-20261127-1',
      import.meta.url
    ).href,
    columns: 5,
    rows: 2,
    inset: 2,
    cellScale: 1.15,
    digitAdvanceScale: 0.92,
    previewDigits: '0123'
  }),
  sunset: Object.freeze({
    id: 'sunset',
    name: Object.freeze({ es: 'Atardecer', en: 'Sunset', ja: 'サンセット' }),
    description: Object.freeze({
      es: 'Números magenta y amarillos con resplandor cian.',
      en: 'Magenta and yellow numbers with a cyan glow.',
      ja: 'シアンの輝きをまとった、マゼンタと黄色の数字。'
    }),
    src: new URL(
      '../img/combo-digits-sunset.png?v=tomato-combo-digits-20261126-1',
      import.meta.url
    ).href,
    columns: 5,
    rows: 2,
    inset: 2,
    cellScale: 1.15,
    digitAdvanceScale: 0.92,
    previewDigits: '0123'
  }),
  dropout: Object.freeze({
    id: 'dropout',
    name: Object.freeze({ es: 'DROP OUT', en: 'DROP OUT', ja: 'DROP OUT' }),
    description: Object.freeze({
      es: 'Siluetas DROP OUT en blanco para que destaquen en el escenario.',
      en: 'White DROP OUT silhouettes for contrast on the playfield.',
      ja: 'プレイ画面で映える、白いDROP OUTのシルエット。'
    }),
    src: new URL(
      '../img/combo-digits-dropout.png?v=dropout-combo-digits-20261127-1',
      import.meta.url
    ).href,
    columns: 5,
    rows: 2,
    inset: 2,
    cellScale: 1.15,
    digitAdvanceScale: 0.92,
    tintColor: '#ffffff',
    previewFilter: 'brightness(0) invert(1)',
    previewDigits: '0123'
  })
});

export function readComboDigitDesign() {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(COMBO_DIGIT_DESIGNS, saved)) {
      volatileState.designId = saved;
      return saved;
    }
  } catch {
    /* Use the in-memory preference if storage is unavailable. */
  }

  if (!Object.prototype.hasOwnProperty.call(COMBO_DIGIT_DESIGNS, volatileState.designId)) {
    volatileState.designId = DEFAULT_COMBO_DIGIT_DESIGN;
  }
  return volatileState.designId;
}

export function updateComboDigitDesign(designId) {
  const nextDesignId = Object.prototype.hasOwnProperty.call(COMBO_DIGIT_DESIGNS, designId)
    ? designId
    : DEFAULT_COMBO_DIGIT_DESIGN;
  volatileState.designId = nextDesignId;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, nextDesignId);
  } catch {
    /* Keep the in-memory preference even when storage is unavailable. */
  }
  return nextDesignId;
}
