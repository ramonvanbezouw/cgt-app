import { Challenge, Experiment } from '../../core/models';
import { buildTrail } from './trail-model';

const scores = { ashamed: 0, afraid: 8, sad: 0, angry: 0, happy: 0 };
const challenge = {
  id: 'c1',
  entryId: 'e1',
  thoughtId: 't1',
  thoughtText: 'Ze vinden me saai',
  beliefBefore: 85,
  beliefAfter: 60,
  emotionsBefore: scores,
  emotionsAfter: { ...scores, afraid: 4 },
  incomplete: false,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
} as Challenge;

function exp(id: string, patch: Partial<Experiment>): Experiment {
  return {
    id,
    entryId: null,
    thoughtId: null,
    challengeId: null,
    stage: 'planned',
    beliefAfter: 0,
    doneAt: null,
    createdAt: '2026-12-02T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z',
    ...patch,
  } as Experiment;
}

describe('buildTrail', () => {
  it('without experiments ends at the challenge', () => {
    const t = buildTrail(challenge, undefined, []);
    expect(t.beliefLatest).toBe(60);
    expect(t.done).toEqual({ fiveG: true, challenge: true, experiment: false, outcome: false });
    expect(t.entry).toBeNull();
  });

  it('collects experiments on the same thought and takes the latest finished belief', () => {
    const xs = [
      exp('x2', {
        challengeId: 'c1',
        stage: 'planned',
        createdAt: '2026-12-05T10:00:00Z',
        updatedAt: '2026-12-05T10:00:00Z',
      }),
      exp('x1', {
        entryId: 'e1',
        thoughtId: 't1',
        stage: 'done',
        beliefAfter: 30,
        doneAt: '2026-12-04T10:00:00Z',
      }),
      exp('other', { entryId: 'e1', thoughtId: 't2', stage: 'done', beliefAfter: 5 }),
    ];
    const t = buildTrail(challenge, undefined, xs);
    expect(t.experiments.map((x) => x.id)).toEqual(['x1', 'x2']);
    expect(t.beliefLatest).toBe(30);
    expect(t.done.outcome).toBe(true);
    expect(t.lastAt).toBe('2026-12-05T10:00:00Z');
  });

  it('does not count a draft as a planned experiment', () => {
    const t = buildTrail(challenge, undefined, [exp('d', { challengeId: 'c1', stage: 'draft' })]);
    expect(t.done.experiment).toBe(false);
    expect(t.experiments).toHaveLength(1);
  });
});
