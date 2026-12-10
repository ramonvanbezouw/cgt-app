import { petal, petalLength, petalPath, PETAL_GAP } from './petal-geometry';

describe('petal geometry', () => {
  it('maps 0..10 to 0..1 and clamps', () => {
    expect(petalLength(0)).toBe(0);
    expect(petalLength(5)).toBeCloseTo(0.5);
    expect(petalLength(10)).toBe(1);
    expect(petalLength(14)).toBe(1);
  });

  it('draws no petal for a 0', () => {
    expect(petal(0, 5, 0)).toBeNull();
    expect(petalPath(0, 5, 0, 50, 50, 40)).toBeNull();
  });

  it('centres petal 0 on the top axis, leaving a gap to its neighbours', () => {
    const p = petal(0, 5, 1)!;
    expect(p.from[0]).toBeCloseTo(-p.to[0]);
    expect(p.from[1]).toBeCloseTo(p.to[1]);
    const half = Math.PI / 5 - PETAL_GAP;
    expect(p.to[0]).toBeCloseTo(Math.sin(half));
  });

  it('makes a path from the centre with an outer arc at the score length', () => {
    expect(petalPath(0, 5, 10, 50, 50, 40)).toMatch(/^M50 50 L.* A40\.0 40\.0 0 0 1 .* Z$/);
    expect(petalPath(0, 5, 5, 50, 50, 40)).toContain('A20.0 20.0');
  });
});
