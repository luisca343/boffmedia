import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW, encodeViewState, normalizeSeed, parseViewState } from './view-state';

describe('seed and pinned view identity', () => {
  it('preserves signed 64-bit seeds without rounding', () => {
    for (const seed of ['0', '9223372036854775807', '-9223372036854775808', '9007199254740993']) expect(normalizeSeed(seed)).toBe(seed);
    for (const seed of ['9223372036854775808', '-9223372036854775809', '1e6', '1.2', 'glacier', '']) expect(normalizeSeed(seed)).toBeNull();
    expect(normalizeSeed('-000')).toBe('0');
  });
  it('uses sensible coordinates when a link has no optional fields', () => {
    expect(parseViewState('#seed=42')).toEqual({ ...DEFAULT_VIEW, seed: '42' });
  });
  it('round-trips the exact engine and seed and ignores out-of-range coordinates', () => {
    const view = { ...DEFAULT_VIEW, engine: 'hytale-0.7.2-v1-old', seed: '9007199254740993', x: -333, z: 302, zoom: -5, mode: 'zone' as const };
    expect(parseViewState(encodeViewState(view))).toEqual(view);
    expect(parseViewState('#x=Infinity&z=999999999&zoom=99&mode=unsupported')).toEqual(DEFAULT_VIEW);
  });
});
