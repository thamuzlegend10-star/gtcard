import { getCardById } from '../game/cards';
import { ELEMENTS } from '../game/elements';
import { describeStatuses } from '../game/state';
import type { BattleState } from '../game/types';
import {
  drawCleanArenaBackdrop,
  drawHeroLogoCharacter,
  drawVectorElementEmblem,
  drawVillainLogoCharacter,
} from './vectorEmblems';

export const VIRTUAL_W = 1100;
export const VIRTUAL_H = 340;

export function getStageTransform(viewW: number, viewH: number) {
  const scale = Math.min(viewW / VIRTUAL_W, viewH / VIRTUAL_H);
  const offsetX = (viewW - VIRTUAL_W * scale) / 2;
  const offsetY = (viewH - VIRTUAL_H * scale) / 2;
  return { scale, offsetX, offsetY };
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

  const h = 18;
  const skew = 8;

  ctx.fillStyle = '#0e1d28';
  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w + skew, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#123044';
  ctx.beginPath();
  ctx.moveTo(x + skew + 2, y + 3);
  ctx.lineTo(x + w + skew - 3, y + 3);
  ctx.lineTo(x + w - 2, y + h - 3);
  ctx.lineTo(x + 3, y + h - 3);
  ctx.closePath();
  ctx.fill();

  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  if (ratio > 0) {
    const fillW = (w - 5) * ratio;
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(x + skew + 2, y + 3);
    ctx.lineTo(x + skew + 2 + fillW, y + 3);
    ctx.lineTo(x + 3 + fillW, y + h - 3);
    ctx.lineTo(x + 3, y + h - 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x + skew + 2, y + 3);
    ctx.lineTo(x + skew + 2 + fillW, y + 3);
    ctx.lineTo(x + skew + fillW, y + 7);
    ctx.lineTo(x + skew, y + 7);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(14, 29, 40, 0.45)';
  ctx.lineWidth = 2;
  const notches = Math.min(maxHp, 12);
  for (let i = 1; i < notches; i++) {
    const nx = x + (w / notches) * i;
    ctx.beginPath();
    ctx.moveTo(nx + skew * 0.8, y + 3);
    ctx.lineTo(nx + 1, y + h - 3);
    ctx.stroke();
  }

  ctx.font = 'bold 12px "Rubik", "Century Gothic", sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  const labelX = alignRight ? x + w + skew : x + skew;
  ctx.fillStyle = '#0e1d28';
  ctx.fillText(label, labelX + 1, y - 6);
  ctx.fillStyle = '#fff9e8';
  ctx.fillText(label, labelX, y - 7);

  ctx.textAlign = alignRight ? 'left' : 'right';
  const hpX = alignRight ? x + 2 : x + w + skew - 2;
  ctx.fillStyle = '#ffbe2e';
  ctx.fillText(`${hp}/${maxHp}`, hpX, y - 7);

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
  ctx.font = 'bold 10px "Rubik", "Century Gothic", sans-serif';
  const visible = tags.slice(0, 3);
  const chipW = 92;
  const gap = 6;
  let cx = centerX - (visible.length * chipW + (visible.length - 1) * gap) / 2;

  for (const label of visible) {
    ctx.fillStyle = '#0e1d28';
    ctx.beginPath();
    ctx.roundRect(cx - 1, y - 1, chipW + 2, 18, 4);
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(cx, y, chipW, 16, 3);
    ctx.fill();

    ctx.fillStyle = '#0e1d28';
    ctx.textAlign = 'center';
    ctx.fillText(label.toUpperCase(), cx + chipW / 2, y + 12);
    cx += chipW + gap;
  }
  ctx.restore();
}

export function renderBattleCanvas(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  viewW: number,
  viewH: number,
): void {
  ctx.save();

  if (state.shakeTimer > 0) {
    const sx = Math.round((Math.random() * 2 - 1) * 5);
    const sy = Math.round((Math.random() * 2 - 1) * 5);
    ctx.translate(sx, sy);
  }

  drawCleanArenaBackdrop(ctx, viewW, viewH);

  const { scale, offsetX, offsetY } = getStageTransform(viewW, viewH);
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  const heroX = 250;
  const heroY = 175;
  const villainX = 850;
  const villainY = 175;

  // Center VS / Turn indicator
  ctx.textAlign = 'center';
  ctx.font = '800 13px "Rubik", "Century Gothic", sans-serif';
  ctx.fillStyle = '#0e1d28';
  ctx.fillText(`TURN ${state.turn}`, VIRTUAL_W / 2 + 1, 46);
  ctx.fillStyle = '#ffbe2e';
  ctx.fillText(`TURN ${state.turn}`, VIRTUAL_W / 2, 45);

  ctx.font = 'bold 12px "Rubik", "Century Gothic", sans-serif';
  ctx.fillStyle = '#c8e4f4';
  ctx.fillText('SIMULTANEOUS CARD CLASH', VIRTUAL_W / 2, 66);

  // Hero character
  ctx.fillStyle = 'rgba(14, 29, 40, 0.35)';
  ctx.beginPath();
  ctx.ellipse(heroX, heroY + 52, 38, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.playerFlashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    drawHeroLogoCharacter(ctx, heroX, heroY);
    ctx.restore();
  } else {
    drawHeroLogoCharacter(ctx, heroX, heroY);
  }

  drawUniqueHealthBar(
    ctx,
    heroX - 82,
    heroY + 72,
    156,
    state.player.hp,
    state.player.maxHp,
    '#6ee787',
    'HERO',
    false,
  );
  drawStatusChips(ctx, heroX, heroY + 98, describeStatuses(state.player.statuses), '#ffd43b');

  // Villain character
  ctx.fillStyle = 'rgba(14, 29, 40, 0.35)';
  ctx.beginPath();
  ctx.ellipse(villainX, villainY + 52, 42, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.villainFlashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    drawVillainLogoCharacter(ctx, villainX, villainY, state.villainAccent, state.villainTier);
    ctx.restore();
  } else {
    drawVillainLogoCharacter(ctx, villainX, villainY, state.villainAccent, state.villainTier);
  }

  // Villain Tier Badge
  ctx.font = 'bold 11px "Rubik", "Century Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0e1d28';
  ctx.fillText(state.villainTier, villainX + 1, 18);
  ctx.fillStyle = '#ffbe2e';
  ctx.fillText(state.villainTier, villainX, 17);

  // Villain Intent Speech Bubble (Hidden ??? unless Super Speed reveals!)
  {
    const bx = villainX - 118;
    const by = 28;
    const bw = 236;
    const bh = 46;

    ctx.fillStyle = '#0e1d28';
    ctx.beginPath();
    ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, 6);
    ctx.fill();

    ctx.fillStyle = '#fff9e8';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 4);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(villainX - 6, by + bh);
    ctx.lineTo(villainX + 6, by + bh);
    ctx.lineTo(villainX, by + bh + 8);
    ctx.closePath();
    ctx.fill();

    const revealed = state.player.statuses.superSpeedRevealNext && state.villainPendingSlot >= 0;
    if (revealed) {
      const pendingCard = getCardById(state.villain.hand[state.villainPendingSlot]);
      const meta = ELEMENTS[pendingCard.element];
      const el = pendingCard.element === 'cosmic' ? 'muscle' : pendingCard.element;
      drawVectorElementEmblem(ctx, el, bx + 24, by + 23, 13);
      ctx.font = 'bold 12px "Rubik", "Century Gothic", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0e1d28';
      ctx.fillText(`NEXT: ${pendingCard.name}`, bx + 46, by + 18);
      ctx.fillStyle = meta.darkColor;
      ctx.fillText(`${meta.label} (SUPER SPEED!)`, bx + 46, by + 35);
    } else {
      ctx.fillStyle = '#1d4b66';
      ctx.beginPath();
      ctx.arc(bx + 24, by + 23, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffbe2e';
      ctx.font = '800 15px "Rubik", "Century Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', bx + 24, by + 28);

      ctx.font = 'bold 12px "Rubik", "Century Gothic", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0e1d28';
      ctx.fillText('NEXT MOVE: ???', bx + 46, by + 18);
      ctx.fillStyle = '#486072';
      ctx.fillText('HIDDEN (USE SUPER SPEED)', bx + 46, by + 35);
    }
  }

  // Seen history below speech bubble
  if (state.villainSeenHistory.length > 0) {
    const recent = state.villainSeenHistory.slice(-2).join(' | ');
    ctx.font = 'bold 11px "Rubik", "Century Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0e1d28';
    ctx.fillText(`SEEN: ${recent}`, villainX + 1, 95);
    ctx.fillStyle = '#c8e4f4';
    ctx.fillText(`SEEN: ${recent}`, villainX, 94);
  }

  drawUniqueHealthBar(
    ctx,
    villainX - 78,
    villainY + 72,
    156,
    state.villain.hp,
    state.villain.maxHp,
    '#ff6b6b',
    state.villainName.toUpperCase(),
    true,
  );
  drawStatusChips(ctx, villainX, villainY + 98, describeStatuses(state.villain.statuses), '#ffa8a8');

  // Projectiles
  for (const proj of state.projectiles) {
    const startX = proj.from === 'player' ? heroX + 45 : villainX - 45;
    const endX = proj.from === 'player' ? villainX - 45 : heroX + 45;
    const px = startX + (endX - startX) * proj.progress;
    const py = heroY - Math.sin(proj.progress * Math.PI) * 35;

    drawVectorElementEmblem(ctx, proj.element, px, py, 16);
  }

  // Floating Damage Texts
  for (const ft of state.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.font = '800 22px "Rubik", "Century Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0e1d28';
    ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Center Callout
  if (state.calloutTimer > 0 && state.callout) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.calloutTimer * 1.4);
    ctx.font = '800 28px "Rubik", "Century Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0e1d28';
    ctx.fillText(state.callout, VIRTUAL_W / 2 + 2, 162);
    ctx.fillStyle = state.calloutColor;
    ctx.fillText(state.callout, VIRTUAL_W / 2, 160);
    ctx.restore();
  }

  ctx.restore();
}
