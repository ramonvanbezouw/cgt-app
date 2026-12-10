/**
 * Geometry for the petal (rose) chart of the 5 B's. Every feeling has its own wedge ("petal")
 * from the centre; its length is the score. Petals don't touch, so nothing suggests that
 * neighbouring feelings are related (which a radar polygon did).
 * Coordinates are in units of the full radius: x right, y up. Petal 0 points up, clockwise.
 */

/** Empty space between two petals, in radians on each side of a petal. */
export const PETAL_GAP = 0.06;

/** Angle of the middle of petal i out of n, clockwise from the top. */
export function petalAngle(i: number, n: number): number {
  return (i / n) * Math.PI * 2;
}

/** Point at radius r on the given angle (clockwise from the top). */
export function polar(r: number, a: number): [number, number] {
  return [r * Math.sin(a), r * Math.cos(a)];
}

/** Length of a petal (0..1) for a 0..10 score. A 0 has no petal. */
export function petalLength(score: number): number {
  return Math.min(10, Math.max(0, score)) / 10;
}

/**
 * The outline of petal i out of n with length r (0..1) as points: centre, the outer arc
 * from start to end. Returns null for r = 0. Callers turn it into an SVG path with an arc.
 */
export function petal(
  i: number,
  n: number,
  r: number,
): { from: [number, number]; to: [number, number]; r: number } | null {
  if (r <= 0) return null;
  const half = Math.PI / n - PETAL_GAP;
  const a = petalAngle(i, n);
  return { from: polar(r, a - half), to: polar(r, a + half), r };
}

/** SVG path for a petal, given the SVG centre and the full radius in pixels. */
export function petalPath(
  i: number,
  n: number,
  score: number,
  cx: number,
  cy: number,
  R: number,
): string | null {
  const p = petal(i, n, petalLength(score));
  if (!p) return null;
  const pt = ([x, y]: [number, number]) => `${(cx + R * x).toFixed(1)} ${(cy - R * y).toFixed(1)}`;
  const rr = (R * p.r).toFixed(1);
  return `M${cx} ${cy} L${pt(p.from)} A${rr} ${rr} 0 0 1 ${pt(p.to)} Z`;
}
