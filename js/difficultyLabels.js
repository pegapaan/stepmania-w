import { getLanguage } from './i18n.js?v=tomato-combo-digits-20261126-1';

const SPANISH_DIFFICULTY_LABELS = new Map([
  ['beginner', 'Principiante'],
  ['basic', 'Básica'],
  ['difficult', 'Difícil'],
  ['expert', 'Experta'],
  ['challenge', 'Desafío'],
  ['edit', 'Edición'],
  ['easy', 'Fácil'],
  ['medium', 'Intermedia'],
  ['hard', 'Difícil'],
  ['light', 'Básica'],
  ['standard', 'Normal'],
  ['heavy', 'Avanzada'],
  ['oni', 'Desafío'],
  ['endless', 'Infinita'],
  ['another', 'Otra']
]);
const ENGLISH_DIFFICULTY_LABELS = new Map([
  ['beginner', 'Beginner'],
  ['basic', 'Basic'],
  ['difficult', 'Difficult'],
  ['expert', 'Expert'],
  ['challenge', 'Challenge'],
  ['edit', 'Edit'],
  ['easy', 'Easy'],
  ['medium', 'Medium'],
  ['hard', 'Hard'],
  ['light', 'Basic'],
  ['standard', 'Standard'],
  ['heavy', 'Heavy'],
  ['oni', 'Challenge'],
  ['endless', 'Endless'],
  ['another', 'Another']
]);
const JAPANESE_DIFFICULTY_LABELS = new Map([
  ['beginner', '初心者'],
  ['basic', '初級'],
  ['difficult', '難しい'],
  ['expert', 'エキスパート'],
  ['challenge', 'チャレンジ'],
  ['edit', '編集'],
  ['easy', '簡単'],
  ['medium', '中級'],
  ['hard', '難しい'],
  ['light', '初級'],
  ['standard', '標準'],
  ['heavy', '上級'],
  ['oni', '鬼'],
  ['endless', 'エンドレス'],
  ['another', 'その他']
]);

/** Return a Spanish display label while leaving custom chart names intact. */
export function difficultyLabelEs(difficulty) {
  const original = String(difficulty ?? '').trim();
  if (!original) return '';
  return SPANISH_DIFFICULTY_LABELS.get(original.toLocaleLowerCase()) || original;
}

/** Return the difficulty label in the currently selected interface language. */
export function difficultyLabel(difficulty) {
  const original = String(difficulty ?? '').trim();
  if (!original) return '';
  const language = getLanguage();
  const labels = language === 'en'
    ? ENGLISH_DIFFICULTY_LABELS
    : language === 'ja'
      ? JAPANESE_DIFFICULTY_LABELS
      : SPANISH_DIFFICULTY_LABELS;
  return labels.get(original.toLocaleLowerCase()) || original;
}

/** Return the shared difficulty palette key used by song cards and the game HUD. */
export function difficultyPaletteKey(difficulty) {
  const key = String(difficulty || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  const palette = {
    beginner: 'beginner',
    novice: 'beginner',
    basic: 'basic',
    light: 'basic',
    easy: 'basic',
    difficult: 'difficult',
    standard: 'difficult',
    medium: 'difficult',
    expert: 'expert',
    heavy: 'expert',
    hard: 'expert',
    challenge: 'challenge',
    oni: 'challenge',
    smaniac: 'challenge',
    edit: 'edit'
  };
  return palette[key] || 'unknown';
}
