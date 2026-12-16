import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { COMIC } from '../render/vectorEmblems';

const tokensCss = readFileSync('replica/design/tokens.css', 'utf8');
const styleCss = readFileSync('src/style.css', 'utf8');

const tokens: Record<string, string> = {};
for (const m of tokensCss.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();

function resolve(name: string): string {
  let v = tokens[name];
  const ref = v?.match(/^var\(--([a-z0-9-]+)\)$/);
  if (ref) v = resolve(ref[1]);
  return v;
}

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('color rules', () => {
  test('style.css uses tokens only: no hex or rgb literals', () => {
    const hits = [...styleCss.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g)].map((m) => m[0]);
    expect(hits).toEqual([]);
  });

  test('no purple anywhere in source or tokens', () => {
    const files = [...walk('src'), 'replica/design/tokens.css'].filter((f) => /\.(ts|css)$/.test(f) && !f.endsWith('.test.ts'));
    const bad: string[] = [];
    for (const f of files) {
      for (const m of readFileSync(f, 'utf8').matchAll(/#([0-9a-fA-F]{6})\b/g)) {
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
        if (d === 0) continue;
        const l = (mx + mn) / 2, s = d / (1 - Math.abs(2 * l - 1));
        let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h = (h * 60 + 360) % 360;
        if (h >= 250 && h <= 320 && s > 0.2) bad.push(`${f} ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('text pairs meet 4.5:1', () => {
    const pairs: [string, string][] = [
      ['color-text', 'color-surface'], ['color-text', 'color-paper'], ['color-text-muted', 'color-surface'],
      ['color-text-muted', 'color-paper'], ['color-text-muted', 'color-surface-inset'], ['color-text-muted', 'color-neutral'],
      ['color-on-accent', 'color-accent'], ['color-paper', 'color-ink'], ['color-danger', 'color-surface'],
      ['color-success', 'color-surface'], ['color-ink', 'color-success-fill'],
      ['color-ink', 'el-fire'], ['color-ink', 'el-muscle'], ['color-ink', 'el-lightning'], ['color-ink', 'el-ice'], ['color-ink', 'el-cosmic'],
      ['color-paper', 'color-midnight'], ['color-gold-light', 'color-midnight'], ['color-cyan-light', 'color-midnight'], ['color-paper', 'color-midnight-deep'], ['color-ink', 'color-gold-light'], ['color-ink', 'color-gold'],
      ['color-ink', 'rarity-common'], ['color-ink', 'rarity-uncommon'], ['color-ink', 'rarity-rare'], ['color-ink', 'rarity-epic'], ['color-ink', 'rarity-legendary'],
    ];
    const fails = pairs.filter(([fg, bg]) => contrast(resolve(fg), resolve(bg)) < 4.5).map(([a, b]) => `${a} on ${b}: ${contrast(resolve(a), resolve(b)).toFixed(2)}`);
    expect(fails).toEqual([]);
  });

  test('canvas palette matches the tokens', () => {
    expect(COMIC.ink).toBe(resolve('color-ink'));
    expect(COMIC.paper).toBe(resolve('color-paper'));
    expect(COMIC.surface).toBe(resolve('color-surface'));
    expect(COMIC.accent).toBe(resolve('color-accent'));
    expect(COMIC.muted).toBe(resolve('color-text-muted'));
  });
});

import { ELEMENTS } from '../game/elements';

describe('element colors', () => {
  test('ELEMENTS match the --el tokens', () => {
    for (const el of ['fire', 'muscle', 'lightning', 'ice', 'cosmic'] as const) {
      expect(ELEMENTS[el].color).toBe(resolve(`el-${el}`));
    }
  });
});
