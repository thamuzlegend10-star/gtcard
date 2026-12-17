import { CARD_CATALOG } from '../game/cards';
import { ELEMENTS, type CardElement } from '../game/elements';
import type { ActiveProjectile, BattleState, CombatantState } from '../game/types';

export const MAX_PARTICLES = 250;
export const MAX_DT = 0.05;

export type ParticleKind = 'ember' | 'smoke' | 'shard' | 'mist' | 'ring' | 'streak' | 'star' | 'spark' | 'bolt';

const FX = {
  plasmaHot: '#ffd43b',
  plasma: '#ff6b4a',
  smoke: '#4b4039',
  gale: '#8fe8f7',
  mist: '#e3fbff',
  alloy: '#69db7c',
  alloyDeep: '#2f9e44',
  sonic: '#fff3bf',
  sonicDeep: '#f59f00',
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
  drag: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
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
  return { alive: false, kind: 'ember', x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 1, age: 0, life: 1, size: 4, rot: 0, vrot: 0, color: '#ffffff', pts: null };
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
      Object.assign(p, {
        alive: true, kind, x, y,
        vx: o.vx ?? 0, vy: o.vy ?? 0, gravity: o.gravity ?? 0, drag: o.drag ?? 1,
        age: 0, life: o.life ?? 0.6, size: o.size ?? 4, rot: o.rot ?? 0, vrot: o.vrot ?? 0,
        color: o.color ?? '#ffffff', pts: o.pts ?? null,
      });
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
  ghost: number;
  hold: number;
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
const GHOST_DRAIN_PER_SEC = 0.7;
const MAX_NUMS = 6;
const side = (c: CombatantState): SideHud => ({ prevHp: c.hp, ghost: c.hp, hold: 0, pulse: 0 });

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
export function getBattleFx(state: BattleState): BattleFx {
  let fx = registry.get(state);
  if (!fx) registry.set(state, (fx = createBattleFx(state)));
  return fx;
}

export function ghostRatio(hud: SideHud, c: { hp: number; maxHp: number }): number {
  return Math.max(0, Math.min(1, Math.max(hud.ghost, c.hp) / Math.max(1, c.maxHp)));
}

let cosmicNames: Set<string> | null = null;
function isCosmicName(name: string): boolean {
  cosmicNames ??= new Set(CARD_CATALOG.filter((c) => c.rarity === 'cosmic').map((c) => c.name));
  return cosmicNames.has(name);
}

export function projectilePoint(pts: FxPoints, proj: ActiveProjectile): { x: number; y: number } {
  const startX = proj.from === 'player' ? pts.heroX + 45 : pts.villainX - 45;
  const endX = proj.from === 'player' ? pts.villainX - 45 : pts.heroX + 45;
  return { x: startX + (endX - startX) * proj.progress, y: pts.heroY - Math.sin(proj.progress * Math.PI) * 35 };
}

function wavePoints(rand: () => number, x0: number, y0: number, x1: number, y1: number, jag: number): number[] {
  const segs = 7;
  const out = [x0, y0];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = (rand() * 2 - 1) * jag * Math.sin(t * Math.PI);
    out.push(x0 + dx * t - (dy / len) * off, y0 + dy * t + (dx / len) * off);
  }
  out.push(x1, y1);
  return out;
}

/** Style-shaped hit burst on impact. */
export function emitImpact(fx: BattleFx, x: number, y: number, element: CardElement, power = 1): void {
  const r = fx.rand;
  const pool = fx.pool;
  const n = (base: number) => Math.max(2, Math.round(base * power));
  const radial = (count: number, minSp: number, spanSp: number, fn: (i: number, vx: number, vy: number) => void) => {
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const sp = minSp + r() * spanSp;
      fn(i, Math.cos(a) * sp, Math.sin(a) * sp);
    }
  };

  if (element === 'plasma') {
    for (let i = 0; i < n(14); i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.4;
      const sp = 60 + r() * 150;
      pool.spawn('ember', x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, gravity: -40, drag: 0.35, life: 0.45 + r() * 0.5, size: 2.5 + r() * 3, color: r() < 0.5 ? FX.plasmaHot : FX.plasma });
    }
    for (let i = 0; i < n(5); i++) {
      pool.spawn('smoke', x + (r() - 0.5) * 24, y - 6, { vx: (r() - 0.5) * 24, vy: -30 - r() * 30, drag: 0.5, life: 0.8 + r() * 0.5, size: 9 + r() * 7, color: FX.smoke });
    }
  } else if (element === 'gale') {
    radial(n(9), 70, 130, (_, vx, vy) =>
      pool.spawn('shard', x, y, { vx, vy, gravity: 90, drag: 0.4, life: 0.5 + r() * 0.35, size: 6 + r() * 6, rot: r() * Math.PI * 2, vrot: (r() - 0.5) * 16, color: FX.gale }),
    );
    for (let i = 0; i < n(6); i++) {
      pool.spawn('mist', x + (r() - 0.5) * 30, y + (r() - 0.5) * 20, { vx: (r() - 0.5) * 40, vy: -10 - r() * 20, drag: 0.5, life: 0.7 + r() * 0.4, size: 10 + r() * 10, color: FX.mist });
    }
  } else if (element === 'alloy') {
    pool.spawn('ring', x, y, { life: 0.38, size: 64 * power, color: FX.alloy });
    pool.spawn('ring', x, y, { life: 0.5, size: 40 * power, color: FX.alloyDeep });
    const count = n(10);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r() * 0.3;
      const sp = 220 + r() * 160;
      pool.spawn('streak', x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.08, life: 0.28 + r() * 0.12, size: 16 + r() * 14, color: FX.alloy });
    }
  } else if (element === 'sonic') {
    for (let i = 0; i < Math.max(1, Math.round(2 * power)); i++) {
      pool.spawn('bolt', x, y, {
        life: 0.16 + r() * 0.08, size: 4, color: FX.sonic,
        pts: wavePoints(r, x + (r() - 0.5) * 70, y - 120 - r() * 30, x + (r() - 0.5) * 16, y + 8, 22),
      });
    }
    pool.spawn('ring', x, y, { life: 0.32, size: 52 * power, color: FX.sonicDeep });
    radial(n(8), 90, 180, (_, vx, vy) =>
      pool.spawn('spark', x, y, { vx, vy, drag: 0.15, life: 0.18 + r() * 0.2, size: 7 + r() * 6, color: r() < 0.5 ? FX.sonic : FX.sonicDeep }),
    );
  } else {
    const palette = [FX.starGold, FX.starCyan, FX.starWhite];
    radial(n(12), 40, 120, (i, vx, vy) =>
      pool.spawn('star', x, y, { vx, vy, drag: 0.35, life: 0.6 + r() * 0.5, size: 5 + r() * 6, rot: r() * Math.PI, vrot: (r() - 0.5) * 5, color: palette[i % palette.length] }),
    );
  }
}

function emitAmbient(fx: BattleFx, state: BattleState, pts: FxPoints, dt: number): void {
  const r = fx.rand;
  const pool = fx.pool;
  const sides = [
    { key: 'hero' as const, c: state.player, x: pts.heroX, y: pts.heroY },
    { key: 'villain' as const, c: state.villain, x: pts.villainX, y: pts.villainY },
  ];
  for (const { key, c, x, y } of sides) {
    if (pool.count > MAX_PARTICLES * 0.7) continue;
    const s = c.statuses;
    const hasBurn = s.dots.some((d) => d.kind === 'burn') || s.thornsTurns > 0;
    const rate = (hasBurn ? 12 : 0) + (s.empowers.length > 0 ? 10 : 0);
    if (rate > 0) {
      fx.ambient[key] += rate * dt;
      while (fx.ambient[key] >= 1) {
        fx.ambient[key] -= 1;
        pool.spawn('ember', x + (r() - 0.5) * 44, y + 38 - r() * 30, {
          vx: (r() - 0.5) * 18, vy: -34 - r() * 40, gravity: -10, drag: 0.7, life: 0.6 + r() * 0.5, size: 2 + r() * 2.5, color: r() < 0.5 ? FX.plasmaHot : FX.plasma,
        });
      }
    }
    if (s.dots.some((d) => d.kind === 'storm') || s.bombs.length > 0) {
      fx.ambient.bolt[key] -= dt;
      if (fx.ambient.bolt[key] <= 0) {
        fx.ambient.bolt[key] = 0.5 + r() * 0.6;
        const ax = x + (r() - 0.5) * 60;
        pool.spawn('bolt', ax, y, { life: 0.14, size: 2.5, color: FX.sonic, pts: wavePoints(r, ax + (r() - 0.5) * 30, y - 70, ax, y + 30, 12) });
        for (let i = 0; i < 3; i++) {
          const a = r() * Math.PI * 2;
          pool.spawn('spark', ax, y + 20, { vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, drag: 0.1, life: 0.2, size: 6, color: FX.sonicDeep });
        }
      }
    }
    if ((s.barrier || s.smallShieldTurns > 0) && r() < dt * 3) {
      const a = r() * Math.PI * 2;
      pool.spawn('mist', x + Math.cos(a) * 46, y + Math.sin(a) * 52, { vx: Math.cos(a) * 8, vy: -8, drag: 0.6, life: 0.7, size: 5 + r() * 4, color: FX.gale });
    }
    if (s.regenTurns > 0 && r() < dt * 4) {
      pool.spawn('mist', x + (r() - 0.5) * 50, y + 40, { vy: -28, drag: 0.8, life: 0.9, size: 4 + r() * 3, color: FX.heal });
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
  if (hud.hold > 0) hud.hold -= dt;
  else if (hud.ghost > c.hp) hud.ghost = Math.max(c.hp, hud.ghost - c.maxHp * GHOST_DRAIN_PER_SEC * dt);
  hud.pulse = Math.max(0, hud.pulse - dt * 2.2);
  return delta;
}

export function updateBattleFx(fx: BattleFx, state: BattleState, pts: FxPoints, dtRaw: number, motionOk: boolean): void {
  const dt = Math.max(0, Math.min(MAX_DT, dtRaw));
  const heroDelta = stepHud(fx.hero, state.player, dt, motionOk);
  const villainDelta = stepHud(fx.villain, state.villain, dt, motionOk);

  if (!motionOk) {
    fx.seen = state.projectiles.slice();
    fx.nums.length = 0;
    return;
  }

  if (heroDelta > 0 && fx.nums.length < MAX_NUMS) fx.nums.push({ x: pts.heroX - 30, y: pts.heroY - 36, text: `+${heroDelta}`, age: 0 });
  if (villainDelta > 0 && fx.nums.length < MAX_NUMS) fx.nums.push({ x: pts.villainX + 30, y: pts.villainY - 36, text: `+${villainDelta}`, age: 0 });

  for (const p of fx.seen) {
    if (state.projectiles.includes(p)) continue;
    const toVillain = p.from === 'player';
    const hit = toVillain ? state.villainFlashTimer > 0 : state.playerFlashTimer > 0;
    emitImpact(fx, toVillain ? pts.villainX - 45 : pts.heroX + 45, pts.heroY - 10, isCosmicName(p.label) ? 'cosmic' : p.element, hit ? 1 : 0.55);
  }
  fx.seen = state.projectiles.slice();

  fx.trail += dt;
  if (fx.trail >= 0.03) {
    fx.trail = 0;
    for (const p of state.projectiles) {
      if (fx.pool.count > MAX_PARTICLES * 0.8) break;
      const at = projectilePoint(pts, p);
      const cardColor = ELEMENTS[p.element].color;
      fx.pool.spawn('spark', at.x, at.y, { vx: (fx.rand() - 0.5) * 12, vy: 6, drag: 0.2, life: 0.22, size: 6, color: cardColor });
    }
  }

  emitAmbient(fx, state, pts, dt);
  fx.pool.step(dt);
  for (let i = fx.nums.length - 1; i >= 0; i--) {
    fx.nums[i].age += dt;
    if (fx.nums[i].age > 0.9) fx.nums.splice(i, 1);
  }
}

const GLOW_KINDS: ReadonlySet<ParticleKind> = new Set(['ember', 'spark', 'star', 'mist', 'bolt', 'ring']);

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  const t = p.age / p.life;
  const a = Math.max(0, t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4);
  switch (p.kind) {
    case 'ember':
    case 'smoke':
    case 'mist': {
      ctx.globalAlpha = p.kind === 'ember' ? a : (p.kind === 'smoke' ? 0.4 : 0.28) * (1 - t);
      ctx.fillStyle = p.color;
      const r = p.kind === 'ember' ? Math.max(0.5, p.size * (1 - t * 0.6)) : p.size * (1 + t * (p.kind === 'smoke' ? 1.4 : 0.8));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shard':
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
    case 'ring':
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1 + 6 * (1 - t);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, p.size * (1 - Math.pow(1 - t, 3))), 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'streak':
    case 'spark': {
      const sp = Math.hypot(p.vx, p.vy) || 1;
      const len = p.size * (p.kind === 'streak' ? 1 - t : 1 - t * 0.7);
      ctx.globalAlpha = p.kind === 'streak' ? 1 - t : a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.kind === 'streak' ? 3 : 2;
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
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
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
        ctx.strokeStyle = pass === 0 ? FX.sonicDeep : '#ffffff';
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

export function drawBattleFx(ctx: CanvasRenderingContext2D, fx: BattleFx): void {
  if (fx.pool.count === 0 && fx.nums.length === 0) return;
  ctx.save();
  for (const additive of [false, true]) {
    ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
    for (const p of fx.pool.items) {
      if (p.alive && GLOW_KINDS.has(p.kind) === additive) drawParticle(ctx, p);
    }
  }
  ctx.restore();
}
