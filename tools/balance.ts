// Balance simulation. Run: bun tools/balance.ts [battlesPerCell]
// Plays seeded battles for each preset deck against each villain and prints win rates.
import { SeededRNG } from '../src/engine/rng';
import { DECK_PRESETS, getCardById } from '../src/game/cards';
import { ELEMENTS } from '../src/game/elements';
import { emptyEquipped } from '../src/game/items';
import { createBattleState, getPlayableSlots, playTurn } from '../src/game/state';
import type { ElementType } from '../src/game/elements';
import type { PlayerProgress } from '../src/game/types';
import { VILLAIN_CATALOG } from '../src/game/villains';

const N = Number(process.argv[2] ?? 100);
const GEAR = process.argv.includes('--gear'); // +2 hero life, villain -2 life
const fresh = (): PlayerProgress =>
  ({
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], rareCopies: {}, unlockedGear: [],
    equippedPlayerHpGear: GEAR ? 'g' : null, equippedVillainDebuffGear: GEAR ? 'g' : null, equippedMask: false, equippedBurger: false,
    backpack: {}, equipped: emptyEquipped(), defeatedVillains: [], achievements: [],
  }) as PlayerProgress;

type Policy = 'random' | 'counter';

// "counter" plays the card that beats the villain's last seen element when it can.
function pick(b: ReturnType<typeof createBattleState>, policy: Policy, rng: SeededRNG, last: ElementType | null): number {
  const playable = getPlayableSlots(b.player, b.villain);
  if (playable.length === 0) return -1;
  if (policy === 'counter' && last) {
    const good = playable.filter((s) => {
      const e = getCardById(b.player.hand[s]).element;
      return e !== 'cosmic' && ELEMENTS[e].beats === last;
    });
    if (good.length) return rng.pick(good);
  }
  return rng.pick(playable);
}

function fight(deck: string[], villainId: string, policy: Policy, seed: string) {
  const rng = new SeededRNG(seed);
  const p = fresh();
  const b = createBattleState(villainId, deck as never, p, null, rng);
  let last: ElementType | null = null;
  let guard = 0;
  while (b.phase === 'fighting' && guard++ < 80) {
    const slot = pick(b, policy, rng, last);
    if (slot < 0) break;
    playTurn(b, slot, p, rng);
    const seen = b.villainSeenHistory[b.villainSeenHistory.length - 1];
    const m = seen?.match(/\((\w+)\)$/);
    if (m) last = (Object.keys(ELEMENTS) as ElementType[]).find((k) => ELEMENTS[k].label === m[1]) ?? null;
  }
  return { won: b.summary?.outcome === 'victory', turns: b.turn - 1, gems: b.summary?.gemsGained ?? 0, xp: b.summary?.xpGained ?? 0 };
}

const rows: string[] = [];
const byTier: Record<string, { w: number; n: number; gems: number; turns: number }> = {};
for (const policy of ['random', 'counter'] as Policy[]) {
  for (const v of VILLAIN_CATALOG) {
    let wins = 0, turns = 0, gems = 0, n = 0;
    for (const preset of DECK_PRESETS) {
      for (let i = 0; i < N; i++) {
        const r = fight(preset.hand, v.id, policy, `${policy}-${v.id}-${preset.id}-${i}`);
        n++; turns += r.turns;
        if (r.won) { wins++; gems += r.gems; }
      }
    }
    const t = (byTier[`${policy} ${v.tier}`] ??= { w: 0, n: 0, gems: 0, turns: 0 });
    t.w += wins; t.n += n; t.gems += gems; t.turns += turns;
    rows.push(`${policy.padEnd(8)} ${v.tier.padEnd(13)} ${v.name.padEnd(24)} win ${(100 * wins / n).toFixed(0).padStart(3)}%  turns ${(turns / n).toFixed(1)}`);
  }
}
console.log(rows.join('\n'));
console.log('\nBy tier');
for (const [k, t] of Object.entries(byTier)) {
  console.log(`${k.padEnd(24)} win ${(100 * t.w / t.n).toFixed(0).padStart(3)}%  turns ${(t.turns / t.n).toFixed(1)}  gems/fight ${(t.gems / t.n).toFixed(0)}`);
}
