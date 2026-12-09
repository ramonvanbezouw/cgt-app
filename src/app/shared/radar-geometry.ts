/** One feeling's share of a radar shape, in unit coordinates (x right, y up, radius 1). */
export interface RadarSlice {
  /** The point on this feeling's axis. */
  point: [number, number];
  /** Centre, half-way to the previous point, the point, half-way to the next point. */
  fill: [number, number][];
}

/**
 * Radius (as a share of the full radius) where a score of 0 sits. The scale starts at this
 * inner "zero ring" instead of the centre, so a feeling scored 0 still has a visible point and
 * the shape stays one closed polygon when neighbouring feelings are 0 too.
 */
export const RADAR_ZERO = 0.15;

/** Maps a 0..10 score onto the radar radius (0..1), starting at the zero ring. */
export function scoreRadius(score: number): number {
  const s = Math.min(10, Math.max(0, score));
  return RADAR_ZERO + ((1 - RADAR_ZERO) * s) / 10;
}

/**
 * Splits a radar polygon into one slice per axis, so each feeling can be drawn in its own colour.
 * Values are radii 0..1 (see scoreRadius); axis 0 points up and the axes go clockwise.
 */
export function radarSlices(values: number[]): RadarSlice[] {
  const n = values.length;
  const pts = values.map((v, i): [number, number] => {
    const a = (i / n) * Math.PI * 2;
    return [v * Math.sin(a), v * Math.cos(a)];
  });
  const mid = (a: [number, number], b: [number, number]): [number, number] => [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
  return pts.map((p, i) => {
    const prev = mid(pts[(i + n - 1) % n], p);
    const next = mid(p, pts[(i + 1) % n]);
    return { point: p, fill: [[0, 0], prev, p, next] };
  });
}
