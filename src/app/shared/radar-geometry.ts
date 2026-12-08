/** One feeling's share of a radar shape, in unit coordinates (x right, y up, radius 1). */
export interface RadarSlice {
  /** The point on this feeling's axis. */
  point: [number, number];
  /** Centre, half-way to the previous point, the point, half-way to the next point. */
  fill: [number, number][];
  /** The outline part that belongs to this feeling: half-way in, the point, half-way out. */
  edge: [number, number][];
}

/**
 * Splits a radar polygon into one slice per axis, so each feeling can be drawn in its own colour.
 * Values are 0..1; axis 0 points up and the axes go clockwise.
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
    return { point: p, fill: [[0, 0], prev, p, next], edge: [prev, p, next] };
  });
}
