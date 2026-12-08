import { radarSlices } from './radar-geometry';

describe('radarSlices', () => {
  it('gives each axis a slice from the centre through its point', () => {
    const s = radarSlices([1, 1, 1, 1, 1]);
    expect(s.length).toBe(5);
    expect(s[0].fill[0]).toEqual([0, 0]);
    expect(s[0].point[0]).toBeCloseTo(0);
    expect(s[0].point[1]).toBeCloseTo(1);
  });

  it('meets the neighbouring slices half-way', () => {
    const s = radarSlices([0.4, 0.8, 0.2, 0.6, 1]);
    for (let i = 0; i < 5; i++) {
      const next = s[(i + 1) % 5];
      expect(s[i].fill[3][0]).toBeCloseTo(next.fill[1][0]);
      expect(s[i].fill[3][1]).toBeCloseTo(next.fill[1][1]);
    }
  });

  it('collapses a zero score to the centre', () => {
    const s = radarSlices([0, 1, 1, 1, 1]);
    expect(s[0].point).toEqual([0, 0]);
  });
});
