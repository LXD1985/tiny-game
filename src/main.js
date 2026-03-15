import './style.css';

import { normalizeDifficulty, GAME_TITLES } from './core/game-config.js';
import { createRouter } from './core/router.js';
import {
  loadRecords,
  formatBestRecord,
  updateSnakeBest,
  updateTetrisBest,
  updateMinesweeperBest,
} from './core/storage.js';
import { createMinesweeperGame } from './games/minesweeper.js';
import { createSnakeGame } from './games/snake.js';
import { createTetrisGame } from './games/tetris.js';
import { createGameShell } from './ui/game-shell.js';
import { renderLobby } from './ui/lobby.js';

/** @typedef {'snake'|'tetris'|'minesweeper'} GameId */

/**
 * @typedef {{
 *   mount: Function,
 *   unmount: Function,
 *   pause: Function,
 *   resume: Function,
 *   setDifficulty: Function,
 *   getSnapshot: Function,
 *   advanceTime: Function,
 * }} GameInstance
 */

const app = document.querySelector('#app');
if (!(app instanceof HTMLDivElement)) {
  throw new Error('missing #app container');
}

/** @type {Record<GameId, () => GameInstance>} */
const GAME_FACTORIES = {
  snake: createSnakeGame,
  tetris: createTetrisGame,
  minesweeper: createMinesweeperGame,
};

/** @type {Record<GameId, 'easy'|'normal'|'hard'>} */
const difficultyByGame = {
  snake: 'normal',
  tetris: 'normal',
  minesweeper: 'normal',
};

let records = loadRecords();
/** @type {GameId | null} */
let activeGameId = null;
/** @type {GameInstance | null} */
let activeGame = null;
let activeShell = null;
let isPaused = false;

const router = createRouter({
  onRoute(path) {
    if (path === '/') {
      renderLobbyPage();
      return;
    }
    const gameId = path.slice(1);
    if (gameId !== 'snake' && gameId !== 'tetris' && gameId !== 'minesweeper') {
      router.go('/', true);
      return;
    }
    renderGamePage(gameId);
  },
});

window.addEventListener('records:updated', (event) => {
  if (!(event instanceof CustomEvent) || !event.detail) return;
  records = event.detail;
  if (activeGameId === null) {
    renderLobbyPage();
  } else {
    refreshBestLabel(activeGameId);
  }
});

router.start();

function renderLobbyPage() {
  teardownActiveGame();
  renderLobby(app, { records });
  activeGameId = null;
  window.render_game_to_text = () => JSON.stringify({ mode: 'lobby' });
  window.advanceTime = () => {};
}

/**
 * @param {GameId} gameId
 */
function renderGamePage(gameId) {
  teardownActiveGame();
  activeGameId = gameId;
  isPaused = false;

  const shell = createGameShell(app, {
    title: GAME_TITLES[gameId],
    bestLabel: bestLabelForGame(gameId),
    difficulty: difficultyByGame[gameId],
    onBack: () => router.go('/'),
    onPauseToggle: () => {
      if (!activeGame) return;
      if (isPaused) {
        activeGame.resume();
      } else {
        activeGame.pause();
      }
      syncObserverHooks();
    },
    onRestart: () => {
      mountCurrentGame(gameId);
    },
    onDifficultyChange: (level) => {
      difficultyByGame[gameId] = normalizeDifficulty(level);
      shell.setDifficulty(difficultyByGame[gameId]);
      mountCurrentGame(gameId);
    },
  });

  activeShell = shell;
  mountCurrentGame(gameId);
}

/**
 * @param {GameId} gameId
 */
function mountCurrentGame(gameId) {
  if (!activeShell) return;

  if (activeGame) {
    activeGame.unmount();
    activeGame = null;
  }

  const createGame = GAME_FACTORIES[gameId];
  const game = createGame();
  activeGame = game;
  isPaused = false;
  activeShell.setPaused(false);
  activeShell.setBestLabel(bestLabelForGame(gameId));

  game.mount(activeShell.gameRoot, {
    difficulty: difficultyByGame[gameId],
    touchRoot: activeShell.touchRoot,
    onStatus: (status) => {
      if (!activeShell) return;
      isPaused = status.mode === 'paused';
      activeShell.setPaused(isPaused);
      activeShell.setStatus(formatStatusText(gameId, status));
      syncObserverHooks();
    },
    onRecord: (payload) => {
      handleRecord(gameId, payload);
    },
  });

  syncObserverHooks();
}

function teardownActiveGame() {
  if (activeGame) {
    activeGame.unmount();
    activeGame = null;
  }
  if (activeShell) {
    activeShell.destroy();
    activeShell = null;
  }
}

/**
 * @param {GameId} gameId
 */
function bestLabelForGame(gameId) {
  const difficulty = difficultyByGame[gameId];
  return formatBestRecord(gameId, records, difficulty);
}

/**
 * @param {GameId} gameId
 */
function refreshBestLabel(gameId) {
  if (!activeShell) return;
  activeShell.setBestLabel(bestLabelForGame(gameId));
}

/**
 * @param {GameId} gameId
 * @param {any} payload
 */
function handleRecord(gameId, payload) {
  if (gameId === 'snake') {
    updateSnakeBest(payload.score);
    return;
  }

  if (gameId === 'tetris') {
    updateTetrisBest(payload.score);
    return;
  }

  updateMinesweeperBest(payload.difficulty, payload.seconds);
}

function syncObserverHooks() {
  if (!activeGame) {
    window.render_game_to_text = () => JSON.stringify({ mode: 'idle' });
    window.advanceTime = () => {};
    return;
  }

  window.render_game_to_text = () => JSON.stringify(activeGame.getSnapshot());
  window.advanceTime = (ms) => {
    const numeric = Number.isFinite(ms) ? ms : Number(ms);
    activeGame.advanceTime(Number.isFinite(numeric) ? numeric : 16);
  };
}

/**
 * @param {GameId} gameId
 * @param {any} status
 */
function formatStatusText(gameId, status) {
  if (gameId === 'snake') {
    return `分数 ${status.score} | ${status.message}`;
  }

  if (gameId === 'tetris') {
    return `分数 ${status.score} | 消行 ${status.lines} | ${status.message}`;
  }

  return `用时 ${status.timeSec}s | 剩余地雷 ${status.remainingMines} | ${status.message}`;
}
