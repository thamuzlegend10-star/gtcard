const UNITS: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
];

/**
 * Short, fixed-width-ish text for counters. Exact with separators up to 99,999,
 * then 123K, 1.5M, 10B. Keeps pills and buttons from outgrowing the screen.
 */
export function formatCount(n: number): string {
  if (typeof n !== 'number' || Number.isNaN(n)) return '0';
  if (!Number.isFinite(n)) return n > 0 ? '999T+' : '-999T+';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(n));
  if (abs < 100_000) return sign + abs.toLocaleString('en-US');
  if (abs >= 1e15) return `${sign}999T+`;
  for (let i = 0; i < UNITS.length; i++) {
    const [size, label] = UNITS[i];
    if (abs >= size) {
      let v = abs / size;
      let unit = label;
      // 999,999 would print as 1,000K, so step up to the next unit instead
      if (Math.round(v) >= 1000 && i > 0) {
        v = abs / UNITS[i - 1][0];
        unit = UNITS[i - 1][1];
      }
      const text = v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
      return `${sign}${text}${unit}`;
    }
  }
  return sign + abs.toLocaleString('en-US');
}
