const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;
const CELL_SIZE = 30;

const DROP_INTERVAL_BY_DIFFICULTY = {
  easy: 900,
  normal: 650,
  hard: 450,
};

const LINE_SCORE = {
  1: 100,
  2: 300,
  3: 500,
  4: 800,
};

const PIECES = {
  I: {
    color: '#1d9bf0',
    rotations: [
      [[0, 1], [1, 1], [2, 1], [3, 1]],
      [[2, 0], [2, 1], [2, 2], [2, 3]],
      [[0, 2], [1, 2], [2, 2], [3, 2]],
      [[1, 0], [1, 1], [1, 2], [1, 3]],
    ],
  },
  O: {
    color: '#f7b500',
    rotations: [
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
    ],
  },
  T: {
    color: '#8f4fff',
    rotations: [
      [[1, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [1, 2]],
      [[1, 0], [0, 1], [1, 1], [1, 2]],
    ],
  },
  S: {
    color: '#37b26c',
    rotations: [
      [[1, 0], [2, 0], [0, 1], [1, 1]],
      [[1, 0], [1, 1], [2, 1], [2, 2]],
      [[1, 1], [2, 1], [0, 2], [1, 2]],
      [[0, 0], [0, 1], [1, 1], [1, 2]],
    ],
  },
  Z: {
    color: '#e55454',
    rotations: [
      [[0, 0], [1, 0], [1, 1], [2, 1]],
      [[2, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [1, 2], [2, 2]],
      [[1, 0], [0, 1], [1, 1], [0, 2]],
    ],
  },
  J: {
    color: '#2f73d9',
    rotations: [
      [[0, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [2, 2]],
      [[1, 0], [1, 1], [0, 2], [1, 2]],
    ],
  },
  L: {
    color: '#ff8f2f',
    rotations: [
      [[2, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [1, 2], [2, 2]],
      [[0, 1], [1, 1], [2, 1], [0, 2]],
      [[0, 0], [1, 0], [1, 1], [1, 2]],
    ],
  },
};

const PIECE_KEYS = Object.keys(PIECES);

/** @typedef {'easy'|'normal'|'hard'} Difficulty */

/**
 * @typedef {{
 *   mode: 'running'|'paused'|'gameover',
 *   score: number,
 *   lines: number,
 *   message: string
 * }} TetrisStatus
 */

/**
 * @typedef {{
 *   difficulty: Difficulty,
 *   touchRoot: HTMLElement,
 *   onStatus: (status: TetrisStatus) => void,
 *   onRecord: (payload: { score: number }) => void
 * }} MountOptions
 */

/**
 * @returns {{
 *   mount: (root: HTMLElement, options: MountOptions) => void,
 *   unmount: () => void,
 *   pause: () => void,
 *   resume: () => void,
 *   setDifficulty: (level: Difficulty) => void,
 *   getSnapshot: () => object,
 *   advanceTime: (ms: number) => void
 * }}
 */
export function createTetrisGame() {
  let rootEl = null;
  let touchRootEl = null;
  let canvas = null;
  let ctx = null;
  let mounted = false;
  let rafId = 0;
  let lastTime = 0;
  let dropAccumulator = 0;
  let difficulty = 'normal';
  let onStatus = () => {};
  let onRecord = () => {};

  /** @type {'running'|'paused'|'gameover'} */
  let mode = 'running';
  /** @type {(string | null)[][]} */
  let board = [];
  /** @type {{ key: string, rotation: number, x: number, y: number } | null} */
  let currentPiece = null;
  /** @type {string[]} */
  let bag = [];
  let score = 0;
  let lines = 0;

  /** @type {(event: KeyboardEvent) => void} */
  let keyHandler = () => {};

  function createEmptyBoard() {
    return Array.from({ length: BOARD_HEIGHT }, () => Array.from({ length: BOARD_WIDTH }, () => null));
  }

  function refillBag() {
    bag = [...PIECE_KEYS];
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }

  function drawFromBag() {
    if (bag.length === 0) {
      refillBag();
    }
    return bag.pop();
  }

  function resetGame() {
    board = createEmptyBoard();
    bag = [];
    score = 0;
    lines = 0;
    mode = 'running';
    dropAccumulator = 0;
    spawnPiece();
    emitStatus('旋转和消行来拿高分。');
    render();
  }

  function spawnPiece() {
    const key = drawFromBag();
    if (!key) return;

    currentPiece = {
      key,
      rotation: 0,
      x: 3,
      y: 0,
    };

    if (isCollision(currentPiece)) {
      mode = 'gameover';
      emitStatus('方块堆满了，点击重开。');
      onRecord({ score });
    }
  }

  /**
   * @param {{ key: string, rotation: number, x: number, y: number }} piece
   */
  function getCells(piece) {
    const spec = PIECES[piece.key];
    return spec.rotations[piece.rotation].map(([x, y]) => ({ x: x + piece.x, y: y + piece.y }));
  }

  /**
   * @param {{ key: string, rotation: number, x: number, y: number }} piece
   */
  function isCollision(piece) {
    return getCells(piece).some((cell) => {
      if (cell.x < 0 || cell.x >= BOARD_WIDTH || cell.y >= BOARD_HEIGHT) {
        return true;
      }
      if (cell.y < 0) {
        return false;
      }
      return board[cell.y][cell.x] !== null;
    });
  }

  /**
   * @param {number} dx
   * @param {number} dy
   */
  function movePiece(dx, dy) {
    if (!currentPiece || mode !== 'running') return false;

    const candidate = {
      ...currentPiece,
      x: currentPiece.x + dx,
      y: currentPiece.y + dy,
    };

    if (isCollision(candidate)) {
      return false;
    }

    currentPiece = candidate;
    return true;
  }

  /**
   * @param {1|-1} direction
   */
  function rotatePiece(direction) {
    if (!currentPiece || mode !== 'running') return;

    const nextRotation = (currentPiece.rotation + direction + 4) % 4;
    const kicks = [0, -1, 1, -2, 2];

    for (const offset of kicks) {
      const candidate = {
        ...currentPiece,
        rotation: nextRotation,
        x: currentPiece.x + offset,
      };
      if (!isCollision(candidate)) {
        currentPiece = candidate;
        return;
      }
    }
  }

  function hardDrop() {
    if (!currentPiece || mode !== 'running') return;

    while (movePiece(0, 1)) {
      // keep dropping
    }
    lockPiece();
  }

  function lockPiece() {
    if (!currentPiece) return;

    const pieceKey = currentPiece.key;
    getCells(currentPiece).forEach((cell) => {
      if (cell.y >= 0 && cell.y < BOARD_HEIGHT && cell.x >= 0 && cell.x < BOARD_WIDTH) {
        board[cell.y][cell.x] = pieceKey;
      }
    });

    clearLines();
    spawnPiece();
  }

  function clearLines() {
    let cleared = 0;

    for (let y = BOARD_HEIGHT - 1; y >= 0; y -= 1) {
      const full = board[y].every((cell) => cell !== null);
      if (full) {
        board.splice(y, 1);
        board.unshift(Array.from({ length: BOARD_WIDTH }, () => null));
        cleared += 1;
        y += 1;
      }
    }

    if (cleared > 0) {
      lines += cleared;
      score += LINE_SCORE[cleared];
      emitStatus(`完成 ${cleared} 行消除。`);
    }
  }

  function tickDown() {
    if (mode !== 'running') return;

    const moved = movePiece(0, 1);
    if (!moved) {
      lockPiece();
    }
  }

  function step(ms) {
    if (mode !== 'running') return;

    dropAccumulator += ms;
    const interval = DROP_INTERVAL_BY_DIFFICULTY[difficulty];
    while (dropAccumulator >= interval && mode === 'running') {
      dropAccumulator -= interval;
      tickDown();
    }
  }

  function startLoop() {
    cancelAnimationFrame(rafId);
    lastTime = performance.now();

    const frame = (time) => {
      if (!mounted) return;
      const delta = Math.min(100, time - lastTime);
      lastTime = time;
      step(delta);
      render();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
  }

  function render() {
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#102a43';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid();
    drawBoard();
    drawCurrentPiece();

    if (mode === 'paused') {
      drawMask('已暂停');
    }
    if (mode === 'gameover') {
      drawMask('游戏结束');
    }
  }

  function drawGrid() {
    if (!ctx || !canvas) return;

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;

    for (let x = 0; x <= BOARD_WIDTH; x += 1) {
      ctx.beginPath();
      ctx.moveTo(x * CELL_SIZE, 0);
      ctx.lineTo(x * CELL_SIZE, canvas.height);
      ctx.stroke();
    }

    for (let y = 0; y <= BOARD_HEIGHT; y += 1) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL_SIZE);
      ctx.lineTo(canvas.width, y * CELL_SIZE);
      ctx.stroke();
    }
  }

  function drawBoard() {
    if (!ctx) return;

    for (let y = 0; y < BOARD_HEIGHT; y += 1) {
      for (let x = 0; x < BOARD_WIDTH; x += 1) {
        const key = board[y][x];
        if (!key) continue;
        drawCell(x, y, PIECES[key].color);
      }
    }
  }

  function drawCurrentPiece() {
    if (!currentPiece) return;

    getCells(currentPiece).forEach((cell) => {
      if (cell.y >= 0) {
        drawCell(cell.x, cell.y, PIECES[currentPiece.key].color);
      }
    });
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {string} color
   */
  function drawCell(x, y, color) {
    if (!ctx) return;

    ctx.fillStyle = color;
    ctx.fillRect(x * CELL_SIZE + 1.5, y * CELL_SIZE + 1.5, CELL_SIZE - 3, CELL_SIZE - 3);
  }

  /**
   * @param {string} text
   */
  function drawMask(text) {
    if (!ctx || !canvas) return;

    ctx.fillStyle = 'rgba(1, 22, 39, 0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f0f4f8';
    ctx.font = 'bold 34px Trebuchet MS';
    ctx.textAlign = 'center';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  /**
   * @param {string} message
   */
  function emitStatus(message) {
    onStatus({
      mode,
      score,
      lines,
      message,
    });
  }

  function setupTouchControls() {
    if (!touchRootEl) return;

    touchRootEl.innerHTML = `
      <div class="touch-grid touch-grid-tetris">
        <button type="button" data-action="left">左移</button>
        <button type="button" data-action="right">右移</button>
        <button type="button" data-action="rotate">旋转</button>
        <button type="button" data-action="down">下落</button>
        <button type="button" data-action="drop">到底</button>
      </div>
    `;

    touchRootEl.querySelectorAll('button[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.getAttribute('data-action');
        if (action === 'left') movePiece(-1, 0);
        if (action === 'right') movePiece(1, 0);
        if (action === 'rotate') rotatePiece(1);
        if (action === 'down') tickDown();
        if (action === 'drop') hardDrop();
        render();
        emitStatus('触屏操作中。');
      });
    });
  }

  function setupKeyboard() {
    keyHandler = (event) => {
      const key = event.key.toLowerCase();

      if (key === 'arrowleft' || key === 'a') {
        movePiece(-1, 0);
      } else if (key === 'arrowright' || key === 'd') {
        movePiece(1, 0);
      } else if (key === 'arrowdown' || key === 's') {
        tickDown();
      } else if (key === 'arrowup' || key === 'w' || key === 'x') {
        rotatePiece(1);
      } else if (key === 'z') {
        rotatePiece(-1);
      } else if (key === ' ') {
        event.preventDefault();
        hardDrop();
      } else if (key === 'p') {
        if (mode === 'paused') {
          resume();
        } else {
          pause();
        }
      }

      render();
      emitStatus('操作已生效。');
    };

    window.addEventListener('keydown', keyHandler);
  }

  /**
   * @param {HTMLElement} root
   * @param {MountOptions} options
   */
  function mount(root, options) {
    if (mounted) {
      unmount();
    }

    rootEl = root;
    touchRootEl = options.touchRoot;
    difficulty = options.difficulty;
    onStatus = options.onStatus;
    onRecord = options.onRecord;

    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = BOARD_WIDTH * CELL_SIZE;
    nextCanvas.height = BOARD_HEIGHT * CELL_SIZE;
    nextCanvas.className = 'game-canvas';

    rootEl.innerHTML = '';
    rootEl.appendChild(nextCanvas);

    canvas = nextCanvas;
    ctx = canvas.getContext('2d');
    mounted = true;

    setupKeyboard();
    setupTouchControls();
    resetGame();
    startLoop();
  }

  function unmount() {
    mounted = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', keyHandler);
    keyHandler = () => {};

    if (rootEl) rootEl.innerHTML = '';
    if (touchRootEl) touchRootEl.innerHTML = '';

    rootEl = null;
    touchRootEl = null;
    canvas = null;
    ctx = null;
  }

  function pause() {
    if (mode !== 'running') return;
    mode = 'paused';
    emitStatus('游戏已暂停。');
    render();
  }

  function resume() {
    if (mode !== 'paused') return;
    mode = 'running';
    emitStatus('继续堆叠方块。');
  }

  /**
   * @param {Difficulty} level
   */
  function setDifficulty(level) {
    difficulty = level;
    resetGame();
  }

  function getSnapshot() {
    const boardStrings = board.map((row) => row.map((cell) => (cell === null ? '.' : cell)).join(''));
    return {
      game: 'tetris',
      coordinateSystem: 'origin=(0,0) left-top; +x right; +y down',
      mode,
      difficulty,
      score,
      lines,
      board: boardStrings,
      currentPiece,
    };
  }

  function advanceTime(ms) {
    const slices = Math.max(1, Math.round(ms / (1000 / 60)));
    const dt = ms / slices;
    for (let index = 0; index < slices; index += 1) {
      step(dt);
    }
    render();
  }

  return {
    mount,
    unmount,
    pause,
    resume,
    setDifficulty,
    getSnapshot,
    advanceTime,
  };
}
