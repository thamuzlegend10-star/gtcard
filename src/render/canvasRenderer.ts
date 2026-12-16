import { getCardById } from '../game/cards';
import { ELEMENTS } from '../game/elements';
import { describeStatuses } from '../game/state';
import type { BattleState } from '../game/types';
import {
  COMIC,
  drawCleanArenaBackdrop,
  drawHeroLogoCharacter,
  drawVectorElementEmblem,
  drawVillainLogoCharacter,
} from './vectorEmblems';
import type { HeroLook } from './heroOverlays';

export const VIRTUAL_W = 1100;
export const VIRTUAL_H = 340;

const FONT_DISPLAY = '"Lilita One", "Archivo Black", Impact, sans-serif';
const FONT_BODY = '"Rubik", "Nunito", "Poppins", system-ui, sans-serif';
const FONT_COMIC = '"Bangers", "Lilita One", "Archivo Black", Impact, sans-serif';
const FONT_STAT = '"Space Grotesk", "Rubik", system-ui, sans-serif';

/** The game sets flash timers to this many seconds when a hit lands. */
const HIT_FLASH_SECONDS = 0.25;

const HERO_BAR = '#6bbf7a';
const VILLAIN_BAR = '#d94f4f';

export function getStageTransform(viewW: number, viewH: number) {
  const scale = Math.min(viewW / VIRTUAL_W, viewH / VIRTUAL_H);
  const offsetX = (viewW - VIRTUAL_W * scale) / 2;
  const offsetY = (viewH - VIRTUAL_H * scale) / 2;
  return { scale, offsetX, offsetY };
}

/** Phones get their own stage: taller than wide, so characters and text can be drawn bigger. */
export const COMPACT_MAX_W = 560;
export const COMPACT_W = 330;

export interface BattleLayout {
  compact: boolean;
  scale: number;
  offsetX: number;
  offsetY: number;
  heroX: number;
  heroY: number;
  villainX: number;
  villainY: number;
  centerX: number;
  turnY: number;
  calloutY: number;
  calloutSize: number;
  bubbleW: number;
  bubbleX: number;
  bubbleY: number;
  seenX: number;
  seenY: number;
  barW: number;
  /** Where the floor line sits, as a share of the stage height. */
  floorRatio: number;
}

export function getBattleLayout(viewW: number, viewH: number): BattleLayout {
  if (viewW >= COMPACT_MAX_W) {
    const { scale, offsetX, offsetY } = getStageTransform(viewW, viewH);
    return {
      compact: false, scale, offsetX, offsetY,
      heroX: 250, heroY: 175, villainX: 850, villainY: 175,
      centerX: VIRTUAL_W / 2, turnY: 46, calloutY: 160, calloutSize: 40,
      bubbleW: 236, bubbleX: 850 - 118, bubbleY: 28, seenX: 850, seenY: 100, barW: 156, floorRatio: 0.78,
    };
  }
  const scale = viewW / COMPACT_W;
  const vh = viewH / scale;
  const heroX = 82;
  const villainX = COMPACT_W - 82;
  // Feet stand on the floor line the backdrop draws at floorRatio of the height; bars and chips sit below the feet.
  const floorRatio = 0.88;
  const y0 = Math.max(175, vh * floorRatio - 105);
  const by = y0 - 147;
  const bubbleW = 210;
  return {
    compact: true, scale, offsetX: 0, offsetY: 0,
    heroX, heroY: y0, villainX, villainY: y0,
    centerX: COMPACT_W / 2, turnY: y0 - 78, calloutY: Math.max(24, by - 6), calloutSize: 22,
    bubbleW, bubbleX: COMPACT_W - 8 - bubbleW - 3, bubbleY: by, seenX: COMPACT_W - 105, seenY: by + 74, barW: 136, floorRatio,
  };
}

/** Text with a thick outline so it reads on both paper and ink. */
function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  outline: string,
  outlineWidth: number,
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = outlineWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawUniqueHealthBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  hp: number,
  maxHp: number,
  fillColor: string,
  label: string,
  alignRight = false,
): void {
  ctx.save();

  const h = 20;
  const skew = 8;

  // Ink body with a hard offset shadow
  ctx.fillStyle = COMIC.ink;
  ctx.beginPath();
  ctx.moveTo(x + skew + 3, y + 3);
  ctx.lineTo(x + w + skew + 3, y + 3);
  ctx.lineTo(x + w + 3, y + h + 3);
  ctx.lineTo(x + 3, y + h + 3);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w + skew, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = COMIC.ink;
  ctx.fill();

  // Track
  ctx.fillStyle = COMIC.surface;
  ctx.beginPath();
  ctx.moveTo(x + skew + 3, y + 3);
  ctx.lineTo(x + w + skew - 3, y + 3);
  ctx.lineTo(x + w - 3, y + h - 3);
  ctx.lineTo(x + 3, y + h - 3);
  ctx.closePath();
  ctx.fill();

  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  if (ratio > 0) {
    const fillW = (w - 6) * ratio;
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(x + skew + 3, y + 3);
    ctx.lineTo(x + skew + 3 + fillW, y + 3);
    ctx.lineTo(x + 3 + fillW, y + h - 3);
    ctx.lineTo(x + 3, y + h - 3);
    ctx.closePath();
    ctx.fill();
  }

  // Notches, one per life point (capped so they stay legible)
  ctx.strokeStyle = 'rgba(22, 18, 15, 0.45)';
  ctx.lineWidth = 2;
  const notches = Math.min(maxHp, 12);
  for (let i = 1; i < notches; i++) {
    const nx = x + (w / notches) * i;
    ctx.beginPath();
    ctx.moveTo(nx + skew * 0.8, y + 3);
    ctx.lineTo(nx + 1, y + h - 3);
    ctx.stroke();
  }

  // Shrink the label until it clears the HP readout on the other side of the bar.
  const hpText = `${hp}/${maxHp}`;
  ctx.font = `bold 16px ${FONT_STAT}`;
  const hpWidth = ctx.measureText(hpText).width;
  const labelRoom = w + skew - hpWidth - 14;
  let labelSize = 20;
  ctx.font = `${labelSize}px ${FONT_COMIC}`;
  while (labelSize > 10 && ctx.measureText(label).width > labelRoom) {
    labelSize -= 1;
    ctx.font = `${labelSize}px ${FONT_COMIC}`;
  }
  // Still too wide (a wide fallback font): cut the name rather than run into the HP readout.
  while (label.length > 3 && ctx.measureText(label).width > labelRoom) {
    label = label.slice(0, -2).trimEnd() + '…';
  }
  ctx.textAlign = alignRight ? 'right' : 'left';
  const labelX = alignRight ? x + w + skew : x + skew;
  outlinedText(ctx, label, labelX, y - 7, COMIC.ink, COMIC.paper, 4);

  ctx.font = `bold 16px ${FONT_STAT}`;

  ctx.textAlign = alignRight ? 'left' : 'right';
  const hpX = alignRight ? x + 2 : x + w + skew - 2;
  outlinedText(ctx, hpText, hpX, y - 7, COMIC.ink, COMIC.paper, 4);

  ctx.restore();
}

function drawStatusChips(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  tags: string[],
  bg: string,
): void {
  if (tags.length === 0) return;
  ctx.save();
  ctx.font = `bold 10px ${FONT_BODY}`;
  const visible = tags.slice(0, 3);
  const chipW = 92;
  const gap = 6;
  let cx = centerX - (visible.length * chipW + (visible.length - 1) * gap) / 2;

  for (const label of visible) {
    ctx.fillStyle = COMIC.ink;
    ctx.beginPath();
    ctx.roundRect(cx - 2, y - 2, chipW + 4, 20, 4);
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(cx, y, chipW, 16, 2);
    ctx.fill();

    ctx.fillStyle = COMIC.ink;
    ctx.textAlign = 'center';
    ctx.fillText(label.toUpperCase(), cx + chipW / 2, y + 12);
    cx += chipW + gap;
  }
  ctx.restore();
}

/**
 * Comic impact burst ("POW", "BAM") at (x, y). `t` runs 0 to 1 over the burst's life:
 * it pops in, holds, then fades out. Pure drawing; callers decide when to show it.
 */
function drawBurstWord(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  word: 'POW' | 'BAM' | 'ZAP',
  t: number,
): void {
  const p = Math.max(0, Math.min(1, t));
  const pop = 1 - Math.pow(1 - p, 3);
  const scale = 0.6 + 0.55 * pop;
  const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;

  const spikes = 12;
  const outer = 58;
  const inner = 38;
  const star = (): void => {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / spikes;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';

  ctx.save();
  ctx.translate(4, 4);
  ctx.fillStyle = COMIC.ink;
  star();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = COMIC.accent;
  ctx.strokeStyle = COMIC.ink;
  ctx.lineWidth = 3;
  star();
  ctx.fill();
  ctx.stroke();

  ctx.font = `46px ${FONT_COMIC}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  outlinedText(ctx, word, 0, 2, COMIC.surface, COMIC.ink, 7);

  ctx.restore();
}

export function renderBattleCanvas(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  viewW: number,
  viewH: number,
  look: HeroLook = {},
): void {
  ctx.save();

  if (state.shakeTimer > 0) {
    const sx = Math.round((Math.random() * 2 - 1) * 5);
    const sy = Math.round((Math.random() * 2 - 1) * 5);
    ctx.translate(sx, sy);
  }

  const L = getBattleLayout(viewW, viewH);
  const motionOk = typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const arenaTime = motionOk ? performance.now() / 1000 : 0;
  drawCleanArenaBackdrop(ctx, viewW, viewH, L.floorRatio, arenaTime, state.villainAccent ?? COMIC.accent);
  ctx.translate(L.offsetX, L.offsetY);
  ctx.scale(L.scale, L.scale);

  const { heroX, heroY, villainX, villainY } = L;

  // Turn indicator
  ctx.textAlign = 'center';
  ctx.font = `32px ${FONT_COMIC}`;
  outlinedText(ctx, `TURN ${state.turn}`, L.compact ? heroX : L.centerX, L.turnY, COMIC.ink, COMIC.paper, 5);

  if (!L.compact) {
    ctx.font = `bold 12px ${FONT_BODY}`;
    ctx.fillStyle = COMIC.muted;
    ctx.fillText('SIMULTANEOUS CARD CLASH', L.centerX, 66);
  }

  // Hero character
  ctx.fillStyle = 'rgba(22, 18, 15, 0.28)';
  ctx.beginPath();
  ctx.ellipse(heroX, heroY + 54, 38, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.playerFlashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    drawHeroLogoCharacter(ctx, heroX, heroY, look);
    ctx.restore();
  } else {
    drawHeroLogoCharacter(ctx, heroX, heroY, look);
  }

  drawUniqueHealthBar(
    ctx,
    heroX - L.barW / 2,
    heroY + 72,
    L.barW,
    state.player.hp,
    state.player.maxHp,
    HERO_BAR,
    'HERO',
    false,
  );
  drawStatusChips(ctx, heroX, heroY + 100, describeStatuses(state.player.statuses), COMIC.surface);

  // Villain character
  ctx.fillStyle = 'rgba(22, 18, 15, 0.28)';
  ctx.beginPath();
  ctx.ellipse(villainX, villainY + 54, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.villainFlashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    drawVillainLogoCharacter(ctx, villainX, villainY, state.villainAccent, state.villainTier);
    ctx.restore();
  } else {
    drawVillainLogoCharacter(ctx, villainX, villainY, state.villainAccent, state.villainTier);
  }

  // Villain tier badge
  if (!L.compact) {
    ctx.font = `19px ${FONT_COMIC}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, state.villainTier, villainX, 17, COMIC.ink, COMIC.paper, 4);
  }

  // Villain intent speech bubble (hidden ??? unless Super Speed reveals it)
  {
    const bx = L.bubbleX;
    const by = L.bubbleY;
    const bw = L.bubbleW;
    const bh = 46;

    // Ink outline: bubble plus tail, drawn first so the fill sits inside it
    ctx.fillStyle = COMIC.ink;
    ctx.beginPath();
    ctx.roundRect(bx - 3, by - 3, bw + 6, bh + 6, 9);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(villainX - 10, by + bh);
    ctx.lineTo(villainX + 10, by + bh);
    ctx.lineTo(villainX, by + bh + 15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COMIC.surface;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(villainX - 6, by + bh - 1);
    ctx.lineTo(villainX + 6, by + bh - 1);
    ctx.lineTo(villainX, by + bh + 9);
    ctx.closePath();
    ctx.fill();

    const revealed = state.player.statuses.superSpeedRevealNext && state.villainPendingSlot >= 0;
    if (revealed) {
      const pendingCard = getCardById(state.villain.hand[state.villainPendingSlot]);
      const meta = ELEMENTS[pendingCard.element];
      const el = pendingCard.element === 'cosmic' ? 'muscle' : pendingCard.element;
      drawVectorElementEmblem(ctx, el, bx + 24, by + 23, 13);
      ctx.font = `bold 12px ${FONT_BODY}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = COMIC.ink;
      ctx.fillText(`NEXT: ${pendingCard.name}`, bx + 46, by + 18);
      ctx.fillStyle = meta.darkColor;
      ctx.fillText(`${meta.label} (SUPER SPEED!)`, bx + 46, by + 35);
    } else {
      ctx.fillStyle = COMIC.ink;
      ctx.beginPath();
      ctx.arc(bx + 24, by + 23, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COMIC.surface;
      ctx.font = `19px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('?', bx + 24, by + 29);

      ctx.font = `bold 12px ${FONT_BODY}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = COMIC.ink;
      ctx.fillText('NEXT MOVE: ???', bx + 46, by + 18);
      ctx.fillStyle = COMIC.muted;
      ctx.fillText('HIDDEN (USE SUPER SPEED)', bx + 46, by + 35);
    }
  }

  // Seen history below the speech bubble
  if (state.villainSeenHistory.length > 0) {
    const recent = state.villainSeenHistory.slice(-2).join(' | ');
    ctx.font = `bold 11px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, `SEEN: ${recent}`, L.seenX, L.seenY, COMIC.ink, COMIC.paper, 4);
  }

  drawUniqueHealthBar(
    ctx,
    villainX - L.barW / 2,
    villainY + 72,
    L.barW,
    state.villain.hp,
    state.villain.maxHp,
    VILLAIN_BAR,
    state.villainName.toUpperCase(),
    true,
  );
  drawStatusChips(ctx, villainX, villainY + 100, describeStatuses(state.villain.statuses), COMIC.paperDeep);

  // Projectiles
  for (const proj of state.projectiles) {
    const startX = proj.from === 'player' ? heroX + 45 : villainX - 45;
    const endX = proj.from === 'player' ? villainX - 45 : heroX + 45;
    const px = startX + (endX - startX) * proj.progress;
    const py = heroY - Math.sin(proj.progress * Math.PI) * 35;

    drawVectorElementEmblem(ctx, proj.element, px, py, 16);
  }

  // Impact bursts, driven by the hit-flash timers the game already sets on damage
  if (state.villainFlashTimer > 0) {
    drawBurstWord(ctx, villainX - 78, heroY - 46, 'POW', 1 - state.villainFlashTimer / HIT_FLASH_SECONDS);
  }
  if (state.playerFlashTimer > 0) {
    drawBurstWord(ctx, heroX + 78, heroY - 46, 'BAM', 1 - state.playerFlashTimer / HIT_FLASH_SECONDS);
  }

  // Floating damage texts
  for (const ft of state.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.font = `32px ${FONT_COMIC}`;
    ctx.textAlign = 'center';
    const fx = L.compact ? (ft.x > VIRTUAL_W / 2 ? villainX + (ft.x - 850) : heroX + (ft.x - 250)) : ft.x;
    const fy = L.compact ? heroY + (ft.y - 175) : ft.y;
    outlinedText(ctx, ft.text, fx, fy, ft.color, COMIC.ink, 6);
    ctx.restore();
  }

  // Center callout
  if (state.calloutTimer > 0 && state.callout) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.calloutTimer * 1.4);
    ctx.font = `${Math.round(L.calloutSize * 1.15)}px ${FONT_COMIC}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, state.callout, L.centerX, L.calloutY, state.calloutColor, COMIC.ink, L.compact ? 6 : 8);
    ctx.restore();
  }

  ctx.restore();
}
