import type { CardElement } from '../game/elements';

export const COMIC = {
  ink: '#16120f',
  paper: '#f4ecd8',
  paperDeep: '#e6dcc0',
  surface: '#fffaf0',
  accent: '#e8512a',
  muted: '#5a5046',
  charcoal: '#2a231d',
} as const;

type Pt = [number, number];

export function poly(ctx: CanvasRenderingContext2D, pts: readonly Pt[]): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, sides: number, rOuter: number, rInner: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < sides * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rot + (i * Math.PI) / sides;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Draws a crisp vector emblem for the 4 combat styles + Cosmic. */
export function drawVectorElementEmblem(ctx: CanvasRenderingContext2D, el: CardElement, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 2.4;

  switch (el) {
    case 'plasma':
      ctx.fillStyle = '#e5484d';
      starPath(ctx, 3, size, size * 0.44, -Math.PI / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'gale':
      ctx.fillStyle = '#1098ad';
      poly(ctx, [[0, -size], [size * 0.85, -size * 0.1], [size * 0.2, size * 0.1], [0, size], [-size * 0.85, size * 0.1], [-size * 0.2, -size * 0.1]]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e3fafc';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'alloy':
      ctx.fillStyle = '#2f9e44';
      poly(ctx, [[0, -size], [size * 0.82, -size * 0.5], [size * 0.76, size * 0.32], [0, size], [-size * 0.76, size * 0.32], [-size * 0.82, -size * 0.5]]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8ce99a';
      poly(ctx, [[0, -size * 0.48], [size * 0.38, -size * 0.18], [0, size * 0.46], [-size * 0.38, -size * 0.18]]);
      ctx.fill();
      break;
    case 'sonic':
      ctx.fillStyle = '#f59f00';
      poly(ctx, [[-size * 0.75, -size * 0.4], [-size * 0.2, -size * 0.4], [size * 0.35, -size * 0.9], [size * 0.35, size * 0.9], [-size * 0.2, size * 0.4], [-size * 0.75, size * 0.4]]);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffbe2e';
      ctx.lineWidth = 2.4;
      for (const rad of [size * 0.58, size * 0.88]) {
        ctx.beginPath();
        ctx.arc(size * 0.28, 0, rad, -Math.PI * 0.36, Math.PI * 0.36);
        ctx.stroke();
      }
      break;
    case 'cosmic':
      ctx.fillStyle = '#8fa8f5';
      starPath(ctx, 4, size, size * 0.4, -Math.PI / 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.95, size * 0.34, -0.45, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

function hardShadow(ctx: CanvasRenderingContext2D, path: () => void, dx = 4, dy = 4): void {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = COMIC.ink;
  path();
  ctx.fill();
  ctx.restore();
}

/** Draws the Hero as an ink-outlined comic shield crest. */
export function drawHeroLogoCharacter(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';

  const shield = () => poly(ctx, [[0, -52], [44, -36], [38, 18], [0, 50], [-38, 18], [-44, -36]]);
  hardShadow(ctx, shield);
  ctx.fillStyle = COMIC.surface;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 4;
  shield();
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 2;
  poly(ctx, [[0, -43], [35, -30], [30, 14], [0, 40], [-30, 14], [-35, -30]]);
  ctx.stroke();

  ctx.fillStyle = COMIC.paper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -6, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COMIC.ink;
  ctx.beginPath();
  ctx.roundRect(-20, -15, 40, 13, 5);
  ctx.fill();

  ctx.fillStyle = COMIC.surface;
  poly(ctx, [[-14, -11], [-3, -9], [-13, -5]]);
  ctx.fill();
  poly(ctx, [[14, -11], [3, -9], [13, -5]]);
  ctx.fill();

  ctx.fillStyle = COMIC.accent;
  ctx.lineWidth = 3;
  poly(ctx, [[-20, 16], [0, 31], [20, 16], [14, 9], [0, 20], [-14, 9]]);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Draws the Villain as an ink-outlined octagon crest. */
export function drawVillainLogoCharacter(ctx: CanvasRenderingContext2D, x: number, y: number, accentColor: string, tier: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';

  const r = 50;
  const octagon = (radius: number) => starPath(ctx, 4, radius, radius, Math.PI / 8);

  hardShadow(ctx, () => octagon(r));
  ctx.fillStyle = COMIC.charcoal;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 4;
  octagon(r);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3.5;
  octagon(r - 8);
  ctx.stroke();

  if (tier !== 'VILLAIN') {
    ctx.fillStyle = COMIC.surface;
    ctx.strokeStyle = COMIC.ink;
    ctx.lineWidth = 3;
    poly(ctx, [[-22, -26], [-14, -44], [-4, -28], [0, -48], [4, -28], [14, -44], [22, -26]]);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = accentColor;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 2, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COMIC.surface;
  for (const s of [-1, 1]) {
    poly(ctx, [[16 * s, -6], [3 * s, 0], [14 * s, 5]]);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = COMIC.ink;
  ctx.beginPath();
  ctx.roundRect(-12, 11, 24, 7, 3);
  ctx.fill();
  ctx.restore();
}

let halftoneTile: CanvasPattern | null = null;
function getHalftonePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (halftoneTile) return halftoneTile;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 9;
  const g = tile.getContext('2d');
  if (!g) return null;
  g.fillStyle = 'rgba(22, 18, 15, 0.13)';
  g.beginPath();
  g.arc(4.5, 4.5, 1.4, 0, Math.PI * 2);
  g.fill();
  return (halftoneTile = ctx.createPattern(tile, 'repeat'));
}

const FAR_BUILDINGS = [
  [0.00, 0.30, 0.06], [0.07, 0.42, 0.05], [0.13, 0.26, 0.07], [0.21, 0.36, 0.05],
  [0.27, 0.48, 0.06], [0.34, 0.30, 0.08], [0.43, 0.40, 0.05], [0.49, 0.28, 0.07],
  [0.57, 0.44, 0.06], [0.64, 0.32, 0.07], [0.72, 0.38, 0.05], [0.78, 0.46, 0.07],
  [0.86, 0.28, 0.06], [0.93, 0.40, 0.07],
] as const;

const NEAR_BUILDINGS = [
  [0.02, 0.42, 0.07], [0.10, 0.52, 0.08], [0.19, 0.36, 0.06],
  [0.72, 0.46, 0.07], [0.80, 0.56, 0.09], [0.90, 0.38, 0.08],
] as const;

/** Comic arena: paper sky with halftone dots, speed lines, skyline and street. */
export function drawCleanArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorRatio = 0.78,
  t = 0,
  tint: string = COMIC.accent,
): void {
  const floorY = Math.round(H * floorRatio);
  ctx.fillStyle = COMIC.paper;
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const cy = floorY * 0.6;
  const R = Math.hypot(W, H);
  ctx.fillStyle = 'rgba(22, 18, 15, 0.05)';
  for (let i = 0; i < 28; i++) {
    const a0 = (i * Math.PI * 2) / 28;
    const a1 = a0 + (Math.PI / 28) * 0.55;
    poly(ctx, [[cx, cy], [cx + Math.cos(a0) * R, cy + Math.sin(a0) * R], [cx + Math.cos(a1) * R, cy + Math.sin(a1) * R]]);
    ctx.fill();
  }

  const dots = getHalftonePattern(ctx);
  if (dots) {
    ctx.fillStyle = dots;
    ctx.fillRect(0, 0, W, floorY);
  }

  const glow = ctx.createRadialGradient(cx, floorY, 0, cx, floorY, Math.max(W * 0.7, floorY));
  glow.addColorStop(0, tint);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, floorY);
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 252, 240, 0.55)';
  for (const [bx, phase, speed] of [[0.18, 0, 0.45], [0.84, 2.1, 0.38]] as const) {
    const sx = W * bx;
    const ang = -Math.PI / 2 + Math.sin(t * speed + phase) * 0.5;
    const len = floorY * 1.1;
    poly(ctx, [
      [sx, floorY - 8],
      [sx + Math.cos(ang - 0.085) * len, floorY - 8 + Math.sin(ang - 0.085) * len],
      [sx + Math.cos(ang + 0.085) * len, floorY - 8 + Math.sin(ang + 0.085) * len],
    ]);
    ctx.fill();
  }

  const farTile = Math.max(W, 360);
  const farOffset = -((t * 4) % farTile);
  ctx.fillStyle = 'rgba(90, 80, 70, 0.16)';
  for (let rep = 0; rep < 2; rep++) {
    for (const [rx, rh, rw] of FAR_BUILDINGS) {
      const bh = Math.round(floorY * rh);
      ctx.fillRect(Math.round(farOffset + (rep + rx) * farTile), floorY - bh, Math.round(rw * farTile), bh);
    }
  }

  ctx.save();
  ctx.translate(Math.round(Math.sin(t * 0.25) * W * 0.006), 0);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'miter';
  for (const [rx, rh, rw] of NEAR_BUILDINGS) {
    const bh = Math.round(floorY * rh);
    const bx = Math.round(W * rx);
    const bw = Math.round(W * rw);
    ctx.fillStyle = COMIC.paperDeep;
    ctx.strokeStyle = COMIC.ink;
    ctx.fillRect(bx, floorY - bh, bw, bh);
    ctx.strokeRect(bx, floorY - bh, bw, bh);
    ctx.fillStyle = 'rgba(22, 18, 15, 0.22)';
    for (let wy = floorY - bh + 12; wy < floorY - 14; wy += 22) {
      for (let wx = bx + 8; wx < bx + bw - 10; wx += 16) ctx.fillRect(wx, wy, 7, 10);
    }
  }
  ctx.restore();

  ctx.fillStyle = COMIC.ink;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = COMIC.paperDeep;
  ctx.fillRect(0, floorY, W, 9);
  ctx.fillStyle = COMIC.ink;
  for (let bxk = 6; bxk < W; bxk += 22) ctx.fillRect(bxk, floorY + 1, 2, 8);
  ctx.fillRect(0, floorY + 9, W, 2);
  ctx.fillStyle = COMIC.paper;
  ctx.fillRect(0, floorY, W, 3);
  ctx.fillStyle = 'rgba(244, 236, 216, 0.55)';
  const laneY = Math.round(floorY + (H - floorY) * 0.55);
  for (let lx = 8; lx < W; lx += 52) ctx.fillRect(lx, laneY, 28, 3);
}

const ELEMENT_PATHS: Record<CardElement, string> = {
  plasma: `<path d="M12 2 L14.8 7.8 L21 6.8 L16.2 12 L20 18.8 L12 15.6 L4 18.8 L7.8 12 L3 6.8 L9.2 7.8 Z" fill="#e5484d"/><circle cx="12" cy="12" r="3.4" fill="#ffd43b"/>`,
  gale: `<path d="M12 2 L20.5 11 L14.5 13 L12 22 L3.5 13 L9.5 11 Z" fill="#1098ad"/><circle cx="12" cy="12" r="2.6" fill="#e3fafc" stroke="none"/>`,
  alloy: `<path d="M12 2 L20 6 V14 C20 18.5 16 21 12 22 C8 21 4 18.5 4 14 V6 Z" fill="#2f9e44"/><path d="M12 7 L16 11 L12 16.5 L8 11 Z" fill="#8ce99a" stroke="none"/>`,
  sonic: `<path d="M3 9 H7 L12.5 4 V20 L7 15 H3 Z" fill="#f59f00"/><path d="M16 8.2 A5 5 0 0 1 16 15.8 M19 5.8 A8.2 8.2 0 0 1 19 18.2" fill="none"/>`,
  cosmic: `<path d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z" fill="#b4c4f8"/><ellipse cx="12" cy="12" rx="9" ry="3.2" transform="rotate(-24 12 12)" fill="none" stroke="#ffd43b" stroke-width="1.6"/>`,
};

/** Inline SVG badge glyph for a combat style (decorative, aria-hidden). */
export function elementGlyphSvg(element: CardElement, size: number): string {
  return `<svg class="el-glyph" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke="${COMIC.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${ELEMENT_PATHS[element]}</svg>`;
}

function ringPoints(n: number, rOuter: number, rInner: number, rotate = -Math.PI / 2): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rotate + (i * Math.PI) / n;
    pts.push(`${(24 + Math.cos(a) * r).toFixed(1)},${(24 + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

/** Tier crest SVG for a villain card (decorative, aria-hidden). */
export function tierCrestSvg(tier: string, size: number): string {
  const ink = COMIC.ink;
  const common = `stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"`;
  let body: string;
  switch (tier) {
    case 'MASTERMIND':
      body = `<polygon points="${ringPoints(8, 22, 15.5, -Math.PI / 2 + Math.PI / 16)}" fill="#f59f00" ${common}/><polygon points="${ringPoints(4, 8, 4, -Math.PI / 4)}" fill="${COMIC.surface}" ${common}/>`;
      break;
    case 'SUPERVILLAIN':
      body = `<polygon points="${ringPoints(5, 19, 8.2, -Math.PI / 2)}" fill="${COMIC.accent}" transform="translate(0 4) scale(1 0.92)" ${common}/><polygon points="14,12 14,4 19,8.5 24,2.5 29,8.5 34,4 34,12" fill="#f59f00" ${common}/>`;
      break;
    case 'EVENT':
      body = `<polygon points="${ringPoints(12, 22.5, 16)}" fill="${ink}" stroke="#f59f00" stroke-width="2.6" stroke-linejoin="round"/><polygon points="26,8 15,26 22.5,26 20,40 33,20 25,20" fill="#f59f00" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>`;
      break;
    default:
      body = `<polygon points="${ringPoints(6, 21.5, 21.5, 0).split(' ').filter((_, i) => i % 2 === 0).join(' ')}" fill="${COMIC.paperDeep}" ${common}/><rect x="19" y="17" width="10" height="14" rx="2" fill="${COMIC.surface}" ${common}/>`;
  }
  return `<svg class="tier-crest-svg" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
}
