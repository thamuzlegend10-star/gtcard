# Recon map: Growtopia Crime Wave (Web / Cross-Platform Minigame)

Scope: Crime Wave / Superpower Card Battle minigame loop (deck loadout, turn-based elemental card duel, status effects/cooldowns, villain/mastermind/supervillain progression, victory rewards).
For: Clean-room web card-game clone inspired by Growtopia Crime Wave + Card-Shatter fusion.
Date: 2026-12-01

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | Growtopia Wiki — Crime Wave | https://growtopia.fandom.com/wiki/Crime_Wave | Store pack (5,000 gems), spawns 4 random villains for 24h |
| 2 | Growtopia Wiki — Guide:Villains | https://growtopia.fandom.com/wiki/Guide:Villains | Villain tiers (Villain 8 HP, Mastermind, Supervillain 12+ HP), fixed move patterns & counter rotations |
| 3 | Growtopia Wiki — Superpower Card | https://growtopia.fandom.com/wiki/Superpower_Card | 5 elements (Fire, Ice, Muscle, Lightning, Cosmic), card mechanics & cooldowns |
| 4 | Community Crimefighting Guide | https://www.bayapk.com/growtopia-crime-wave-guide/ | 4-element RPS matrix (Fire > Muscle > Lightning > Ice > Fire) and UI flow |
| 5 | Card Effect References | https://growtopia.fandom.com/wiki/Superpower_-_Frozen_Mirror | Exact effects for Frozen Mirror, Flame On!, Overheat, Crush, Star Burst |

## Core loop

Equip a 5-card Superpower deck (including optional Cosmic passive), engage a tiered criminal NPC inside a retro popup battle dialog, read/counter their elemental attacks turn-by-turn while managing card cooldowns and status effects, and drop their HP to 0 before yours runs out to earn rewards.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | World / Crime Wave Launcher & Deck Setup | Landing view / mode switch | Inspect spawned criminals & select 5-card Superpower loadout | World backdrop, Villain tier badges, 5-slot Deck Builder, Starter Presets, Daily/Random seed toggle | empty deck warning, preset loaded, ready to fight |
| S02 | Crime Battle Dialog | Click Engage / Fight Villain | Turn-based card combat inside retro GT-style framed overlay | Hero sprite + HP/statuses, Villain sprite + HP/statuses + intent clue, Scrollable Combat Turn Log, 5-Card Hand with Cooldown badges, Shattered Crystal Fusion zone, Give Up button | playing, card on cooldown, stunned/frozen, victory/defeat transition |
| S03 | Stage Victory / Card Draft Modal | Defeat Stage 1 or 2 criminal | Claim reward & draft 1 rare Superpower/Cosmic card into your 5-card deck | Reward summary, 3 draft card choices, swap-or-skip action | filled, card swapped |
| S04 | Final Run Summary & Share | Clear Stage 3 or Hero HP hits 0 | Display final score, turns taken, remaining HP, and shareable seed summary | Outcome header, stats breakdown, copyable emoji grid, Play Again CTA | victory, defeat, copied |
| S05 | How-To-Play & Element Codex | Click Help button | Explain elemental RPS wheel, cooldowns, statuses, and dual crystal combos | Element wheel diagram, status glossary, combo table | open, closed |

## Flows

```
F01 Fight a Crime Wave Villain
    S01 (Select 5-Card Deck & Start) -> S02 (Read Villain Intent -> Optional Prime Crystal -> Click Card -> Resolve Turn Log) -> S03 (Draft Reward Card) -> S02 (Boss) -> S04 (Summary)
    happy path clicks: 1 (Start) + ~4-8 card clicks per stage
    edge: all non-passive cards on cooldown (Pass/Basic Strike fallback), hero defeated mid-stage, crystal expires at 0 turns
```

```
F02 Daily Seed Challenge & Share
    S01 (Daily Gauntlet Seed) -> S02..S03..S04 -> Copy Run Summary
    happy path clicks: 1 + run plays + 1 copy
    edge: clipboard API unavailable (fallback text selection)
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| GT Dialog Panel | primary, modal | default | S01, S02, S03, S04, S05 |
| Bevel Pixel Button | orange (primary), blue (secondary), green (utility), cream, danger (forfeit) | default, hover, active, disabled, focus-visible | all |
| Pixel Health Bar | hero (green), villain (red) | full, damaged, critical | S02 |
| Superpower Card | fire, muscle, lightning, ice, cosmic (passive) | ready, hover, cooldown (1T/2T), disabled (passive) | S01, S02, S03 |
| Combat Turn Log | scrollable list | empty, populated (latest highlighted) | S02 |
| Status Chip | ignite, frostbite, overheat, stunned, shield | active with duration | S02 |

## Inferred data model

```
CardDef     id, name, element (fire|muscle|lightning|ice|cosmic), cooldown,
            damage, heal, statusEffect, specialRule, description
            evidence: S02 hand slots, wiki card mechanics (Flame On!, Frozen Mirror, Crush, Star Burst)
            confidence: high

VillainDef  id, name, tier (villain|mastermind|supervillain), maxHp,
            attackDmg, pattern (ElementType[]), moveNames, rewardPool
            evidence: Guide:Villains (8 HP Villains, 12+ HP Supervillains, fixed patterns)
            confidence: high

BattleRun   id, seed, isDaily, stageIndex, turn, heroHp, heroMaxHp,
            deck (CardInstance[5]), fragments (Crystal[]), combatLog (string[]),
            villainHp, villainStatuses, heroStatuses, score
            evidence: S02 battle state, S04 run summary
            confidence: high
```

Relationships: `BattleRun 1-5 CardInstance`, `BattleRun 1-n VillainDef (3-stage gauntlet)`, `BattleRun 1-n CombatLogEntry`.

## Feature matrix

See `replica/features.csv`. Must: 14, should: 6, could: 3, skip: 3.

## Out of scope (cannot or should not be cloned)

- Growtopia's real-money / Gem store economy and trading economy (`skip`: game economy & copyrighted item catalog).
- Multiplayer world griefing / spawning NPCs in other players' persistent worlds (`skip`: MMO server persistence).
- Original copyrighted Growtopia sprites, audio files, and trademarked names (`skip`: clean-room pixel sprites, Web Audio SFX, and original clean-room naming only).

## Size

Screens: 5, flows: 2, entities: 3. Hard parts: faithful cooldown + status-override turn resolver, clean pixel-art dialog layout that preserves readability on desktop & mobile, deterministic daily gauntlet balancing. Size: S/M.
