const PETAL_HALF_ANGLE = 32 * Math.PI / 180;
const PETAL_SHOULDER = 0.72;
const PETAL_OFFSET = 0.03;
function petalAngle(i, n) {
  return i / n * Math.PI * 2;
}
function polar(r, a) {
  return [r * Math.sin(a), r * Math.cos(a)];
}
function petalLength(score) {
  const s = Math.min(10, Math.max(0, score)) / 10;
  return (1 - PETAL_OFFSET) * Math.sqrt(s);
}
function petalReach(score) {
  return score > 0 ? PETAL_OFFSET + petalLength(score) : 0;
}
function petal(i, n, r, offset = PETAL_OFFSET, half = PETAL_HALF_ANGLE, k = PETAL_SHOULDER) {
  if (r <= 0) return null;
  const a = petalAngle(i, n);
  const [bx, by] = polar(offset, a);
  const at = (along, side) => {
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
    tip: at(r, 0)
  };
}
function leafPath(p, cx, cy, R) {
  const pt = ([x, y]) => `${(cx + R * x).toFixed(2)} ${(cy - R * y).toFixed(2)}`;
  return `M${pt(p.base)} L${pt(p.shoulders[0])} Q${pt(p.controls[0])} ${pt(p.tip)} Q${pt(p.controls[1])} ${pt(p.shoulders[1])} Z`;
}
function petalPath(i, n, score, cx, cy, R) {
  const p = petal(i, n, score > 0 ? petalLength(score) : 0);
  return p ? leafPath(p, cx, cy, R) : null;
}
export {
  PETAL_HALF_ANGLE,
  PETAL_OFFSET,
  PETAL_SHOULDER,
  leafPath,
  petal,
  petalAngle,
  petalLength,
  petalPath,
  petalReach,
  polar
};
