/**
 * Victory confetti: two cannons at the bottom corners fire paper strips up and inward, which flutter
 * back down. Plain data plus a draw function, so it is easy to test and costs nothing when idle.
 * The caller decides when to start one and skips it entirely under reduced motion.
 */

export const MAX_CONFETTI = 150;
const MAX_STEP = 0.05;
const GRAVITY = 700;
const AIR_KEEP_PER_SEC = 0.1; // share of velocity kept after one second of air drag

/** Canvas-side palette, matching the gold, cyan and comic orange used across the game. */
const COLORS = ['#ffd43b', '#e8512a', '#7ce8ff', '#f4ecd8', '#69db7c', '#e0a800'] as const;

export interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  w: number;
  h: number;
  phase: number;
  color: string;
  age: number;
  life: number;
}

export interface Confetti {
  pieces: ConfettiPiece[];
}

export function createConfetti(width: number, height: number, count = 110, rand: () => number = Math.random): Confetti {
  const n = Math.max(0, Math.min(MAX_CONFETTI, Math.floor(count)));
  const pieces: ConfettiPiece[] = [];
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0;
    const aim = (left ? 1 : -1) * (180 + rand() * 520); // inward sideways speed
    pieces.push({
      x: left ? 14 + rand() * 40 : width - 14 - rand() * 40,
      y: height - rand() * 30,
      vx: aim,
      vy: -(1000 + rand() * 500),
      rot: rand() * Math.PI * 2,
      vrot: (rand() - 0.5) * 14,
      w: 7 + rand() * 6,
      h: 11 + rand() * 8,
      phase: rand() * Math.PI * 2,
      color: COLORS[Math.floor(rand() * COLORS.length)],
      age: 0,
      life: 2.8 + rand() * 1.0,
    });
  }
  return { pieces };
}

export function stepConfetti(c: Confetti, dtRaw: number): void {
  const dt = Math.max(0, Math.min(MAX_STEP, dtRaw));
  const keep = Math.pow(AIR_KEEP_PER_SEC, dt);
  for (const p of c.pieces) {
    if (p.age >= p.life) continue;
    p.age += dt;
    p.vx *= keep;
    p.vy = p.vy * keep + GRAVITY * dt;
    p.x += (p.vx + Math.sin(p.age * 6 + p.phase) * 40) * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
  }
}

export function confettiDone(c: Confetti): boolean {
  return c.pieces.every((p) => p.age >= p.life);
}

export function drawConfetti(ctx: CanvasRenderingContext2D, c: Confetti, width: number, height: number): void {
  ctx.clearRect(0, 0, width, height);
  for (const p of c.pieces) {
    if (p.age >= p.life) continue;
    const fade = Math.min(1, (p.life - p.age) / 0.5);
    // A strip tumbling in the air: its visible height narrows and widens as it turns over.
    const flip = 0.25 + 0.75 * Math.abs(Math.cos(p.age * 8 + p.phase));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, (-p.h * flip) / 2, p.w, p.h * flip);
    ctx.restore();
  }
}
