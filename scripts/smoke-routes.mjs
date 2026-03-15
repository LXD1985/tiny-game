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

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' });
const cardCount = await page.locator('.game-card').count();
checks.push({ name: 'lobby_cards', ok: cardCount === 3, value: cardCount });

await page.click('a[href="/snake"]');
await page.waitForURL('**/snake');
checks.push({ name: 'to_snake', ok: page.url().endsWith('/snake'), value: page.url() });

const stateText = await page.evaluate(() => {
  if (typeof window.render_game_to_text !== 'function') return null;
  return window.render_game_to_text();
});
checks.push({ name: 'snake_state_hook', ok: Boolean(stateText), value: stateText ? 'present' : 'missing' });

await page.click('#back-btn');
await page.waitForURL('**/');
checks.push({ name: 'back_button_home', ok: page.url().endsWith('/'), value: page.url() });

await page.goBack();
await page.waitForURL('**/snake');
checks.push({ name: 'browser_back', ok: page.url().endsWith('/snake'), value: page.url() });

await page.goForward();
await page.waitForURL('**/');
checks.push({ name: 'browser_forward', ok: page.url().endsWith('/'), value: page.url() });

await browser.close();

const failed = checks.filter((c) => !c.ok);
if (failed.length > 0) {
  console.error(JSON.stringify({ checks, failed }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ checks }, null, 2));
