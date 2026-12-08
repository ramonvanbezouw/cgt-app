import { emptyEmotions, strongestEmotion } from './models';

describe('strongestEmotion', () => {
  it('returns null when nothing was felt', () => {
    expect(strongestEmotion(emptyEmotions())).toBeNull();
  });
  it('picks the highest score, first in radar order on ties', () => {
    expect(strongestEmotion({ ...emptyEmotions(), sad: 4, angry: 7 })).toBe('angry');
    expect(strongestEmotion({ ...emptyEmotions(), afraid: 5, happy: 5 })).toBe('afraid');
  });
});
