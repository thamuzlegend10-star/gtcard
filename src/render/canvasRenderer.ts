import { getCardById } from '../game/cards';
import { ELEMENTS } from '../game/elements';
import { describeStatuses } from '../game/state';
import { drawBattleFx, getBattleFx, ghostRatio, projectilePoint, updateBattleFx } from './battleFx';
import type { SideHud } from './battleFx';
import type { BattleState, CombatantState, CombatantStatuses } from '../game/types';
import { poly } from './heroOverlays';
import type { HeroLook } from './heroOverlays';
import {
  COMIC,
  drawCleanArenaBackdrop,
  drawHeroLogoCharacter,
  drawVectorElementEmblem,
  drawVillainLogoCharacter,
} from './vectorEmblems';

export const VIRTUAL_W = 1100;
export const VIRTUAL_H = 340;

const FONT_DISPLAY = '"Lilita One", "Archivo Black", Impact, sans-serif';
const FONT_BODY = '"Rubik", "Nunito", "Poppins", system-ui, sans-serif';
const FONT_COMIC = '"Bangers", "Lilita One", "Archivo Black", Impact, sans-serif';
const FONT_STAT = '"Space Grotesk", "Rubik", system-ui, sans-serif';

const HIT_FLASH_SECONDS = 0.25;
const HERO_BAR = '#6bbf7a';
const VILLAIN_BAR = '#d94f4f';

export function getStageTransform(viewW: number, viewH: number) {
  const scale = Math.min(viewW / VIRTUAL_W, viewH / VIRTUAL_H);
  return { scale, offsetX: (viewW - VIRTUAL_W * scale) / 2, offsetY: (viewH - VIRTUAL_H * scale) / 2 };
}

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
  floorRatio: number;
}

export function getBattleLayout(viewW: number, viewH: number): BattleLayout {
  if (viewW >= COMPACT_MAX_W) {
    const { scale, offsetX, offsetY } = getStageTransform(viewW, viewH);
    return {
      compact: false, scale, offsetX, offsetY,
      heroX: 250, heroY: 175, villainX: 850, villainY: 175,
      centerX: VIRTUAL_W / 2, turnY: 46, calloutY: 160, calloutSize: 40,
      bubbleW: 236, bubbleX: 732, bubbleY: 28, seenX: 850, seenY: 100, barW: 156, floorRatio: 0.78,
    };
  }
  const scale = viewW / COMPACT_W;
  const vh = viewH / scale;
  const floorRatio = 0.88;
  const y0 = Math.max(175, vh * floorRatio - 105);
  const by = y0 - 147;
  const bubbleW = 210;
  return {
    compact: true, scale, offsetX: 0, offsetY: 0,
    heroX: 82, heroY: y0, villainX: COMPACT_W - 82, villainY: y0,
    centerX: COMPACT_W / 2, turnY: y0 - 78, calloutY: Math.max(24, by - 6), calloutSize: 22,
    bubbleW, bubbleX: COMPACT_W - 11 - bubbleW, bubbleY: by, seenX: COMPACT_W - 105, seenY: by + 74, barW: 136, floorRatio,
  };
}

function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, room: number): void {
  let size = 12;
  ctx.font = `bold ${size}px ${FONT_BODY}`;
  while (size > 9 && ctx.measureText(text).width > room) {
    size -= 0.5;
    ctx.font = `bold ${size}px ${FONT_BODY}`;
  }
  ctx.fillText(text, x, y);
}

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

function skewRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, skew: number): void {
  poly(ctx, [[x + skew, y], [x + w + skew, y], [x + w, y + h], [x, y + h]]);
}

interface BarHud {
  ghost: number;
  pulse: number;
  shield: 'ice' | 'egg' | null;
}

function barHud(hud: SideHud, c: { hp: number; maxHp: number }, st: CombatantStatuses): BarHud {
  return {
    ghost: ghostRatio(hud, c),
    pulse: hud.pulse,
    shield: st.iceBarrier ? 'ice' : st.eggShieldTurns > 0 ? 'egg' : null,
  };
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
  alignRight: boolean,
  hud: BarHud,
): void {
  ctx.save();
  const h = 20;
  const skew = 8;

  ctx.fillStyle = COMIC.ink;
  skewRect(ctx, x + 3, y + 3, w, h, skew);
  ctx.fill();
  skewRect(ctx, x, y, w, h, skew);
  ctx.fill();

  ctx.fillStyle = COMIC.surface;
  skewRect(ctx, x + 3, y + 3, w - 6, h - 6, skew);
  ctx.fill();

  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const slant = (r0: number, r1: number) => skewRect(ctx, x + 3 + (w - 6) * r0, y + 3, (w - 6) * (r1 - r0), h - 6, skew);

  if (hud.ghost > ratio + 0.002) {
    ctx.fillStyle = COMIC.paper;
    slant(ratio, hud.ghost);
    ctx.fill();
    ctx.save();
    slant(ratio, hud.ghost);
    ctx.clip();
    ctx.strokeStyle = 'rgba(232, 81, 42, 0.55)';
    ctx.lineWidth = 2;
    for (let hx = x - h; hx < x + w + skew; hx += 7) {
      ctx.beginPath();
      ctx.moveTo(hx + h, y + 3);
      ctx.lineTo(hx, y + h - 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (ratio > 0) {
    ctx.fillStyle = fillColor;
    slant(0, ratio);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 240, 0.28)';
    skewRect(ctx, x + 1, y + 3, (w - 6) * ratio, 4, skew + 2);
    ctx.fill();
  }

  if (hud.pulse > 0.01) {
    ctx.fillStyle = `rgba(255, 250, 240, ${(0.6 * hud.pulse).toFixed(3)})`;
    slant(0, ratio);
    ctx.fill();
    ctx.strokeStyle = `rgba(105, 219, 124, ${hud.pulse.toFixed(3)})`;
    ctx.lineWidth = 3;
    skewRect(ctx, x - 2, y - 2, w + 4, h + 4, skew);
    ctx.stroke();
  }

  if (hud.shield) {
    ctx.save();
    const frame = () => skewRect(ctx, x - 4, y - 4, w + 8, h + 8, skew);
    if (hud.shield === 'ice') {
      ctx.fillStyle = 'rgba(191, 244, 255, 0.32)';
      frame();
      ctx.fill();
      ctx.strokeStyle = '#7ce8ff';
      ctx.lineWidth = 2.5;
      frame();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 1; i <= 3; i++) {
        const gx = x + (w / 4) * i;
        ctx.beginPath();
        ctx.moveTo(gx + skew + 2, y - 1);
        ctx.lineTo(gx - 2, y + h + 1);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 4]);
      frame();
      ctx.stroke();
    }
    ctx.restore();
  }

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

  const hpText = `${hp}/${maxHp}`;
  ctx.font = `bold 16px ${FONT_STAT}`;
  const labelRoom = w + skew - ctx.measureText(hpText).width - 14;
  let labelSize = 20;
  ctx.font = `${labelSize}px ${FONT_COMIC}`;
  while (labelSize > 10 && ctx.measureText(label).width > labelRoom) {
    labelSize -= 1;
    ctx.font = `${labelSize}px ${FONT_COMIC}`;
  }
  while (label.length > 3 && ctx.measureText(label).width > labelRoom) {
    label = label.slice(0, -2).trimEnd() + '…';
  }
  ctx.textAlign = alignRight ? 'right' : 'left';
  outlinedText(ctx, label, alignRight ? x + w + skew : x + skew, y - 7, COMIC.ink, COMIC.paper, 4);

  ctx.font = `bold 16px ${FONT_STAT}`;
  ctx.textAlign = alignRight ? 'left' : 'right';
  outlinedText(ctx, hpText, alignRight ? x + 2 : x + w + skew - 2, y - 7, COMIC.ink, COMIC.paper, 4);
  ctx.restore();
}

function chipAccent(tag: string): string {
  const t = tag.toLowerCase();
  if (/flame|overheat/.test(t)) return ELEMENTS.fire.color;
  if (/ice|puddle|fire only|^no /.test(t)) return ELEMENTS.ice.color;
  if (/speed|enrage|regen/.test(t)) return ELEMENTS.muscle.color;
  if (/storm|overcharge|resuscitate/.test(t)) return ELEMENTS.lightning.color;
  return COMIC.charcoal;
}

function drawStatusChips(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  tags: string[],
  bg: string,
  minX: number,
  maxX: number,
): void {
  if (tags.length === 0) return;
  ctx.save();
  ctx.font = `bold 10px ${FONT_BODY}`;
  ctx.textBaseline = 'alphabetic';

  type Chip = { label: string; turns: string | null; accent: string; w: number };
  const widthOf = (label: string, turns: string | null) => Math.ceil(ctx.measureText(label).width) + 22 + (turns ? 18 : 0);
  const chips: Chip[] = tags.map((tag) => {
    const m = /^(.*?)\s*\((\d+)\)$/.exec(tag);
    const label = (m ? m[1] : tag).toUpperCase();
    const turns = m ? m[2] : null;
    return { label, turns, accent: chipAccent(tag), w: widthOf(label, turns) };
  });

  const gap = 5;
  const rowMax = Math.max(80, maxX - minX);
  const flow = (list: Chip[]): Chip[][] => {
    const out: Chip[][] = [[]];
    let rowW = 0;
    for (const c of list) {
      const row = out[out.length - 1];
      const add = (row.length ? gap : 0) + c.w;
      if (rowW + add > rowMax && row.length) {
        out.push([c]);
        rowW = c.w;
      } else {
        row.push(c);
        rowW += add;
      }
    }
    return out;
  };

  let keep = chips.length;
  let rows = flow(chips);
  while (rows.length > 2 && keep > 1) {
    keep -= 1;
    const label = `+${chips.length - keep} MORE`;
    rows = flow([...chips.slice(0, keep), { label, turns: null, accent: COMIC.muted, w: widthOf(label, null) }]);
  }

  rows.forEach((row, ri) => {
    const total = row.reduce((sum, it) => sum + it.w, 0) + gap * (row.length - 1);
    let cx = Math.max(minX, Math.min(maxX - total, centerX - total / 2));
    const cy = y + ri * 21;
    for (const it of row) {
      ctx.fillStyle = COMIC.ink;
      ctx.beginPath();
      ctx.roundRect(cx - 2, cy - 2, it.w + 4, 20, 4);
      ctx.fill();

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(cx, cy, it.w, 16, 2);
      ctx.fill();

      ctx.fillStyle = it.accent;
      ctx.fillRect(cx, cy, 7, 16);

      ctx.fillStyle = COMIC.ink;
      ctx.textAlign = 'left';
      ctx.fillText(it.label, cx + 12, cy + 12);

      if (it.turns) {
        const bx = cx + it.w - 10;
        ctx.fillStyle = COMIC.ink;
        ctx.beginPath();
        ctx.arc(bx, cy + 8, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COMIC.surface;
        ctx.font = `bold 10px ${FONT_STAT}`;
        ctx.textAlign = 'center';
        ctx.fillText(it.turns, bx, cy + 11.5);
        ctx.font = `bold 10px ${FONT_BODY}`;
      }
      cx += it.w + gap;
    }
  });
  ctx.restore();
}

function drawStatusAura(ctx: CanvasRenderingContext2D, x: number, y: number, st: CombatantStatuses, t: number): void {
  ctx.save();
  if (st.puddleTurns > 0) {
    ctx.strokeStyle = 'rgba(16, 152, 173, 0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.6 + i * 0.5) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.ellipse(x, y + 54, 22 + k * 34, 5 + k * 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (st.iceBarrier) {
    const r = 58;
    const cy = y + 4;
    ctx.fillStyle = 'rgba(191, 244, 255, 0.18)';
    ctx.strokeStyle = '#7ce8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const px = x + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r * 1.05;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const g = (t * 0.45) % 1;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.85 * Math.sin(g * Math.PI)).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55 + g * r * 1.1, cy - r * 0.7);
    ctx.lineTo(x - r * 0.85 + g * r * 1.1, cy + r * 0.1);
    ctx.stroke();
  }
  if (st.eggShieldTurns > 0) {
    ctx.fillStyle = 'rgba(255, 212, 59, 0.14)';
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -t * 18;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 50, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawBurstWord(ctx: CanvasRenderingContext2D, x: number, y: number, word: 'POW' | 'BAM' | 'ZAP', t: number): void {
  const p = Math.max(0, Math.min(1, t));
  const scale = 0.6 + 0.55 * (1 - Math.pow(1 - p, 3));
  const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
  const star = () => {
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const r = i % 2 === 0 ? 58 : 38;
      const a = (i * Math.PI) / 12;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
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

function drawFighter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shadowRx: number,
  flashTimer: number,
  drawChar: () => void,
  combatant: CombatantState,
  barColor: string,
  label: string,
  alignRight: boolean,
  hud: SideHud,
  barW: number,
  chipBg: string,
  chipMinX: number,
  chipMaxX: number,
  arenaTime: number,
): void {
  ctx.fillStyle = 'rgba(22, 18, 15, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 54, shadowRx, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  if (flashTimer > 0) ctx.globalAlpha = 0.65;
  drawChar();
  ctx.restore();

  drawStatusAura(ctx, x, y, combatant.statuses, arenaTime);
  drawUniqueHealthBar(ctx, x - barW / 2, y + 72, barW, combatant.hp, combatant.maxHp, barColor, label, alignRight, barHud(hud, combatant, combatant.statuses));
  drawStatusChips(ctx, x, y + 100, describeStatuses(combatant.statuses), chipBg, chipMinX, chipMaxX);
}

function drawBubble(ctx: CanvasRenderingContext2D, bx: number, by: number, bw: number, bh: number, vx: number, pad: number, r: number, tw: number, th: number): void {
  ctx.beginPath();
  ctx.roundRect(bx - pad, by - pad, bw + pad * 2, bh + pad * 2, r);
  ctx.fill();
  poly(ctx, [[vx - tw, by + bh - (pad === 0 ? 1 : 0)], [vx + tw, by + bh - (pad === 0 ? 1 : 0)], [vx, by + bh + th]]);
  ctx.fill();
}

export function renderBattleCanvas(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  viewW: number,
  viewH: number,
  look: HeroLook = {},
): void {
  ctx.save();
  const motionOk = typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (state.shakeTimer > 0 && motionOk) {
    ctx.translate(Math.round((Math.random() * 2 - 1) * 5), Math.round((Math.random() * 2 - 1) * 5));
  }

  const L = getBattleLayout(viewW, viewH);
  const arenaTime = motionOk ? performance.now() / 1000 : 0;
  drawCleanArenaBackdrop(ctx, viewW, viewH, L.floorRatio, arenaTime, state.villainAccent ?? COMIC.accent);
  ctx.translate(L.offsetX, L.offsetY);
  ctx.scale(L.scale, L.scale);

  const { heroX, heroY, villainX, villainY } = L;
  const nowMs = performance.now();
  const fx = getBattleFx(state);
  const fxDt = fx.lastMs === null ? 0 : (nowMs - fx.lastMs) / 1000;
  fx.lastMs = nowMs;
  updateBattleFx(fx, state, { heroX, heroY, villainX, villainY }, fxDt, motionOk);

  const chipMinX = L.compact ? 4 : 8;
  const chipMaxX = L.compact ? COMPACT_W - 4 : VIRTUAL_W - 8;

  ctx.textAlign = 'center';
  ctx.font = `32px ${FONT_COMIC}`;
  outlinedText(ctx, `TURN ${state.turn}`, L.compact ? heroX : L.centerX, L.turnY, COMIC.ink, COMIC.paper, 5);
  if (!L.compact) {
    ctx.font = `bold 12px ${FONT_BODY}`;
    ctx.fillStyle = COMIC.muted;
    ctx.fillText('SIMULTANEOUS CARD CLASH', L.centerX, 66);
  }

  drawFighter(
    ctx, heroX, heroY, 38, state.playerFlashTimer,
    () => drawHeroLogoCharacter(ctx, heroX, heroY, look),
    state.player, HERO_BAR, 'HERO', false, fx.hero, L.barW, COMIC.surface,
    chipMinX, L.compact ? COMPACT_W / 2 - 2 : heroX + 170, arenaTime,
  );
  drawFighter(
    ctx, villainX, villainY, 42, state.villainFlashTimer,
    () => drawVillainLogoCharacter(ctx, villainX, villainY, state.villainAccent, state.villainTier),
    state.villain, VILLAIN_BAR, state.villainName.toUpperCase(), true, fx.villain, L.barW, COMIC.paperDeep,
    L.compact ? COMPACT_W / 2 + 2 : villainX - 170, chipMaxX, arenaTime,
  );

  if (!L.compact) {
    ctx.font = `19px ${FONT_COMIC}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, state.villainTier, villainX, 17, COMIC.ink, COMIC.paper, 4);
  }

  // Villain intent speech bubble
  {
    const { bubbleX: bx, bubbleY: by, bubbleW: bw } = L;
    const bh = 46;
    ctx.fillStyle = COMIC.ink;
    drawBubble(ctx, bx, by, bw, bh, villainX, 3, 9, 10, 15);
    ctx.fillStyle = COMIC.surface;
    drawBubble(ctx, bx, by, bw, bh, villainX, 0, 6, 6, 9);

    const room = bw - 56;
    const revealed = state.player.statuses.superSpeedRevealNext && state.villainPendingSlot >= 0;
    if (revealed) {
      const pending = getCardById(state.villain.hand[state.villainPendingSlot]);
      const meta = ELEMENTS[pending.element];
      drawVectorElementEmblem(ctx, pending.element === 'cosmic' ? 'muscle' : pending.element, bx + 24, by + 23, 13);
      ctx.textAlign = 'left';
      ctx.fillStyle = COMIC.ink;
      fitText(ctx, `NEXT: ${pending.name}`, bx + 46, by + 18, room);
      ctx.fillStyle = meta.darkColor;
      fitText(ctx, `${meta.label} (SUPER SPEED!)`, bx + 46, by + 35, room);
    } else {
      ctx.fillStyle = COMIC.ink;
      ctx.beginPath();
      ctx.arc(bx + 24, by + 23, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COMIC.surface;
      ctx.font = `19px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('?', bx + 24, by + 29);
      ctx.textAlign = 'left';
      ctx.fillStyle = COMIC.ink;
      fitText(ctx, 'NEXT MOVE: ???', bx + 46, by + 18, room);
      ctx.fillStyle = COMIC.muted;
      fitText(ctx, 'HIDDEN (USE SUPER SPEED)', bx + 46, by + 35, room);
    }
  }

  if (state.villainSeenHistory.length > 0) {
    ctx.font = `bold 11px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, `SEEN: ${state.villainSeenHistory.slice(-2).join(' | ')}`, L.seenX, L.seenY, COMIC.ink, COMIC.paper, 4);
  }

  for (const proj of state.projectiles) {
    const at = projectilePoint({ heroX, heroY, villainX, villainY }, proj);
    drawVectorElementEmblem(ctx, proj.element, at.x, at.y, 16);
  }

  drawBattleFx(ctx, fx);

  if (state.villainFlashTimer > 0) drawBurstWord(ctx, villainX - 78, heroY - 46, 'POW', 1 - state.villainFlashTimer / HIT_FLASH_SECONDS);
  if (state.playerFlashTimer > 0) drawBurstWord(ctx, heroX + 78, heroY - 46, 'BAM', 1 - state.playerFlashTimer / HIT_FLASH_SECONDS);

  for (const ft of state.floatingTexts) {
    const age = Math.max(0, 1 - ft.alpha);
    const pop = motionOk ? 1 + 0.55 * Math.max(0, 1 - age / 0.14) : 1;
    const arc = motionOk ? (ft.x > VIRTUAL_W / 2 ? 1 : -1) * 34 * age : 0;
    const baseX = L.compact ? (ft.x > VIRTUAL_W / 2 ? villainX + (ft.x - 850) : heroX + (ft.x - 250)) : ft.x;
    const baseY = L.compact ? heroY + (ft.y - 175) : ft.y;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, ft.alpha * 1.4));
    ctx.font = `${Math.round(32 * pop)}px ${FONT_COMIC}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, ft.text, baseX + arc, baseY, ft.text.startsWith('+') ? '#8ce99a' : ft.color, COMIC.ink, 6);
    ctx.restore();
  }

  for (const n of fx.nums) {
    const k = n.age / 0.9;
    const pop = 1 + 0.5 * Math.max(0, 1 - n.age / 0.14);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.55) / 0.45);
    ctx.font = `${Math.round(30 * pop)}px ${FONT_COMIC}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, n.text, n.x, n.y - 38 * k, '#8ce99a', COMIC.ink, 6);
    ctx.restore();
  }

  if (state.calloutTimer > 0 && state.callout) {
    const since = Math.max(0, 0.9 - state.calloutTimer);
    const pop = motionOk ? 1 + 0.45 * Math.max(0, 1 - since / 0.12) : 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.calloutTimer * 1.4);
    ctx.translate(L.centerX, L.calloutY);
    ctx.rotate(motionOk ? (-3 * Math.PI) / 180 : 0);
    ctx.font = `${Math.round(L.calloutSize * 1.15 * pop)}px ${FONT_COMIC}`;
    ctx.textAlign = 'center';
    outlinedText(ctx, state.callout, 0, 0, state.calloutColor, COMIC.ink, L.compact ? 6 : 8);
    ctx.restore();
  }

  ctx.restore();
}
