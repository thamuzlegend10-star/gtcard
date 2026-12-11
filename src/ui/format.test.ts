import { describe, expect, test } from 'bun:test';
import { formatCount } from './format';

describe('formatCount', () => {
  test('small numbers get thousands separators and stay exact up to 99,999', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1234)).toBe('1,234');
    expect(formatCount(99999)).toBe('99,999');
  });
  test('big numbers shorten with K M B T', () => {
    expect(formatCount(100000)).toBe('100K');
    expect(formatCount(123456)).toBe('123K');
    expect(formatCount(1_500_000)).toBe('1.5M');
    expect(formatCount(9_999_999_999)).toBe('10B');
    expect(formatCount(2_500_000_000_000)).toBe('2.5T');
  });
  test('never rounds up into a longer unit label wrongly', () => {
    expect(formatCount(999_999)).toBe('1M');
    expect(formatCount(999_999_999)).toBe('1B');
  });
  test('bad input is shown as 0, negatives keep their sign, huge stays short', () => {
    expect(formatCount(NaN)).toBe('0');
    expect(formatCount(undefined as never)).toBe('0');
    expect(formatCount(-1500)).toBe('-1,500');
    expect(formatCount(Infinity)).toBe('999T+');
    expect(formatCount(1e30).length).toBeLessThanOrEqual(6);
  });
});
