import type { CardElement } from '../game/elements';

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
      ctx.strokeStyle = '#0e1d28';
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
      ctx.strokeStyle = '#0e1d28';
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
      ctx.strokeStyle = '#0e1d28';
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
      ctx.strokeStyle = '#0e1d28';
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
      ctx.fillStyle = '#9775fa';
      ctx.strokeStyle = '#0e1d28';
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

/**
 * Draws the Hero as a clean vector shield-crest character logo.
 */
export function drawHeroLogoCharacter(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);

  // Outer Crest Shield
  ctx.fillStyle = '#1d4b66';
  ctx.strokeStyle = '#0e1d28';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(44, -36);
  ctx.lineTo(38, 18);
  ctx.lineTo(0, 50);
  ctx.lineTo(-38, 18);
  ctx.lineTo(-44, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner Gold Trim
  ctx.strokeStyle = '#ffbe2e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(36, -30);
  ctx.lineTo(31, 14);
  ctx.lineTo(0, 41);
  ctx.lineTo(-31, 14);
  ctx.lineTo(-36, -30);
  ctx.closePath();
  ctx.stroke();

  // Hero Head Silhouette
  ctx.fillStyle = '#fff9e8';
  ctx.beginPath();
  ctx.arc(0, -6, 20, 0, Math.PI * 2);
  ctx.fill();

  // Visor Mask
  ctx.fillStyle = '#228be6';
  ctx.strokeStyle = '#0e1d28';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-18, -14, 36, 12, 4);
  ctx.fill();
  ctx.stroke();

  // Glowing Visor Eyes
  ctx.fillStyle = '#ffbe2e';
  ctx.fillRect(-11, -10, 8, 4);
  ctx.fillRect(3, -10, 8, 4);

  // Collar / Cape Chevron
  ctx.fillStyle = '#e03131';
  ctx.beginPath();
  ctx.moveTo(-20, 16);
  ctx.lineTo(0, 30);
  ctx.lineTo(20, 16);
  ctx.lineTo(14, 10);
  ctx.lineTo(0, 20);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the Villain as a bold geometric character emblem.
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

  // Outer Octagon / Boss Crest
  const r = 50;
  ctx.fillStyle = '#123044';
  ctx.strokeStyle = '#0e1d28';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accent Ring
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const px = Math.cos(a) * (r - 8);
    const py = Math.sin(a) * (r - 8);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Villain Horns / Crown for Mastermind & Supervillain
  if (tier !== 'VILLAIN') {
    ctx.fillStyle = '#ffbe2e';
    ctx.strokeStyle = '#0e1d28';
    ctx.lineWidth = 2.5;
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

  // Stylized Masked Head
  ctx.fillStyle = accentColor;
  ctx.strokeStyle = '#0e1d28';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 2, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sharp Menacing Eyes
  ctx.fillStyle = '#fff9e8';
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-14, 5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.lineTo(3, 0);
  ctx.lineTo(14, 5);
  ctx.closePath();
  ctx.fill();

  // Scowl / Chin Guard
  ctx.fillStyle = '#0e1d28';
  ctx.beginPath();
  ctx.roundRect(-12, 10, 24, 7, 3);
  ctx.fill();

  ctx.restore();
}

export function drawCleanArenaBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const floorY = Math.round(H * 0.78);

  // Clean layered sky & architectural silhouette (smooth vector, edge-to-edge)
  ctx.fillStyle = '#255e7d';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#2d6d90';
  ctx.fillRect(0, Math.round(floorY * 0.52), W, floorY - Math.round(floorY * 0.52));

  // Clean vector city skyline scaled to stage width
  ctx.fillStyle = '#1b4760';
  const buildings = [
    [0.02, 0.42, 0.07],
    [0.10, 0.52, 0.08],
    [0.19, 0.36, 0.06],
    [0.72, 0.46, 0.07],
    [0.80, 0.56, 0.09],
    [0.90, 0.38, 0.08],
  ];
  for (const [rx, rh, rw] of buildings) {
    const bh = Math.round(floorY * rh);
    ctx.fillRect(Math.round(W * rx), floorY - bh, Math.round(W * rw), bh);
  }

  // Clean arena floor deck
  ctx.fillStyle = '#14364b';
  ctx.fillRect(0, floorY, W, H - floorY);

  ctx.fillStyle = '#96cbe6';
  ctx.fillRect(0, floorY, W, 3);
}
