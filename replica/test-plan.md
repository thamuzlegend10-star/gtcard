# Test Plan: Blockwatch: Crime Clash

## Flows Covered
- **F01 Fight a Crime Wave Villain** (`S01` -> `S02` -> `S03` -> `S04`)
  - `F01-H1`: Select starter preset or customize deck slot in `S01`, click `ENGAGE CRIME WAVE!`, verify battle screen loads with Villain speech bubble & 5-card hand.
  - `F01-H2`: Click a counter card (e.g., `Prism Mirror` or `Glacier Spike` vs Fire), verify Turn Log updates, Villain HP decreases, Cooldown badge triggers on cooldown cards, and a Shattered Shard spawns in the arena.
  - `F01-H3`: Click a Shattered Shard in the canvas center, verify prompt switches to `SHARD PRIMED!`, then click a card to trigger a Dual Combo.
  - `F01-H4`: Defeat Stage 1 criminal -> verify `S03` Card Draft modal opens -> pick or skip to Stage 2 -> clear or forfeit (`GIVE UP`) to `S04` Run Summary.
  - `F01-E1`: When all 4 active cards are on cooldown simultaneously, verify `BASIC JAB (0 CD)` button appears so turn never deadlocks.
  - `F01-E2`: Keyboard shortcuts `1`–`4` play cards and `Escape` closes Codex modal.
- **F02 Daily Seed Challenge & Share**
  - `F02-H1`: Switch between `DAILY GAUNTLET` and `RANDOM SEED`, finish run, copy summary string.
  - `F02-E1`: Verify `localStorage` updates Best Score and Wins without console errors.
