const DIFFICULTY_CONFIG = {
  easy: { rows: 9, cols: 9, mines: 10, cellSize: 42 },
  normal: { rows: 14, cols: 14, mines: 30, cellSize: 32 },
  hard: { rows: 18, cols: 18, mines: 55, cellSize: 24 },
};

const NUMBER_COLORS = {
  1: '#0077b6',
  2: '#2d6a4f',
  3: '#d62828',
  4: '#1d3557',
  5: '#7f5539',
  6: '#588157',
  7: '#6a4c93',
  8: '#3a5a40',
};

/** @typedef {'easy'|'normal'|'hard'} Difficulty */

/**
 * @typedef {{
 *   mode: 'ready'|'running'|'paused'|'won'|'lost',
 *   message: string,
 *   timeSec: number,
 *   remainingMines: number,
 *   touchMode: 'open'|'flag'
 * }} MinesweeperStatus
 */

/**
 * @typedef {{
 *   mine: boolean,
 *   open: boolean,
 *   flag: boolean,
 *   count: number
 * }} Cell
 */

/**
 * @typedef {{
 *   difficulty: Difficulty,
 *   touchRoot: HTMLElement,
 *   onStatus: (status: MinesweeperStatus) => void,
 *   onRecord: (payload: { difficulty: Difficulty, seconds: number }) => void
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
export function createMinesweeperGame() {
  let rootEl = null;
  let touchRootEl = null;
  let canvas = null;
  let ctx = null;
  let mounted = false;
  let rafId = 0;
  let lastTime = 0;
  let lastTouchTime = 0;
  let difficulty = 'normal';
  let onStatus = () => {};
  let onRecord = () => {};

  /** @type {'ready'|'running'|'paused'|'won'|'lost'} */
  let mode = 'ready';
  /** @type {'open'|'flag'} */
  let touchMode = 'open';
  /** @type {Cell[][]} */
  let board = [];
  let minesPlaced = false;
  let openedSafeCells = 0;
  let flagCount = 0;
  let elapsedMs = 0;
  let lastRenderedSec = -1;

  /** @type {{ id: number, x: number, y: number, timer: number | null, longPressFired: boolean } | null} */
  let touchPointer = null;

  /** @type {(event: KeyboardEvent) => void} */
  let keyHandler = () => {};

  /** @type {(event: MouseEvent) => void} */
  let mouseDownHandler = () => {};
  /** @type {(event: PointerEvent) => void} */
  let pointerDownHandler = () => {};
  /** @type {(event: PointerEvent) => void} */
  let pointerUpHandler = () => {};
  /** @type {(event: PointerEvent) => void} */
  let pointerCancelHandler = () => {};
  /** @type {(event: Event) => void} */
  let contextMenuHandler = () => {};

  function resetGame() {
    const config = DIFFICULTY_CONFIG[difficulty];
    board = Array.from({ length: config.rows }, () => Array.from({ length: config.cols }, () => ({
      mine: false,
      open: false,
      flag: false,
      count: 0,
    })));
    mode = 'ready';
    minesPlaced = false;
    openedSafeCells = 0;
    flagCount = 0;
    elapsedMs = 0;
    lastRenderedSec = -1;
    touchMode = 'open';
    updateTouchPanelLabel();
    emitStatus('左键点开，右键插旗。移动端可切换模式。');
    resizeCanvas();
    render();
  }

  function resizeCanvas() {
    if (!canvas) return;
    const config = DIFFICULTY_CONFIG[difficulty];
    canvas.width = config.cols * config.cellSize;
    canvas.height = config.rows * config.cellSize;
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

  /**
   * @param {number} ms
   */
  function step(ms) {
    if (mode !== 'running') return;

    elapsedMs += ms;
    const sec = Math.floor(elapsedMs / 1000);
    if (sec !== lastRenderedSec) {
      lastRenderedSec = sec;
      emitStatus('继续排雷。');
    }
  }

  function placeMines(excludeX, excludeY) {
    const config = DIFFICULTY_CONFIG[difficulty];
    /** @type {{x:number,y:number}[]} */
    const candidates = [];

    for (let y = 0; y < config.rows; y += 1) {
      for (let x = 0; x < config.cols; x += 1) {
        if (x === excludeX && y === excludeY) continue;
        candidates.push({ x, y });
      }
    }

    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const mineCells = candidates.slice(0, config.mines);
    mineCells.forEach(({ x, y }) => {
      board[y][x].mine = true;
    });

    for (let y = 0; y < config.rows; y += 1) {
      for (let x = 0; x < config.cols; x += 1) {
        board[y][x].count = countAdjacentMines(x, y);
      }
    }

    minesPlaced = true;
  }

  function countAdjacentMines(x, y) {
    let count = 0;
    forEachNeighbor(x, y, (nx, ny) => {
      if (board[ny][nx].mine) {
        count += 1;
      }
    });
    return count;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {(nx:number, ny:number) => void} callback
   */
  function forEachNeighbor(x, y, callback) {
    const config = DIFFICULTY_CONFIG[difficulty];

    for (let oy = -1; oy <= 1; oy += 1) {
      for (let ox = -1; ox <= 1; ox += 1) {
        if (ox === 0 && oy === 0) continue;
        const nx = x + ox;
        const ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= config.cols || ny >= config.rows) continue;
        callback(nx, ny);
      }
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  function openCell(x, y) {
    if (mode === 'paused' || mode === 'won' || mode === 'lost') return;

    const cell = board[y][x];
    if (cell.open || cell.flag) return;

    if (!minesPlaced) {
      placeMines(x, y);
      mode = 'running';
      emitStatus('地雷已布置，继续。');
    }

    if (cell.mine) {
      cell.open = true;
      mode = 'lost';
      revealMines();
      emitStatus('踩到地雷了，点击重开。');
      render();
      return;
    }

    floodOpen(x, y);
    checkWin();
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  function floodOpen(x, y) {
    const queue = [{ x, y }];

    while (queue.length > 0) {
      const point = queue.shift();
      if (!point) continue;

      const cell = board[point.y][point.x];
      if (cell.open || cell.flag) continue;

      cell.open = true;
      openedSafeCells += 1;

      if (cell.count !== 0) continue;

      forEachNeighbor(point.x, point.y, (nx, ny) => {
        const neighbor = board[ny][nx];
        if (!neighbor.open && !neighbor.flag && !neighbor.mine) {
          queue.push({ x: nx, y: ny });
        }
      });
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  function toggleFlag(x, y) {
    if (mode === 'paused' || mode === 'won' || mode === 'lost') return;

    const cell = board[y][x];
    if (cell.open) return;

    cell.flag = !cell.flag;
    flagCount += cell.flag ? 1 : -1;
    emitStatus(cell.flag ? '已插旗。' : '已取消旗子。');
  }

  function revealMines() {
    board.forEach((row) => {
      row.forEach((cell) => {
        if (cell.mine) {
          cell.open = true;
        }
      });
    });
  }

  function checkWin() {
    const config = DIFFICULTY_CONFIG[difficulty];
    const safeTotal = config.rows * config.cols - config.mines;

    if (openedSafeCells >= safeTotal) {
      mode = 'won';
      const seconds = Math.max(1, Math.floor(elapsedMs / 1000));
      emitStatus(`通关成功，用时 ${seconds}s。`);
      onRecord({ difficulty, seconds });
    } else {
      emitStatus('继续排查安全格。');
    }
  }

  function drawCell(x, y, cell) {
    if (!ctx) return;

    const config = DIFFICULTY_CONFIG[difficulty];
    const px = x * config.cellSize;
    const py = y * config.cellSize;

    if (cell.open) {
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(px, py, config.cellSize, config.cellSize);

      if (cell.mine) {
        ctx.fillStyle = '#d62828';
        ctx.beginPath();
        ctx.arc(px + config.cellSize / 2, py + config.cellSize / 2, config.cellSize * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (cell.count > 0) {
        ctx.fillStyle = NUMBER_COLORS[cell.count] || '#003049';
        ctx.font = `bold ${Math.floor(config.cellSize * 0.5)}px Trebuchet MS`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(cell.count), px + config.cellSize / 2, py + config.cellSize / 2);
      }
    } else {
      ctx.fillStyle = '#cfe8d6';
      ctx.fillRect(px, py, config.cellSize, config.cellSize);

      if (cell.flag) {
        ctx.fillStyle = '#ef476f';
        ctx.beginPath();
        ctx.moveTo(px + config.cellSize * 0.28, py + config.cellSize * 0.22);
        ctx.lineTo(px + config.cellSize * 0.68, py + config.cellSize * 0.38);
        ctx.lineTo(px + config.cellSize * 0.28, py + config.cellSize * 0.52);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#324376';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + config.cellSize * 0.28, py + config.cellSize * 0.2);
        ctx.lineTo(px + config.cellSize * 0.28, py + config.cellSize * 0.78);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = 'rgba(16, 42, 67, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px, py, config.cellSize, config.cellSize);
  }

  function render() {
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f0f6ef';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const config = DIFFICULTY_CONFIG[difficulty];

    for (let y = 0; y < config.rows; y += 1) {
      for (let x = 0; x < config.cols; x += 1) {
        drawCell(x, y, board[y][x]);
      }
    }

    if (mode === 'paused') {
      drawMask('已暂停');
    }
    if (mode === 'won') {
      drawMask('通关');
    }
    if (mode === 'lost') {
      drawMask('爆雷');
    }
  }

  /**
   * @param {string} text
   */
  function drawMask(text) {
    if (!ctx || !canvas) return;

    ctx.fillStyle = 'rgba(0, 48, 73, 0.52)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Trebuchet MS';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  /**
   * @param {string} message
   */
  function emitStatus(message) {
    const config = DIFFICULTY_CONFIG[difficulty];
    onStatus({
      mode,
      message,
      timeSec: Math.floor(elapsedMs / 1000),
      remainingMines: config.mines - flagCount,
      touchMode,
    });
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   */
  function getCellAt(clientX, clientY) {
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const config = DIFFICULTY_CONFIG[difficulty];
    const x = Math.floor((clientX - rect.left) / config.cellSize);
    const y = Math.floor((clientY - rect.top) / config.cellSize);

    if (x < 0 || y < 0 || x >= config.cols || y >= config.rows) {
      return null;
    }

    return { x, y };
  }

  function setupTouchControls() {
    if (!touchRootEl) return;

    touchRootEl.innerHTML = `
      <div class="touch-grid touch-grid-minesweeper">
        <button type="button" id="toggle-touch-mode">切换到插旗模式</button>
        <p class="touch-tip">触屏：点按执行当前模式，长按任意格可快速插旗。</p>
      </div>
    `;

    const button = touchRootEl.querySelector('#toggle-touch-mode');
    if (button instanceof HTMLButtonElement) {
      button.addEventListener('click', () => {
        touchMode = touchMode === 'open' ? 'flag' : 'open';
        updateTouchPanelLabel();
        emitStatus(touchMode === 'open' ? '当前模式：点开。' : '当前模式：插旗。');
      });
    }
  }

  function updateTouchPanelLabel() {
    if (!touchRootEl) return;

    const button = touchRootEl.querySelector('#toggle-touch-mode');
    if (!(button instanceof HTMLButtonElement)) return;

    button.textContent = touchMode === 'open' ? '切换到插旗模式' : '切换到点开模式';
  }

  function setupEvents() {
    if (!canvas) return;

    contextMenuHandler = (event) => {
      event.preventDefault();
    };

    mouseDownHandler = (event) => {
      if (Date.now() - lastTouchTime < 700) {
        return;
      }

      const cell = getCellAt(event.clientX, event.clientY);
      if (!cell) return;

      if (event.button === 0) {
        openCell(cell.x, cell.y);
      } else if (event.button === 2) {
        toggleFlag(cell.x, cell.y);
      }
      render();
    };

    pointerDownHandler = (event) => {
      if (event.pointerType !== 'touch') return;
      lastTouchTime = Date.now();

      const cell = getCellAt(event.clientX, event.clientY);
      if (!cell) return;

      touchPointer = {
        id: event.pointerId,
        x: cell.x,
        y: cell.y,
        timer: window.setTimeout(() => {
          if (!touchPointer) return;
          touchPointer.longPressFired = true;
          toggleFlag(touchPointer.x, touchPointer.y);
          render();
        }, 360),
        longPressFired: false,
      };
    };

    pointerUpHandler = (event) => {
      if (event.pointerType !== 'touch') return;
      lastTouchTime = Date.now();

      if (!touchPointer || touchPointer.id !== event.pointerId) {
        return;
      }

      if (touchPointer.timer !== null) {
        window.clearTimeout(touchPointer.timer);
      }

      if (!touchPointer.longPressFired) {
        if (touchMode === 'open') {
          openCell(touchPointer.x, touchPointer.y);
        } else {
          toggleFlag(touchPointer.x, touchPointer.y);
        }
      }

      touchPointer = null;
      render();
    };

    pointerCancelHandler = (event) => {
      if (event.pointerType !== 'touch') return;
      if (!touchPointer || touchPointer.id !== event.pointerId) {
        return;
      }
      if (touchPointer.timer !== null) {
        window.clearTimeout(touchPointer.timer);
      }
      touchPointer = null;
    };

    canvas.addEventListener('contextmenu', contextMenuHandler);
    canvas.addEventListener('mousedown', mouseDownHandler);
    canvas.addEventListener('pointerdown', pointerDownHandler);
    canvas.addEventListener('pointerup', pointerUpHandler);
    canvas.addEventListener('pointercancel', pointerCancelHandler);
    canvas.addEventListener('pointerleave', pointerCancelHandler);
  }

  function clearEvents() {
    if (!canvas) return;
    canvas.removeEventListener('contextmenu', contextMenuHandler);
    canvas.removeEventListener('mousedown', mouseDownHandler);
    canvas.removeEventListener('pointerdown', pointerDownHandler);
    canvas.removeEventListener('pointerup', pointerUpHandler);
    canvas.removeEventListener('pointercancel', pointerCancelHandler);
    canvas.removeEventListener('pointerleave', pointerCancelHandler);
  }

  function setupKeyboard() {
    keyHandler = (event) => {
      const key = event.key.toLowerCase();

      if (key === 'p') {
        if (mode === 'paused') {
          resume();
        } else {
          pause();
        }
      }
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
    nextCanvas.className = 'game-canvas';
    nextCanvas.style.touchAction = 'manipulation';

    rootEl.innerHTML = '';
    rootEl.appendChild(nextCanvas);

    canvas = nextCanvas;
    ctx = canvas.getContext('2d');
    mounted = true;

    setupTouchControls();
    setupKeyboard();
    setupEvents();
    resetGame();
    startLoop();
  }

  function unmount() {
    mounted = false;
    cancelAnimationFrame(rafId);
    clearEvents();
    window.removeEventListener('keydown', keyHandler);

    if (touchPointer?.timer !== null && touchPointer?.timer !== undefined) {
      window.clearTimeout(touchPointer.timer);
    }
    touchPointer = null;

    if (rootEl) rootEl.innerHTML = '';
    if (touchRootEl) touchRootEl.innerHTML = '';

    rootEl = null;
    touchRootEl = null;
    canvas = null;
    ctx = null;
  }

  function pause() {
    if (mode !== 'running' && mode !== 'ready') return;
    mode = 'paused';
    emitStatus('游戏已暂停。');
    render();
  }

  function resume() {
    if (mode !== 'paused') return;
    if (minesPlaced) {
      mode = 'running';
      emitStatus('继续排雷。');
    } else {
      mode = 'ready';
      emitStatus('继续，先点开一个格子。');
    }
  }

  /**
   * @param {Difficulty} level
   */
  function setDifficulty(level) {
    difficulty = level;
    resetGame();
  }

  function getSnapshot() {
    const view = board.map((row) => row.map((cell) => {
      if (cell.open && cell.mine) return '*';
      if (cell.open && cell.count === 0) return '.';
      if (cell.open) return String(cell.count);
      if (cell.flag) return 'F';
      return '#';
    }).join(''));

    return {
      game: 'minesweeper',
      coordinateSystem: 'origin=(0,0) left-top; +x right; +y down',
      mode,
      difficulty,
      touchMode,
      timeSec: Math.floor(elapsedMs / 1000),
      board: view,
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
