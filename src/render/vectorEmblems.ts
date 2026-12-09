import type { CardElement } from '../game/elements';
import { drawBadge, drawCape, drawHair, drawMask, drawSuitPattern, drawWeapon } from './heroOverlays';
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

/**
 * Draws a crisp vector elemental emblem (no pixel art).
 */
export function drawVectorElementEmblem(
  ctx: CanvasRenderingContext2D,
  el: CardElement,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (el) {
    case 'fire': {
      ctx.fillStyle = '#ff6b2b';
      ctx.strokeStyle = '#16120f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.quadraticCurveTo(size * 0.9, -size * 0.2, size * 0.65, size * 0.65);
      ctx.quadraticCurveTo(0, size * 1.05, -size * 0.65, size * 0.65);
      ctx.quadraticCurveTo(-size * 0.9, -size * 0.2, 0, -size);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffbe2e';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.45);
      ctx.quadraticCurveTo(size * 0.4, 0, size * 0.28, size * 0.45);
      ctx.quadraticCurveTo(0, size * 0.65, -size * 0.28, size * 0.45);
      ctx.quadraticCurveTo(-size * 0.4, 0, 0, -size * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'ice': {
      ctx.fillStyle = '#66d9e8';
      ctx.strokeStyle = '#16120f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.72, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e3fafc';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.55);
      ctx.lineTo(size * 0.32, 0);
      ctx.lineTo(0, size * 0.55);
      ctx.lineTo(-size * 0.32, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'muscle': {
      ctx.fillStyle = '#37b24d';
      ctx.strokeStyle = '#16120f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-size * 0.65, -size * 0.55, size * 1.3, size * 1.1, size * 0.3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8ce99a';
      ctx.beginPath();
      ctx.roundRect(-size * 0.4, -size * 0.32, size * 0.8, size * 0.36, size * 0.14);
      ctx.fill();
      break;
    }
    case 'lightning': {
      ctx.fillStyle = '#ffbe2e';
      ctx.strokeStyle = '#16120f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(size * 0.2, -size);
      ctx.lineTo(-size * 0.55, size * 0.1);
      ctx.lineTo(0, size * 0.1);
      ctx.lineTo(-size * 0.2, size);
      ctx.lineTo(size * 0.55, -size * 0.1);
      ctx.lineTo(0, -size * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cosmic': {
      ctx.fillStyle = '#8fa8f5';
      ctx.strokeStyle = '#16120f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? size : size * 0.42;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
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

/**
 * Draws the Hero as an ink-outlined comic shield crest.
 */
export function drawHeroLogoCharacter(ctx: CanvasRenderingContext2D, x: number, y: number, look: HeroLook = {}): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';

  if (look.cape) drawCape(ctx, look.cape);

  const shield = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(44, -36);
    ctx.lineTo(38, 18);
    ctx.lineTo(0, 50);
    ctx.lineTo(-38, 18);
    ctx.lineTo(-44, -36);
    ctx.closePath();
  };

  hardShadow(ctx, shield);
  ctx.fillStyle = look.suit ? look.suit.c1 : COMIC.surface;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 4;
  shield();
  ctx.fill();
  if (look.suit) drawSuitPattern(ctx, look.suit, shield);
  shield();
  ctx.stroke();

  // Inner trim line
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -43);
  ctx.lineTo(35, -30);
  ctx.lineTo(30, 14);
  ctx.lineTo(0, 40);
  ctx.lineTo(-30, 14);
  ctx.lineTo(-35, -30);
  ctx.closePath();
  ctx.stroke();

  if (look.weapon) drawWeapon(ctx, look.weapon);

  // Head
  ctx.fillStyle = COMIC.paper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -6, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (look.hair) drawHair(ctx, look.hair);

  // Mask: ink band with paper eye slits (replaced by an equipped mask)
  if (look.mask) {
    drawMask(ctx, look.mask);
  } else {
  ctx.fillStyle = COMIC.ink;
  ctx.beginPath();
  ctx.roundRect(-20, -15, 40, 13, 5);
  ctx.fill();
  ctx.fillStyle = COMIC.surface;
  ctx.beginPath();
  ctx.moveTo(-14, -11);
  ctx.lineTo(-3, -9);
  ctx.lineTo(-13, -5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -11);
  ctx.lineTo(3, -9);
  ctx.lineTo(13, -5);
  ctx.closePath();
  ctx.fill();
  }

  // Collar chevron
  ctx.fillStyle = COMIC.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, 16);
  ctx.lineTo(0, 31);
  ctx.lineTo(20, 16);
  ctx.lineTo(14, 9);
  ctx.lineTo(0, 20);
  ctx.lineTo(-14, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (look.badge) drawBadge(ctx, look.badge);

  ctx.restore();
}

/**
 * Draws the Villain as a bold ink-outlined octagon crest. The accent color marks the villain.
 */
export function drawVillainLogoCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accentColor: string,
  tier: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';

  const r = 50;
  const octagon = (radius: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  hardShadow(ctx, () => octagon(r));
  ctx.fillStyle = COMIC.charcoal;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 4;
  octagon(r);
  ctx.fill();
  ctx.stroke();

  // Accent ring
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3.5;
  octagon(r - 8);
  ctx.stroke();

  // Crown for Mastermind, Supervillain and Event tiers
  if (tier !== 'VILLAIN') {
    ctx.fillStyle = COMIC.surface;
    ctx.strokeStyle = COMIC.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -26);
    ctx.lineTo(-14, -44);
    ctx.lineTo(-4, -28);
    ctx.lineTo(0, -48);
    ctx.lineTo(4, -28);
    ctx.lineTo(14, -44);
    ctx.lineTo(22, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Masked head
  ctx.fillStyle = accentColor;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 2, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Menacing eyes
  ctx.fillStyle = COMIC.surface;
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-14, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.lineTo(3, 0);
  ctx.lineTo(14, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Scowl
  ctx.fillStyle = COMIC.ink;
  ctx.beginPath();
  ctx.roundRect(-12, 11, 24, 7, 3);
  ctx.fill();

  ctx.restore();
}

let halftoneTile: CanvasPattern | null = null;

/** Halftone dot tile, built once and reused every frame. */
function getHalftonePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (halftoneTile) return halftoneTile;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 9;
  tile.height = 9;
  const g = tile.getContext('2d');
  if (!g) return null;
  g.fillStyle = 'rgba(22, 18, 15, 0.13)';
  g.beginPath();
  g.arc(4.5, 4.5, 1.4, 0, Math.PI * 2);
  g.fill();
  halftoneTile = ctx.createPattern(tile, 'repeat');
  return halftoneTile;
}

/**
 * Comic arena: paper sky with halftone dots and speed lines, ink-outlined city, ink street.
 * Drawn edge to edge in viewport pixels, before the stage transform.
 */
export function drawCleanArenaBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, floorRatio = 0.78): void {
  const floorY = Math.round(H * floorRatio);

  ctx.fillStyle = COMIC.paper;
  ctx.fillRect(0, 0, W, H);

  // Speed lines radiating from behind the fighters
  const cx = W / 2;
  const cy = floorY * 0.6;
  const R = Math.hypot(W, H);
  const wedges = 28;
  ctx.fillStyle = 'rgba(22, 18, 15, 0.05)';
  for (let i = 0; i < wedges; i++) {
    const a0 = (i * Math.PI * 2) / wedges;
    const a1 = a0 + (Math.PI / wedges) * 0.55;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
    ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
    ctx.closePath();
    ctx.fill();
  }

  const dots = getHalftonePattern(ctx);
  if (dots) {
    ctx.fillStyle = dots;
    ctx.fillRect(0, 0, W, floorY);
  }

  // City silhouette with 3px ink outline and a few lit windows
  const buildings = [
    [0.02, 0.42, 0.07],
    [0.10, 0.52, 0.08],
    [0.19, 0.36, 0.06],
    [0.72, 0.46, 0.07],
    [0.80, 0.56, 0.09],
    [0.90, 0.38, 0.08],
  ];
  ctx.lineWidth = 3;
  ctx.lineJoin = 'miter';
  for (const [rx, rh, rw] of buildings) {
    const bh = Math.round(floorY * rh);
    const bx = Math.round(W * rx);
    const bw = Math.round(W * rw);
    ctx.fillStyle = COMIC.paperDeep;
    ctx.strokeStyle = COMIC.ink;
    ctx.fillRect(bx, floorY - bh, bw, bh);
    ctx.strokeRect(bx, floorY - bh, bw, bh);
    ctx.fillStyle = 'rgba(22, 18, 15, 0.22)';
    for (let wy = floorY - bh + 12; wy < floorY - 14; wy += 22) {
      for (let wx = bx + 8; wx < bx + bw - 10; wx += 16) {
        ctx.fillRect(wx, wy, 7, 10);
      }
    }
  }

  // Street
  ctx.fillStyle = COMIC.ink;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = COMIC.paper;
  ctx.fillRect(0, floorY, W, 3);
  ctx.fillStyle = 'rgba(244, 236, 216, 0.55)';
  const laneY = Math.round(floorY + (H - floorY) * 0.55);
  for (let lx = 8; lx < W; lx += 52) {
    ctx.fillRect(lx, laneY, 28, 3);
  }
}

/**
 * Inline SVG badge glyph for an element (used in DOM markup in place of letter badges).
 * Ink-outlined flat shapes; the returned string is decorative, so it is aria-hidden.
 */
export function elementGlyphSvg(element: CardElement, size: number): string {
  const ink = '#16120f';
  const shapes: Record<CardElement, string> = {
    fire: `<path d="M12 2 C19 8 20 14 17 19 C15 22 9 22 7 19 C4 14 6 9 12 2 Z" fill="#e5484d"/><path d="M12 11 C15 14 15 17 12 19 C9 17 9 14 12 11 Z" fill="#ffbe2e" stroke="none"/>`,
    ice: `<path d="M12 2 L19 12 L12 22 L5 12 Z" fill="#66d9e8"/><path d="M12 7 L15 12 L12 17 L9 12 Z" fill="#e3fafc" stroke="none"/>`,
    muscle: `<path d="M6 10 C6 6 9 5 11 6 L12 4 L18 6 L19 13 C19 18 15 21 11 20 C7 19 5 15 6 10 Z" fill="#2f9e44"/><path d="M9 10 H15 M9 13 H15" stroke="${ink}" stroke-width="1.6" fill="none"/>`,
    lightning: `<path d="M14 2 L5 13 H11 L9 22 L19 10 H13 Z" fill="#f59f00"/>`,
    cosmic: `<path d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z" fill="#b4c4f8"/>`,
  };
  return `<svg class="el-glyph" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke="${ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${shapes[element]}</svg>`;
}
