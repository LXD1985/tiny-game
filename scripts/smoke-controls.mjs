import { chromium } from 'playwright';
import fs from 'node:fs';

const browserPathCandidates = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];

const browserPath = browserPathCandidates.find((candidate) => fs.existsSync(candidate));
if (!browserPath) {
  throw new Error('No system Chromium browser found');
}

const browser = await chromium.launch({
  headless: true,
  executablePath: browserPath,
  args: ['--no-sandbox'],
});

const page = await browser.newPage();
const checks = [];

function parseSnapshot(text) {
  if (!text) return null;
  return JSON.parse(text);
}

async function getSnapshot() {
  const text = await page.evaluate(() => {
    if (typeof window.render_game_to_text !== 'function') return null;
    return window.render_game_to_text();
  });
  return parseSnapshot(text);
}

await page.goto('http://127.0.0.1:5173/snake', { waitUntil: 'domcontentloaded' });
let snap = await getSnapshot();
checks.push({ name: 'snake_initial_normal', ok: snap?.difficulty === 'normal', value: snap?.difficulty });

await page.selectOption('#difficulty', 'hard');
snap = await getSnapshot();
checks.push({ name: 'snake_switch_hard', ok: snap?.difficulty === 'hard', value: snap?.difficulty });

await page.keyboard.press('p');
snap = await getSnapshot();
checks.push({ name: 'snake_pause', ok: snap?.mode === 'paused', value: snap?.mode });

await page.keyboard.press('p');
snap = await getSnapshot();
checks.push({ name: 'snake_resume', ok: snap?.mode === 'running', value: snap?.mode });

await page.goto('http://127.0.0.1:5173/tetris', { waitUntil: 'domcontentloaded' });
await page.selectOption('#difficulty', 'easy');
snap = await getSnapshot();
checks.push({ name: 'tetris_switch_easy', ok: snap?.difficulty === 'easy', value: snap?.difficulty });

await page.keyboard.press('p');
snap = await getSnapshot();
checks.push({ name: 'tetris_pause', ok: snap?.mode === 'paused', value: snap?.mode });

await page.keyboard.press('p');
snap = await getSnapshot();
checks.push({ name: 'tetris_resume', ok: snap?.mode === 'running', value: snap?.mode });

await page.goto('http://127.0.0.1:5173/minesweeper', { waitUntil: 'domcontentloaded' });
const canvas = page.locator('canvas').first();
const box = await canvas.boundingBox();
if (!box) {
  throw new Error('Minesweeper canvas not found');
}

await page.mouse.click(box.x + 20, box.y + 20, { button: 'left' });
await page.mouse.click(box.x + 50, box.y + 20, { button: 'right' });
snap = await getSnapshot();
const boardString = Array.isArray(snap?.board) ? snap.board.join('') : '';
checks.push({ name: 'minesweeper_flag_present', ok: boardString.includes('F'), value: boardString.includes('F') });

await page.keyboard.press('p');
snap = await getSnapshot();
checks.push({ name: 'minesweeper_pause', ok: snap?.mode === 'paused', value: snap?.mode });

await page.keyboard.press('p');
snap = await getSnapshot();
checks.push({ name: 'minesweeper_resume', ok: snap?.mode === 'running' || snap?.mode === 'ready', value: snap?.mode });

await browser.close();

const failed = checks.filter((c) => !c.ok);
if (failed.length > 0) {
  console.error(JSON.stringify({ checks, failed }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ checks }, null, 2));
