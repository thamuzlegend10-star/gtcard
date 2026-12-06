# GT Crimefighting: Comic-Book Hero Redesign

Date: 2026-12-06
Status: Draft, awaiting review

## Goal

Redesign the entire gtcard web UI (header, taskbar, World, Deck & Gear, Shop, Codex, battle screen, canvas art, cards) in a comic-book hero style that fits the Growtopia Crimefighting theme. Game rules, data, and saves do not change.

## Confirmed decisions

- Direction: comic-book hero.
- Depth: full UI plus battle art. Layouts are reworked where it helps. No new flows.
- Stack stays: vanilla TypeScript, hand-written CSS, HTML5 canvas. No React, no Tailwind.
- The game must keep opening by double-clicking `index.html` and must keep working on GitHub Pages. The prebuilt `game.js` and `game.css` are rebuilt with `npm run build` and committed.

## Out of scope

- Game rules, card and villain data, balance, save format (`storage.ts`, `state.ts` logic, `cards.ts`, `villains.ts`, `gear.ts` data).
- New features, new screens, multiplayer, accounts.
- Changing the build toolchain.

## 1. Look system

- Page: paper-cream background with a subtle halftone dot texture on a fixed, pointer-events-none layer.
- Ink: off-black `#16120f` for outlines and text. No pure black.
- Outlines: 3px ink borders. Shadows: hard offset, no blur, tinted to the ink color.
- Accent: one comic red-orange. Saturation under 80%.
- Element colors (Fire, Ice, Muscle, Lightning) stay as semantic colors only, not decoration.
- No purple or blue neon gradients, no outer glows, no gradient headline text.
- Type: display face in the Bangers family for titles and burst words; body face Outfit. Both load from Google Fonts with system fallbacks so the page renders correctly offline. No Inter.
- Emoji removed from the UI. Element and status icons use the existing SVG emblems from `vectorEmblems.ts`.
- Tokens live in `replica/design/tokens.css` (existing file, rewritten) and are the single source for color, spacing, radius, and shadow.

## 2. Screens

### Header and taskbar
- Skewed title tag for the game name.
- Stat chips (gems, XP, wins, FPS, SFX) styled as price-tag bursts.
- Taskbar becomes a bottom comic caption bar with an active-tab indicator that moves with a transform transition.

### World
- Villains shown as tilted "wanted poster" panels in an asymmetric comic-page grid.
- Tier shown as a corner stamp. Hand preview stays as small tags.
- Empty state: one blank comic panel that says how to get a Crime Wave, Henchman, or summoner.
- Loadout strip becomes a compact hero line, not a boxed card.

### Deck & Gear
- Hand slots shown as five slot cards on a shelf; the selected slot has a clear ink highlight.
- Armory shown as a card binder. Rarity shown as a foil-style edge. Locked cards shown in inked grey with the unlock hint.
- Gear rows use ruled lines, not nested boxes.

### Shop and Codex
- Ruled comic-panel lists. No cards inside cards.
- Codex tabs (rules, villains, trophies) keep content and get the new type scale.

## 3. Battle

- Canvas redraw in `canvasRenderer.ts` and `vectorEmblems.ts`: halftone sky, speed lines, bold-outline city silhouette, ink-outlined hero and villain.
- Hit feedback: a POW / BAM style burst word at impact, drawn on the canvas.
- Health bars: skewed ink bars with a thick outline.
- Hand tray: fanned playing cards with a large key number 1 to 5. Drag and drop and keyboard shortcuts behave exactly as now.
- The villain hidden-intent bubble keeps its text and logic and gets a speech-bubble shape.

## 4. Motion

- CSS only. Animate `transform` and `opacity` only.
- Panels pop in with a short stagger on view change. Buttons press down on `:active`.
- Everything is disabled under `prefers-reduced-motion: reduce`.
- Canvas animation loop and FPS counter stay as they are.

## 5. States

- Loading: not needed (no network data). Cold start shows the World view directly.
- Empty: World (no crimes), Deck (no gear owned), Codex trophies (none earned) each get a composed empty state.
- Error: storage read failure keeps the current fallback to default progress; no new error UI.
- Disabled buttons look disabled and explain why in a `title` attribute.

## 6. Responsive

- Above 768px: asymmetric grids as described.
- Below 768px: every grid collapses to one column with 16px side padding. The battle canvas keeps its virtual 1100 by 340 stage and scales to width. Hand tray scrolls horizontally if five cards do not fit.
- Full-height layout uses `100dvh`, not `100vh`.

## 7. Accessibility

- Text contrast at least 4.5:1 on paper and on accent fills.
- Visible focus ring on every interactive element.
- Taskbar keeps `role="tablist"` semantics already present.
- Reduced-motion respected.

## 8. Verification

- Rebuild with `npm run build`; commit `game.js` and `game.css`.
- Headless browser check from `file://` at 1280x800 and 390x844: World, Deck & Gear, Shop, Codex, and a full battle turn. No console errors other than blocked font loading in offline environments.
- Screenshot review of each screen.
- Run the Impeccable detector once over the changed UI files and fix findings.

## 9. Files touched

- `replica/design/tokens.css`, `src/style.css`: new system and screen styles.
- `src/main.ts`: markup and class changes in the render functions only. No logic changes.
- `src/render/canvasRenderer.ts`, `src/render/vectorEmblems.ts`: battle art.
- `index.html`: font links.
- `game.js`, `game.css`: rebuilt output.
