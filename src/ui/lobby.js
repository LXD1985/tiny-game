import { formatBestRecord } from '../core/storage.js';

/**
 * @param {HTMLElement} root
 * @param {{ records: import('../core/storage.js').GameRecords }} options
 */
export function renderLobby(root, options) {
  const { records } = options;

  root.innerHTML = `
    <div class="page lobby-page">
      <header class="hero-panel">
        <p class="hero-badge">Tiny Game Hub</p>
        <h1>小游戏大厅</h1>
        <p class="hero-subtitle">选择一个游戏立即开玩，支持难度切换、暂停和本地最佳成绩。</p>
      </header>

      <section class="card-grid" aria-label="游戏列表">
        ${renderCard('snake', '贪吃蛇', '在 20x20 网格里不断变长，别撞墙也别咬到自己。', formatBestRecord('snake', records))}
        ${renderCard('tetris', '俄罗斯方块', '7-bag 出块，规划落点与消行节奏冲击高分。', formatBestRecord('tetris', records))}
        ${renderCard('minesweeper', '扫雷', '推理地雷位置，最快时间清空安全格。', formatBestRecord('minesweeper', records, 'normal'))}
      </section>
    </div>
  `;
}

/**
 * @param {'snake'|'tetris'|'minesweeper'} id
 * @param {string} title
 * @param {string} desc
 * @param {string} bestLabel
 */
function renderCard(id, title, desc, bestLabel) {
  return `
    <article class="game-card" data-game-id="${id}">
      <div>
        <h2>${title}</h2>
        <p>${desc}</p>
      </div>
      <div class="game-card-footer">
        <span class="best-chip">${bestLabel}</span>
        <a class="play-btn" data-nav href="/${id}">开始游戏</a>
      </div>
    </article>
  `;
}
