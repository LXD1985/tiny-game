const STORAGE_KEY = 'tinygame.records.v1';

/**
 * @typedef {'easy'|'normal'|'hard'} Difficulty
 */

/**
 * @typedef {{
 *   snakeBest: number,
 *   tetrisBest: number,
 *   minesweeperBestTime: Record<Difficulty, number | null>
 * }} GameRecords
 */

/**
 * @returns {GameRecords}
 */
export function getDefaultRecords() {
  return {
    snakeBest: 0,
    tetrisBest: 0,
    minesweeperBestTime: {
      easy: null,
      normal: null,
      hard: null,
    },
  };
}

/**
 * @returns {GameRecords}
 */
export function loadRecords() {
  const fallback = getDefaultRecords();
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      snakeBest: Number.isFinite(parsed?.snakeBest) ? parsed.snakeBest : fallback.snakeBest,
      tetrisBest: Number.isFinite(parsed?.tetrisBest) ? parsed.tetrisBest : fallback.tetrisBest,
      minesweeperBestTime: {
        easy: normalizeBestTime(parsed?.minesweeperBestTime?.easy),
        normal: normalizeBestTime(parsed?.minesweeperBestTime?.normal),
        hard: normalizeBestTime(parsed?.minesweeperBestTime?.hard),
      },
    };
  } catch (error) {
    console.warn('records parse failed, reset to default', error);
    return fallback;
  }
}

/**
 * @param {GameRecords} records
 */
export function saveRecords(records) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  window.dispatchEvent(new CustomEvent('records:updated', { detail: records }));
}

/**
 * @returns {GameRecords}
 */
export function cloneRecords() {
  return JSON.parse(JSON.stringify(loadRecords()));
}

/**
 * @param {number} score
 * @returns {{ records: GameRecords, changed: boolean }}
 */
export function updateSnakeBest(score) {
  const records = cloneRecords();
  const safeScore = Math.max(0, Math.floor(score));
  if (safeScore <= records.snakeBest) {
    return { records, changed: false };
  }
  records.snakeBest = safeScore;
  saveRecords(records);
  return { records, changed: true };
}

/**
 * @param {number} score
 * @returns {{ records: GameRecords, changed: boolean }}
 */
export function updateTetrisBest(score) {
  const records = cloneRecords();
  const safeScore = Math.max(0, Math.floor(score));
  if (safeScore <= records.tetrisBest) {
    return { records, changed: false };
  }
  records.tetrisBest = safeScore;
  saveRecords(records);
  return { records, changed: true };
}

/**
 * @param {Difficulty} difficulty
 * @param {number} seconds
 * @returns {{ records: GameRecords, changed: boolean }}
 */
export function updateMinesweeperBest(difficulty, seconds) {
  const records = cloneRecords();
  const safeSeconds = Math.max(1, Math.floor(seconds));
  const current = records.minesweeperBestTime[difficulty];
  if (current !== null && safeSeconds >= current) {
    return { records, changed: false };
  }
  records.minesweeperBestTime[difficulty] = safeSeconds;
  saveRecords(records);
  return { records, changed: true };
}

/**
 * @param {'snake'|'tetris'|'minesweeper'} gameId
 * @param {GameRecords} records
 * @param {Difficulty} [difficulty]
 */
export function formatBestRecord(gameId, records, difficulty = 'normal') {
  if (gameId === 'snake') {
    return `最高分 ${records.snakeBest}`;
  }
  if (gameId === 'tetris') {
    return `最高分 ${records.tetrisBest}`;
  }

  const value = records.minesweeperBestTime[difficulty];
  return value === null ? '最佳时间 暂无' : `最佳时间 ${value}s`;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function normalizeBestTime(value) {
  if (!Number.isFinite(value)) {
    return null;
  }
  const safe = Math.max(1, Math.floor(Number(value)));
  return safe;
}
