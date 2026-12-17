# GT Crimefighting — Superpower Card Battle

A turn-based Superpower Card battle web game inspired by Growtopia Crimefighting (PvE), built with TypeScript, Vite, and HTML5 Canvas.

## Features

- **34 Superpower Cards:** 20 Regular cards (Fire, Ice, Muscle, Lightning), 9 Rare drop cards, and 5 Cosmic passive cards.
- **19 Villains Across 4 Tiers:** Regular Villains (8 Life), Masterminds (10 Life), Supervillains (12–18 Life), and Event Villains (15–20 Life).
- **World Spawning & Progression:** Use **Crime Waves** (4 villains), **Henchmen** (1 villain), or **Event Summoners**, earn XP & Gems, equip **Crimefighting Gear**, and unlock **22 Achievements**.
- **Backpack & Items:** Every win drops 1 to 2 of 63 collectible items (hair, masks, suits, capes, weapons, badges) in five rarities, from common to legendary. Duplicates stack, items can be equipped to change your hero in battle, and collection achievements track your progress.
- **Tactical Battle UI:** Simultaneous turn resolution, element counter cycle (`Ice > Fire > Muscle > Lightning > Ice`), hidden villain intent (`NEXT MOVE: ???` unless revealed with `Super Speed`), drag-and-drop card play, and `1`–`5` keyboard shortcuts.

- **Comic look and battle effects:** Hand-drawn comic surface, element-shaped hit bursts (embers, ice shards, shockwaves, lightning bolts, cosmic stars), ghost-damage HP bars, status chips with turn counters, card frames by rarity (rare gold, cosmic midnight blue with gold and cyan foil), a fight intro banner, direction-aware screen slides and victory confetti. Effects live in `src/render/battleFx.ts` and `src/render/confetti.ts`. They use small fixed-size particle pools, never change battle rules, and switch off under the system's reduced-motion setting.

## Getting Started

Just open `index.html` in your browser (double-click it). No server, install, or build step is needed. The same files work on GitHub Pages.

The game runs from a prebuilt bundle (`game.js` + `game.css`) that is committed to the repo. The readable TypeScript source lives in `src/`.

## Developing

After editing anything in `src/`, rebuild the bundle and commit the updated `game.js` / `game.css`:

```bash
npm run build      # one-off rebuild (uses Bun: https://bun.sh)
npm run watch      # rebuild automatically on every change
npm run typecheck  # TypeScript type checking (needs `npm install`)
npm test           # unit tests (Bun)
```

## Scripts

- `npm run build` — Bundle `src/main.ts` + `src/style.css` into `game.js` / `game.css`
- `npm run watch` — Same, but rebuilds on file changes
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm test` — Run the unit tests with `bun test`

## Offline and install

When the game is served over http(s) (for example on GitHub Pages) it registers `sw.js`, which keeps the game files (fonts included) in the browser cache. After one visit it starts without a network, and browsers can offer "Install" or "Add to Home Screen" using `manifest.webmanifest`. Opening `index.html` straight from disk still works and skips the service worker.

The fonts are bundled: Bangers, Lilita One, Rubik, Space Grotesk and Nunito live in `src/fonts/` as Latin-subset `.woff` files and are embedded in `game.css`, so the game looks the same offline and never calls Google Fonts. See `src/fonts/README.md` for licences and how they were made.
