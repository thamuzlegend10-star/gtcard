import { ELEMENTS, type ElementType } from '../game/elements';
import { elementGlyphSvg } from '../render/vectorEmblems';

export interface CycleLink {
  from: ElementType;
  to: ElementType;
}

// Clockwise from the top: each style beats the next around the ring.
const ORDER: ElementType[] = ['gale', 'plasma', 'alloy', 'sonic'];
const POS: Record<ElementType, [number, number]> = {
  gale: [50, 14],
  plasma: [86, 50],
  alloy: [50, 86],
  sonic: [14, 50],
};

export function cycleLinks(): CycleLink[] {
  return ORDER.map((from) => ({ from, to: ELEMENTS[from].beats as ElementType }));
}

export function cycleSentence(): string {
  return cycleLinks()
    .map((l) => `${ELEMENTS[l.from].label} beats ${ELEMENTS[l.to].label}.`)
    .join(' ');
}

/** Four combat styles on a ring. Arrows point to what each style beats. */
export function renderCycleWheel(): string {
  const arrows = cycleLinks()
    .map(({ from, to }) => {
      const [x1, y1] = POS[from];
      const [x2, y2] = POS[to];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      return `<line x1="${(x1 + ux * 14).toFixed(1)}" y1="${(y1 + uy * 14).toFixed(1)}" x2="${(x2 - ux * 17).toFixed(1)}" y2="${(y2 - uy * 17).toFixed(1)}" marker-end="url(#cw-head)"/>`;
    })
    .join('');
  const nodes = ORDER.map((e) => {
    const [x, y] = POS[e];
    return `<div class="cw-node" data-el="${e}" style="left:${x}%;top:${y}%;--el-color:${ELEMENTS[e].color}">${elementGlyphSvg(e, 26)}<span>${ELEMENTS[e].label}</span></div>`;
  }).join('');
  return `<div class="cycle-wheel" role="img" aria-label="${cycleSentence()}">
    <svg class="cw-arrows" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs><marker id="cw-head" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" class="cw-head"/></marker></defs>
      ${arrows}
    </svg>
    ${nodes}
    <span class="cw-center">BEATS</span>
  </div>`;
}
