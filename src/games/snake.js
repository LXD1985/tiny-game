const GRID_SIZE = 20;
const CELL_SIZE = 24;

const SPEED_BY_DIFFICULTY = {
  easy: 6,
  normal: 9,
  hard: 12,
};

/** @typedef {'easy'|'normal'|'hard'} Difficulty */

/**
 * @typedef {{
 *   mode: 'running'|'paused'|'gameover',
 *   score: number,
 *   message: string
 * }} SnakeStatus
 */

/**
 * @typedef {{
 *   difficulty: Difficulty,
 *   touchRoot: HTMLElement,
 *   onStatus: (status: SnakeStatus) => void,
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
export function createSnakeGame() {
  let rootEl = null;
  let touchRootEl = null;
  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let lastTime = 0;
  let accumulator = 0;
  let mounted = false;
  let difficulty = 'normal';
  let onStatus = () => {};
  let onRecord = () => {};

  /** @type {'running'|'paused'|'gameover'} */
  let mode = 'running';
  /** @type {{ x: number, y: number }[]} */
  let snake = [];
  /** @type {{ x: number, y: number }} */
  let food = { x: 0, y: 0 };
  /** @type {{ x: number, y: number }} */
  let direction = { x: 1, y: 0 };
  /** @type {{ x: number, y: number }} */
  let pendingDirection = { x: 1, y: 0 };
  let score = 0;

  /** @type {(event: KeyboardEvent) => void} */
  let keyHandler = () => {};

  function resetGame() {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    direction = { x: 1, y: 0 };
    pendingDirection = { x: 1, y: 0 };
    score = 0;
    mode = 'running';
    accumulator = 0;
    placeFood();
    emitStatus('开始移动，吃到食物加分。');
    render();
  }

  function placeFood() {
    while (true) {
      const next = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      if (!snake.some((segment) => segment.x === next.x && segment.y === next.y)) {
        food = next;
        return;
      }
    }
  }

  /**
   * @param {{ x: number, y: number }} next
   */
  function updateDirection(next) {
    if (mode !== 'running') return;
    const opposite = direction.x + next.x === 0 && direction.y + next.y === 0;
    if (opposite) return;
    pendingDirection = next;
  }

  function step(ms) {
    if (mode !== 'running') return;
    accumulator += ms;
    const moveInterval = 1000 / SPEED_BY_DIFFICULTY[difficulty];

    while (accumulator >= moveInterval && mode === 'running') {
      accumulator -= moveInterval;
      tick();
    }
  }

  function tick() {
    direction = pendingDirection;
    const currentHead = snake[0];
    const nextHead = {
      x: currentHead.x + direction.x,
      y: currentHead.y + direction.y,
    };

    if (isCollision(nextHead)) {
      mode = 'gameover';
      emitStatus('游戏结束，点击重开再来一局。');
      onRecord({ score });
      render();
      return;
    }

    snake.unshift(nextHead);

    if (nextHead.x === food.x && nextHead.y === food.y) {
      score += 1;
      placeFood();
      emitStatus('吃到了食物，继续冲分！');
    } else {
      snake.pop();
    }

    emitStatus('保持节奏，别撞墙。');
  }

  /**
   * @param {{ x: number, y: number }} point
   */
  function isCollision(point) {
    if (point.x < 0 || point.y < 0 || point.x >= GRID_SIZE || point.y >= GRID_SIZE) {
      return true;
    }

    return snake.some((segment) => segment.x === point.x && segment.y === point.y);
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

    ctx.fillStyle = '#f9f4dc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#f2e4b5';
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = (y % 2); x < GRID_SIZE; x += 2) {
        ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    }

    ctx.fillStyle = '#e35d2f';
    ctx.fillRect(food.x * CELL_SIZE + 3, food.y * CELL_SIZE + 3, CELL_SIZE - 6, CELL_SIZE - 6);

    snake.forEach((segment, index) => {
      ctx.fillStyle = index === 0 ? '#0b6e4f' : '#178f67';
      ctx.fillRect(segment.x * CELL_SIZE + 2, segment.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
    });

    if (mode === 'paused') {
      drawMask('已暂停');
    }
    if (mode === 'gameover') {
      drawMask('游戏结束');
    }
  }

  /**
   * @param {string} text
   */
  function drawMask(text) {
    if (!ctx || !canvas) return;

    ctx.fillStyle = 'rgba(10, 27, 41, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px Trebuchet MS';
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
      message,
    });
  }

  function setupTouchControls() {
    if (!touchRootEl) return;
    touchRootEl.innerHTML = `
      <div class="touch-grid touch-grid-snake">
        <button type="button" data-dir="up">上</button>
        <button type="button" data-dir="left">左</button>
        <button type="button" data-dir="down">下</button>
        <button type="button" data-dir="right">右</button>
      </div>
    `;

    touchRootEl.querySelectorAll('button[data-dir]').forEach((button) => {
      button.addEventListener('click', () => {
        const dir = button.getAttribute('data-dir');
        if (dir === 'up') updateDirection({ x: 0, y: -1 });
        if (dir === 'down') updateDirection({ x: 0, y: 1 });
        if (dir === 'left') updateDirection({ x: -1, y: 0 });
        if (dir === 'right') updateDirection({ x: 1, y: 0 });
      });
    });
  }

  function setupKeyboard() {
    keyHandler = (event) => {
      const key = event.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') {
        updateDirection({ x: 0, y: -1 });
      } else if (key === 'arrowdown' || key === 's') {
        updateDirection({ x: 0, y: 1 });
      } else if (key === 'arrowleft' || key === 'a') {
        updateDirection({ x: -1, y: 0 });
      } else if (key === 'arrowright' || key === 'd') {
        updateDirection({ x: 1, y: 0 });
      } else if (key === 'p') {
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
    nextCanvas.width = GRID_SIZE * CELL_SIZE;
    nextCanvas.height = GRID_SIZE * CELL_SIZE;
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

    if (rootEl) {
      rootEl.innerHTML = '';
    }
    if (touchRootEl) {
      touchRootEl.innerHTML = '';
    }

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
    emitStatus('继续游戏。');
  }

  /**
   * @param {Difficulty} level
   */
  function setDifficulty(level) {
    difficulty = level;
    resetGame();
  }

  function getSnapshot() {
    return {
      game: 'snake',
      coordinateSystem: 'origin=(0,0) left-top; +x right; +y down',
      mode,
      difficulty,
      score,
      snake: snake.map((segment) => ({ x: segment.x, y: segment.y })),
      food: { ...food },
      direction: { ...direction },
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
