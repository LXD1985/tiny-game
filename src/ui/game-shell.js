import { DIFFICULTIES, DIFFICULTY_LABELS } from '../core/game-config.js';

/**
 * @typedef {'easy'|'normal'|'hard'} Difficulty
 */

/**
 * @param {HTMLElement} root
 * @param {{
 *   title: string,
 *   bestLabel: string,
 *   difficulty: Difficulty,
 *   onBack: () => void,
 *   onPauseToggle: () => void,
 *   onRestart: () => void,
 *   onDifficultyChange: (level: Difficulty) => void
 * }} options
 */
export function createGameShell(root, options) {
  const {
    title,
    bestLabel,
    difficulty,
    onBack,
    onPauseToggle,
    onRestart,
    onDifficultyChange,
  } = options;

  root.innerHTML = `
    <div class="page game-page">
      <header class="top-bar">
        <div class="top-bar-left">
          <a href="/" data-nav class="ghost-btn" id="back-btn">返回大厅</a>
          <h1>${title}</h1>
        </div>

        <div class="top-bar-right">
          <label class="difficulty-select" for="difficulty">
            难度
            <select id="difficulty">
              ${DIFFICULTIES.map((level) => `
                <option value="${level}" ${level === difficulty ? 'selected' : ''}>${DIFFICULTY_LABELS[level]}</option>
              `).join('')}
            </select>
          </label>
          <button type="button" class="ghost-btn" id="pause-btn">暂停</button>
          <button type="button" class="ghost-btn" id="restart-btn">重开</button>
        </div>
      </header>

      <section class="status-bar">
        <p id="status-text">准备开始</p>
        <p id="best-text">${bestLabel}</p>
      </section>

      <section class="game-content">
        <div class="game-root" id="game-root"></div>
        <div class="touch-panel" id="touch-root" aria-label="触屏控制"></div>
      </section>
    </div>
  `;

  const backBtn = root.querySelector('#back-btn');
  const pauseBtn = root.querySelector('#pause-btn');
  const restartBtn = root.querySelector('#restart-btn');
  const difficultySelect = root.querySelector('#difficulty');
  const statusText = root.querySelector('#status-text');
  const bestText = root.querySelector('#best-text');
  const gameRoot = root.querySelector('#game-root');
  const touchRoot = root.querySelector('#touch-root');

  if (!(backBtn instanceof HTMLAnchorElement)
    || !(pauseBtn instanceof HTMLButtonElement)
    || !(restartBtn instanceof HTMLButtonElement)
    || !(difficultySelect instanceof HTMLSelectElement)
    || !(statusText instanceof HTMLParagraphElement)
    || !(bestText instanceof HTMLParagraphElement)
    || !(gameRoot instanceof HTMLDivElement)
    || !(touchRoot instanceof HTMLDivElement)) {
    throw new Error('game shell init failed');
  }

  backBtn.addEventListener('click', (event) => {
    event.preventDefault();
    onBack();
  });

  pauseBtn.addEventListener('click', onPauseToggle);
  restartBtn.addEventListener('click', onRestart);
  difficultySelect.addEventListener('change', () => {
    onDifficultyChange(difficultySelect.value);
  });

  return {
    gameRoot,
    touchRoot,
    setStatus(text) {
      statusText.textContent = text;
    },
    setBestLabel(text) {
      bestText.textContent = text;
    },
    setPaused(paused) {
      pauseBtn.textContent = paused ? '继续' : '暂停';
    },
    getDifficulty() {
      return difficultySelect.value;
    },
    setDifficulty(level) {
      difficultySelect.value = level;
    },
    destroy() {
      root.innerHTML = '';
    },
  };
}
