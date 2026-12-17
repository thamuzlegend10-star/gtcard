// Playwright smoke checks for the static game. Dev-only: not part of the shipped page.
// Run: node tools/smoke.cjs [--only <check-name> ...]
// Needs `playwright` resolvable (npm i -D playwright, or NODE_PATH pointing at an install).
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const TABS = ['world', 'deck', 'shop', 'backpack', 'codex'];
const WORLD_KEY = 'gt_crimefighting_world_crimes_v1';
const PROGRESS_KEY = 'gt_crimefighting_progress_v1';
const BURST_VILLAIN_ID = 'jimmy_snow';

let browser;

async function openGame(width = 1280, height = 800, opts = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: opts.reducedMotion ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' && !/ERR_TUNNEL_CONNECTION_FAILED|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(t)) {
      page.errors.push('console: ' + t);
    }
  });
  if (opts.init) await page.addInitScript(opts.init.fn, opts.init.arg);
  await page.goto(opts.url || URL);
  await page.waitForTimeout(500);
  return page;
}

async function gotoTab(page, tab) {
  await page.locator(`.taskbar-tab[data-nav="${tab}"]`).click();
  await page.waitForTimeout(250);
}

async function startBattle(page, { keepIntro = false } = {}) {
  await page.locator('[data-fight]').first().click();
  await page.waitForSelector('canvas');
  await page.waitForTimeout(500);
  // A first-time player sees the element cycle tip. Most checks skip past it.
  const ok = page.locator('#btn-cycle-ok');
  if (!keepIntro && (await ok.count()) > 0) {
    await ok.click();
    await page.waitForTimeout(200);
  }
}


const SEED_FLAG = '__seededProgress';
// Merge `partial` into the stored progress once, before the game boots. Also seeds one crime so a battle can start.
function seedInit(partial) {
  return {
    fn: ([progressKey, crimesKey, villainId, part, flag]) => {
      // window.name survives a reload but not a new context. Reading the flag from localStorage here was not
      // reliable at document start in headless Chromium: now and then it came back empty on reload, and the
      // seed overwrote the progress the test had just saved (the backpack-equip-persists flake).
      if (window.name === flag || localStorage.getItem(flag)) return;
      window.name = flag;
      localStorage.setItem(progressKey, JSON.stringify(part));
      localStorage.setItem(crimesKey, JSON.stringify([{ uid: 'smoke-1', villainId, source: 'henchman', expiresAtLabel: '24h' }]));
      localStorage.setItem(flag, '1');
    },
    arg: [PROGRESS_KEY, WORLD_KEY, BURST_VILLAIN_ID, partial, SEED_FLAG],
  };
}

const LOOK_SEED = {
  backpack: { messy_bedhead: 1, plain_domino_mask: 1, striped_rookie_suit: 1, bedsheet_cape: 1, blade_fragment: 1, rookie_star: 1 },
};
const LOOK_EQUIPPED = { hair: 'messy_bedhead', mask: 'plain_domino_mask', suit: 'striped_rookie_suit', cape: 'bedsheet_cape', weapon: 'blade_fragment', badge: 'rookie_star' };

// Serves the repo over http on a free port. Needed for service workers, and for checks that reload the page.
async function serveRepo() {
  const http = require('http');
  const fs = require('fs');
  const root = path.join(__dirname, '..');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const file = path.join(root, rel);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, base: `http://localhost:${server.address().port}/` };
}

async function heroPixels(page) {
  return page.evaluate(() => {
    const c = document.querySelector('canvas');
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    const scale = Math.min(W / 1100, H / 340);
    const ox = (W - 1100 * scale) / 2, oy = (H - 340 * scale) / 2;
    const bx = Math.max(0, Math.floor(ox + (250 - 95) * scale));
    const by = Math.max(0, Math.floor(oy + (175 - 85) * scale));
    const bw = Math.min(Math.ceil(190 * scale), W - bx), bh = Math.min(Math.ceil(145 * scale), H - by);
    return Array.from(ctx.getImageData(bx, by, bw, bh).data);
  });
}

const checks = {
  async boots() {
    const page = await openGame();
    const kids = await page.evaluate(() => document.querySelector('#app')?.children.length ?? 0);
    assert(kids > 0, '#app is empty');
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'tabs-render'() {
    const page = await openGame();
    for (const tab of TABS) {
      await gotoTab(page, tab);
      const len = await page.evaluate(() => (document.querySelector('main')?.innerText || '').trim().length);
      assert(len > 20, `${tab} tab is empty`);
    }
    await page.context().close();
  },

  async 'battle-plays'() {
    const page = await openGame();
    await startBattle(page);
    await page.keyboard.press('1');
    await page.waitForTimeout(900);
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'no-overflow-390'() {
    const page = await openGame(390, 844);
    for (const tab of TABS) {
      await gotoTab(page, tab);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert(over <= 0, `${tab} overflows by ${over}px`);
    }
    await gotoTab(page, 'world');
    await startBattle(page);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 0, `battle overflows by ${over}px`);
    await page.context().close();
  },

  async 'no-pictographs'() {
    const page = await openGame();
    for (const tab of TABS) {
      await gotoTab(page, tab);
      const hit = await page.evaluate(() => {
        const m = document.body.innerText.match(/\p{Extended_Pictographic}/u);
        return m ? m[0] : '';
      });
      assert(!hit, `${tab} contains pictograph ${hit}`);
    }
    await page.context().close();
  },

  async 'header-chrome'() {
    const page = await openGame();
    for (const sel of ['#fps-badge', '#btn-sfx', '.taskbar-indicator']) {
      assert((await page.locator(sel).count()) === 1, `${sel} missing`);
    }
    for (const tab of TABS) {
      assert((await page.locator(`.taskbar-tab[data-nav="${tab}"]`).count()) === 1, `tab ${tab} missing`);
    }
    const w = await page.evaluate(() => document.querySelector('.taskbar-indicator').getBoundingClientRect().width);
    assert(w > 0, 'taskbar indicator has zero width');
    await page.context().close();
  },

  async 'long-names-fit'() {
    for (const [w, h] of [[1280, 800], [390, 844]]) {
      const page = await openGame(w, h);
      const res = await page.evaluate(() => {
        const long = 'Supercalifragilisticexpialidocious-Overlord of Everything Ever';
        const bad = [];
        document.querySelectorAll('.crime-card').forEach((card, i) => {
          card.querySelector('.crime-card-title').textContent = long;
          card.querySelectorAll('.mini-card-tag').forEach((t) => (t.textContent = long));
          if (card.scrollWidth > card.clientWidth + 1) bad.push(`card ${i}`);
        });
        return { n: document.querySelectorAll('.crime-card').length, bad };
      });
      assert(res.n > 0, 'no crime cards to test');
      assert(res.bad.length === 0, `${w}px: overflow in ${res.bad.join(', ')}`);
      await page.context().close();
    }
  },

  async 'deck-structure'() {
    const page = await openGame();
    await gotoTab(page, 'deck');
    const r = await page.evaluate(() => ({
      slots: document.querySelectorAll('.slot-card').length,
      cards: document.querySelectorAll('.armory-card').length,
      dots: document.querySelectorAll('.armory-card .el-dot').length,
      dotsWithSvg: document.querySelectorAll('.armory-card .el-dot svg').length,
      letterOnly: [...document.querySelectorAll('.armory-card .el-dot')].filter((d) => !d.querySelector('svg') && /^[A-Z]$/.test(d.textContent.trim())).length,
    }));
    assert(r.slots === 5, `expected 5 slots, got ${r.slots}`);
    assert(r.cards >= 4, `expected armory cards, got ${r.cards}`);
    assert(r.dots === r.dotsWithSvg, `${r.dots - r.dotsWithSvg} el-dot badges have no svg`);
    assert(r.letterOnly === 0, `${r.letterOnly} el-dot badges are letter-only`);
    for (const t of ['rare', 'cosmic']) {
      await page.locator(`[data-deck-tab="${t}"]`).click();
      await page.waitForTimeout(150);
      const n = await page.locator('.armory-card').count();
      assert(n > 0, `${t} tab has no cards`);
    }
    await page.context().close();
  },

  async 'shop-codex-lists'() {
    const page = await openGame();
    await gotoTab(page, 'shop');
    for (const sub of ['items', 'gear']) {
      await page.locator(`[data-shop-tab="${sub}"]`).click();
      await page.waitForTimeout(150);
      const r = await page.evaluate(() => ({
        n: document.querySelectorAll('.shop-item').length,
        priced: [...document.querySelectorAll('.shop-item .btn')].filter((b) => /GEMS|OWNED/.test(b.textContent)).length,
        boxed: [...document.querySelectorAll('.shop-item')].filter((e) => parseFloat(getComputedStyle(e).borderLeftWidth) > 0).length,
      }));
      assert(r.n > 0, `shop ${sub}: no items`);
      assert(r.priced === r.n, `shop ${sub}: ${r.n - r.priced} items without price or owned label`);
      assert(r.boxed === 0, `shop ${sub}: ${r.boxed} items are boxed, expected ruled rows`);
    }
    await gotoTab(page, 'codex');
    for (const sub of ['rules', 'villains', 'trophies']) {
      assert((await page.locator(`[data-codex-tab="${sub}"]`).count()) === 1, `codex tab ${sub} missing`);
    }
    await page.locator('[data-codex-tab="trophies"]').click();
    await page.waitForTimeout(150);
    const t = await page.evaluate(() => ({
      n: document.querySelectorAll('.ach-card').length,
      boxed: [...document.querySelectorAll('.ach-card')].filter((e) => parseFloat(getComputedStyle(e).borderLeftWidth) > 0).length,
      checks: /✓|✔/.test(document.querySelector('main').innerText),
    }));
    assert(t.n > 0, 'no trophies listed');
    assert(t.boxed === 0, `${t.boxed} trophies are boxed (cards inside a card)`);
    assert(!t.checks, 'trophy list still uses check-mark glyphs');
    await page.context().close();
  },

  async 'canvas-not-blank'() {
    const page = await openGame();
    await startBattle(page);
    const r = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const ctx = c.getContext('2d');
      const W = c.width, H = c.height;
      const colors = new Set();
      for (let i = 0; i < 12; i++) {
        for (let j = 0; j < 8; j++) {
          const d = ctx.getImageData(Math.floor((W * (i + 0.5)) / 12), Math.floor((H * (j + 0.5)) / 8), 1, 1).data;
          colors.add(`${d[0] >> 4},${d[1] >> 4},${d[2] >> 4}`);
        }
      }
      // Average a patch of open sky (left of center, upper area) so a halftone dot cannot skew it.
      const px = Math.floor(W * 0.35), py = Math.floor(H * 0.12), s = 16;
      const p = ctx.getImageData(px, py, s, s).data;
      let lum = 0;
      for (let k = 0; k < p.length; k += 4) lum += (0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]) / 255;
      return { distinct: colors.size, skyLum: lum / (p.length / 4) };
    });
    assert(r.distinct >= 6, `only ${r.distinct} distinct colors sampled`);
    assert(r.skyLum > 0.6, `sky luminance ${r.skyLum.toFixed(2)} is too dark (expected paper-light sky)`);
    await page.context().close();
  },

  async 'canvas-burst'() {
    // Fight a fixed low-tier villain so the check does not depend on the random world:
    // some villains cancel every hit for many turns, and then no burst is due.
    const page = await openGame(1280, 800, {
      init: {
        fn: ([crimesKey, villainId]) => {
          if (localStorage.getItem('__seededBurst')) return;
          localStorage.setItem(crimesKey, JSON.stringify([{ uid: 'smoke-1', villainId, source: 'henchman', expiresAtLabel: '24h' }]));
          localStorage.setItem('__seededBurst', '1');
        },
        arg: [WORLD_KEY, BURST_VILLAIN_ID],
      },
    });
    await startBattle(page);
    // Watch only the two burst zones, once per animation frame inside the page, so the 250ms
    // hit flash cannot slip between polls. Counts accent-colored pixels (#e8512a).
    const watch = (ms) =>
      page.evaluate(
        (ms) =>
          new Promise((resolve) => {
            let peak = 0;
            const end = performance.now() + ms;
            const tick = () => {
              // The game rebuilds the canvas element after every turn, so look it up each frame.
              const c = document.querySelector('canvas');
              if (!c) return requestAnimationFrame(tick);
              const ctx = c.getContext('2d');
              const W = c.width, H = c.height;
              const scale = Math.min(W / 1100, H / 340);
              const ox = (W - 1100 * scale) / 2, oy = (H - 340 * scale) / 2;
              const boxes = [[772, 129], [328, 129]].map(([x, y]) => {
                const bx = Math.max(0, Math.floor(ox + (x - 62) * scale));
                const by = Math.max(0, Math.floor(oy + (y - 62) * scale));
                return [bx, by, Math.min(Math.ceil(124 * scale), W - bx), Math.min(Math.ceil(124 * scale), H - by)];
              });
              for (const [bx, by, bw, bh] of boxes) {
                const d = ctx.getImageData(bx, by, bw, bh).data;
                let n = 0;
                for (let k = 0; k < d.length; k += 4) {
                  if (Math.abs(d[k] - 232) < 12 && Math.abs(d[k + 1] - 81) < 12 && Math.abs(d[k + 2] - 42) < 12) n++;
                }
                if (n > peak) peak = n;
              }
              if (peak > 150 || performance.now() > end) resolve(peak);
              else requestAnimationFrame(tick);
            };
            tick();
          }),
        ms,
      );
    let peak = 0;
    const turns = [];
    // The villain's moves are random (the game seeds from the clock), and Frost Breath leaves only Fire cards playable.
    // So each turn play a card that is actually playable, and allow up to 16 turns for a hit to land.
    for (let turn = 0; turn < 16 && peak <= 150; turn++) {
      const slots = await page.$$eval('[data-play-slot]:not([disabled])', (els) => els.map((e) => e.dataset.playSlot));
      if (slots.length === 0) {
        await page.waitForTimeout(300);
        continue;
      }
      const key = String(Number(slots[turn % slots.length]) + 1);
      const pending = watch(2200);
      await page.keyboard.press(key);
      const p = await pending;
      turns.push(`${key}:${p}`);
      peak = Math.max(peak, p);
    }
    const tail = await page.evaluate(() => (document.querySelector('main')?.innerText || '').slice(-300).replace(/\s+/g, ' '));
    assert(peak > 150, `no burst word seen in the hit zones (peak accent pixels ${peak}; turns ${turns.join(' ')}; ${tail})`);
    await page.context().close();
  },

  async 'offline-installable'() {
    const { server, base } = await serveRepo();
    const context = await browser.newContext({ viewport: { width: 390, height: 780 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    try {
      await page.goto(base);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await page.reload(); // let the worker take control of the page
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const cached = await page.evaluate(async () => (await (await caches.open('gt-core-v2')).keys()).map((r) => new URL(r.url).pathname));
      assert(cached.includes('/game.js') && cached.includes('/game.css'), `bundle not cached: ${cached.join(',')}`);
      const manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
      assert(manifest.name === 'GT Crimefighting' && manifest.icons.length >= 2, 'manifest missing');
      await context.setOffline(true);
      await page.reload();
      await page.waitForSelector('.gt-header');
      assert(/GT CRIMEFIGHTING/i.test(await page.locator('.brand h1').innerText()), 'game did not load offline');
    } finally {
      await context.close();
      server.close();
    }
  },

  async 'big-values-360'() {
    const BIG = 9999999999;
    const page = await openGame(360, 740, { init: seedInit({ xp: BIG, gems: BIG, wins: BIG, crimeWaves: BIG, henchmen: BIG }) });
    for (const tab of ['world', 'deck', 'shop', 'backpack', 'codex']) {
      await gotoTab(page, tab);
      const r = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const edge = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().right);
        const gems = document.querySelector('.stat-gems');
        return { vw, sw: document.documentElement.scrollWidth, code: edge('#btn-save-code'), sfx: edge('#btn-sfx'), gemsText: gems.textContent, gemsClipped: gems.scrollWidth > gems.clientWidth };
      });
      assert(r.sw <= r.vw, `${tab}: page scrolls sideways (${r.sw} > ${r.vw})`);
      assert(r.code <= r.vw && r.sfx <= r.vw, `${tab}: header buttons pushed off screen (code ${r.code}, sfx ${r.sfx}, width ${r.vw})`);
      assert(/^10B GEMS$/.test(r.gemsText.trim()), `${tab}: gems should read 10B GEMS, got "${r.gemsText}"`);
      assert(!r.gemsClipped, `${tab}: gems pill is clipped`);
    }
    await gotoTab(page, 'world');
    const wave = await page.locator('#btn-use-crime-wave').innerText();
    assert(/\(10B\)/.test(wave), `crime wave button should show 10B, got "${wave}"`);
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'phone-no-sideways-rows'() {
    // Choice rows (presets, element tabs, filters) are lists on phones, not strips you scroll sideways.
    const page = await openGame(360, 800, { init: seedInit({ backpack: { messy_bedhead: 2 } }) });
    for (const tab of ['world', 'deck', 'shop', 'backpack', 'codex']) {
      await gotoTab(page, tab);
      const rows = await page.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1)
          .map((e) => `${e.className}:${e.scrollWidth}>${e.clientWidth}`),
      );
      assert(rows.length === 0, `${tab}: rows still scroll sideways: ${rows.join(', ')}`);
    }
    await page.context().close();
  },

  async 'phone-collapsed-pickers'() {
    const page = await openGame(360, 780);
    await gotoTab(page, 'deck');
    const toggle = page.locator('.picker-toggle').first();
    const h = async () => page.evaluate(() => document.querySelector('.tab-picker').getBoundingClientRect().height);
    assert((await h()) < 60, 'collapsed picker should be one row');
    assert((await page.locator('.picker-list .sub-tab:visible').count()) === 0, 'collapsed picker should hide its options');
    await toggle.click();
    assert((await page.locator('.picker-list .sub-tab:visible').count()) === 7, 'open picker should list all 7 deck categories');
    const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.picker-list')).gridTemplateColumns.trim().split(/\s+/).length);
    assert(cols === 1, 'open picker should be a single column');
    await page.locator('.picker-list .sub-tab', { hasText: 'ICE' }).click();
    await page.waitForTimeout(350);
    assert((await page.locator('.picker-list .sub-tab:visible').count()) === 0, 'picker should close after choosing');
    assert(/ICE/.test(await page.locator('.picker-value').first().innerText()), 'toggle should show the chosen category');
    await page.context().close();
  },

  async 'ui-state-survives-refresh'() {
    const page = await openGame(360, 700);
    await gotoTab(page, 'deck');
    await page.locator('.slot-card').nth(2).click();
    await page.locator('.picker-toggle').first().click();
    await page.locator('.picker-list .sub-tab', { hasText: 'ICE' }).click();
    await page.waitForTimeout(350);
    // Changing a list keeps the scroll position of the screen you are on
    await page.evaluate(() => { document.querySelector('.gt-dialog.view-panel').scrollTop = 150; });
    const before = await page.evaluate(() => document.querySelector('.gt-dialog.view-panel').scrollTop);
    // DOM clicks, so the test itself does not scroll the panel
    await page.locator('.picker-toggle').first().evaluate((e) => e.click());
    await page.locator('.picker-list .sub-tab', { hasText: 'MUSCLE' }).evaluate((e) => e.click());
    await page.waitForTimeout(350);
    const after = await page.evaluate(() => document.querySelector('.gt-dialog.view-panel').scrollTop);
    assert(after === before, 'scroll should stay put when changing a list (' + before + ' -> ' + after + ')');
    await page.reload();
    await page.waitForTimeout(500);
    assert(/DECK/.test(await page.locator('.taskbar-tab.active').innerText()), 'refresh should stay on the Deck screen');
    assert(/MUSCLE/.test(await page.locator('.picker-value').first().innerText()), 'refresh should keep the chosen category');
    assert((await page.locator('.slot-card.selected .slot-num').innerText()) === '3', 'refresh should keep the selected slot');
    await page.context().close();
  },

  async 'no-flash-on-button-press'() {
    const page = await openGame(360, 700);
    const entrances = () => page.evaluate(() => document.getAnimations().filter((a) => /^(view-in|gt-drop|pop|gt-pop)$/.test(a.animationName || '')).length);
    assert((await entrances()) === 0, 'opening the app should not play entrance animations');
    await gotoTab(page, 'deck');
    await page.waitForTimeout(700);
    await page.reload();
    await page.waitForTimeout(100);
    assert((await entrances()) === 0, 'refreshing should not play entrance animations');
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && /^(view-in|gt-drop|pop|gt-pop)$/.test(a.animationName || '')).length);
    await page.locator('.picker-toggle').first().evaluate((e) => e.click());
    await page.waitForTimeout(40);
    assert((await running()) === 0, 'opening a list should not replay the screen entrance');
    await page.locator('.slot-card').nth(1).evaluate((e) => e.click());
    await page.waitForTimeout(40);
    assert((await running()) === 0, 'choosing a slot should not replay the screen entrance');
    await page.context().close();
  },

  async 'gear-tab-old-save'() {
    // Old saves kept cosmetic ids in unlockedGear. The Gear tab then said (7) and showed a blank panel.
    const page = await openGame(390, 800, { init: seedInit({ unlockedGear: ['kamishimo', 'halo_of_embers', 'blanket_cape'] }) });
    await gotoTab(page, 'deck');
    await page.locator('.picker-toggle').first().click();
    await page.locator('.picker-list .sub-tab', { hasText: 'GEAR' }).click();
    await page.waitForTimeout(350);
    await page.waitForTimeout(200);
    const tab = await page.locator('.picker-list .sub-tab', { hasText: 'GEAR' }).innerText();
    assert(/\(0\)/.test(tab), `gear tab should count only real gear, got "${tab}"`);
    assert(/No Gear Owned/.test(await page.locator('main').innerText()), 'gear tab should explain it is empty, not stay blank');
    await page.context().close();
  },

  async 'phone-hero-strip'() {
    // The hero's card tags are hidden on phones. A later display rule once brought them back as 1-letter-wide columns.
    const page = await openGame(390, 780);
    const visible = await page.evaluate(() => [...document.querySelectorAll('.loadout-items .mini-card-tag')].filter((e) => e.offsetParent !== null).length);
    assert(visible === 0, `${visible} hero card tags should be hidden on a phone`);
    await page.context().close();
  },

  async 'save-code-roundtrip'() {
    const a = await openGame(1280, 800, { init: seedInit({ xp: 4321, wins: 9 }) });
    await a.locator('#btn-save-code').click();
    await a.locator('#code-make').click();
    const code = await a.locator('#code-box').inputValue();
    assert(code.length > 40, 'no code made');
    assert(/XP/.test(await a.locator('.modal-card').innerText()), 'dialog should describe this device');
    await a.context().close();

    const b = await openGame(1280, 800);
    assert(!/4,321 XP/.test(await b.locator('.hud-stats').innerText()), 'fresh device should not have the progress yet');
    await b.locator('#btn-save-code').click();
    await b.locator('#code-box').fill('not a code');
    await b.locator('#code-restore').click();
    assert(/does not look right/.test(await b.locator('#code-note').innerText()), 'bad code should be rejected');
    b.on('dialog', (d) => d.accept());
    await b.locator('#code-box').fill(code);
    await Promise.all([b.waitForEvent('load'), b.locator('#code-restore').click()]);
    await b.waitForSelector('.hud-stats');
    assert(/4,321 XP/.test(await b.locator('.hud-stats').innerText()), 'restored progress missing');
    assert(b.errors.length === 0, b.errors.join(' | '));
    await b.context().close();
  },

  async 'cycle-intro-once'() {
    const page = await openGame(390, 780, { init: seedInit({}) });
    await startBattle(page, { keepIntro: true });
    assert((await page.locator('#btn-cycle-ok').count()) === 1, 'first fight should show the element cycle tip');
    const nodes = await page.locator('.cycle-intro .cw-node').count();
    assert(nodes === 4, `wheel should show 4 elements, saw ${nodes}`);
    await page.keyboard.press('1');
    await page.waitForTimeout(200);
    assert(/TURN 1\b/.test(await page.locator('.stage-pill-turn').innerText()), 'keys must not play behind the tip');
    await page.locator('#btn-cycle-ok').click();
    await page.waitForTimeout(200);
    assert((await page.locator('#btn-cycle-ok').count()) === 0, 'tip should close');
    const seen = await page.evaluate(() => localStorage.getItem('gt_crimefighting_cycle_seen_v1'));
    assert(seen === '1', 'tip should be remembered');
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'fight-intro-banner'() {
    // Starting a fight plays a short VS banner. It never blocks taps, goes away by itself, and reduced motion skips it.
    const page = await openGame(390, 780, { init: seedInit({}) });
    await page.locator('[data-fight]').first().evaluate((e) => e.click());
    await page.waitForSelector('canvas');
    await page.waitForTimeout(250);
    assert((await page.locator('.vs-banner').count()) === 1, 'fight intro banner should show when a fight starts');
    const text = await page.locator('.vs-banner').innerText();
    assert(/HERO/.test(text) && /VS/.test(text), `banner should name both sides, got "${text}"`);
    const blocks = await page.evaluate(() => getComputedStyle(document.querySelector('.vs-banner')).pointerEvents);
    assert(blocks === 'none', 'banner must not catch taps');
    await page.waitForTimeout(1500);
    assert((await page.locator('.vs-banner').count()) === 0, 'banner should remove itself');
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();

    const calm = await openGame(390, 780, { init: seedInit({}), reducedMotion: true });
    await calm.locator('[data-fight]').first().evaluate((e) => e.click());
    await calm.waitForSelector('canvas');
    await calm.waitForTimeout(250);
    assert((await calm.locator('.vs-banner').count()) === 0, 'reduced motion should skip the fight banner');
    await calm.context().close();
  },

  async 'fonts-are-bundled'() {
    // The comic fonts ship inside the game, so they load with no network and never call Google Fonts.
    const page = await openGame(390, 780, { init: seedInit({}) });
    const calls = [];
    page.on('request', (r) => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) calls.push(r.url()); });
    await page.reload();
    await page.waitForTimeout(500);
    const loaded = await page.evaluate(async () => {
      const out = {};
      for (const fam of ['Bangers', 'Lilita One', 'Rubik', 'Space Grotesk', 'Nunito']) {
        out[fam] = (await document.fonts.load(`700 20px "${fam}"`)).length;
      }
      return out;
    });
    for (const [fam, n] of Object.entries(loaded)) assert(n > 0, `${fam} should be a bundled font face`);
    assert(calls.length === 0, `no Google Fonts requests expected, saw ${calls.join(', ')}`);
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'screens-slide-toward-the-tab'() {
    const page = await openGame(390, 780, { init: seedInit({}) });
    const dir = () => page.evaluate(() => getComputedStyle(document.querySelector('#app')).getPropertyValue('--view-dir').trim());
    await gotoTab(page, 'shop');
    assert((await dir()) === '1', `moving to a later tab should slide in from the right, got "${await dir()}"`);
    await gotoTab(page, 'deck');
    assert((await dir()) === '-1', `moving to an earlier tab should slide in from the left, got "${await dir()}"`);
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'hero-look'() {
    const plain = await openGame(1280, 800, { init: seedInit({}) });
    await startBattle(plain);
    const dressed = await openGame(1280, 800, { init: seedInit({ ...LOOK_SEED, equipped: LOOK_EQUIPPED }) });
    await startBattle(dressed);
    const a = await heroPixels(plain);
    const b = await heroPixels(dressed);
    assert(a.length === b.length, 'hero boxes differ in size');
    let diff = 0;
    for (let k = 0; k < a.length; k += 4) {
      if (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 72) diff++;
    }
    assert(diff > 400, `equipped hero barely differs from default (${diff} px)`);
    assert(dressed.errors.length === 0, dressed.errors.join(' | '));
    await plain.context().close();
    await dressed.context().close();
  },

  async 'hero-look-unknown-id'() {
    const page = await openGame(1280, 800, {
      init: seedInit({ equipped: { hair: 'nope', mask: 5, suit: 'blade_fragment' }, backpack: { blade_fragment: 1 } }),
    });
    await startBattle(page);
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'backpack-empty'() {
    const page = await openGame();
    await gotoTab(page, 'backpack');
    const text = await page.evaluate(() => document.querySelector('main')?.innerText || '');
    assert(/0\/63 COLLECTED/i.test(text), 'missing 0/63 progress');
    assert(/backpack is empty/i.test(text), 'missing empty state');
    assert((await page.locator('.item-locked').count()) === 63, 'expected 63 locked cards');
    await page.context().close();
  },

  async 'backpack-filters'() {
    const seed = { backpack: { messy_bedhead: 1, striped_rookie_suit: 2, gold_superhero_suit: 1 } };
    const page = await openGame(1280, 800, { init: seedInit(seed) });
    await gotoTab(page, 'backpack');
    assert((await page.locator('.item-card').count()) === 63, 'all filter should show 63 cards');
    await page.locator('[data-bp-kind="suit"]').click();
    assert((await page.locator('.item-card').count()) === 11, 'suit filter should show 11 cards');
    await page.locator('[data-bp-rarity="rare"]').click();
    assert((await page.locator('.item-card').count()) === 3, 'suit+rare should show 3 cards');
    assert((await page.locator('.item-card:not(.item-locked)').count()) === 1, 'one owned rare suit expected');
    await page.locator('[data-bp-kind="all"]').click();
    await page.locator('[data-bp-rarity="all"]').click();
    assert((await page.locator('.item-card').count()) === 63, 'resetting filters should restore 63 cards');
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'backpack-equip-persists'() {
    // Served over http: headless Chromium sometimes drops file:// localStorage on reload, which made this check flaky.
    const { server, base } = await serveRepo();
    const page = await openGame(1280, 800, { init: seedInit({ backpack: { messy_bedhead: 1 } }), url: base });
    await gotoTab(page, 'backpack');
    await page.locator('[data-equip="messy_bedhead"]').click();
    assert((await page.locator('[data-unequip="hair"]').count()) === 1, 'card should now offer UNEQUIP');
    const stored = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).equipped.hair, PROGRESS_KEY);
    assert((await stored()) === 'messy_bedhead', 'equip not saved');
    await page.reload();
    await page.waitForTimeout(400);
    await gotoTab(page, 'backpack');
    const after = await page.evaluate((k) => ({ wn: window.name, flag: localStorage.getItem('__seededProgress'), keys: Object.keys(localStorage), raw: (localStorage.getItem(k) || '').slice(0, 80), eq: JSON.parse(localStorage.getItem(k) || '{}').equipped, view: document.querySelector('.taskbar-tab.active')?.textContent, n: document.querySelectorAll('[data-equip],[data-unequip]').length }), PROGRESS_KEY);
    assert((await page.locator('[data-unequip="hair"]').count()) === 1, 'equip lost after reload ' + JSON.stringify(after));
    await page.locator('[data-unequip="hair"]').click();
    assert((await stored()) === null, 'unequip not saved');
    await page.context().close();
    server.close();
  },

  async 'backpack-locked'() {
    const page = await openGame(1280, 800, { init: seedInit({ backpack: { messy_bedhead: 1 } }) });
    await gotoTab(page, 'backpack');
    const locked = page.locator('.item-locked').first();
    assert(/\?\?\?/.test(await locked.innerText()), 'locked card should show ???');
    assert((await locked.locator('button').count()) === 0, 'locked card should have no button');
    assert((await page.locator('[data-equip]').count()) === 1, 'only the owned item can be equipped');
    await page.context().close();
  },

  async 'backpack-achievement-notice'() {
    const owned = { messy_bedhead: 1, plain_domino_mask: 1, striped_rookie_suit: 1, bedsheet_cape: 1, blade_fragment: 1, rookie_star: 1 };
    const eq = { hair: 'messy_bedhead', mask: 'plain_domino_mask', suit: 'striped_rookie_suit', cape: 'bedsheet_cape', weapon: 'blade_fragment' };
    const page = await openGame(1280, 800, { init: seedInit({ backpack: owned, equipped: eq }) });
    await gotoTab(page, 'backpack');
    await page.locator('[data-equip="rookie_star"]').click();
    const text = await page.evaluate(() => document.querySelector('main')?.innerText || '');
    assert(/Dressed To Kill/i.test(text), 'achievement notice missing');
    assert(/First Find/i.test(text), 'First Find should unlock too');
    await page.context().close();
  },

  async 'backpack-long-name-390'() {
    const page = await openGame(390, 844, { init: seedInit({ backpack: { mantle_of_a_thousand_rescues: 1, suit_of_the_last_sunrise: 3 } }) });
    await gotoTab(page, 'backpack');
    const r = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.item-card')];
      const bad = cards.filter((c) => c.scrollWidth > c.clientWidth + 1).length;
      const cols = new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left))).size;
      return { bad, cols, page: document.documentElement.scrollWidth, inner: window.innerWidth };
    });
    assert(r.bad === 0, `${r.bad} cards overflow horizontally`);
    assert(r.cols === 1, `expected one column, got ${r.cols}`);
    assert(r.page <= r.inner, `page scrolls horizontally (${r.page} > ${r.inner})`);
    await page.context().close();
  },

  async 'codex-collection'() {
    const fresh = await openGame();
    await gotoTab(fresh, 'codex');
    await fresh.locator('[data-codex-tab="trophies"]').click();
    await fresh.waitForTimeout(200);
    const t0 = await fresh.evaluate(() => document.querySelector('main')?.innerText || '');
    assert(/Achievements \(0\/7\)/.test(t0), 'missing Achievements 0/7');
    assert(/Collection \(0\/15\)/.test(t0), 'missing Collection 0/15');
    assert(!/Collected Cosmetics/i.test(t0), 'old cosmetics box still present');
    await fresh.context().close();
    const seeded = await openGame(1280, 800, { init: seedInit({ achievements: ['first_find'] }) });
    await gotoTab(seeded, 'codex');
    await seeded.locator('[data-codex-tab="trophies"]').click();
    await seeded.waitForTimeout(200);
    const t1 = await seeded.evaluate(() => document.querySelector('main')?.innerText || '');
    assert(/Achievements \(0\/7\)/.test(t1) && /Collection \(1\/15\)/.test(t1), 'seeded counts wrong: ' + t1.slice(0, 200));
    await seeded.context().close();
  },

  async 'taskbar-fits-390'() {
    for (const w of [390, 360]) {
      const page = await openGame(w, 844);
      const r = await page.evaluate(() => {
        const d = document.querySelector('.taskbar-dock');
        return { sw: d.scrollWidth, cw: d.clientWidth, n: document.querySelectorAll('.taskbar-tab').length };
      });
      assert(r.n === 5, `expected 5 tabs, got ${r.n}`);
      assert(r.sw <= r.cw + 1, `taskbar dock overflows at ${w}px (${r.sw} > ${r.cw}), a tab is hidden`);
      await page.context().close();
    }
  },

  async 'touch-scroll-no-popup'() {
    const page = await openGame(390, 780);
    await gotoTab(page, 'deck');
    const fire = (type, pointerType, x, y) =>
      page.evaluate(([type, pointerType, x, y]) => {
        const card = document.querySelector('.armory-card');
        const target = type === 'pointerdown' ? card : window;
        target.dispatchEvent(new PointerEvent(type, { pointerType, button: 0, clientX: x, clientY: y, bubbles: true, isPrimary: true }));
      }, [type, pointerType, x, y]);
    const state = () =>
      page.evaluate(() => ({
        ready: document.querySelectorAll('.drop-ready').length,
        ghost: document.querySelector('#drag-ghost')?.textContent || '',
      }));
    // A touch that starts on a card and scrolls must not show the drag ghost or drop highlights.
    await fire('pointerdown', 'touch', 100, 500);
    await fire('pointermove', 'touch', 100, 460);
    await fire('pointermove', 'touch', 100, 400);
    let s = await state();
    assert(s.ready === 0 && s.ghost === '', `touch scroll started a drag (ready=${s.ready}, ghost="${s.ghost}")`);
    await fire('pointercancel', 'touch', 100, 400);
    // Mouse drag still works, and a cancel cleans everything up.
    await fire('pointerdown', 'mouse', 100, 500);
    await fire('pointermove', 'mouse', 140, 520);
    s = await state();
    assert(s.ready > 0 && s.ghost !== '', 'mouse drag no longer starts');
    await fire('pointercancel', 'mouse', 140, 520);
    s = await state();
    assert(s.ready === 0, 'pointercancel left drop highlights on screen');
    await page.context().close();
  },

  async 'mobile-chrome-390'() {
    const page = await openGame(390, 780);
    const r = await page.evaluate(() => {
      const box = (q) => document.querySelector(q).getBoundingClientRect();
      const tabs = [...document.querySelectorAll('.taskbar-tab')].map((t) => t.getBoundingClientRect());
      const header = box('.gt-header');
      const nav = box('.gt-taskbar');
      return {
        headerH: header.height,
        headerRight: Math.max(...[...document.querySelectorAll('.gt-header *')].map((e) => e.getBoundingClientRect().right)),
        navLeft: nav.left,
        navRight: nav.right,
        navH: nav.height,
        tabH: Math.min(...tabs.map((t) => t.height)),
        tabW: Math.min(...tabs.map((t) => t.width)),
        clipped: [...document.querySelectorAll('.taskbar-tab')].filter((t) => t.scrollWidth > t.clientWidth + 1).length,
        content: document.querySelector('main')?.getBoundingClientRect().height,
      };
    });
    assert(r.headerH <= 64, `header too tall (${r.headerH})`);
    assert(r.headerRight <= 390, `header overflows the screen (${r.headerRight})`);
    assert(r.navLeft <= 0.5 && r.navRight >= 389.5, `bottom nav does not span the screen (${r.navLeft}..${r.navRight})`);
    assert(r.tabH >= 56 && r.tabW >= 70, `tabs too small (${r.tabW}x${r.tabH})`);
    assert(r.clipped === 0, `${r.clipped} nav labels are clipped`);
    assert(r.navH <= 76, `bottom nav too tall (${r.navH})`);
    assert(r.content >= 560, `content area too short (${r.content}px)`);
    await page.context().close();
  },

  async 'mobile-targets-390'() {
    const page = await openGame(390, 780);
    for (const tab of ['world', 'deck', 'shop', 'backpack', 'codex']) {
      await gotoTab(page, tab);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('button')]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.height < 40 && b.getClientRects().length;
          })
          .map((b) => `${b.className}:${Math.round(b.getBoundingClientRect().height)}`),
      );
      assert(small.length === 0, `${tab}: buttons under 40px: ${small.join(', ')}`);
    }
    await page.context().close();
  },

  async 'battle-input'() {
    const page = await openGame();
    await startBattle(page);
    const turn = () => page.evaluate(() => Number((document.querySelector('.battle-topbar')?.innerText.match(/TURN\s+(\d+)/) || [])[1] || 0));
    const waitFor = async (fn, ms, what) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await fn()) return;
        await page.waitForTimeout(60);
      }
      throw new Error(`timed out waiting for ${what}`);
    };
    assert((await page.locator('.deck-card').count()) === 5, 'expected 5 hand cards');
    const t0 = await turn();
    assert(t0 >= 1, 'no turn counter in battle top bar');

    // Keyboard: key 1 plays slot 1 and the turn advances.
    await page.keyboard.press('1');
    await waitFor(async () => (await turn()) > t0, 4000, 'turn to advance after pressing 1');

    // Drag and drop: drag a playable card onto the arena.
    await waitFor(() => page.locator('.deck-card:not([disabled])').count().then((n) => n > 0), 4000, 'a playable card');
    const t1 = await turn();
    const card = page.locator('.deck-card:not([disabled])').first();
    const from = await card.boundingBox();
    const to = await page.locator('#stage-wrap').boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2, from.y - 40, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
    await page.mouse.up();
    await waitFor(async () => (await turn()) > t1, 4000, 'turn to advance after dragging a card');
    assert(page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  },

  async 'hand-fits-390'() {
    // On phones all five cards are visible at once: no horizontal or page scrolling, big tap targets.
    for (const [w, h] of [[390, 844], [360, 740]]) {
      const page = await openGame(w, h);
      const worldTouch = await page.evaluate(() => getComputedStyle(document.querySelector('.crime-card')).touchAction);
      assert(/pan-y/.test(worldTouch), `.crime-card touch-action is "${worldTouch}", expected pan-y`);
      await startBattle(page);
      const info = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.deck-card')].map((c) => c.getBoundingClientRect());
        const row = document.querySelector('.deck-card').parentElement;
        const stage = document.querySelector('#stage-wrap').getBoundingClientRect();
        return {
          n: cards.length,
          inside: cards.every((r) => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight),
          minH: Math.min(...cards.map((r) => r.height)),
          minW: Math.min(...cards.map((r) => r.width)),
          rowScrolls: row.scrollWidth > row.clientWidth + 1,
          pageScrolls: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
          stageH: stage.height,
          buttons: [...document.querySelectorAll('.battle-topbar .btn')].map((b) => b.getBoundingClientRect().height),
        };
      });
      assert(info.n === 5, `expected 5 cards, got ${info.n}`);
      assert(info.inside, `${w}px: a card is cut off by the screen`);
      assert(!info.rowScrolls, `${w}px: hand still scrolls sideways`);
      assert(!info.pageScrolls, `${w}px: battle page scrolls`);
      assert(info.minH >= 88 && info.minW >= 54, `${w}px: cards too small (${info.minW}x${info.minH})`);
      assert(info.stageH >= 300, `${w}px: stage too short (${info.stageH})`);
      assert(info.buttons.every((x) => x >= 44), `${w}px: topbar buttons under 44px (${info.buttons})`);
      await page.context().close();
    }
  },

  async 'hand-tap-plays-390'() {
    const page = await openGame(390, 844);
    await startBattle(page);
    const before = await page.evaluate(() => document.querySelector('.latest-strip').innerText);
    await page.locator('.deck-card:not(.disabled)').first().click();
    await page.waitForTimeout(700);
    const after = await page.evaluate(() => document.querySelector('.latest-strip')?.innerText || '');
    assert(after !== before, 'tapping a card did not play a turn');
    await page.context().close();
  },

  async 'tokens-present'() {
    const page = await openGame();
    const v = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-paper').trim());
    assert(v === '#f4ecd8', `--color-paper is "${v}"`);
    await page.context().close();
  },

  async 'reduced-motion'() {
    const page = await openGame(1280, 800, { reducedMotion: true });
    await page.waitForTimeout(600);
    const n = await page.evaluate(() => document.getAnimations().length);
    assert(n === 0, `${n} animations running under reduced motion`);
    await page.context().close();
  },

  async 'empty-world'() {
    const page = await openGame(1280, 800, {
      // The game auto-spawns a wave when crimes are empty and waves remain, so zero those too.
      init: {
        fn: ([crimesKey, progressKey]) => {
          if (localStorage.getItem('__seeded')) return;
          localStorage.setItem(crimesKey, '[]');
          localStorage.setItem(progressKey, JSON.stringify({ crimeWaves: 0, henchmen: 0 }));
          localStorage.setItem('__seeded', '1');
        },
        arg: [WORLD_KEY, PROGRESS_KEY],
      },
    });
    const state = await page.evaluate(() => ({
      cards: document.querySelectorAll('.crime-card').length,
      text: document.querySelector('main')?.innerText || '',
    }));
    assert(state.cards === 0, `expected 0 crime cards, got ${state.cards}`);
    assert(/Crime Wave/i.test(state.text), 'empty state does not mention Crime Wave');
    await page.context().close();
  },
};

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

module.exports = { checks, openGame, gotoTab, startBattle, assert };

if (require.main === module) {
  (async () => {
    const argv = process.argv.slice(2);
    const only = [];
    for (let i = 0; i < argv.length; i++) if (argv[i] === '--only') only.push(argv[++i]);
    browser = await chromium.launch();
    let failed = 0;
    for (const [name, fn] of Object.entries(checks)) {
      if (only.length && !only.includes(name)) continue;
      try {
        await fn();
        console.log('PASS', name);
      } catch (e) {
        failed++;
        console.log('FAIL', name + ':', e.message);
      }
    }
    await browser.close();
    process.exit(failed ? 1 : 0);
  })();
}
