# GT Crimefighting — Superpower Card Battle

A turn-based Superpower Card battle web game inspired by Growtopia Crimefighting (PvE), built with TypeScript, Vite, and HTML5 Canvas.

## Features

- **34 Superpower Cards:** 20 Regular cards (Fire, Ice, Muscle, Lightning), 9 Rare drop cards, and 5 Cosmic passive cards.
- **19 Villains Across 4 Tiers:** Regular Villains (8 Life), Masterminds (10 Life), Supervillains (12–18 Life), and Event Villains (15–20 Life).
- **World Spawning & Progression:** Use **Crime Waves** (4 villains), **Henchmen** (1 villain), or **Event Summoners**, earn XP & Gems, equip **Crimefighting Gear**, and unlock **7 Achievements** & cosmetics.
- **Tactical Battle UI:** Simultaneous turn resolution, element counter cycle (`Ice > Fire > Muscle > Lightning > Ice`), hidden villain intent (`NEXT MOVE: ???` unless revealed with `Super Speed`), drag-and-drop card play, and `1`–`5` keyboard shortcuts.

## Getting Started

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173/`).

## Scripts

- `npm run dev` — Start the Vite development server
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run build` — Type check and build production bundle to `dist/`
- `npm run preview` — Preview the production build locally
