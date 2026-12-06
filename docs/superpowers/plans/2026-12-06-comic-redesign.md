# GT Crimefighting Comic-Book Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-skin every screen of gtcard and redraw the battle canvas in a comic-book hero style without touching game logic.

**Architecture:** One token file drives a new CSS layer. `main.ts` render functions change markup and class names only. Canvas art changes inside `canvasRenderer.ts` and `vectorEmblems.ts`. A Playwright smoke script is the test harness; each task adds the assertion it must satisfy first.

**Tech Stack:** TypeScript, hand-written CSS, HTML5 canvas, Bun for bundling (`npm run build`), Playwright (dev-only, run from `tools/`).

**Spec:** `docs/superpowers/specs/2026-12-06-comic-redesign-design.md`

## Global Constraints

- Game must open by double-click on `index.html` (file://) and work on GitHub Pages. Output files `game.js` and `game.css` are rebuilt with `npm run build` and committed in every task that changes `src/` or tokens.
- No React, no Tailwind, no new runtime dependencies. No changes to `src/game/*`, `src/engine/*`, `src/ui/dragDrop.ts` logic, or the save format.
- Ink color `#16120f`. Never `#000`. Page background paper `#f4ecd8`. One accent `#e8512a`; text placed on the accent fill is ink, never white.
- Border width 3px. Shadows are hard offsets with no blur: `4px 4px 0 #16120f`.
- Display font stack `'Bangers', Impact, 'Arial Narrow', sans-serif`; body font stack `'Outfit', system-ui, sans-serif`. No Inter. No purple, no neon, no outer glow, no gradient text.
- Animate only `transform` and `opacity`. Every animation is disabled under `prefers-reduced-motion: reduce`.
- Full-height layout uses `100dvh`.
- Below 768px every grid is one column with 16px side padding.
- No emoji or other pictographs in the UI. Element badges use inline SVG built from existing emblem code, not the `emoji` letter field.
- Commit trailer on every commit: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_016VHp8SdwUWpD8MJuNsruqA`.

## Review Focus

1. Phone width 390px: no horizontal scroll on World, Deck & Gear, Shop, Codex, or battle.
2. Long villain, card, or gear names wrap inside their panel and never overflow it.
3. Zero crimes in World and zero owned gear in Deck show a composed empty state, not a blank panel.
4. `prefers-reduced-motion: reduce` produces no running CSS animation or transition on panels and buttons.
5. Battle still plays: keys `1` to `5` play a card, and drag and drop still works after the hand tray markup change.

---

## File Structure

- `tools/smoke.cjs` (create): Playwright harness, all checks.
- `replica/design/tokens.css` (rewrite): color, type, border, shadow, spacing tokens.
- `src/style.css` (rewrite in sections, same selectors where markup is unchanged): base, header/taskbar, World, Deck, Shop/Codex, Battle, motion, responsive.
- `src/main.ts` (modify render functions only): markup and class changes.
- `src/render/vectorEmblems.ts`, `src/render/canvasRenderer.ts` (modify): battle art.
- `index.html` (modify): font links.
- `game.js`, `game.css` (rebuilt).

---

### Task 1: Smoke harness

**Files:**
- Create: `tools/smoke.cjs`

**Interfaces:**
- Produces: `node tools/smoke.cjs [--only <check-name>]` exits 0 when all selected checks pass, 1 otherwise, printing `PASS name` / `FAIL name: reason`. Helper `openGame(width, height)` returns a Playwright page loaded from `file://<repo>/index.html` with `pageerror` and console errors (excluding `ERR_TUNNEL_CONNECTION_FAILED` and failed font requests) collected in `page.errors`.
- Run with: `NODE_PATH=/opt/npm-tools/node_modules node tools/smoke.cjs` here; anywhere Playwright is installed otherwise.

- [ ] **Step 1: Write the checks.** Each is a named async function:
  - `boots`: page loads, `#app` has children, `page.errors` is empty.
  - `tabs-render`: clicking each `[data-nav]` of `world`, `deck`, `shop`, `codex` yields `main` with non-empty `innerText`.
  - `battle-plays`: click first `[data-fight]`, wait for `canvas`, press `1`, wait 900ms, `page.errors` empty.
  - `no-overflow-390`: at 390x844, for each tab and the battle, `document.documentElement.scrollWidth <= window.innerWidth`.
  - `no-pictographs`: `/\p{Extended_Pictographic}/u.test(document.body.innerText)` is false on every tab.
  - `tokens-present` (expected to fail until Task 2): `getComputedStyle(document.documentElement).getPropertyValue('--color-paper').trim() === '#f4ecd8'`.
  - `reduced-motion`: with `page.emulateMedia({ reducedMotion: 'reduce' })`, `document.getAnimations().length === 0` after 600ms on World.
  - `empty-world`: after setting `localStorage` world crimes to empty and reloading, World contains text matching `/Crime Wave/i` and no `.crime-card`.
- [ ] **Step 2: Run it.** Expected: all PASS except `tokens-present`; `no-pictographs` may FAIL if emoji exist today, which is also useful baseline.
- [ ] **Step 3: Commit** `tools/smoke.cjs` with message `test: add playwright smoke harness`.

### Task 2: Tokens and base layer

**Files:**
- Modify: `replica/design/tokens.css`, `src/style.css:1-60` (reset, html/body, `#app`, `.gt-dialog`, `.muted`), `index.html`

**Interfaces:**
- Produces CSS custom properties: `--color-paper`, `--color-ink`, `--color-accent`, `--color-on-accent`, `--color-surface` (white-ish panel `#fffaf0`), `--color-text`, `--color-text-muted`, `--el-fire`, `--el-ice`, `--el-muscle`, `--el-lightning`, `--el-cosmic` (keep existing element hex values), `--font-display`, `--font-body`, `--border-w`, `--shadow-hard`, `--space-1..6` (4,8,12,16,24,32 px), `--radius` (6px).
- Produces classes later tasks reuse: `.panel` (3px ink border, paper-white fill, hard shadow), `.halftone` (fixed halftone dot layer, `pointer-events: none`), `.stamp` (small skewed ink label), `.btn`, `.btn-primary` (accent fill, ink text, press-down on `:active`), `:focus-visible` ring 3px accent with 2px ink offset.

- [ ] **Step 1: Make `tokens-present` the failing test** (already written in Task 1); run `--only tokens-present`, expect FAIL.
- [ ] **Step 2: Rewrite `tokens.css`** with the values from Global Constraints. Replace the Google Fonts link in `index.html` with Bangers and Outfit (weights 400,500,600,700 for Outfit), keeping the preconnect lines.
- [ ] **Step 3: Rewrite the base section of `style.css`**: body background `var(--color-paper)`, add the `.halftone` layer as `body::before` using a radial-gradient dot pattern at 8% ink opacity, define `.panel` and map `.gt-dialog` to it, define `.btn` family and focus ring. Keep scrollbar hiding as is.
- [ ] **Step 4: Build and run.** `npm run build` then smoke. Expected: `tokens-present` PASS, all others still PASS (screens look transitional, that is fine).
- [ ] **Step 5: Commit** `src/style.css replica/design/tokens.css index.html game.js game.css`: `feat: comic token system and base layer`.

### Task 3: Header and taskbar

**Files:**
- Modify: `src/main.ts:132-180` (`renderHeader`, `renderTaskbar`), `src/style.css` header, `.stat-pill`, `.fps-badge`, `.gt-taskbar`, `.taskbar-*` sections

**Interfaces:**
- Consumes: Task 2 tokens and `.panel`, `.stamp`, `.btn`.
- Produces: header markup keeps `#fps-badge`, `#btn-sfx`, and `[data-nav]` attributes unchanged (other code binds to them).

- [ ] **Step 1: Add check `header-chrome`** to the harness: `#fps-badge`, `#btn-sfx`, and four `[data-nav]` tabs exist; the `.taskbar-indicator` element's `getBoundingClientRect().width > 0`. Run, expect PASS on current code (guards against breaking bindings).
- [ ] **Step 2: Restyle.** Title uses `--font-display` on a skewed `.stamp` background; stat pills become price-tag bursts (3px ink border, accent fill for gems only); taskbar is a bottom caption bar with a top 3px ink border and the active tab on accent.
- [ ] **Step 3: Build, run `--only header-chrome --only boots`.** Expected PASS.
- [ ] **Step 4: Commit** `feat: comic header and taskbar`.

### Task 4: World view

**Files:**
- Modify: `src/main.ts:181-260` (`renderWorldView`), `src/style.css` loadout, `.crime-*`, `.tier-pill`, `.mini-card-tag`

**Interfaces:**
- Consumes: Task 2 classes.
- Produces: `.crime-card` becomes the wanted-poster panel (keeps `data-fight` button and tier text inside `.tier-pill`); empty state keeps the existing `codex-box` copy, restyled as one blank comic panel.

- [ ] **Step 1: Make `empty-world` and a new `long-names-fit` check** (set `localStorage` so one crime uses the longest villain name from `VILLAIN_CATALOG`; assert every `.crime-card` has `scrollWidth <= clientWidth`) the failing tests if they fail now; otherwise note PASS baseline.
- [ ] **Step 2: Implement.** Grid `grid-template-columns: 1.3fr 1fr 1fr` at `min-width: 769px`, with `.crime-card:nth-child(odd)` rotated `-0.6deg` and even `0.6deg`; `overflow-wrap: anywhere` on titles; tier shown as `.stamp` in the top-right corner. Loadout strip loses its box and becomes a single ruled line.
- [ ] **Step 3: Build, run `--only empty-world --only long-names-fit --only no-overflow-390`.** Expected PASS.
- [ ] **Step 4: Commit** `feat: wanted-poster World view`.

### Task 5: Deck and Gear view

**Files:**
- Modify: `src/main.ts:261-393` (`renderDeckView`), `src/style.css` `.deck-*`, `.slot-*`, `.armory-*`, `.el-dot`, `.rarity-pill`, `.gear-row`, `.sub-tab*`
- Modify: `src/render/vectorEmblems.ts` to add `export function elementGlyphSvg(element: CardElement, size: number): string` returning inline SVG markup for the element badge.

**Interfaces:**
- Consumes: `CardElement` from `src/game/elements.ts`.
- Produces: `elementGlyphSvg` used by `main.ts` in place of `meta.emoji` inside `.el-dot` (replaces main.ts line 365 usage).

- [ ] **Step 1: Add check `deck-structure`**: five `.slot-card`, at least 20 `.armory-card` in the first sub-tab set, `.el-dot` contains an `svg` child and no letter-only text. Run, expect FAIL (letters today).
- [ ] **Step 2: Implement** `elementGlyphSvg` (flame, snowflake, fist, bolt, star shapes as simple paths in the element color with an ink outline), swap it into the markup, restyle slots as shelf cards with a 3px ink selected outline, armory as binder cards with rarity as a 4px foil-style left edge, locked cards desaturated with the unlock hint kept. Gear rows use `border-bottom: var(--border-w) solid` dividers, not boxes.
- [ ] **Step 3: Add the empty state** when no gear is owned: reuse the existing Shop pointer copy inside one blank panel (already present as `codex-box`; restyle only).
- [ ] **Step 4: Build, run `--only deck-structure --only tabs-render --only no-overflow-390`.** Expected PASS.
- [ ] **Step 5: Commit** `feat: card-binder Deck and Gear view`.

### Task 6: Shop and Codex views

**Files:**
- Modify: `src/main.ts:394-573` (`renderShopView`, `renderCodexView`), `src/style.css` `.shop-*`, `.codex-*`, `.ach-*`

- [ ] **Step 1: Add check `shop-codex-lists`**: Shop has at least one `.shop-item` with a visible price; Codex has the three sub-tabs; no `.shop-item` or `.ach-card` contains a nested `.panel` (no cards inside cards).
- [ ] **Step 2: Implement** ruled lists: rows separated by 3px ink lines, price as a `.stamp`, trophy earned state as accent stamp, unearned as outlined grey. Empty trophies state: one composed panel saying no trophies earned yet and how to get one, using existing copy where present.
- [ ] **Step 3: Build, run `--only shop-codex-lists --only no-overflow-390 --only no-pictographs`.** Expected PASS.
- [ ] **Step 4: Commit** `feat: comic Shop and Codex`.

### Task 7: Battle canvas art

**Files:**
- Modify: `src/render/vectorEmblems.ts:120-340` (`drawHeroLogoCharacter`, `drawVillainLogoCharacter`, `drawCleanArenaBackdrop`), `src/render/canvasRenderer.ts:22-104,139-343` (`drawUniqueHealthBar`, `renderBattleCanvas`)

**Interfaces:**
- Keeps every existing exported signature unchanged (`drawHeroLogoCharacter(ctx, x, y)`, `drawVillainLogoCharacter(...)`, `drawCleanArenaBackdrop(ctx, W, H)`, `renderBattleCanvas(...)`, `VIRTUAL_W = 1100`, `VIRTUAL_H = 340`).
- Produces: new local helper `drawBurstWord(ctx: CanvasRenderingContext2D, x: number, y: number, word: 'POW' | 'BAM' | 'ZAP', t: number): void` in `canvasRenderer.ts`, drawn when the battle state reports a recent hit; `t` is 0 to 1 progress and scales and fades the burst.

- [ ] **Step 1: Add check `canvas-not-blank`**: after starting a battle, sample the canvas with `getImageData` at 25 evenly spaced points; at least 6 distinct RGB values; and the pixel at the sky center has a luminance above 0.6 (paper-light sky, not the old dark teal). Run, expect FAIL on the old dark backdrop.
- [ ] **Step 2: Implement the backdrop**: paper-light sky, halftone dots by drawing a grid of arcs once to an offscreen canvas cached at module scope, radial speed lines from center at 6% ink opacity, ink-outlined city silhouette. Outline hero and villain with 3px ink strokes. The villain hidden-intent bubble (drawn in `renderBattleCanvas`) gets a speech-bubble tail; its text and reveal logic stay untouched. Health bars: keep skew geometry, thicken outline to 3px, fill with element-neutral red (villain) and green (hero) from tokens read as constants in the file.
- [ ] **Step 3: Implement `drawBurstWord`** with the display font, ink outline, accent fill, rotated -8 degrees, fading out over 400ms. Trigger it from the existing last-turn damage data already present in `BattleState` (read how `renderBattleCanvas` currently shows damage numbers and hook there; no state changes).
- [ ] **Step 4: Build, run `--only canvas-not-blank --only battle-plays`.** Expected PASS.
- [ ] **Step 5: Commit** `feat: comic battle art`.

### Task 8: Battle HUD and hand tray

**Files:**
- Modify: `src/main.ts:574-650` (`renderBattleView`), `src/style.css` `.battle-*`, `.stage-*`, `.deck-card`, `.card-*`, `.latest-strip`, `.log-box`, `.arena-drop-banner`, `.drag-ghost*`

**Interfaces:**
- Keeps `data-` attributes and ids that `attachPointerDrag` and the key handler read; do not rename any `data-*`, `id`, or `.deck-card` class.

- [ ] **Step 1: Add check `battle-input`**: start a battle; assert five `.deck-card` exist; press `1`, wait 900ms, the turn counter text changes; simulate pointer drag of the first `.deck-card` onto `.stage-wrap` and assert a turn resolves. Run, expect PASS on current code (it guards the markup change).
- [ ] **Step 2: Restyle** hand as a fanned tray at `min-width: 769px` (cards rotated -4, -2, 0, 2, 4 degrees, hover lifts via `translateY` only), large `.card-key` numerals in the display font, element edge color from `--el-*`. Notice and latest-strip become caption boxes.
- [ ] **Step 3: Phone layout**: under 768px the tray becomes a horizontally scrolling row with `scroll-snap-type: x mandatory`.
- [ ] **Step 4: Build, run `--only battle-input --only no-overflow-390`.** Expected PASS.
- [ ] **Step 5: Commit** `feat: comic battle HUD and hand tray`.

### Task 9: Motion and responsive pass

**Files:**
- Modify: `src/style.css` (`@keyframes`, `.view-animate`, `.modal-*`, `@media (max-width: 860px)` block replaced by `@media (max-width: 768px)`)

- [ ] **Step 1: Run `--only reduced-motion --only no-overflow-390`.** Expected FAIL on `reduced-motion` if any animation still runs.
- [ ] **Step 2: Implement** the panel pop-in as `@keyframes pop` (translateY 8px and opacity 0 to rest) with `animation-delay: calc(var(--i, 0) * 40ms)`; set `--i` inline in the render functions via the item index. Add `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }`. Replace the 860px breakpoint with 768px and verify each grid collapses to one column.
- [ ] **Step 3: Build, run the full harness.** Expected: all PASS.
- [ ] **Step 4: Commit** `feat: motion and responsive pass`.

### Task 10: Final verification and ship

**Files:**
- Modify: none expected; fixes only.

- [ ] **Step 1: Run the Impeccable detector once** over `src/style.css src/main.ts src/render/canvasRenderer.ts src/render/vectorEmblems.ts index.html` with `sh <skill-dir>/impeccable/scripts/impeccable detect --json <files>`; fix every finding or record why it is a false positive in the commit message.
- [ ] **Step 2: Capture screenshots** at 1280x800 and 390x844 of World, Deck & Gear, Shop, Codex, and a battle mid-turn; open each and check for clipped text, unreadable contrast, and stray old teal styling.
- [ ] **Step 3: Run the full harness plus `npm run typecheck`.** Expected: all PASS; the only typecheck complaint allowed is the CSS side-effect import declaration noted earlier when Vite types are not installed.
- [ ] **Step 4: Rebuild and confirm `git status` shows only intended files.** Push to `main` and report the Pages URL check as untested from the sandbox.
