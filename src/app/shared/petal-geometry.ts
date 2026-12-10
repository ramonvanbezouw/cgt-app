/**
 * Geometry for the petal chart of the 5 B's. Every feeling has its own leaf-shaped petal
 * ("druppelblad") on its own axis; its size is the score. Petals don't touch, so nothing
 * suggests that neighbouring feelings are related (which a radar polygon did).
 * The petal's AREA is proportional to the score (5 has half the area of 10), because the eye
 * reads area, not length.
 * Coordinates are in units of the full radius: x right, y up. Petal 0 points up, clockwise.
 */

/** Half the opening angle of a petal at the centre. */
export const PETAL_HALF_ANGLE = (32 * Math.PI) / 180;
/** Where the straight sides end and the curves to the tip begin, as a part of the petal length. */
export const PETAL_SHOULDER = 0.72;
/** Each petal starts this far out from the centre along its axis, which leaves an even gap. */
export const PETAL_OFFSET = 0.03;

/** Angle of the middle of petal i out of n, clockwise from the top. */
export function petalAngle(i: number, n: number): number {
  return (i / n) * Math.PI * 2;
}

/** Point at radius r on the given angle (clockwise from the top). */
export function polar(r: number, a: number): [number, number] {
  return [r * Math.sin(a), r * Math.cos(a)];
}

/**
 * Length of a petal (0..1 - offset) for a 0..10 score, so its area grows linearly with the
 * score. A 0 has no petal.
 */
export function petalLength(score: number): number {
  const s = Math.min(10, Math.max(0, score)) / 10;
  return (1 - PETAL_OFFSET) * Math.sqrt(s);
}

/** Distance from the centre to the tip of a petal for this score (units of the full radius). */
export function petalReach(score: number): number {
  return score > 0 ? PETAL_OFFSET + petalLength(score) : 0;
}

/**
 * The outline of petal i out of n with length r: its base point, the two shoulders where the
 * straight sides end, the two curve control points, and the tip. Returns null for r = 0.
 */
export function petal(
  i: number,
  n: number,
  r: number,
  offset = PETAL_OFFSET,
  half = PETAL_HALF_ANGLE,
  k = PETAL_SHOULDER,
): {
  base: [number, number];
  shoulders: [[number, number], [number, number]];
  controls: [[number, number], [number, number]];
  tip: [number, number];
} | null {
  if (r <= 0) return null;
  const a = petalAngle(i, n);
  const [bx, by] = polar(offset, a);
  // Local frame: u along the axis, v to its clockwise side.
  const at = (along: number, side: number): [number, number] => {
    const [ux, uy] = polar(1, a);
    const [vx, vy] = polar(1, a + Math.PI / 2);
    return [bx + along * ux + side * vx, by + along * uy + side * vy];
  };
  const c = Math.cos(half);
  const s = Math.sin(half);
  return {
    base: [bx, by],
    shoulders: [at(k * r * c, -k * r * s), at(k * r * c, k * r * s)],
    controls: [at(r * c, -r * s), at(r * c, r * s)],
    tip: at(r, 0),
  };
}

/** SVG path for a leaf shape, given the SVG centre and the full radius in pixels. */
export function leafPath(
  p: NonNullable<ReturnType<typeof petal>>,
  cx: number,
  cy: number,
  R: number,
): string {
  const pt = ([x, y]: [number, number]) => `${(cx + R * x).toFixed(2)} ${(cy - R * y).toFixed(2)}`;
  return (
    `M${pt(p.base)} L${pt(p.shoulders[0])} Q${pt(p.controls[0])} ${pt(p.tip)} ` +
    `Q${pt(p.controls[1])} ${pt(p.shoulders[1])} Z`
  );
}

/** SVG path for the petal of a score, given the SVG centre and the full radius in pixels. */
export function petalPath(
  i: number,
  n: number,
  score: number,
  cx: number,
  cy: number,
  R: number,
): string | null {
  const p = petal(i, n, score > 0 ? petalLength(score) : 0);
  return p ? leafPath(p, cx, cy, R) : null;
}
