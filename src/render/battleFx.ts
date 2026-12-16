import { CARD_CATALOG } from '../game/cards';
import { ELEMENTS } from '../game/elements';
import type { ElementType } from '../game/elements';
import type { ActiveProjectile, BattleState, CombatantState } from '../game/types';

/**
 * Battle effects: a small object-pooled particle system plus the HUD timers (ghost damage, heal pulse)
 * that sit next to the battle state. It only reads the battle; it never changes game state, so battle
 * math, cooldowns, drops and save codes are untouched.
 *
 * Rules the system keeps:
 *  - at most MAX_PARTICLES live at once, no allocation per frame (bolts allocate once per bolt);
 *  - one frame can age things by at most MAX_DT, so a slow tab never fast-forwards a burst;
 *  - with reduced motion nothing spawns and the ghost bar snaps.
 */

export const MAX_PARTICLES = 250;
export const MAX_DT = 0.05;

export type ParticleKind =
  | 'ember'
  | 'smoke'
  | 'shard'
  | 'mist'
  | 'ring'
  | 'streak'
  | 'star'
  | 'spark'
  | 'bolt';

/** Colours used by particles. Canvas code may hold hex values; the CSS may not. */
const FX = {
  fireHot: '#ffd43b',
  fire: '#ff8a3d',
  fireDeep: '#e5484d',
  smoke: '#4b4039',
  ice: '#bff4ff',
  iceDeep: '#1098ad',
  mist: '#e3fbff',
  muscle: '#69db7c',
  muscleDeep: '#2f9e44',
  bolt: '#fff3bf',
  boltDeep: '#f59f00',
  starGold: '#ffe066',
  starCyan: '#7ce8ff',
  starWhite: '#ffffff',
  heal: '#8ce99a',
} as const;

export interface Particle {
  alive: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  /** Fraction of velocity kept each second. 1 keeps all, 0 stops at once. */
  drag: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  /** Polyline points for bolts: x0, y0, x1, y1, ... */
  pts: number[] | null;
}

export interface SpawnOptions {
  life?: number;
  vx?: number;
  vy?: number;
  gravity?: number;
  drag?: number;
  size?: number;
  rot?: number;
  vrot?: number;
  color?: string;
  pts?: number[] | null;
}

function blank(): Particle {
  return {
    alive: false, kind: 'ember', x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 1, age: 0, life: 1,
    size: 4, rot: 0, vrot: 0, color: '#ffffff', pts: null,
  };
}

export class ParticlePool {
  readonly items: Particle[] = Array.from({ length: MAX_PARTICLES }, blank);
  count = 0;
  private cursor = 0;

  spawn(kind: ParticleKind, x: number, y: number, o: SpawnOptions = {}): Particle | null {
    if (this.count >= MAX_PARTICLES) return null;
    for (let n = 0; n < MAX_PARTICLES; n++) {
      const p = this.items[(this.cursor + n) % MAX_PARTICLES];
      if (p.alive) continue;
      this.cursor = (this.cursor + n + 1) % MAX_PARTICLES;
      p.alive = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = o.vx ?? 0;
      p.vy = o.vy ?? 0;
      p.gravity = o.gravity ?? 0;
      p.drag = o.drag ?? 1;
      p.age = 0;
      p.life = o.life ?? 0.6;
      p.size = o.size ?? 4;
      p.rot = o.rot ?? 0;
      p.vrot = o.vrot ?? 0;
      p.color = o.color ?? '#ffffff';
      p.pts = o.pts ?? null;
      this.count += 1;
      return p;
    }
    return null;
  }

  step(dtRaw: number): void {
    const dt = Math.max(0, Math.min(MAX_DT, dtRaw));
    for (const p of this.items) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        p.pts = null;
        this.count -= 1;
        continue;
      }
      if (p.drag !== 1) {
        const k = Math.pow(p.drag, dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
  }

  clear(): void {
    for (const p of this.items) {
      p.alive = false;
      p.pts = null;
    }
    this.count = 0;
  }
}

export interface SideHud {
  prevHp: number;
  /** Life the ghost bar still shows. Sits above the real life while a hit drains away. */
  ghost: number;
  hold: number;
  /** 1 right after a heal, easing to 0. */
  pulse: number;
}

export interface HealNum {
  x: number;
  y: number;
  text: string;
  age: number;
}

export interface BattleFx {
  pool: ParticlePool;
  hero: SideHud;
  villain: SideHud;
  nums: HealNum[];
  seen: ActiveProjectile[];
  trail: number;
  /** performance.now() of the previous frame, null before the first. */
  lastMs: number | null;
  ambient: { hero: number; villain: number; bolt: { hero: number; villain: number } };
  rand: () => number;
}

export interface FxPoints {
  heroX: number;
  heroY: number;
  villainX: number;
  villainY: number;
}

const GHOST_HOLD = 0.45;
const GHOST_DRAIN_PER_SEC = 0.7; // fraction of max life per second
const MAX_NUMS = 6;

function side(c: CombatantState): SideHud {
  return { prevHp: c.hp, ghost: c.hp, hold: 0, pulse: 0 };
}

export function createBattleFx(state: BattleState, rand: () => number = Math.random): BattleFx {
  return {
    pool: new ParticlePool(),
    hero: side(state.player),
    villain: side(state.villain),
    nums: [],
    seen: [],
    trail: 0,
    lastMs: null,
    ambient: { hero: 0, villain: 0, bolt: { hero: 0, villain: 0 } },
    rand,
  };
}

const registry = new WeakMap<BattleState, BattleFx>();

/** One effects object per battle, created on first use so a new fight always starts clean. */
export function getBattleFx(state: BattleState): BattleFx {
  let fx = registry.get(state);
  if (!fx) {
    fx = createBattleFx(state);
    registry.set(state, fx);
  }
  return fx;
}

/** Ghost bar fill as a 0 to 1 share of max life. Never below the real life. */
export function ghostRatio(hud: SideHud, c: { hp: number; maxHp: number }): number {
  const max = Math.max(1, c.maxHp);
  return Math.max(0, Math.min(1, Math.max(hud.ghost, c.hp) / max));
}

let cosmicNames: Set<string> | null = null;
function isCosmicCard(name: string): boolean {
  if (!cosmicNames) cosmicNames = new Set(CARD_CATALOG.filter((c) => c.rarity === 'cosmic').map((c) => c.name));
  return cosmicNames.has(name);
}

/** Where a projectile is on screen. The renderer and the effects use the same path. */
export function projectilePoint(pts: FxPoints, proj: ActiveProjectile): { x: number; y: number } {
  const startX = proj.from === 'player' ? pts.heroX + 45 : pts.villainX - 45;
  const endX = proj.from === 'player' ? pts.villainX - 45 : pts.heroX + 45;
  return {
    x: startX + (endX - startX) * proj.progress,
    y: pts.heroY - Math.sin(proj.progress * Math.PI) * 35,
  };
}

function elementColors(element: ElementType): { main: string; deep: string } {
  return { main: ELEMENTS[element].color, deep: ELEMENTS[element].darkColor };
}

/** A jagged bolt from (x0, y0) to (x1, y1) as a flat point list. */
function boltPoints(rand: () => number, x0: number, y0: number, x1: number, y1: number, jag: number): number[] {
  const segs = 7;
  const out: number[] = [x0, y0];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = (rand() * 2 - 1) * jag * Math.sin(t * Math.PI);
    out.push(x0 + dx * t + nx * off, y0 + dy * t + ny * off);
  }
  out.push(x1, y1);
  return out;
}

/** The burst a hit makes, shaped by the element that landed. */
export function emitImpact(fx: BattleFx, x: number, y: number, element: ElementType | 'cosmic', power = 1): void {
  const r = fx.rand;
  const pool = fx.pool;
  const n = (base: number): number => Math.max(2, Math.round(base * power));

  if (element === 'fire') {
    for (let i = 0; i < n(14); i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.4;
      const sp = 60 + r() * 150;
      pool.spawn('ember', x, y, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, gravity: -40, drag: 0.35,
        life: 0.45 + r() * 0.5, size: 2.5 + r() * 3, color: r() < 0.5 ? FX.fireHot : FX.fire,
      });
    }
    for (let i = 0; i < n(5); i++) {
      pool.spawn('smoke', x + (r() - 0.5) * 24, y - 6, {
        vx: (r() - 0.5) * 24, vy: -30 - r() * 30, drag: 0.5, life: 0.8 + r() * 0.5, size: 9 + r() * 7,
        color: FX.smoke,
      });
    }
  } else if (element === 'ice') {
    for (let i = 0; i < n(9); i++) {
      const a = r() * Math.PI * 2;
      const sp = 70 + r() * 130;
      pool.spawn('shard', x, y, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, gravity: 140, drag: 0.4,
        life: 0.5 + r() * 0.35, size: 6 + r() * 6, rot: r() * Math.PI * 2, vrot: (r() - 0.5) * 16, color: FX.ice,
      });
    }
    for (let i = 0; i < n(6); i++) {
      pool.spawn('mist', x + (r() - 0.5) * 30, y + (r() - 0.5) * 20, {
        vx: (r() - 0.5) * 40, vy: -10 - r() * 20, drag: 0.5, life: 0.7 + r() * 0.4, size: 10 + r() * 10,
        color: FX.mist,
      });
    }
  } else if (element === 'muscle') {
    pool.spawn('ring', x, y, { life: 0.38, size: 64 * power, color: FX.muscle });
    pool.spawn('ring', x, y, { life: 0.5, size: 40 * power, color: FX.muscleDeep });
    for (let i = 0; i < n(10); i++) {
      const a = (i / n(10)) * Math.PI * 2 + r() * 0.3;
      const sp = 220 + r() * 160;
      pool.spawn('streak', x, y, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.08, life: 0.28 + r() * 0.12,
        size: 16 + r() * 14, color: FX.muscle,
      });
    }
  } else if (element === 'lightning') {
    const bolts = Math.max(1, Math.round(2 * power));
    for (let i = 0; i < bolts; i++) {
      pool.spawn('bolt', x, y, {
        life: 0.16 + r() * 0.08, size: 4,
        pts: boltPoints(r, x + (r() - 0.5) * 70, y - 120 - r() * 30, x + (r() - 0.5) * 16, y + 8, 22),
        color: FX.bolt,
      });
    }
    for (let i = 0; i < n(8); i++) {
      const a = r() * Math.PI * 2;
      const sp = 90 + r() * 180;
      pool.spawn('spark', x, y, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.15, life: 0.18 + r() * 0.2, size: 7 + r() * 6,
        color: r() < 0.5 ? FX.bolt : FX.boltDeep,
      });
    }
  } else {
    const palette = [FX.starGold, FX.starCyan, FX.starWhite];
    for (let i = 0; i < n(12); i++) {
      const a = r() * Math.PI * 2;
      const sp = 40 + r() * 120;
      pool.spawn('star', x, y, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.35, life: 0.6 + r() * 0.5, size: 5 + r() * 6,
        rot: r() * Math.PI, vrot: (r() - 0.5) * 5, color: palette[i % palette.length],
      });
    }
  }
}

function emitAmbient(fx: BattleFx, state: BattleState, pts: FxPoints, dt: number): void {
  const r = fx.rand;
  const pool = fx.pool;
  const sides: Array<{ key: 'hero' | 'villain'; c: CombatantState; x: number; y: number }> = [
    { key: 'hero', c: state.player, x: pts.heroX, y: pts.heroY },
    { key: 'villain', c: state.villain, x: pts.villainX, y: pts.villainY },
  ];
  for (const { key, c, x, y } of sides) {
    const s = c.statuses;
    // Leave room for hit bursts: ambient effects stop when the pool is mostly full.
    if (pool.count > MAX_PARTICLES * 0.7) continue;

    let rate = 0;
    if (s.flameOnTurns > 0) rate += 14;
    if (s.overheatNext) rate += 10;
    if (rate > 0) {
      fx.ambient[key] += rate * dt;
      while (fx.ambient[key] >= 1) {
        fx.ambient[key] -= 1;
        pool.spawn('ember', x + (r() - 0.5) * 44, y + 38 - r() * 30, {
          vx: (r() - 0.5) * 18, vy: -34 - r() * 40, gravity: -10, drag: 0.7,
          life: 0.6 + r() * 0.5, size: 2 + r() * 2.5, color: r() < 0.5 ? FX.fireHot : FX.fire,
        });
      }
    }

    const crackle = s.thunderstormTurns > 0 || s.overchargeActive;
    if (crackle) {
      fx.ambient.bolt[key] -= dt;
      if (fx.ambient.bolt[key] <= 0) {
        fx.ambient.bolt[key] = 0.5 + r() * 0.6;
        const ax = x + (r() - 0.5) * 60;
        pool.spawn('bolt', ax, y, {
          life: 0.14, size: 2.5, color: FX.bolt,
          pts: boltPoints(r, ax + (r() - 0.5) * 30, y - 70, ax, y + 30, 12),
        });
        for (let i = 0; i < 3; i++) {
          const a = r() * Math.PI * 2;
          pool.spawn('spark', ax, y + 20, {
            vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, drag: 0.1, life: 0.2, size: 6, color: FX.boltDeep,
          });
        }
      }
    }

    if (s.iceBarrier && r() < dt * 3) {
      const a = r() * Math.PI * 2;
      pool.spawn('mist', x + Math.cos(a) * 46, y + Math.sin(a) * 52, {
        vx: Math.cos(a) * 8, vy: -8, drag: 0.6, life: 0.7, size: 5 + r() * 4, color: FX.ice,
      });
    }

    if (s.regenNextTurn > 0 && r() < dt * 4) {
      pool.spawn('mist', x + (r() - 0.5) * 50, y + 40, {
        vy: -28, drag: 0.8, life: 0.9, size: 4 + r() * 3, color: FX.heal,
      });
    }
  }
}

function stepHud(hud: SideHud, c: CombatantState, dt: number, motionOk: boolean): number {
  const delta = c.hp - hud.prevHp;
  hud.prevHp = c.hp;
  if (delta < 0) {
    hud.ghost = Math.max(hud.ghost, c.hp - delta);
    hud.hold = GHOST_HOLD;
  } else if (delta > 0) {
    hud.pulse = 1;
    hud.ghost = c.hp;
  }
  if (!motionOk) {
    hud.ghost = c.hp;
    hud.hold = 0;
    hud.pulse = 0;
    return delta;
  }
  if (hud.hold > 0) {
    hud.hold -= dt;
  } else if (hud.ghost > c.hp) {
    hud.ghost = Math.max(c.hp, hud.ghost - c.maxHp * GHOST_DRAIN_PER_SEC * dt);
  }
  hud.pulse = Math.max(0, hud.pulse - dt * 2.2);
  return delta;
}

/**
 * Advance the effects by one frame. Call once per rendered frame with that frame's positions.
 * `dt` is clamped to MAX_DT. With `motionOk` false (reduced motion) no particles are made.
 */
export function updateBattleFx(
  fx: BattleFx,
  state: BattleState,
  pts: FxPoints,
  dtRaw: number,
  motionOk: boolean,
): void {
  const dt = Math.max(0, Math.min(MAX_DT, dtRaw));

  const heroDelta = stepHud(fx.hero, state.player, dt, motionOk);
  const villainDelta = stepHud(fx.villain, state.villain, dt, motionOk);

  if (!motionOk) {
    fx.seen = state.projectiles.slice();
    fx.nums.length = 0;
    return;
  }

  if (heroDelta > 0 && fx.nums.length < MAX_NUMS) {
    fx.nums.push({ x: pts.heroX - 30, y: pts.heroY - 36, text: `+${heroDelta}`, age: 0 });
  }
  if (villainDelta > 0 && fx.nums.length < MAX_NUMS) {
    fx.nums.push({ x: pts.villainX + 30, y: pts.villainY - 36, text: `+${villainDelta}`, age: 0 });
  }

  // A projectile that was in flight last frame and is gone now has reached its target.
  for (const p of fx.seen) {
    if (state.projectiles.includes(p)) continue;
    const toVillain = p.from === 'player';
    const hit = toVillain ? state.villainFlashTimer > 0 : state.playerFlashTimer > 0;
    const element: ElementType | 'cosmic' = isCosmicCard(p.label) ? 'cosmic' : p.element;
    const tx = (toVillain ? pts.villainX - 45 : pts.heroX + 45);
    emitImpact(fx, tx, pts.heroY - 10, element, hit ? 1 : 0.55);
  }
  fx.seen = state.projectiles.slice();

  // A glowing trail behind each projectile in flight.
  fx.trail += dt;
  if (fx.trail >= 0.03) {
    fx.trail = 0;
    for (const p of state.projectiles) {
      if (fx.pool.count > MAX_PARTICLES * 0.8) break;
      const at = projectilePoint(pts, p);
      const { main } = elementColors(p.element);
      fx.pool.spawn('spark', at.x, at.y, {
        vx: (fx.rand() - 0.5) * 12, vy: 6, drag: 0.2, life: 0.22, size: 6, color: main,
      });
    }
  }

  emitAmbient(fx, state, pts, dt);

  fx.pool.step(dt);
  for (let i = fx.nums.length - 1; i >= 0; i--) {
    fx.nums[i].age += dt;
    if (fx.nums[i].age > 0.9) fx.nums.splice(i, 1);
  }
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const GLOW_KINDS: ReadonlySet<ParticleKind> = new Set(['ember', 'spark', 'star', 'mist', 'bolt', 'ring']);

function fade(p: Particle): number {
  const t = p.age / p.life;
  return t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  const t = p.age / p.life;
  const a = Math.max(0, fade(p));
  switch (p.kind) {
    case 'ember': {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size * (1 - t * 0.6)), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'smoke': {
      ctx.globalAlpha = 0.4 * (1 - t);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + t * 1.4), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mist': {
      ctx.globalAlpha = 0.28 * (1 - t);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + t * 0.8), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shard': {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.38, 0);
      ctx.lineTo(0, p.size * 0.7);
      ctx.lineTo(-p.size * 0.38, 0);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#16120f';
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'ring': {
      const e = 1 - Math.pow(1 - t, 3);
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1 + 6 * (1 - t);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, p.size * e), 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'streak': {
      const len = p.size * (1 - t);
      const sp = Math.hypot(p.vx, p.vy) || 1;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (p.vx / sp) * len, p.y - (p.vy / sp) * len);
      ctx.stroke();
      break;
    }
    case 'spark': {
      const sp = Math.hypot(p.vx, p.vy) || 1;
      const len = p.size * (1 - t * 0.7);
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (p.vx / sp) * len, p.y - (p.vy / sp) * len);
      ctx.stroke();
      break;
    }
    case 'star': {
      const twinkle = 0.55 + 0.45 * Math.sin(p.age * 28 + p.rot * 5);
      const r = p.size * (0.7 + 0.3 * twinkle) * (1 - t * 0.5);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a * twinkle;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.28;
        const ang = (i * Math.PI) / 4;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'bolt': {
      const pts = p.pts;
      if (!pts || pts.length < 4) break;
      const flicker = Math.sin(p.age * 90) > -0.35 ? 1 : 0.35;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const pass of [0, 1]) {
        ctx.globalAlpha = a * flicker * (pass === 0 ? 0.55 : 1);
        ctx.strokeStyle = pass === 0 ? FX.boltDeep : '#ffffff';
        ctx.lineWidth = pass === 0 ? p.size * 2.6 : p.size * 0.9;
        ctx.beginPath();
        ctx.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
        ctx.stroke();
      }
      break;
    }
  }
}

/** Draw every live particle: solid shapes first, then the glowing ones added on top. */
export function drawBattleFx(ctx: CanvasRenderingContext2D, fx: BattleFx): void {
  if (fx.pool.count === 0 && fx.nums.length === 0) return;
  ctx.save();
  for (const additive of [false, true]) {
    ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
    for (const p of fx.pool.items) {
      if (!p.alive || GLOW_KINDS.has(p.kind) !== additive) continue;
      drawParticle(ctx, p);
    }
  }
  ctx.restore();
}
