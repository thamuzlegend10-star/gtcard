# Architecture: Blockwatch: Crime Clash (Clean-Room GT Crime Wave Clone)

## Stack

| layer | choice | why |
| --- | --- | --- |
| web | Vite + TypeScript + HTML5 2D Canvas | Zero runtime bloat, crisp pixel-art Canvas rendering, instant browser build |
| styling | Custom CSS backed by `replica/design/tokens.css` | Direct pixel-bevel GT dialog aesthetics without utility framework overhead |
| state & rng | Pure TypeScript state machine + `SeededRNG` (`mulberry32`) | Deterministic daily seeds, easy unit/E2E verification, clean separation from Canvas |
| persistence | `localStorage` (MVP) + optional Supabase Postgres (`schema.sql`) | Zero-setup playable MVP now; SQL schema ready for global daily leaderboard later |
| audio | Web Audio API procedural SFX | Retro chiptune/pixel sound effects with zero external audio asset licensing issues |
| hosting | Static build (`dist/`) on Cloudflare Pages / Vercel / Netlify | Free static hosting for client-first web game |

## Schema

Tables: 3 (for optional async leaderboard backend). Access rules: Row Level Security (`user_id = auth.uid()` for writes, public read on `daily_runs` leaderboard). See `replica/schema.sql`.

## API (Optional Async Backend Contract)

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `GET /api/daily` | Fetch today's gauntlet seed & top 20 scores | public | `date` | `{ seed, leaderboard[] }` | F02 |
| `POST /api/runs` | Submit completed run & deck loadout | signed-in / anon token | `{ seed, deckIds, turns, hpLeft, score }` | `{ rank, runId }` | F01, F02 |

For the local MVP, `localStorage` mirrors this exact contract via `src/game/storage.ts`.

## The parts that bite

- **time zones:** Daily seed uses local/UTC `YYYY-MM-DD`; clearly label seed string in UI (`BW-YYYY-MM-DD`).
- **cooldown soft-locks:** If all 4 active cards in hand are on cooldown simultaneously, provide a free `BASIC PUNCH (0 CD, 1 DMG)` fallback action so the turn never deadlocks.
- **deterministic fairness:** Card draws/drafts use `SeededRNG` keyed by `seed + stageIndex`, while player choice (which of 5 cards to play and whether to fuse a Crystal) drives strategy.

## Build order

1. **Vertical slice (S01 -> S02):** 5-card loadout presets + GT-framed battle dialog + turn resolution + Combat Log.
2. **Must-haves:** 5 elements (Fire, Muscle, Lightning, Ice, Cosmic Passive), per-card cooldowns, status effects (Burn/Ignite, Freeze, Reflect, Crush, Overheat), Forfeit button, keyboard shortcuts (1-5), WCAG AA contrast.
3. **Should-haves:** Between-stage Card Draft modal (S03), Card-Shatter Crystal Fusion, Daily/Random seed & Copy Summary (S04), How-To-Play Codex (S05), retro Web Audio SFX.
4. **Entrepreneur fixes:** In-game Villain intent badge + recent pattern cue (eliminates external Wiki dependency), free deck presets & customization (no gem sink), cooldowns + Crystal Fusion (breaks 2-card spam).
