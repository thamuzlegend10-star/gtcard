# Components Spec: Blockwatch: Crime Clash

## GT Dialog Panel
- **variants:** primary (battle frame), modal (help, draft, summary)
- **tokens:** bg `--color-surface`, inset `--color-surface-inset`, border `3px solid --color-ink` + inner `2px solid --color-border`, radius `0`
- **used on:** S01, S02, S03, S04, S05

## Bevel Pixel Button
- **variants:** primary (`--color-accent`), blue (`#66b8ff`), green (`--color-success`), cream (`--color-text`), danger (`--color-danger`)
- **states:** default, hover (brightness), active (2px press), focus-visible (`3px solid --color-accent`), disabled (`opacity: 0.45`, `cursor: not-allowed`)
- **a11y:** native `<button>`, keyboard reachable, clear text labels
- **used on:** all

## Superpower Card Tile
- **variants:** fire, muscle, lightning, ice, cosmic (passive)
- **states:** ready, selected/hovered, on cooldown (`1T` / `2T` overlay), passive (non-clickable badge with active aura), keyboard shortcut badge (`1`–`5`)
- **a11y:** clickable button / canvas hit target + keyboard `1`–`5` keys + full effect description visible
- **used on:** S01, S02, S03

## Pixel Health Bar
- **variants:** hero (`--color-success`), villain (`--color-danger`)
- **states:** healthy, damaged, stunned/shielded
- **used on:** S02

## Combat Turn Log
- **variants:** inset scroll box (`--color-surface-inset`)
- **states:** start of battle (1 welcome entry), active battle (newest entries highlighted at top/bottom with turn number)
- **used on:** S02
