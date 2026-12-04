# Entrepreneur Research & Fix Plan: Growtopia Crime Wave

Sample note: Growtopia's Crime Wave minigame is a sub-feature inside a broader sandbox MMO rather than a standalone App Store app, so standalone store review feeds do not isolate Crime Wave reviews. All findings below are grounded strictly in the verified public wiki/guide/community sources retrieved during recon (5 public sources; no fabricated review counts or quotes).

## Sources Reviewed
1. Growtopia Wiki — Crime Wave: https://growtopia.fandom.com/wiki/Crime_Wave
2. Growtopia Wiki — Guide:Villains: https://growtopia.fandom.com/wiki/Guide:Villains
3. Growtopia Wiki — Superpower Card: https://growtopia.fandom.com/wiki/Superpower_Card
4. Community Crimefighting Guide: https://www.bayapk.com/growtopia-crime-wave-guide/
5. Card Effect Docs (Frozen Mirror / Flame On!): https://growtopia.fandom.com/wiki/Superpower_-_Frozen_Mirror

## Three Ranked Problem Lists (From Public Guides & Community Discussions)

### 1. What Players Hate
- **Mandatory External Wiki Dependency:** Players frequently need the Growtopia Wiki ("Guide:Villains") open side-by-side because enemy move scripts and exact card counters are opaque inside the battle UI (Sources #2, #4).
- **Griefing / Unwanted World Clutter:** Consuming Crime Wave packs in public worlds spawns 4 villains that linger for 24 hours, used by trolls to clutter worlds (Source #1).
- **Gem/Card Resource Barrier:** Summoning villains costs 5,000 gems and requires acquiring/stocking specific Superpower Cards before even learning the fight (Sources #1, #3).

### 2. What Is Missing
- **In-Game Pattern & Counter Previews:** No built-in telegraphing of enemy element rotation or hover indicators showing which card in your hand counters the villain's move.
- **No-Cost Deck Experimentation:** No instant deck preset / draft loop where players can experiment with Cosmic passives and elemental rotations without grinding currency.

### 3. What Is Unsolved
- **Static 2-Card Loops:** Optimal play against Tier 1 villains collapses into alternating the exact same two cards (e.g., *Frozen Mirror* -> *Ice Shards* forever) once you know the pattern (Source #2).

## Fix Plan (Implemented in Clone)

| # | Fix | Size | Skill | Evidence |
| --- | --- | --- | --- | --- |
| 1 | **In-Game Pattern Log & Intent Badge:** Show the Villain's next elemental cue & recent move history directly in the battle window—no Wiki tab needed. | S | replica-build | Sources #2, #4 |
| 2 | **Free 5-Card Deck Loadout & Presets + Between-Stage Card Draft:** Zero paywall; pick starter archetypes or customize 5 cards before fighting, and draft rare cards between stages. | M | replica-build | Sources #1, #3 |
| 3 | **Per-Card Cooldowns + Shattered Crystal Fusion:** Real card cooldowns prevent 1-button spam, while played cards shatter into fusible Crystals to reward creative multi-turn sequencing instead of robotic 2-card loops. | M | replica-build | Sources #2, #5 |
| 4 | **Keyboard Shortcuts (1–5) & Responsive Mobile Frame:** Playable one-handed on mobile or fast via keyboard on desktop. | S | replica-build | Web UX standard |

## Positioning Angle

> **For** players who love Growtopia Crime Wave's snappy elemental counter-duels **but hate** grinding gems, looking up wiki spreadsheets, and spamming repetitive 2-card loops, **Blockwatch: Crime Clash** delivers instant, wiki-free tactical 5-card battles with visible enemy tells, card-shatter combos, and daily seeded gauntlets right in the browser.
