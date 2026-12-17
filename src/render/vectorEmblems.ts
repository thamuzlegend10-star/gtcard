import type { CardElement } from '../game/elements';
import { drawBadge, drawCape, drawHair, drawMask, drawMaskEyes, drawSuitPattern, drawWeapon, poly } from './heroOverlays';
import type { HeroLook } from './heroOverlays';

export type { HeroLook } from './heroOverlays';

/** Comic palette shared by the battle canvas. Mirrors replica/design/tokens.css. */
export const COMIC = {
  ink: '#16120f',
  paper: '#f4ecd8',
  paperDeep: '#e6dcc0',
  surface: '#fffaf0',
  accent: '#e8512a',
  muted: '#5a5046',
  charcoal: '#2a231d',
} as const;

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

/** Draws a crisp vector elemental emblem (no pixel art). */
export function drawVectorElementEmblem(ctx: CanvasRenderingContext2D, el: CardElement, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 2.5;

  const flame = (s: number) => {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.9, -s * 0.2, s * 0.65, s * 0.65);
    ctx.quadraticCurveTo(0, s * 1.05, -s * 0.65, s * 0.65);
    ctx.quadraticCurveTo(-s * 0.9, -s * 0.2, 0, -s);
    ctx.closePath();
  };

  switch (el) {
    case 'fire':
      ctx.fillStyle = '#ff6b2b';
      flame(size);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffbe2e';
      flame(size * 0.55);
      ctx.fill();
      break;
    case 'ice':
      ctx.fillStyle = '#66d9e8';
      poly(ctx, [[0, -size], [size * 0.72, 0], [0, size], [-size * 0.72, 0]]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e3fafc';
      poly(ctx, [[0, -size * 0.55], [size * 0.32, 0], [0, size * 0.55], [-size * 0.32, 0]]);
      ctx.fill();
      break;
    case 'muscle':
      ctx.fillStyle = '#37b24d';
      ctx.beginPath();
      ctx.roundRect(-size * 0.65, -size * 0.55, size * 1.3, size * 1.1, size * 0.3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8ce99a';
      ctx.beginPath();
      ctx.roundRect(-size * 0.4, -size * 0.32, size * 0.8, size * 0.36, size * 0.14);
      ctx.fill();
      break;
    case 'lightning':
      ctx.fillStyle = '#ffbe2e';
      poly(ctx, [[size * 0.2, -size], [-size * 0.55, size * 0.1], [0, size * 0.1], [-size * 0.2, size], [size * 0.55, -size * 0.1], [0, -size * 0.1]]);
      ctx.fill();
      ctx.stroke();
      break;
    case 'cosmic':
      ctx.fillStyle = '#8fa8f5';
      starPath(ctx, 4, size, size * 0.42, -Math.PI / 2);
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore();
}

/** Hard offset shadow under a path: fills the path in ink, shifted down-right. */
function hardShadow(ctx: CanvasRenderingContext2D, path: () => void, dx = 4, dy = 4): void {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = COMIC.ink;
  path();
  ctx.fill();
  ctx.restore();
}

/** Draws the Hero as an ink-outlined comic shield crest. */
export function drawHeroLogoCharacter(ctx: CanvasRenderingContext2D, x: number, y: number, look: HeroLook = {}): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';

  if (look.cape) drawCape(ctx, look.cape);

  const shield = () => poly(ctx, [[0, -52], [44, -36], [38, 18], [0, 50], [-38, 18], [-44, -36]]);
  hardShadow(ctx, shield);
  ctx.fillStyle = look.suit ? look.suit.c1 : COMIC.surface;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 4;
  shield();
  ctx.fill();
  if (look.suit) drawSuitPattern(ctx, look.suit, shield);
  shield();
  ctx.stroke();

  ctx.lineWidth = 2;
  poly(ctx, [[0, -43], [35, -30], [30, 14], [0, 40], [-30, 14], [-35, -30]]);
  ctx.stroke();

  if (look.weapon) drawWeapon(ctx, look.weapon);

  ctx.fillStyle = COMIC.paper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -6, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (look.hair) drawHair(ctx, look.hair);

  if (look.mask) {
    drawMask(ctx, look.mask);
  } else {
    ctx.fillStyle = COMIC.ink;
    ctx.beginPath();
    ctx.roundRect(-20, -15, 40, 13, 5);
    ctx.fill();
    drawMaskEyes(ctx, COMIC.surface);
  }

  ctx.fillStyle = COMIC.accent;
  ctx.lineWidth = 3;
  poly(ctx, [[-20, 16], [0, 31], [20, 16], [14, 9], [0, 20], [-14, 9]]);
  ctx.fill();
  ctx.stroke();

  if (look.badge) drawBadge(ctx, look.badge);
  ctx.restore();
}

/** Draws the Villain as a bold ink-outlined octagon crest. The accent color marks the villain. */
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

/** Comic arena: paper sky with halftone dots, speed lines, ink-outlined skyline and street. */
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

  // Speed lines radiating from behind the fighters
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

  // Searchlights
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

  // Far skyline (parallax 1)
  const farTile = Math.max(W, 360);
  const farOffset = -((t * 4) % farTile);
  ctx.fillStyle = 'rgba(90, 80, 70, 0.16)';
  for (let rep = 0; rep < 2; rep++) {
    for (const [rx, rh, rw] of FAR_BUILDINGS) {
      const bh = Math.round(floorY * rh);
      ctx.fillRect(Math.round(farOffset + (rep + rx) * farTile), floorY - bh, Math.round(rw * farTile), bh);
    }
  }

  // Near skyline & rooftop details (parallax 2)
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

  ctx.strokeStyle = COMIC.ink;
  ctx.fillStyle = COMIC.paperDeep;
  for (const [rx, rh, rw, kind] of [[0.10, 0.52, 0.08, 'antenna'], [0.80, 0.56, 0.09, 'tank'], [0.19, 0.36, 0.06, 'antenna'], [0.90, 0.38, 0.08, 'tank']] as const) {
    const bx = Math.round(W * rx);
    const bw = Math.round(W * rw);
    const top = floorY - Math.round(floorY * rh);
    if (kind === 'antenna') {
      const ax = bx + Math.round(bw * 0.5);
      ctx.beginPath();
      ctx.moveTo(ax, top);
      ctx.lineTo(ax, top - 26);
      ctx.moveTo(ax - 7, top - 18);
      ctx.lineTo(ax + 7, top - 18);
      ctx.stroke();
      if (Math.sin(t * 3 + rx * 10) > 0) {
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.arc(ax, top - 28, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COMIC.paperDeep;
      }
    } else {
      const tw = Math.round(bw * 0.4);
      const tx = bx + Math.round(bw * 0.3);
      ctx.fillRect(tx, top - 18, tw, 18);
      ctx.strokeRect(tx, top - 18, tw, 18);
      poly(ctx, [[tx - 2, top - 18], [tx + tw / 2, top - 28], [tx + tw + 2, top - 18]]);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Street & kerb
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
  fire: `<path d="M12 2 C19 8 20 14 17 19 C15 22 9 22 7 19 C4 14 6 9 12 2 Z" fill="#e5484d"/><path d="M12 11 C15 14 15 17 12 19 C9 17 9 14 12 11 Z" fill="#ffbe2e" stroke="none"/>`,
  ice: `<path d="M12 2 L19 12 L12 22 L5 12 Z" fill="#66d9e8"/><path d="M12 7 L15 12 L12 17 L9 12 Z" fill="#e3fafc" stroke="none"/>`,
  muscle: `<path d="M6 10 C6 6 9 5 11 6 L12 4 L18 6 L19 13 C19 18 15 21 11 20 C7 19 5 15 6 10 Z" fill="#2f9e44"/><path d="M9 10 H15 M9 13 H15" stroke="${COMIC.ink}" stroke-width="1.6" fill="none"/>`,
  lightning: `<path d="M14 2 L5 13 H11 L9 22 L19 10 H13 Z" fill="#f59f00"/>`,
  cosmic: `<path d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z" fill="#b4c4f8"/>`,
};

/** Inline SVG badge glyph for an element (decorative, aria-hidden). */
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
