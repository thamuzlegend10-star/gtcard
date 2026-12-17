import type { ItemKind, ItemLook } from '../game/items';

export type HeroLook = Partial<Record<ItemKind, ItemLook>>;

const INK = '#16120f';
const PAPER = '#f4ecd8';

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

export function poly(ctx: Ctx, pts: readonly Pt[]): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function paint(ctx: Ctx, fill: string, width = 3): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
}

function shadowed(ctx: Ctx, path: () => void, fill: string): void {
  ctx.save();
  ctx.translate(3, 3);
  path();
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
  path();
  paint(ctx, fill);
}

export function drawMaskEyes(ctx: Ctx, fill = PAPER): void {
  ctx.fillStyle = fill;
  poly(ctx, [[-14, -11], [-3, -9], [-13, -5]]);
  ctx.fill();
  poly(ctx, [[14, -11], [3, -9], [13, -5]]);
  ctx.fill();
}

const CAPE_SHAPES: Record<string, readonly Pt[]> = {
  short: [[-36, -34], [36, -34], [54, 22], [-54, 22]],
  long: [[-36, -34], [36, -34], [60, 66], [-60, 66]],
  tattered: [[-36, -34], [36, -34], [58, 66], [38, 52], [24, 70], [8, 54], [-8, 72], [-24, 54], [-40, 70], [-58, 66]],
  pointed: [[-36, -34], [36, -34], [58, 40], [0, 76], [-58, 40]],
  scarf: [[-30, -34], [30, -34], [34, -22], [-34, -22]],
  wings: [[-30, -40], [-76, -62], [-70, -10], [-64, 30], [-30, 8]],
};

/** Drawn first so it sits behind the shield. */
export function drawCape(ctx: Ctx, look: ItemLook): void {
  const pts = CAPE_SHAPES[look.shape];
  if (!pts) return;
  shadowed(ctx, () => poly(ctx, pts), look.c1);
  if (look.shape === 'wings') {
    shadowed(ctx, () => poly(ctx, pts.map(([x, y]) => [-x, y] as Pt)), look.c1);
  } else if (look.shape === 'scarf') {
    shadowed(ctx, () => poly(ctx, [[14, -24], [30, -24], [40, 40], [22, 36]]), look.c2);
  }
  ctx.strokeStyle = look.c2;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, -26);
  ctx.lineTo(30, -26);
  ctx.stroke();
}

/** Fill the shield with the suit colors and pattern. Caller has the shield path active. */
export function drawSuitPattern(ctx: Ctx, look: ItemLook, shield: () => void): void {
  ctx.save();
  shield();
  ctx.clip();
  ctx.fillStyle = look.c2;
  ctx.strokeStyle = look.c2;
  ctx.lineWidth = 6;
  switch (look.shape) {
    case 'stripe':
      for (let x = -36; x <= 36; x += 18) ctx.fillRect(x - 4, -56, 8, 110);
      break;
    case 'chevron':
      for (let y = -10; y <= 40; y += 18) {
        ctx.beginPath();
        ctx.moveTo(-44, y);
        ctx.lineTo(0, y + 18);
        ctx.lineTo(44, y);
        ctx.stroke();
      }
      break;
    case 'checker':
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) if ((r + c) % 2 === 0) ctx.fillRect(-48 + c * 16, -56 + r * 18, 16, 18);
      }
      break;
    case 'dots':
      for (let y = -30; y <= 40; y += 20) {
        for (let x = -30 + ((y / 20) % 2 === 0 ? 0 : 10); x <= 36; x += 20) {
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    case 'bolt':
      poly(ctx, [[6, -4], [-14, 26], [-2, 26], [-8, 48], [16, 16], [3, 16], [12, -4]]);
      ctx.fill();
      break;
  }
  ctx.restore();
}

export function drawHair(ctx: Ctx, look: ItemLook): void {
  const c1 = look.c1;
  const arcCap = (r: number, a0: number, a1: number, tail: readonly Pt[]) =>
    shadowed(ctx, () => {
      ctx.beginPath();
      ctx.arc(0, r === 26 ? -6 : -8, r, Math.PI * a0, Math.PI * a1);
      tail.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
    }, c1);

  switch (look.shape) {
    case 'spikes':
      shadowed(ctx, () => poly(ctx, [[-20, -14], [-24, -34], [-12, -26], [-8, -42], [0, -28], [8, -42], [12, -26], [24, -34], [20, -14], [0, -24]]), c1);
      break;
    case 'mohawk':
      shadowed(ctx, () => poly(ctx, [[-6, -24], [-8, -46], [0, -38], [8, -46], [6, -24]]), c1);
      break;
    case 'bob':
      arcCap(24, 1.05, 1.95, [[24, 6], [18, 6], [16, -14], [-16, -14], [-18, 6], [-24, 6]]);
      break;
    case 'long':
      arcCap(24, 1.05, 1.95, [[26, 34], [16, 34], [16, -14], [-16, -14], [-16, 34], [-26, 34]]);
      break;
    case 'ponytail':
      arcCap(23, 1.05, 1.95, [[16, -14], [-16, -14]]);
      shadowed(ctx, () => poly(ctx, [[20, -22], [40, -20], [46, 4], [30, -6]]), c1);
      break;
    case 'hood':
      arcCap(26, 0.95, 2.05, [[18, -12], [-18, -12]]);
      break;
    default:
      return;
  }
  ctx.strokeStyle = look.c2;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.lineTo(10, -22);
  ctx.stroke();
}

export function drawMask(ctx: Ctx, look: ItemLook): void {
  switch (look.shape) {
    case 'domino':
      shadowed(ctx, () => ctx.roundRect(-22, -16, 44, 14, 6), look.c1);
      drawMaskEyes(ctx);
      break;
    case 'full':
      shadowed(ctx, () => { ctx.beginPath(); ctx.arc(0, -6, 20, 0, Math.PI * 2); }, look.c1);
      drawMaskEyes(ctx);
      break;
    case 'visor':
      shadowed(ctx, () => ctx.roundRect(-24, -17, 48, 11, 3), look.c1);
      ctx.fillStyle = look.c2;
      ctx.fillRect(-18, -14, 12, 4);
      ctx.fillRect(6, -14, 12, 4);
      break;
    case 'skull':
      shadowed(ctx, () => ctx.roundRect(-20, -17, 40, 34, 8), look.c1);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-8, -7, 5, 0, Math.PI * 2);
      ctx.arc(8, -7, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-9, 8, 18, 3);
      break;
    case 'bandana':
      shadowed(ctx, () => poly(ctx, [[-20, -2], [20, -2], [16, 16], [0, 22], [-16, 16]]), look.c1);
      ctx.fillStyle = look.c2;
      ctx.fillRect(-12, 4, 24, 3);
      break;
    case 'jackal':
      shadowed(ctx, () => poly(ctx, [[-18, -16], [-22, -44], [-8, -22]]), look.c1);
      shadowed(ctx, () => poly(ctx, [[18, -16], [22, -44], [8, -22]]), look.c1);
      shadowed(ctx, () => poly(ctx, [[-20, -16], [20, -16], [8, 14], [-8, 14]]), look.c1);
      drawMaskEyes(ctx);
      break;
  }
}

export function drawWeapon(ctx: Ctx, look: ItemLook): void {
  switch (look.shape) {
    case 'blade':
      shadowed(ctx, () => poly(ctx, [[-62, -34], [-54, -34], [-52, 24], [-58, 32], [-64, 24]]), look.c1);
      shadowed(ctx, () => ctx.rect(-66, 24, 16, 6), look.c2);
      break;
    case 'fists':
      shadowed(ctx, () => ctx.roundRect(-70, -4, 26, 24, 8), look.c1);
      ctx.fillStyle = look.c2;
      ctx.fillRect(-66, 4, 18, 3);
      break;
    case 'shield':
      shadowed(ctx, () => { ctx.beginPath(); ctx.arc(-58, 8, 18, 0, Math.PI * 2); }, look.c1);
      ctx.strokeStyle = look.c2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-58, 8, 9, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'staff':
      shadowed(ctx, () => ctx.rect(-60, -40, 6, 88), look.c1);
      shadowed(ctx, () => { ctx.beginPath(); ctx.arc(-57, -46, 9, 0, Math.PI * 2); }, look.c2);
      break;
    case 'hammer':
      shadowed(ctx, () => ctx.rect(-60, -18, 6, 70), look.c2);
      shadowed(ctx, () => ctx.roundRect(-72, -34, 30, 20, 4), look.c1);
      break;
    case 'disc':
      shadowed(ctx, () => { ctx.beginPath(); ctx.arc(-58, 6, 17, 0, Math.PI * 2); }, look.c1);
      shadowed(ctx, () => { ctx.beginPath(); ctx.arc(-58, 6, 6, 0, Math.PI * 2); }, look.c2);
      break;
  }
}

const STAR_PTS: Pt[] = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 === 0 ? 10 : 4.5;
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

const BADGE_SHAPES: Record<string, readonly Pt[]> = {
  star: STAR_PTS,
  bolt: [[3, -11], [-7, 1], [-1, 1], [-4, 11], [7, -2], [1, -2]],
  shield: [[-9, -9], [9, -9], [8, 3], [0, 11], [-8, 3]],
  crest: [[0, -11], [10, -4], [7, 9], [0, 12], [-7, 9], [-10, -4]],
  diamond: [[0, -11], [9, 0], [0, 11], [-9, 0]],
};

export function drawBadge(ctx: Ctx, look: ItemLook, cx = -29, cy = 10): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (look.shape === 'circle') {
    shadowed(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); }, look.c1);
    ctx.fillStyle = look.c2;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (BADGE_SHAPES[look.shape]) {
    shadowed(ctx, () => poly(ctx, BADGE_SHAPES[look.shape]), look.c1);
    if (look.shape === 'crest') {
      ctx.fillStyle = look.c2;
      ctx.fillRect(-2, -5, 4, 12);
    }
  }
  ctx.restore();
}
