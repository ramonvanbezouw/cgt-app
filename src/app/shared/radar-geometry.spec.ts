import { RADAR_ZERO, radarSlices, scoreRadius } from './radar-geometry';

describe('scoreRadius', () => {
  it('puts 0 on the zero ring and 10 on the edge', () => {
    expect(scoreRadius(0)).toBeCloseTo(RADAR_ZERO);
    expect(scoreRadius(10)).toBeCloseTo(1);
  });

  it('puts 5 half-way between the zero ring and the edge', () => {
    expect(scoreRadius(5)).toBeCloseTo((RADAR_ZERO + 1) / 2);
  });

  it('clamps scores outside 0..10', () => {
    expect(scoreRadius(-3)).toBeCloseTo(RADAR_ZERO);
    expect(scoreRadius(12)).toBeCloseTo(1);
  });
});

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

  it('keeps a zero score on the zero ring, not in the centre', () => {
    const s = radarSlices([0, 0, 0, 0, 0].map(scoreRadius));
    expect(s[0].point[0]).toBeCloseTo(0);
    expect(s[0].point[1]).toBeCloseTo(RADAR_ZERO);
  });
});
