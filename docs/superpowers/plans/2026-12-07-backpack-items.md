# Backpack, Item Drops and Collection Achievements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Victories drop rarity-weighted items into a saved Backpack tab; items can be equipped to change the hero's battle art and feed 15 new collection achievements.

**Architecture:** A data-driven catalog (`items.ts`) plus small pure modules for drops and collection rules, all unit-tested with `bun test`. The save stores counts and equipped slots. UI is built from pure HTML-string builders (`src/ui/itemViews.ts`) wired into `main.ts`; the hero overlay is drawn by an optional argument to `drawHeroLogoCharacter`.

**Tech Stack:** TypeScript, hand-written CSS, HTML canvas, Bun (`bun build`, `bun test`), Playwright smoke harness (`tools/smoke.cjs`).

**Spec:** `docs/superpowers/specs/2026-12-07-backpack-items-design.md`

## Global Constraints

- Work on branch `item-drops`. Never merge or push to `main` without the user's yes.
- The game must open from `file://` and work on GitHub Pages. Every task that changes `src/` rebuilds with `npm run build` and commits `game.js` and `game.css`.
- No React, no Tailwind, no new runtime dependencies. No changes to battle rules (`state.ts` fight logic); only `grantVictoryRewards` changes.
- Save key stays `gt_crimefighting_progress_v1`. Old saves must keep loading.
- Item model, rarity weights, catalog counts, achievement ids and slot rules are exactly as in the spec sections 1 to 4. Rarity order: `common, uncommon, rare, epic, legendary`; pips 1 to 5. Kinds: `hair, mask, suit, cape, weapon, badge`.
- Use the repo's seeded RNG (`SeededRNG`); never `Math.random` in game logic.
- UI follows the comic design system already in the repo: tokens in `replica/design/tokens.css`, `.panel`, `.stamp`, `.btn`, 3px ink borders, hard offset shadows, no blur, no `#000`, no purple, animate only `transform` and `opacity`, `100dvh`, one column under 768px, no emoji or pictographs in the UI. Rarity is shown by name stamp plus pips plus color, never color alone.
- Commit trailer on every commit: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_016VHp8SdwUWpD8MJuNsruqA`.
- Test commands: logic `npm test` (runs `bun test src`); UI `NODE_PATH=/opt/npm-tools/node_modules node tools/smoke.cjs [--only name]`.

## Review Focus

1. Old save with legacy `cosmetics` (known and unknown names), a malformed `backpack` (non-object, negative, NaN, fractional, unknown ids) or an `equipped` slot pointing at an unowned, unknown or wrong-kind item loads cleanly: counts sanitized, bad equips nulled (Task 2).
2. A win when every item is already owned: counts increment, no crash, each collection achievement is listed once (Tasks 3, 4).
3. Equipping an item that is not owned, or an unknown id, is rejected and changes nothing (Task 3).
4. Backpack at 390px with the longest item name: wraps inside its card, no horizontal scroll (Task 7).
5. RNG boundaries: `next()` returning exactly 0 and 0.9999999 selects the first and last rarity bucket and never an undefined item (Task 2).

---

## File Structure

- `src/game/items.ts` (create): types, constants, 63-item catalog, lookups.
- `src/game/drops.ts` (create): rarity weights and rolling.
- `src/game/collection.ts` (create): add, equip, unequip, achievements.
- `src/game/items.test.ts`, `drops.test.ts`, `collection.test.ts`, `storage.test.ts`, `rewards.test.ts`, `itemViews.test.ts` (create): bun tests.
- `src/ui/html.ts` (create): shared `escapeHtml`. `src/ui/itemViews.ts` (create): pure HTML builders.
- Modify: `src/game/types.ts`, `storage.ts`, `state.ts`, `gear.ts`, `src/main.ts`, `src/style.css`, `src/render/vectorEmblems.ts`, `src/render/canvasRenderer.ts`, `tools/smoke.cjs`, `package.json`, `README.md`, rebuilt `game.js` and `game.css`.

---

### Task 1: Item catalog and test setup

**Files:**
- Create: `src/game/items.ts`, `src/game/items.test.ts`
- Modify: `package.json` (add script `"test": "bun test src"`)

**Interfaces:**
- Produces (all exported from `items.ts`):
  - `type ItemKind = 'hair'|'mask'|'suit'|'cape'|'weapon'|'badge'`; `type Rarity = 'common'|'uncommon'|'rare'|'epic'|'legendary'`
  - `interface ItemLook { shape: string; c1: string; c2: string }`
  - `interface ItemDef { id: string; name: string; kind: ItemKind; rarity: Rarity; look: ItemLook; description: string; source?: string }`
  - `ITEM_KINDS: readonly ItemKind[]` (order above), `RARITIES: readonly Rarity[]` (order above)
  - `KIND_LABEL: Record<ItemKind, string>` (`'HAIR'`, `'MASK'`, `'SUIT'`, `'CAPE'`, `'WEAPON'`, `'BADGE'`), `RARITY_LABEL: Record<Rarity, string>` (upper case names), `RARITY_PIPS: Record<Rarity, number>`
  - `LOOK_SHAPES: Record<ItemKind, readonly string[]>` with exactly: hair `spikes, mohawk, bob, long, ponytail, hood`; mask `domino, full, visor, skull, bandana, jackal`; suit `plain, stripe, chevron, checker, dots, bolt`; cape `short, long, tattered, pointed, scarf, wings`; weapon `blade, fists, shield, staff, hammer, disc`; badge `star, circle, bolt, shield, crest, diamond`
  - `LOOK_PALETTE: readonly string[]` exactly: `#16120f, #f4ecd8, #e8512a, #c9a227, #1098ad, #2f9e44, #d9d2c4, #b42318, #7a4a21, #2b6cb0`
  - `ITEM_CATALOG: readonly ItemDef[]`; `getItemById(id: string): ItemDef | undefined`; `itemIdByName(name: string): string | undefined`; `emptyEquipped(): Record<ItemKind, string | null>` (all null)

- [ ] **Step 1: Write failing tests** in `items.test.ts` (import from `./items`, `./villains`):
  - `catalog has 63 unique ids and unique names`.
  - `kind by rarity counts match the spec table`: expects exactly this table (common/uncommon/rare/epic/legendary): hair 4/4/2/1/0, mask 4/3/2/1/0, suit 4/2/3/1/1, cape 3/3/2/1/1, weapon 4/3/2/1/1, badge 5/3/1/1/0; totals 24/18/12/6/3; kind sizes 11/10/11/10/11/10.
  - `legendaries are one suit, one cape, one weapon`.
  - `legacy cosmetics keep name, kind and rarity`: for each of the 18 names in spec section 1 assert `getItemById(itemIdByName(name)!)` has the listed kind and rarity.
  - `every villain exclusive cosmetic resolves to an item`: loop `VILLAIN_CATALOG`, each `exclusiveCosmetics` name has an id.
  - `every general drop name resolves`: import `GENERAL_DROPS` from `./gear`, all resolve.
  - `looks use allowed shapes and palette colors`: `look.shape` in `LOOK_SHAPES[kind]`, `c1` and `c2` in `LOOK_PALETTE`.
  - `ids are snake_case and names have no emoji`.
- [ ] **Step 2: Run** `npm test` after adding the script. Expected: FAIL, cannot find `./items`.
- [ ] **Step 3: Implement** `items.ts` per the Interfaces block. The 45 new items get original superhero-themed names, a one-line `description`, and a `look` chosen so shapes vary within each kind. Items that are villain exclusives set `source` to the villain name. Build `ITEM_CATALOG` from a compact literal and derive id from name with a small helper only if every test above still holds.
- [ ] **Step 4: Run** `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** `src/game/items.ts src/game/items.test.ts package.json`: `feat: item catalog and bun test setup`.

### Task 2: Progress shape, migration and sanitizing

**Files:**
- Modify: `src/game/types.ts`, `src/game/storage.ts`
- Test: `src/game/storage.test.ts`

**Interfaces:**
- Consumes: `ITEM_CATALOG`, `getItemById`, `itemIdByName`, `emptyEquipped`, `ITEM_KINDS` from Task 1.
- Produces:
  - `PlayerProgress` gains `backpack: Record<string, number>` and `equipped: Record<ItemKind, string | null>`. `cosmetics` stays in the type for now (removed in Task 8).
  - `storage.ts` exports `sanitizeBackpack(raw: unknown): Record<string, number>` (keeps only known ids with integer counts of 1 or more, floors fractions, drops NaN, negatives, non-numbers), `sanitizeEquipped(raw: unknown, backpack: Record<string, number>): Record<ItemKind, string | null>` (a slot keeps its id only when the item exists, matches that slot's kind, and has a count of 1 or more), `migrateLegacyCosmetics(names: unknown, backpack: Record<string, number>): Record<string, number>` (adds count 1 for each known name not already owned; unknown names ignored; returns a new object).
  - `loadProgress()` applies all three. `defaults` has `backpack: {}` and `equipped: emptyEquipped()`.
  - `ItemDrop` type exported from `types.ts`: `{ id: string; isNew: boolean; count: number }`.

- [ ] **Step 1: Write failing tests** in `storage.test.ts`; stub `globalThis.localStorage` with a Map-backed object before each test. Names:
  - `loads empty backpack and equipped for a brand new player`.
  - `migrates legacy cosmetics into the backpack`: save with `cosmetics: ['Fire Punk Hair','Anubis Mask','Not A Real Item']` yields backpack with exactly the two known ids at count 1.
  - `migration never lowers an existing count`: existing count 3 stays 3.
  - `sanitizeBackpack drops bad entries`: input `{ a_real_id: 2.9, ghost: 4, [id2]: -1, [id3]: NaN, [id4]: '5' }` yields only the real id at 2.
  - `sanitizeBackpack tolerates non-objects`: `null`, `[]`, `'x'`, `7` all yield `{}`.
  - `sanitizeEquipped nulls unowned, unknown and wrong-kind items`.
  - `old save without the new fields still loads with every other field intact`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL on missing exports.
- [ ] **Step 3: Implement** the three functions and wire them into `loadProgress`. Read legacy names from the parsed JSON's `cosmetics` property.
- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit`. Expected: tests PASS; typecheck shows only the known Vite CSS-types error. (`defaults` objects elsewhere that build a `PlayerProgress` must include the new fields.)
- [ ] **Step 5: Commit**: `feat: backpack and equipped save fields with migration`.

### Task 3: Collection rules and achievements

**Files:**
- Create: `src/game/collection.ts`
- Modify: `src/game/gear.ts` (`ACHIEVEMENTS` becomes the 7 existing entries followed by `COLLECTION_ACHIEVEMENTS`; also export `BASE_ACHIEVEMENTS` for the 7 existing)
- Test: `src/game/collection.test.ts`

**Interfaces:**
- Consumes: Task 1 and Task 2 types; `AchievementDef` from `gear.ts` (type-only import in `collection.ts` to avoid a runtime cycle).
- Produces from `collection.ts`:
  - `COLLECTION_ACHIEVEMENTS: AchievementDef[]` with the 15 ids from spec section 4, each with a name and a one-line description.
  - `addItem(progress: PlayerProgress, itemId: string): ItemDrop` (unknown id: no change, returns `{ id, isNew: false, count: 0 }`).
  - `equipItem(progress: PlayerProgress, itemId: string): boolean` (false and no change unless the id exists and `backpack[id] >= 1`; replaces the slot of that kind).
  - `unequipItem(progress: PlayerProgress, kind: ItemKind): void`.
  - `uniqueOwned(progress: PlayerProgress): number`.
  - `unlockCollectionAchievements(progress: PlayerProgress): AchievementDef[]` (mutates `progress.achievements`, returns only newly unlocked defs, never duplicates).

- [ ] **Step 1: Write failing tests** in `collection.test.ts` using a helper `blankProgress()`:
  - `addItem stacks duplicates and flags first copy as new`.
  - `addItem ignores unknown ids`.
  - `equipItem rejects unowned and unknown ids` (state unchanged, returns false).
  - `equipItem replaces the slot and unequipItem clears it`.
  - `first_find unlocks at one item`; `packrat_10, packrat_25, packrat_50 unlock at 10, 25, 50 unique`.
  - `full_spectrum needs one of every rarity` (4 of 5 rarities does not unlock).
  - `legend_hunter unlocks on a legendary`.
  - `set_<kind> needs every item of that kind` for all six kinds (one missing item blocks it).
  - `hoarder needs 5 copies of one item` (4 does not).
  - `dressed_to_kill needs all six slots equipped`.
  - `completionist unlocks with all 63 and the call lists each achievement exactly once even when every item is owned and the function runs twice`.
  - `already unlocked achievements are not returned again`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement** `collection.ts` and extend `gear.ts`.
- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit`. Expected: PASS; known typecheck error only. `ACHIEVEMENTS.length` is 22.
- [ ] **Step 5: Commit**: `feat: collection rules and 15 collection achievements`.

### Task 4: Drops and victory rewards

**Files:**
- Create: `src/game/drops.ts`
- Modify: `src/game/state.ts` (`grantVictoryRewards` becomes exported), `src/game/types.ts` (`BattleResultSummary.itemDrops: ItemDrop[]`)
- Test: `src/game/drops.test.ts`, `src/game/rewards.test.ts`

**Interfaces:**
- Consumes: Task 1 catalog, Task 3 `addItem` and `unlockCollectionAchievements`.
- Produces from `drops.ts`:
  - `RARITY_WEIGHTS: Record<VillainTier, Record<Rarity, number>>` with the spec table values.
  - `rollRarity(rng: Pick<SeededRNG, 'next'>, tier: VillainTier): Rarity`.
  - `rollItem(rng: SeededRNG, tier: VillainTier): ItemDef` (rarity by weight, then `rng.pick` among that rarity's items).
  - `rollVictoryItems(rng: SeededRNG, tier: VillainTier, exclusiveNames?: readonly string[]): string[]`. Call order, fixed so tests are deterministic: guaranteed item first (when exclusives resolve to at least one id: `rng.next() < 0.65` then `rng.pick(ids)`, otherwise `rollItem`), then bonus (`rng.next() < 0.30` then `rollItem`). Returns 1 or 2 ids.

- [ ] **Step 1: Write failing tests.** `drops.test.ts`:
  - `weights sum to 100 per tier`.
  - `rollRarity maps rng 0 to common and 0.9999999 to legendary for every tier`; and a stub returning the exact cumulative boundary of each bucket lands in the next bucket (boundaries are lower-inclusive).
  - `rarity distribution matches weights`: 20000 rolls per tier with `new SeededRNG('dist-<tier>')`; each rarity share within 1.5 percentage points (legendary within 0.6 for VILLAIN).
  - `rollVictoryItems returns one item, plus a second about 30% of the time` (20000 rolls, bonus rate 28% to 32%).
  - `exclusive drops happen about 65% of the time when the villain has exclusives` (guaranteed item is one of them; 62% to 68% over 20000).
  - `no exclusives means the guaranteed item is a weighted roll`.
  - `unknown exclusive names are ignored`.
  `rewards.test.ts` (calls `grantVictoryRewards(state, progress, rng)` with a minimal `state` cast to `BattleState` carrying `villainId` of a real villain and `turn`):
  - `victory adds items to the backpack and lists them in itemDrops with isNew and count`.
  - `duplicate drops stack counts and report isNew false`.
  - `summary drops no longer lists cosmetic names` (the henchman and rare-card lines still appear when rolled).
  - `new collection achievements appear in newAchievements by name`.
  - `win with every item already owned does not crash and lists each collection achievement at most once`.
  - `xp, gems, wins and defeatedVillains still update`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement** `drops.ts`; in `grantVictoryRewards` replace the cosmetic block with `rollVictoryItems(rng, template.tier, template.exclusiveCosmetics)` then `addItem` per id, fill `itemDrops`, and merge `unlockCollectionAchievements` names into `newAchievements`. Remove the now-unused `GENERAL_DROPS` import in `state.ts`.
- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit`. Expected: PASS; known typecheck error only.
- [ ] **Step 5: Commit**: `feat: rarity-weighted item drops on victory`.

### Task 5: Shared item views and win screen

**Files:**
- Create: `src/ui/html.ts` (`export function escapeHtml(s: string): string`, moved verbatim from `main.ts`), `src/ui/itemViews.ts`
- Modify: `src/main.ts` (import `escapeHtml`, render the Items list in `renderSummary`'s victory block), `src/style.css` (item card, rarity stamp, pips, count badge, locked silhouette, item list styles)
- Test: `src/game/itemViews.test.ts` (place under `src/ui/` as `itemViews.test.ts`)

**Interfaces:**
- Consumes: Task 1 catalog and labels, Task 4 `ItemDrop`.
- Produces from `itemViews.ts` (all return HTML strings):
  - `rarityPips(rarity: Rarity): string` (a span with `RARITY_PIPS[rarity]` filled pips and the rest empty, `aria-hidden="true"`).
  - `rarityStamp(rarity: Rarity): string` (`<span class="stamp rarity-<rarity>">LABEL</span>` plus pips).
  - `lookSwatch(item: ItemDef): string` (small inline swatch using `look.c1` and `look.c2`).
  - `renderItemCard(item: ItemDef, state: { count: number; equipped: boolean }): string` (owned card: name, rarity stamp, count badge only when count is 2 or more, button `data-equip="<id>"` labeled `EQUIP` or `UNEQUIP` with `data-unequip` on the latter; count 0 renders the locked silhouette: name `???`, kind label, the `source` or description hint, no button).
  - `renderItemDropList(drops: ItemDrop[]): string` (empty array returns an empty string; each row: name, rarity stamp, `NEW` stamp when `isNew`, `x<count>` when count is 2 or more).
- All item and villain text passes through `escapeHtml`.

- [ ] **Step 1: Write failing tests** `itemViews.test.ts`: `owned card shows name, rarity label, pips and EQUIP`; `equipped card shows UNEQUIP`; `count badge only from 2 copies`; `locked card hides the real name and has no button`; `drop list marks NEW and x2`; `drop list is empty for no drops`; `html in an item name is escaped` (build an `ItemDef` literal with `<b>` in the name); `rarity is conveyed by text and pips, not color alone` (output contains the rarity label and the correct pip count for all five rarities).
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement** the views and the `escapeHtml` move; in `renderSummary` add `<div class="summary-items"><strong>Items:</strong> ...</div>` using `renderItemDropList(s.itemDrops)` for victories; style per the design system. Rarity colors: common `#d9d2c4`, uncommon `#2f9e44`, rare `#1098ad`, epic `#c9a227`, legendary `#e8512a`, text on them stays ink.
- [ ] **Step 4: Run** `npm test`, `npm run build`, then the full smoke harness. Expected: all pass (16 existing checks). Open the World tab screenshot to confirm no visual regression.
- [ ] **Step 5: Commit** (include `game.js game.css`): `feat: item views and win screen item list`.

### Task 6: Hero equip art

**Files:**
- Modify: `src/render/vectorEmblems.ts` (`drawHeroLogoCharacter`), `src/render/canvasRenderer.ts` (`renderBattleCanvas` optional fifth parameter and both hero draw calls), `src/main.ts` (line that calls `renderBattleCanvas`), `tools/smoke.cjs`

**Interfaces:**
- Consumes: `ItemKind`, `ItemLook`, `ITEM_KINDS`, `getItemById`, `LOOK_SHAPES` from Task 1.
- Produces:
  - `type HeroLook = Partial<Record<ItemKind, ItemLook>>` exported from `vectorEmblems.ts`.
  - `drawHeroLogoCharacter(ctx: CanvasRenderingContext2D, x: number, y: number, look?: HeroLook): void`. With `look` omitted or empty the drawing is pixel-identical to today.
  - `renderBattleCanvas(ctx, state, viewW, viewH, look?: HeroLook)`.
  - `heroLookFromEquipped(equipped: Record<ItemKind, string | null>): HeroLook` exported from `items.ts` (ignores null slots and ids missing from the catalog).
- Overlay rules: cape drawn behind the shield; suit recolors the shield fill (`c1`) and trim (`c2`) and applies a pattern per `shape`; hair and mask sit on the head circle; weapon at the left of the shield; badge on the chest. Every overlay uses a 3px ink stroke and the existing hard shadow style, with one distinct drawing branch per shape name in `LOOK_SHAPES` for its kind. An unknown shape draws nothing.

- [ ] **Step 1: Write failing smoke check `hero-look`** in `tools/smoke.cjs`: add helper `seedProgress(partial)` (an `init` script merging `partial` into the stored progress once, guarded by a `__seededProgress` flag like `empty-world`). Run two pages at 1280x800: one default, one seeded with `backpack` and `equipped` for all six slots (pick one common item per kind). Start a battle in each, wait 500ms, read the hero region of the canvas (box centered at virtual stage x 328, y 129, 140 by 140 virtual px, scaled like `canvas-burst`) and count pixels whose RGB differs by more than 24 between the two pages. Assert the count is above 400. Also `hero-look-unknown-id`: seed `equipped.hair = 'nope'`; the battle must start with no page errors.
- [ ] **Step 2: Run** `--only hero-look`. Expected: FAIL (counts below threshold; and the first run also needs the Task 2 loader, which is already in).
- [ ] **Step 3: Implement** the overlays and wiring: `main.ts` passes `heroLookFromEquipped(progress.equipped)` into `renderBattleCanvas`.
- [ ] **Step 4: Build and run** the full smoke harness. Expected: all PASS including both new checks. Take a battle screenshot with all six slots equipped and read it for clipped or unreadable overlays.
- [ ] **Step 5: Commit** (include `game.js game.css`): `feat: equipped items change the hero battle art`.

### Task 7: BACKPACK tab

**Files:**
- Modify: `src/game/types.ts` (`GameView` adds `'backpack'`), `src/main.ts` (tab, `renderBackpackView`, filter state, handlers, notice), `src/style.css`, `tools/smoke.cjs`
- Create: view-model helper inside `itemViews.ts`: `filterItems(items: readonly ItemDef[], kind: ItemKind | 'all', rarity: Rarity | 'all'): ItemDef[]`

**Interfaces:**
- Consumes: `renderItemCard`, `rarityStamp`, `KIND_LABEL`, `RARITY_LABEL` (Task 5); `equipItem`, `unequipItem`, `unlockCollectionAchievements`, `uniqueOwned` (Task 3); `saveProgress`.
- Produces: taskbar tab `data-nav="backpack"` labeled `BACKPACK (<unique owned>)` after Shop; kind sub-tabs `data-bp-kind`, rarity filter buttons `data-bp-rarity`; item buttons `data-equip` and `data-unequip` (from Task 5).
- View contents: equipped strip with six slots (empty slot shows the kind label), progress line `N/63 collected`, cards for all catalog items filtered by kind and rarity (owned first), empty state panel when nothing is owned, notice line after an equip that unlocks achievements (`Achievement unlocked: <name>`).

- [ ] **Step 1: Write failing tests.** `itemViews.test.ts` adds `filterItems by kind and rarity` (all/all returns 63; kind only; rarity only; both). Smoke checks (add `'backpack'` to the `TABS` list so existing checks cover it):
  - `backpack-empty`: fresh save shows the empty-state text and `0/63 collected`.
  - `backpack-filters`: seeded save with 3 items; kind tab `suit` shows only suit cards; rarity filter shows only that rarity; `all` restores 63 cards.
  - `backpack-equip-persists`: seeded save; click `EQUIP`, card shows `UNEQUIP`, `localStorage` progress has `equipped.<kind>` set; reload keeps it; clicking `UNEQUIP` clears it.
  - `backpack-locked`: unowned cards show `???` and no `EQUIP` button.
  - `backpack-achievement-notice`: seed 5 owned items one per slot plus a sixth, equip the last slot; the notice names `Dressed To Kill` (use the actual achievement name from Task 3).
  - `backpack-long-name-390`: at 390x844 inject the longest catalog name into every card; no card has `scrollWidth > clientWidth`, `documentElement.scrollWidth <= innerWidth`, grid is one column.
- [ ] **Step 2: Run** `--only backpack-empty --only backpack-filters --only backpack-equip-persists --only backpack-locked --only backpack-achievement-notice --only backpack-long-name-390` and `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** the view, tab, handlers (each equip or unequip: change progress, `unlockCollectionAchievements`, `saveProgress`, `renderApp`), CSS with `touch-action: pan-y` on cards, one column under 768px, comic styling.
- [ ] **Step 4: Build and run** `npm test` and the full smoke harness. Expected: all PASS. Screenshot BACKPACK at 1280x800 and 390x844, filled and empty, and read them.
- [ ] **Step 5: Commit** (include `game.js game.css`): `feat: BACKPACK tab with filters and equip`.

### Task 8: Codex collection group and `cosmetics` removal

**Files:**
- Modify: `src/main.ts` (Codex trophies render), `src/game/types.ts`, `src/game/storage.ts`, `src/style.css` (only if the group heading needs it), `tools/smoke.cjs`
- Test: `src/game/storage.test.ts`

**Interfaces:**
- Consumes: `BASE_ACHIEVEMENTS`, `COLLECTION_ACHIEVEMENTS`, `ACHIEVEMENTS` from Task 3.
- Produces: Codex trophies tab with two groups: `Achievements (<base earned>/7)` and `Collection (<collection earned>/15)`, each card with the existing EARNED stamp; the `Collected Cosmetics` box is gone; the sub-tab label count uses the total earned.
- Removes `cosmetics` from `PlayerProgress` and from `defaults`; `loadProgress` still reads the legacy `cosmetics` property from stored JSON for migration only.

- [ ] **Step 1: Write failing tests.** `storage.test.ts`: `saved progress no longer contains a cosmetics field` (call `saveProgress`, parse the stored JSON). Smoke `codex-collection`: open Codex trophies; two group headings exist with counts `0/7` and `0/15` on a fresh save; a seeded `achievements: ['first_find']` shows `0/7` and `1/15`; no text matches `Collected Cosmetics`.
- [ ] **Step 2: Run** `npm test` and `--only codex-collection`. Expected: FAIL.
- [ ] **Step 3: Implement** the Codex groups and remove `cosmetics` from types, defaults and the old Codex box.
- [ ] **Step 4: Build; run** `npm test`, `npx tsc --noEmit` (only the known error allowed), full smoke harness. Expected: all PASS.
- [ ] **Step 5: Commit** (include `game.js game.css`): `feat: Codex collection achievements and remove cosmetics field`.

### Task 9: Final verification and ship

**Files:**
- Modify: `README.md` (short Backpack and items note); fixes only otherwise.

- [ ] **Step 1: Run the Impeccable detector** once over `src/style.css src/main.ts src/ui/itemViews.ts src/render/canvasRenderer.ts src/render/vectorEmblems.ts index.html` (`impeccable detect`); fix every finding or record why it is a false positive in the commit message.
- [ ] **Step 2: Screenshots** at 1280x800 and 390x844 of BACKPACK (filled and empty), Codex trophies, World, and a battle with all six slots equipped; open each and check clipped text, contrast, and layout.
- [ ] **Step 3: Exploratory, non-gating:** play up to 3 headless battles against a seeded weak villain with a strong seeded hand until a summary appears; if one does, confirm the Items list shows rarity stamps and that the Backpack count matches. If no win occurs, record that in the final report instead of failing the task.
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit` (known error only), the full smoke harness three times in a row, and `npm run build` then `git status` shows no uncommitted bundle change. Expected: all green, stable across runs.
- [ ] **Step 5: Push branch `item-drops`** and report. Do not merge to `main`; ask the user first.
