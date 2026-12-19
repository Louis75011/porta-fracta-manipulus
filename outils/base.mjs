/*
 * Shared start-up of the checks: local static server, invisible and silent Chromium, page errors collected,
 * four simulated gamepads (navigator.getGamepads overridden: window.__padCount says how many are plugged in).
 */
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(os.homedir() + '/outils/arx-playwright/package.json');
const { chromium } = require('playwright');
export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png' };

export async function startServer() {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}

export async function launch() {
  const cache = os.homedir() + '/.cache/ms-playwright';
  const dir = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop();
  return chromium.launch({ executablePath: `${cache}/${dir}/chrome-headless-shell-linux64/chrome-headless-shell`, args: ['--mute-audio'] });
}

/*
 * storage: entries written before the first load (only once per tab, so a reload keeps the profile).
 * guides: false to see the bubbles as on a first visit.
 */
export async function openPage(browser, url, { query = '?nointro', viewport = { width: 1280, height: 720 }, touch = false, guides = true, storage = {}, serviceWorkers = 'block' } = {}) {
  const context = await browser.newContext({ viewport, serviceWorkers, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/audio device or the WebAudio renderer/.test(m.text())) errors.push(m.text()); });
  const entries = { ...storage };
  if (guides) entries['salle_guide_porta-fracta-manipulus'] = JSON.stringify({ mission: 1, camp: 1, main: 1 });
  await page.addInitScript((entries) => {
    if (!sessionStorage.getItem('seeded')) {
      Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, v));
      sessionStorage.setItem('seeded', '1');
    }
    const mk = (i) => ({ id: 'Xbox 360 Controller (STANDARD GAMEPAD)', index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
    window.__pads = [mk(0), mk(1), mk(2), mk(3)];
    window.__padCount = 0;
    navigator.getGamepads = () => (window.__padCount === 0 ? [null, null, null, null] : window.__pads.slice(0, window.__padCount));
  }, entries);
  await page.goto(url + query);
  await page.waitForFunction(() => typeof App !== 'undefined' && window.Salle && App.profil);
  return { page, context, errors };
}

/* One press: down for three drawn frames, then up for three. */
export async function press(page, button, pad = 0) {
  await page.evaluate(({ button, pad }) => new Promise((res) => {
    const frames = (k, f) => (k <= 0 ? f() : requestAnimationFrame(() => frames(k - 1, f)));
    window.__pads[pad].buttons[button].pressed = true;
    frames(3, () => { window.__pads[pad].buttons[button].pressed = false; frames(3, res); });
  }), { button, pad });
}

/* Holds a button while the game runs. */
export async function hold(page, button, ms, pad = 0) {
  await page.evaluate(({ button, pad }) => { window.__pads[pad].buttons[button].pressed = true; }, { button, pad });
  await page.waitForTimeout(ms);
  await page.evaluate(({ button, pad }) => { window.__pads[pad].buttons[button].pressed = false; }, { button, pad });
}
