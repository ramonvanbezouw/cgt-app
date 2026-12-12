import { isCircle, isExperiment } from './validate';

const circle = {
  id: 'c1',
  topic: 'Werk',
  entryId: null,
  items: [{ id: 'i1', text: 'Mijn planning', ring: 'control' }],
  steps: [{ id: 's1', itemId: 'i1', text: 'Agenda maken', done: false }],
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  incomplete: false,
};

const experiment = {
  id: 'x1',
  entryId: 'e1',
  thoughtId: 't1',
  challengeId: null,
  thought: 'Ze vinden me saai',
  stage: 'planned',
  createdAt: '2026-12-01T10:00:00Z',
};

describe('record checks for links', () => {
  it('accepts a circle, with or without a record', () => {
    expect(isCircle(circle)).toBe(true);
    expect(isCircle({ ...circle, entryId: 'e1' })).toBe(true);
    const { entryId: _, ...older } = circle;
    expect(isCircle(older)).toBe(true);
  });

  it('refuses a circle whose items or steps the pages would trip over', () => {
    expect(isCircle({ ...circle, items: [null] })).toBe(false);
    expect(isCircle({ ...circle, items: [{ id: 'i1' }] })).toBe(false);
    expect(isCircle({ ...circle, steps: [{ id: 's1', text: 'x' }] })).toBe(false);
    expect(isCircle({ ...circle, entryId: 42 })).toBe(false);
  });

  it('accepts an experiment with links, without, or from before links existed', () => {
    expect(isExperiment(experiment)).toBe(true);
    expect(isExperiment({ ...experiment, entryId: null, thoughtId: null })).toBe(true);
    const { entryId: _e, thoughtId: _t, challengeId: _c, ...older } = experiment;
    expect(isExperiment(older)).toBe(true);
  });

  it('refuses an experiment whose link is not an id', () => {
    expect(isExperiment({ ...experiment, entryId: 7 })).toBe(false);
    expect(isExperiment({ ...experiment, challengeId: {} })).toBe(false);
  });
});
