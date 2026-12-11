import { describe, expect, test } from 'bun:test';
import { ELEMENTS } from '../game/elements';
import { cycleLinks, cycleSentence, renderCycleWheel } from './cycleWheel';

describe('cycle wheel', () => {
  test('links come from the element rules and form one closed loop of four', () => {
    const links = cycleLinks();
    expect(links).toHaveLength(4);
    for (const l of links) expect(ELEMENTS[l.from].beats).toBe(l.to);
    expect(new Set(links.map((l) => l.from)).size).toBe(4);
    expect(new Set(links.map((l) => l.to)).size).toBe(4);
    let at = links[0].from;
    for (let i = 0; i < 4; i++) at = links.find((l) => l.from === at)!.to;
    expect(at).toBe(links[0].from);
  });
  test('sentence reads in plain words', () => {
    expect(cycleSentence()).toBe('ICE beats FIRE. FIRE beats MUSCLE. MUSCLE beats LIGHTNING. LIGHTNING beats ICE.');
  });
  test('markup has a node per element, arrows, and an accessible summary', () => {
    const html = renderCycleWheel();
    for (const e of ['fire', 'ice', 'muscle', 'lightning']) expect(html).toContain(`data-el="${e}"`);
    expect((html.match(/<line /g) ?? []).length).toBe(4);
    expect(html).toContain('role="img"');
    expect(html).toContain(cycleSentence());
  });
});
