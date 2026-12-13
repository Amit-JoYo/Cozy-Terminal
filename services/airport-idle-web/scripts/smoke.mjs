// Production smoke test: serve dist/, load the game in a real browser, fail on any crash.
// Usage: npm run build && npm run smoke   (set SMOKE_CHANNEL=msedge to use an installed Edge)
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4173, strictPort: true, host: '127.0.0.1' } });
const url = 'http://127.0.0.1:4173/';
const problems = [];
let browser;

try {
  browser = await chromium.launch({ channel: process.env.SMOKE_CHANNEL || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, viewport] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 780 }]]) {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    page.on('pageerror', e => problems.push(`${name}: pageerror ${e.message}`));
    page.on('response', r => { if (r.status() >= 400) problems.push(`${name}: HTTP ${r.status()} ${r.url()}`); });
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${name}: console ${m.text()}`); });
    await page.goto(url);
    await page.waitForSelector('canvas', { timeout: 30000 });
    await page.waitForFunction(() => window.__game, null, { timeout: 10000 });
    await page.evaluate(() => window.__game.dismissAway?.());
    const before = await page.evaluate(() => window.__game.world.ap.dayT);
    await page.waitForTimeout(3000);
    const after = await page.evaluate(() => window.__game.world.ap.dayT);
    if (!(after > before)) problems.push(`${name}: simulation is not advancing (${before} -> ${after})`);
    if (await page.locator('.crash').count()) problems.push(`${name}: crash screen shown`);

    // Hebrew / RTL pass, then back.
    await page.evaluate(() => window.__game.setSettings({ lang: 'he' }));
    await page.waitForTimeout(1500);
    const dir = await page.evaluate(() => document.documentElement.dir);
    if (dir !== 'rtl') problems.push(`${name}: Hebrew did not switch to rtl (${dir})`);
    if (await page.locator('.crash').count()) problems.push(`${name}: crash screen after language switch`);
    await page.evaluate(() => window.__game.setSettings({ lang: 'en' }));
    await ctx.close();
  }
} catch (e) {
  problems.push(`smoke test failed: ${e.message}`);
} finally {
  await browser?.close();
  await server.close();
}

if (problems.length) { console.error('SMOKE TEST FAILED\n' + problems.map(p => ' - ' + p).join('\n')); process.exit(1); }
console.log('Smoke test passed');
