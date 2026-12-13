import { describe, expect, it } from 'vitest';
import { newPlane, stepPlanes } from '../src/sim/planes';

describe('aircraft traffic', () => {
  it('two slow aircraft that meet head-on do not block each other forever', () => {
    let done = 0;
    const a = newPlane('#fff', [{ x: 0, y: 0, v: 40 }, { x: 0, y: -600, v: 40 }], () => { done++; });
    const b = newPlane('#fff', [{ x: 0, y: -600, v: 40 }, { x: 0, y: 0, v: 40 }], () => { done++; });
    for (let i = 0; i < 60 * 20; i++) stepPlanes([a, b], .05);
    expect(done).toBe(2);
  });
  it('still holds behind an aircraft that is moving slowly ahead', () => {
    const lead = newPlane('#fff', [{ x: 0, y: -100, v: 30 }, { x: 0, y: -900, v: 30 }], () => {});
    const back = newPlane('#fff', [{ x: 0, y: 0, v: 120 }, { x: 0, y: -900, v: 120 }], () => {});
    let closest = 1e9;
    for (let i = 0; i < 20 * 20; i++) { stepPlanes([lead, back], .05); closest = Math.min(closest, lead.y > back.y ? 1e9 : back.y - lead.y); }
    expect(closest).toBeGreaterThan(100);
  });
});
