import { toggled } from './lists';

describe('toggled', () => {
  it('adds a missing item at the end and takes out one that is there', () => {
    expect(toggled(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
    expect(toggled(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });

  it('leaves the original list alone', () => {
    const list = ['a'];
    toggled(list, 'b');
    expect(list).toEqual(['a']);
  });
});
