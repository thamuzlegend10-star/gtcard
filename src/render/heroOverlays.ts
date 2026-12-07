import type { ItemKind, ItemLook } from '../game/items';

export type HeroLook = Partial<Record<ItemKind, ItemLook>>;

const INK = '#16120f';
const PAPER = '#f4ecd8';

type Ctx = CanvasRenderingContext2D;

function poly(ctx: Ctx, pts: [number, number][]): void {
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

/** Drawn first so it sits behind the shield. */
export function drawCape(ctx: Ctx, look: ItemLook): void {
  const body = (): void => {
    switch (look.shape) {
      case 'short':
        poly(ctx, [[-36, -34], [36, -34], [54, 22], [-54, 22]]);
        break;
      case 'long':
        poly(ctx, [[-36, -34], [36, -34], [60, 66], [-60, 66]]);
        break;
      case 'tattered':
        poly(ctx, [[-36, -34], [36, -34], [58, 66], [38, 52], [24, 70], [8, 54], [-8, 72], [-24, 54], [-40, 70], [-58, 66]]);
        break;
      case 'pointed':
        poly(ctx, [[-36, -34], [36, -34], [58, 40], [0, 76], [-58, 40]]);
        break;
      case 'scarf':
        poly(ctx, [[-30, -34], [30, -34], [34, -22], [-34, -22]]);
        break;
      case 'wings':
        poly(ctx, [[-30, -40], [-76, -62], [-70, -10], [-64, 30], [-30, 8]]);
        break;
      default:
        break;
    }
  };
  if (!LOOK_KNOWN.cape.has(look.shape)) return;
  shadowed(ctx, body, look.c1);
  if (look.shape === 'wings') {
    shadowed(ctx, () => poly(ctx, [[30, -40], [76, -62], [70, -10], [64, 30], [30, 8]]), look.c1);
  }
  if (look.shape === 'scarf') {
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
    default:
      break;
  }
  ctx.restore();
}

export function drawHair(ctx: Ctx, look: ItemLook): void {
  const c1 = look.c1;
  switch (look.shape) {
    case 'spikes':
      shadowed(ctx, () => poly(ctx, [[-20, -14], [-24, -34], [-12, -26], [-8, -42], [0, -28], [8, -42], [12, -26], [24, -34], [20, -14], [0, -24]]), c1);
      break;
    case 'mohawk':
      shadowed(ctx, () => poly(ctx, [[-6, -24], [-8, -46], [0, -38], [8, -46], [6, -24]]), c1);
      break;
    case 'bob':
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -8, 24, Math.PI * 1.05, Math.PI * 1.95);
        ctx.lineTo(24, 6);
        ctx.lineTo(18, 6);
        ctx.lineTo(16, -14);
        ctx.lineTo(-16, -14);
        ctx.lineTo(-18, 6);
        ctx.lineTo(-24, 6);
        ctx.closePath();
      }, c1);
      break;
    case 'long':
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -8, 24, Math.PI * 1.05, Math.PI * 1.95);
        ctx.lineTo(26, 34);
        ctx.lineTo(16, 34);
        ctx.lineTo(16, -14);
        ctx.lineTo(-16, -14);
        ctx.lineTo(-16, 34);
        ctx.lineTo(-26, 34);
        ctx.closePath();
      }, c1);
      break;
    case 'ponytail':
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -8, 23, Math.PI * 1.05, Math.PI * 1.95);
        ctx.lineTo(16, -14);
        ctx.lineTo(-16, -14);
        ctx.closePath();
      }, c1);
      shadowed(ctx, () => poly(ctx, [[20, -22], [40, -20], [46, 4], [30, -6]]), c1);
      break;
    case 'hood':
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -6, 26, Math.PI * 0.95, Math.PI * 2.05);
        ctx.lineTo(18, -12);
        ctx.lineTo(-18, -12);
        ctx.closePath();
      }, c1);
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
  const eyes = (): void => {
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(-14, -11);
    ctx.lineTo(-3, -9);
    ctx.lineTo(-13, -5);
    ctx.closePath();
    ctx.moveTo(14, -11);
    ctx.lineTo(3, -9);
    ctx.lineTo(13, -5);
    ctx.closePath();
    ctx.fill();
  };
  switch (look.shape) {
    case 'domino':
      shadowed(ctx, () => ctx.roundRect(-22, -16, 44, 14, 6), look.c1);
      eyes();
      break;
    case 'full':
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -6, 20, 0, Math.PI * 2);
      }, look.c1);
      eyes();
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
      eyes();
      break;
    default:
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
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(-58, 8, 18, 0, Math.PI * 2);
      }, look.c1);
      ctx.strokeStyle = look.c2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-58, 8, 9, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'staff':
      shadowed(ctx, () => ctx.rect(-60, -40, 6, 88), look.c1);
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(-57, -46, 9, 0, Math.PI * 2);
      }, look.c2);
      break;
    case 'hammer':
      shadowed(ctx, () => ctx.rect(-60, -18, 6, 70), look.c2);
      shadowed(ctx, () => ctx.roundRect(-72, -34, 30, 20, 4), look.c1);
      break;
    case 'disc':
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(-58, 6, 17, 0, Math.PI * 2);
      }, look.c1);
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(-58, 6, 6, 0, Math.PI * 2);
      }, look.c2);
      break;
    default:
      break;
  }
}

export function drawBadge(ctx: Ctx, look: ItemLook, cx = -29, cy = 10): void {
  ctx.save();
  ctx.translate(cx, cy);
  switch (look.shape) {
    case 'star': {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 10 : 4.5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      shadowed(ctx, () => poly(ctx, pts), look.c1);
      break;
    }
    case 'circle':
      shadowed(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
      }, look.c1);
      ctx.fillStyle = look.c2;
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'bolt':
      shadowed(ctx, () => poly(ctx, [[3, -11], [-7, 1], [-1, 1], [-4, 11], [7, -2], [1, -2]]), look.c1);
      break;
    case 'shield':
      shadowed(ctx, () => poly(ctx, [[-9, -9], [9, -9], [8, 3], [0, 11], [-8, 3]]), look.c1);
      break;
    case 'crest':
      shadowed(ctx, () => poly(ctx, [[0, -11], [10, -4], [7, 9], [0, 12], [-7, 9], [-10, -4]]), look.c1);
      ctx.fillStyle = look.c2;
      ctx.fillRect(-2, -5, 4, 12);
      break;
    case 'diamond':
      shadowed(ctx, () => poly(ctx, [[0, -11], [9, 0], [0, 11], [-9, 0]]), look.c1);
      break;
    default:
      break;
  }
  ctx.restore();
}

const LOOK_KNOWN = {
  cape: new Set(['short', 'long', 'tattered', 'pointed', 'scarf', 'wings']),
};
