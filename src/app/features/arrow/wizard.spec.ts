import { draftLayers, splitAtCore } from './wizard';

describe('downward arrow wizard', () => {
  it('stores a draft without empty answers at the end', () => {
    expect(draftLayers(['a', 'b', ' '])).toEqual(['a', 'b']);
    expect(draftLayers([''])).toEqual([]);
  });

  it('splits at the answer the user marked as the core', () => {
    expect(splitAtCore(['a ', 'b', 'Ik ben niets'], 2)).toEqual({
      layers: ['a', 'b'],
      core: 'Ik ben niets',
    });
    // Went back up and chose an earlier answer: the ones below it are dropped.
    expect(splitAtCore(['a', 'b', 'c'], 1)).toEqual({ layers: ['a'], core: 'b' });
  });
});
