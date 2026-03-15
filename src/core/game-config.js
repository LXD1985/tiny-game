/** @typedef {'easy'|'normal'|'hard'} Difficulty */
/** @typedef {'snake'|'tetris'|'minesweeper'} GameId */

/** @type {GameId[]} */
export const GAME_IDS = ['snake', 'tetris', 'minesweeper'];

/** @type {Record<GameId, string>} */
export const GAME_TITLES = {
  snake: '贪吃蛇',
  tetris: '俄罗斯方块',
  minesweeper: '扫雷',
};

/** @type {Record<Difficulty, string>} */
export const DIFFICULTY_LABELS = {
  easy: '简单',
  normal: '普通',
  hard: '困难',
};

/** @type {Difficulty[]} */
export const DIFFICULTIES = ['easy', 'normal', 'hard'];

/**
 * @param {string | null | undefined} value
 * @returns {Difficulty}
 */
export function normalizeDifficulty(value) {
  if (value === 'easy' || value === 'hard') {
    return value;
  }
  return 'normal';
}
