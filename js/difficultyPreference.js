const STORAGE_KEY = 'stepmaniaw.lastPlayedDifficulty.v1';

export function rememberLastPlayedDifficulty(index, name = '') {
  const difficultyIndex = Number(index);
  if (!Number.isInteger(difficultyIndex) || difficultyIndex < 0) return;

  try {
    globalThis.localStorage?.setItem(
      STORAGE_KEY,
      JSON.stringify({
        index: difficultyIndex,
        name: String(name || '').trim()
      })
    );
  } catch {
    // Keep gameplay working when browser storage is unavailable.
  }
}

export function getRememberedDifficultyIndex(charts = []) {
  if (!Array.isArray(charts) || charts.length === 0) return 0;

  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || 'null');
    if (!saved || !Number.isInteger(saved.index) || saved.index < 0) return 0;

    const savedName = String(saved.name || '').trim().toLocaleLowerCase();
    if (savedName) {
      const matchingIndex = charts.findIndex(
        (chart) => String(chart?.difficulty || '').trim().toLocaleLowerCase() === savedName
      );
      if (matchingIndex >= 0) return matchingIndex;
    }

    return Math.min(saved.index, charts.length - 1);
  } catch {
    return 0;
  }
}
