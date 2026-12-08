import { CircleItem, Ring } from '../core/models';
import { miniDots } from './circle-rings';

const items = (ring: Ring, n: number): CircleItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${ring}${i}`, text: 'x', ring }));

const dist = (d: { x: number; y: number }) => Math.round(Math.hypot(d.x - 50, d.y - 50) * 10) / 10;

describe('miniDots', () => {
  it('draws one dot per item, in the ring it belongs to', () => {
    const dots = miniDots([...items('control', 2), ...items('influence', 3), ...items('none', 1)]);
    expect(dots.length).toBe(6);
    expect(dots.map(dist)).toEqual([7, 7, 22, 22, 22, 38]);
  });

  it('puts a single control item in the centre', () => {
    expect(miniDots(items('control', 1))).toEqual([expect.objectContaining({ x: 50, y: 50 })]);
  });

  it('caps the dots per ring so they stay separate dots', () => {
    const dots = miniDots([
      ...items('control', 9),
      ...items('influence', 30),
      ...items('none', 30),
    ]);
    expect(dots.length).toBe(4 + 12 + 18);
  });

  it('draws no dots for an empty circle', () => {
    expect(miniDots([])).toEqual([]);
  });
});
