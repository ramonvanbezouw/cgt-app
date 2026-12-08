import { emptyEmotions, FiveGEntry } from '../../core/models';
import { hasContent, isComplete } from './fields';

const base: FiveGEntry = {
  id: '1',
  occurredAt: '',
  createdAt: '',
  updatedAt: '',
  event: '',
  situationTags: [],
  thoughts: [],
  emotions: emptyEmotions(),
  behaviour: '',
  behaviourTags: [],
  consequenceShort: '',
  consequenceLong: '',
  incomplete: true,
  scoresLocked: false,
};

describe('5G completeness', () => {
  it('needs the situation and the short-term consequence', () => {
    expect(isComplete({ ...base, event: 'x' })).toBe(false);
    expect(isComplete({ ...base, event: 'x', consequenceShort: 'y' })).toBe(true);
  });
  it('treats an untouched record as empty, so it is not saved as a draft', () => {
    expect(hasContent(base)).toBe(false);
    expect(hasContent({ ...base, emotions: { ...emptyEmotions(), sad: 1 } })).toBe(true);
  });
});
