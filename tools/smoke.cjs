// Playwright smoke checks for the static game. Dev-only: not part of the shipped page.
// Run: node tools/smoke.cjs [--only <check-name> ...]
// Needs `playwright` resolvable (npm i -D playwright, or NODE_PATH pointing at an install).
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const URL = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const TABS = ['world', 'deck', 'shop', 'codex'];
const WORLD_KEY = 'gt_crimefighting_world_crimes_v1';
const PROGRESS_KEY = 'gt_crimefighting_progress_v1';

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
  await page.goto(URL);
  await page.waitForTimeout(500);
  return page;
}

async function gotoTab(page, tab) {
  await page.locator(`.taskbar-tab[data-nav="${tab}"]`).click();
  await page.waitForTimeout(250);
}

async function startBattle(page) {
  await page.locator('[data-fight]').first().click();
  await page.waitForSelector('canvas');
  await page.waitForTimeout(500);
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
