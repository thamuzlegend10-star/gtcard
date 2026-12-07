# GT Crimefighting: Backpack, Item Drops and Collection Achievements

Date: 2026-12-07
Status: Draft, awaiting review

## Goal

Winning a battle drops items. Items go into a saved Backpack, come in many kinds and five rarities, can be equipped to change the hero's look in battle, and feed new collection achievements.

## Confirmed decisions

- Backpack is a new fifth taskbar tab, BACKPACK.
- Items are collectibles plus equippable cosmetics. No stat perks, no effect on battle rules.
- Approach: a data-driven item catalog; the save stores counts and equipped slots (no per-copy objects).
- Stack stays: vanilla TypeScript, hand-written CSS, HTML canvas, Bun bundle. The game still opens from `file://` and works on GitHub Pages; `game.js` and `game.css` are rebuilt and committed.

## Out of scope

Selling, crafting, trading, stat perks, changes to battle rules, new villains, new cards.

## 1. Item model

- `ItemKind` (equip slot): `hair`, `mask`, `suit`, `cape`, `weapon`, `badge`.
- `Rarity`: `common`, `uncommon`, `rare`, `epic`, `legendary`.
- `ItemDef`: `id` (snake_case, stable), `name`, `kind`, `rarity`, `look: { shape: string; c1: string; c2: string }`, `source?: string` (villain id or text shown as the locked-card hint), `description`.
- Catalog: 63 items. Per kind: hair 11, mask 10, suit 11, cape 10, weapon 11, badge 10. Per rarity: common 24, uncommon 18, rare 12, epic 6, legendary 3. Each kind has exactly one epic. The three legendaries are one suit, one cape, one weapon.
- The 18 existing cosmetic names are part of the catalog and keep their names:
  - Common: Hero Portrait - Buddy (badge), Black Superhero Suit (suit), Blade Fragment (weapon), Bubble Blocks (badge), Manhole Cover (weapon), Roughed-up Anime Hair (hair), Long Polka Dot Hair (hair).
  - Uncommon: Heroic Tights of Prevention (suit), Axolotl Hood (hair), Spring-Loaded Fists (weapon), Bubblicious Hair (hair), Blanket Cape (cape).
  - Rare: Gold Superhero Suit (suit), Kamishimo (suit), Fire Punk Hair (hair), Rayman's Hoodie (suit).
  - Epic: Anubis Mask (mask), Loki's Scepter (weapon).
- The other 45 items are new, with original names that fit the superhero theme. Rarity pips: 1 to 5, matching common to legendary.
- Rarity is never shown by color alone: name stamp text plus pips plus color. Rarity colors are ink-safe and contain no purple: common grey, uncommon green, rare teal, epic gold, legendary accent red-orange.

## 2. Drops

Rolled in `grantVictoryRewards` (`src/game/state.ts`) with the existing seeded RNG.

- Rarity weights by villain tier, in percent (common / uncommon / rare / epic / legendary):
  - VILLAIN: 60 / 28 / 9 / 2.5 / 0.5
  - MASTERMIND: 42 / 32 / 18 / 6.5 / 1.5
  - SUPERVILLAIN: 25 / 32 / 28 / 12 / 3
  - EVENT: 30 / 30 / 25 / 12 / 3
- A weighted roll picks a rarity by the table above, then picks uniformly among the catalog items of that rarity.
- Every win gives one guaranteed item. If the villain has `exclusiveCosmetics`, the guaranteed item is one of them with 65% chance (current behavior), otherwise a weighted roll over the whole catalog.
- A 30% bonus roll gives one extra weighted item.
- A rolled item that is already owned increases its count by 1. The win screen marks first-time items NEW.
- Existing non-item rewards (XP, gems, henchman, rare card, duplicate rare card gems) are unchanged. The old cosmetic line is removed from `drops` text because item drops are listed separately (section 5).

## 3. Save format

- `PlayerProgress` gains `backpack: Record<string, number>` (item id to count, only counts of 1 or more) and `equipped: Record<ItemKind, string | null>`.
- `cosmetics: string[]` is removed. Migration in `loadProgress`: each old cosmetic name found in the catalog adds `backpack[id] = max(existing, 1)`. Names not in the catalog are ignored. The save key stays `gt_crimefighting_progress_v1`; new fields default to empty and a missing or malformed `backpack` or `equipped` loads as empty.
- Equipping an item sets `equipped[kind] = id`. Only owned items can be equipped. Equipping another item of the same kind replaces it. Unequip sets null.

## 4. Collection achievements

Added to the existing `achievements` id list (22 total after this change), checked after every win and after every equip change. Each unlock is listed in the win screen like current achievements.

- `first_find`: own 1 item.
- `packrat_10`, `packrat_25`, `packrat_50`: own 10, 25, 50 different items.
- `full_spectrum`: own at least one item of every rarity.
- `legend_hunter`: own a legendary item.
- `set_hair`, `set_mask`, `set_suit`, `set_cape`, `set_weapon`, `set_badge`: own every item of that kind.
- `hoarder`: have 5 copies of any one item.
- `dressed_to_kill`: all six slots equipped.
- `completionist`: own all 63 items.

## 5. Screens

### BACKPACK tab
- Added to `GameView` and the taskbar as `data-nav="backpack"`, after Shop.
- Top strip: six equipped slots (empty slots show the kind name) and a progress line "N/63 collected".
- Filters: sub-tabs for kind (All plus six) and a rarity filter row.
- Item card: name, rarity stamp and pips, count badge when 2 or more, EQUIP or UNEQUIP button, the look swatch. Unowned items render as locked silhouettes with "???" and the source hint.
- Empty state (no items owned): one composed panel saying to win battles to collect items.
- Uses the comic design system already in the repo (tokens, `.panel`, `.stamp`, `.btn`), 3px ink borders, hard shadows, one column under 768px, `touch-action: pan-y` on cards.

### Win screen
- A new "Items" list under the existing result details: name, rarity stamp, `NEW` stamp for first copy, `x2` style count for duplicates.

### Codex Trophies
- The old "Collected Cosmetics" box is replaced by a "Collection" group of the 15 new achievements, each with the same EARNED stamp as the existing ones.

## 6. Equip art

- `drawHeroLogoCharacter(ctx, x, y, look?)` gets an optional fourth argument `look?: Partial<Record<ItemKind, ItemDef['look']>>`. Without it, the drawing is exactly what ships today.
- Six small overlay shapes per kind drawn by shape name, tinted by `c1`/`c2`. Hair and mask sit on the head circle, suit recolors and patterns the shield, cape draws behind the shield, weapon in the left of the shield, badge on the chest. All use 3px ink strokes and hard shadow like the rest of the canvas art.
- `canvasRenderer.ts` builds `look` from `progress.equipped` and passes it to both hero draw calls. The villain art is untouched.

## 7. Verification

- New pure-logic tests run with `bun test` (`npm test`): drop rarity distribution for each tier over a fixed seeded sample, guaranteed plus bonus roll count, duplicate stacking, exclusive drop rule, migration from an old save, achievement unlock conditions including `completionist`, equip rules.
- Smoke harness additions: BACKPACK tab renders from a seeded save; equip persists to `localStorage` and survives reload; filters change the visible cards; empty state; locked silhouettes; no horizontal overflow at 390px; win screen lists dropped items (battle won against a seeded 1-Life villain or by direct state seed).
- The whole existing smoke suite (16 checks) keeps passing.
- Typecheck keeps its single known Vite CSS-types error.

## 8. Files touched

- Create: `src/game/items.ts` (types, catalog, rarity data), `src/game/drops.ts` (weighted roll), `src/game/collection.ts` (achievement evaluation, equip rules), `src/game/items.test.ts`.
- Modify: `src/game/types.ts`, `src/game/storage.ts`, `src/game/state.ts`, `src/game/gear.ts` (collection achievements appended to `ACHIEVEMENTS`), `src/main.ts` (tab, render, handlers, win screen), `src/style.css`, `src/render/vectorEmblems.ts`, `src/render/canvasRenderer.ts`, `tools/smoke.cjs`, `package.json` (`test` script), `README.md` (short note), rebuilt `game.js` and `game.css`.

## 9. Risks

- Old saves: a bad migration would lose cosmetics. Covered by the migration test.
- Balance: legendary odds are low by design (0.5% to 3% per roll). The distribution test pins them.
- Equip overlays are simple shapes, not hand-drawn art per item. Accepted.
