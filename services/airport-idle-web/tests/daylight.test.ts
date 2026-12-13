import { describe, expect, it } from 'vitest';
import { CYCLE_DAYS, daylight } from '../src/game/daylight';
import { DAY_LEN } from '../src/sim/config';

describe('day and night', () => {
  it('starts bright, gets dark in the evening and returns to bright', () => {
    const at = (f: number) => daylight(1 + Math.floor(f * CYCLE_DAYS), (f * CYCLE_DAYS % 1) * DAY_LEN);
    expect(at(0).color).toBe(0xffffff); expect(at(0.3).night).toBe(0);
    expect(at(0.8).night).toBeGreaterThan(.9); expect(at(0.8).color).not.toBe(0xffffff);
    expect(at(0.999).night).toBeLessThan(.1);
  });
  it('is smooth: neighbouring moments never jump', () => {
    let prev = daylight(1, 0).night;
    for (let t = 1; t < CYCLE_DAYS * DAY_LEN; t++) { const n = daylight(1 + Math.floor(t / DAY_LEN), t % DAY_LEN).night; expect(Math.abs(n - prev)).toBeLessThan(.08); prev = n; }
  });
  it('repeats every cycle', () => {
    expect(daylight(1, 40).night).toBeCloseTo(daylight(1 + CYCLE_DAYS, 40).night);
  });
});
