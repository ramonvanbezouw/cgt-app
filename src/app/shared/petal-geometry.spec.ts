import { petal, petalLength, petalPath, petalReach, PETAL_OFFSET } from './petal-geometry';

describe('petal geometry', () => {
  it('scales the area, not the length, with the score, and clamps', () => {
    expect(petalLength(0)).toBe(0);
    expect(petalLength(10)).toBeCloseTo(1 - PETAL_OFFSET);
    // Half the score, half the area: length ratio is sqrt(1/2).
    expect(petalLength(5) / petalLength(10)).toBeCloseTo(Math.SQRT1_2);
    expect(petalLength(14)).toBe(petalLength(10));
  });

  it('lets a 10 reach the full radius', () => {
    expect(petalReach(10)).toBeCloseTo(1);
    expect(petalReach(0)).toBe(0);
  });

  it('draws no petal for a 0', () => {
    expect(petal(0, 5, 0)).toBeNull();
    expect(petalPath(0, 5, 0, 50, 50, 40)).toBeNull();
  });

  it('centres petal 0 on the top axis, mirror symmetric, offset from the centre', () => {
    const p = petal(0, 5, 0.5)!;
    expect(p.base[0]).toBeCloseTo(0);
    expect(p.base[1]).toBeCloseTo(PETAL_OFFSET);
    expect(p.tip[0]).toBeCloseTo(0);
    expect(p.tip[1]).toBeCloseTo(PETAL_OFFSET + 0.5);
    expect(p.shoulders[0][0]).toBeCloseTo(-p.shoulders[1][0]);
    expect(p.controls[0][1]).toBeCloseTo(p.controls[1][1]);
  });

  it('makes a closed path with two curves to the tip', () => {
    expect(petalPath(1, 5, 7, 50, 50, 40)).toMatch(/^M.* L.* Q.* Q.* Z$/);
  });
});
