import { describe, expect, test } from 'bun:test';
import type { SeededRNG } from '../engine/rng';
import { createBattleState } from '../game/state';
import type { ActiveProjectile, BattleState, PlayerProgress } from '../game/types';
import {
  MAX_DT,
  MAX_PARTICLES,
  ParticlePool,
  createBattleFx,
  getBattleFx,
  ghostRatio,
  updateBattleFx,
} from './battleFx';

const PTS = { heroX: 250, heroY: 175, villainX: 850, villainY: 175 };

function fixedRng(roll: number): SeededRNG {
  return { next: () => roll, int: (a: number) => a, pick: <T>(xs: T[]) => xs[0] } as unknown as SeededRNG;
}

function progress(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    defeatedVillains: [], achievements: [],
  };
}

function battle(): BattleState {
  const s = createBattleState(
    'jimmy_snow',
    ['plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam'],
    progress(),
    null,
    fixedRng(0.5),
  );
  s.player.maxHp = s.player.hp = 10;
  s.villain.maxHp = s.villain.hp = 10;
  return s;
}

const proj = (from: 'player' | 'villain', element: ActiveProjectile['element'], label = 'Test'): ActiveProjectile => ({
  from, element, label, progress: 0.5,
});

const kinds = (fx: ReturnType<typeof createBattleFx>): string[] =>
  fx.pool.items.filter((p) => p.alive).map((p) => p.kind);

describe('ParticlePool', () => {
  test('never holds more than MAX_PARTICLES and refuses spawns past the cap', () => {
    const pool = new ParticlePool();
    let refused = 0;
    for (let i = 0; i < MAX_PARTICLES + 150; i++) {
      if (!pool.spawn('ember', 0, 0, { life: 5 })) refused += 1;
    }
    expect(pool.count).toBe(MAX_PARTICLES);
    expect(refused).toBe(150);
  });

  test('a long frame ages particles by at most MAX_DT', () => {
    const pool = new ParticlePool();
    const p = pool.spawn('ember', 0, 0, { life: 1 })!;
    pool.step(5);
    expect(p.age).toBeCloseTo(MAX_DT, 5);
    expect(p.alive).toBe(true);
  });

  test('expired particles free their slot for reuse', () => {
    const pool = new ParticlePool();
    for (let i = 0; i < MAX_PARTICLES; i++) pool.spawn('spark', 0, 0, { life: 0.1 });
    for (let i = 0; i < 4; i++) pool.step(MAX_DT);
    expect(pool.count).toBe(0);
    expect(pool.spawn('spark', 0, 0, { life: 0.1 })).not.toBeNull();
  });

  test('velocity, gravity and drag move a particle', () => {
    const pool = new ParticlePool();
    const p = pool.spawn('ember', 10, 10, { life: 1, vx: 100, vy: -50, gravity: 100, drag: 1 })!;
    pool.step(0.04);
    expect(p.x).toBeCloseTo(14, 5);
    expect(p.vy).toBeCloseTo(-46, 5);
  });
});

describe('ghost damage', () => {
  test('first frame raises no events and ghost equals current life', () => {
    const s = battle();
    const fx = getBattleFx(s);
    updateBattleFx(fx, s, PTS, 0, true);
    expect(fx.pool.count).toBe(0);
    expect(ghostRatio(fx.hero, s.player)).toBe(1);
  });

  test('a hit leaves the ghost at the old life, holds, then drains down to the new life', () => {
    const s = battle();
    const fx = getBattleFx(s);
    updateBattleFx(fx, s, PTS, 0, true);
    s.player.hp = 6;
    updateBattleFx(fx, s, PTS, 0.016, true);
    expect(ghostRatio(fx.hero, s.player)).toBeCloseTo(1, 5);
    for (let i = 0; i < 10; i++) updateBattleFx(fx, s, PTS, 0.04, true);
    expect(ghostRatio(fx.hero, s.player)).toBeCloseTo(1, 5);
    for (let i = 0; i < 40; i++) updateBattleFx(fx, s, PTS, 0.04, true);
    expect(ghostRatio(fx.hero, s.player)).toBeCloseTo(0.6, 5);
  });

  test('a heal snaps the ghost to the new life and starts the heal pulse', () => {
    const s = battle();
    s.player.hp = 5;
    const fx = getBattleFx(s);
    updateBattleFx(fx, s, PTS, 0, true);
    s.player.hp = 7;
    updateBattleFx(fx, s, PTS, 0.016, true);
    expect(ghostRatio(fx.hero, s.player)).toBeCloseTo(0.7, 5);
    expect(fx.hero.pulse).toBeGreaterThan(0.9);
    expect(fx.nums.some((n) => n.text === '+2')).toBe(true);
  });

  test('reduced motion snaps the ghost and spawns nothing', () => {
    const s = battle();
    const fx = getBattleFx(s);
    updateBattleFx(fx, s, PTS, 0, false);
    s.villain.hp = 3;
    s.projectiles.push(proj('player', 'plasma'));
    updateBattleFx(fx, s, PTS, 0.016, false);
    s.projectiles.length = 0;
    updateBattleFx(fx, s, PTS, 0.016, false);
    expect(ghostRatio(fx.villain, s.villain)).toBeCloseTo(0.3, 5);
    expect(fx.pool.count).toBe(0);
  });
});

describe('style hit bursts', () => {
  function arrive(element: ActiveProjectile['element'], label = 'Test'): ReturnType<typeof createBattleFx> {
    const s = battle();
    const fx = getBattleFx(s);
    updateBattleFx(fx, s, PTS, 0, true);
    s.projectiles.push(proj('player', element, label));
    updateBattleFx(fx, s, PTS, 0.016, true);
    fx.pool.clear();
    s.projectiles.length = 0;
    updateBattleFx(fx, s, PTS, 0.016, true);
    return fx;
  }

  test('plasma bursts embers and smoke', () => {
    const k = kinds(arrive('plasma'));
    expect(k).toContain('ember');
    expect(k).toContain('smoke');
  });

  test('gale bursts shards and mist', () => {
    const k = kinds(arrive('gale'));
    expect(k).toContain('shard');
    expect(k).toContain('mist');
  });

  test('alloy bursts a shockwave ring and speed streaks', () => {
    const k = kinds(arrive('alloy'));
    expect(k).toContain('ring');
    expect(k).toContain('streak');
  });

  test('sonic bursts a waveform bolt with at least four points', () => {
    const fx = arrive('sonic');
    const bolt = fx.pool.items.find((p) => p.alive && p.kind === 'bolt');
    expect(bolt).toBeDefined();
    expect(bolt!.pts!.length).toBeGreaterThanOrEqual(8);
  });

  test('a cosmic card bursts twinkling stars', () => {
    const fx = arrive('alloy', 'Comet Strike');
    expect(kinds(fx)).toContain('star');
  });

  test('the burst lands on the side the projectile was heading to', () => {
    const fx = arrive('plasma');
    const xs = fx.pool.items.filter((p) => p.alive).map((p) => p.x);
    expect(Math.min(...xs)).toBeGreaterThan(PTS.villainX - 120);
  });
});

describe('persistent status particles', () => {
  test('burn DoT keeps emitting embers around the hero and respects the cap', () => {
    const s = battle();
    s.player.statuses.dots.push({ kind: 'burn', turns: 3, dmg: 1 });
    const fx = getBattleFx(s);
    updateBattleFx(fx, s, PTS, 0, true);
    for (let i = 0; i < 60; i++) updateBattleFx(fx, s, PTS, 0.04, true);
    expect(kinds(fx)).toContain('ember');
    expect(fx.pool.count).toBeLessThanOrEqual(MAX_PARTICLES);
  });

  test('no status, no ambient particles', () => {
    const s = battle();
    const fx = getBattleFx(s);
    updateBattleFx(fx, s, PTS, 0, true);
    for (let i = 0; i < 30; i++) updateBattleFx(fx, s, PTS, 0.04, true);
    expect(fx.pool.count).toBe(0);
  });
});

describe('getBattleFx', () => {
  test('returns the same effects object for one battle and a fresh one for the next', () => {
    const a = battle();
    const b = battle();
    expect(getBattleFx(a)).toBe(getBattleFx(a));
    expect(getBattleFx(a)).not.toBe(getBattleFx(b));
  });
});
