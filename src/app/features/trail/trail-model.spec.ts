import { Challenge, DownwardArrow, Experiment, FiveGEntry } from '../../core/models';
import {
  allTrails,
  beliefRatings,
  buildTrail,
  nextStep,
  trailForThought,
  trailLink,
  visibleSteps,
} from './trail-model';

const scores = { ashamed: 0, afraid: 8, sad: 0, angry: 0, happy: 0 };
const entry = {
  id: 'e1',
  occurredAt: '2026-12-01T09:00:00Z',
  event: 'Verjaardag',
  thoughts: [
    { id: 't1', text: 'Ze vinden me saai', belief: 85 },
    { id: 't2', text: 'Ik zeg niks zinnigs', belief: 70 },
  ],
  emotions: scores,
  situationTags: [],
  behaviourTags: [],
  incomplete: false,
} as unknown as FiveGEntry;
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
    thought: 'Los',
    stage: 'planned',
    beliefBefore: 50,
    beliefAfter: 0,
    doneAt: null,
    createdAt: '2026-12-02T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z',
    ...patch,
  } as Experiment;
}

describe('trails', () => {
  it('a thought with only a record shows its own belief and feelings', () => {
    const t = trailForThought({ entries: [entry], challenges: [], experiments: [] }, 'e1', 't2')!;
    expect(t.beliefStart).toBe(70);
    expect(t.beliefLatest).toBeNull();
    expect(t.emotionsLatest).toEqual(scores);
    expect(t.done).toEqual({
      fiveG: true,
      challenge: false,
      arrow: false,
      experiment: false,
      outcome: false,
    });
  });

  it('collects the challenge and experiments and takes the latest finished belief', () => {
    const xs = [
      exp('x2', {
        challengeId: 'c1',
        entryId: 'e1',
        thoughtId: 't1',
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
    const t = trailForThought(
      { entries: [entry], challenges: [challenge], experiments: xs },
      'e1',
      't1',
    )!;
    expect(t.experiments.map((x) => x.id)).toEqual(['x1', 'x2']);
    expect(t.beliefLatest).toBe(30);
    // Feelings stay those re-rated about the original situation.
    expect(t.emotionsLatest).toEqual(challenge.emotionsAfter);
    expect(t.done.outcome).toBe(true);
    expect(t.lastAt).toBe('2026-12-05T10:00:00Z');
  });

  it('does not count a draft as a planned experiment', () => {
    const t = buildTrail({
      challenge,
      experiments: [exp('d', { challengeId: 'c1', stage: 'draft' })],
    });
    expect(t.done.experiment).toBe(false);
    expect(t.done.fiveG).toBe(false);
  });

  it('lists every thought once, plus orphaned challenges and standalone experiments', () => {
    const orphan = { ...challenge, id: 'c2', entryId: 'gone', thoughtId: 'x' };
    const trails = allTrails({
      entries: [entry],
      challenges: [challenge, orphan],
      experiments: [
        exp('alone', { updatedAt: '2026-12-09T10:00:00Z' }),
        exp('linked', { challengeId: 'c1', entryId: 'e1', thoughtId: 't1' }),
        exp('plan', { stage: 'draft' }),
      ],
    });
    expect(trails.map((t) => t.key)).toEqual(['alone', 'e1:t1', 'gone:x', 'e1:t2']);
    expect(trails[1].experiments.map((x) => x.id)).toEqual(['linked']);
  });

  it('shows thoughts of an unfinished record, with finishing the record as next step', () => {
    const draft = {
      ...entry,
      id: 'd1',
      occurredAt: '2026-12-05T09:00:00Z',
      thoughts: [{ id: 'dt', text: 'Ze vinden me niet belangrijk', belief: 85 }],
      incomplete: true,
    } as FiveGEntry;
    const trails = allTrails({ entries: [entry, draft], challenges: [], experiments: [] });
    expect(trails[0].key).toBe('d1:dt');
    expect(trails[0].done.fiveG).toBe(false);
    expect(nextStep(trails[0])).toBe('fiveG');
    expect(trails.find((t) => t.key === 'e1:t1')!.done.fiveG).toBe(true);
  });

  it('names the next step, starting with work already begun', () => {
    const data = { entries: [entry], challenges: [], experiments: [] as Experiment[] };
    expect(nextStep(trailForThought(data, 'e1', 't1')!)).toBe('challenge');
    expect(
      nextStep(
        trailForThought(
          { ...data, entries: [{ ...entry, thoughts: [{ id: 't1', text: 'x', belief: 40 }] }] },
          'e1',
          't1',
        )!,
      ),
    ).toBeNull();
    expect(nextStep(buildTrail({ entry, challenge, experiments: [] }))).toBe('experiment');
    expect(nextStep(buildTrail({ entry, challenge, experiments: [exp('p', {})] }))).toBe('outcome');
    expect(
      nextStep(buildTrail({ entry, challenge, experiments: [exp('d', { stage: 'done' })] })),
    ).toBeNull();
  });

  it('offers a fresh challenge from 60% belief', () => {
    const at = (belief: number) =>
      nextStep(
        trailForThought(
          {
            entries: [{ ...entry, thoughts: [{ id: 't1', text: 'x', belief }] }],
            challenges: [],
            experiments: [],
          },
          'e1',
          't1',
        )!,
      );
    expect(at(60)).toBe('challenge');
    expect(at(59)).toBeNull();
  });

  it('offers no step of a switched-off tool, but keeps work already done visible', () => {
    const off = { challenge: true, experiment: false, core: false };
    const t = buildTrail({ entry, challenge, experiments: [] });
    expect(nextStep(t, off)).toBeNull();
    expect(visibleSteps(t, off)).toEqual(['fiveG', 'challenge']);
    const withDone = buildTrail({ entry, challenge, experiments: [exp('d', { stage: 'done' })] });
    expect(visibleSteps(withDone, off)).toEqual(['fiveG', 'challenge', 'experiment', 'outcome']);
  });
});

describe('belief ratings', () => {
  const thought = entry.thoughts[0];

  it('a record alone gives its single rating', () => {
    expect(beliefRatings(buildTrail({ entry, thought, experiments: [] }))).toEqual([85]);
  });

  it('a challenge that starts at the record value adds only its re-rating', () => {
    expect(beliefRatings(buildTrail({ entry, thought, challenge, experiments: [] }))).toEqual([
      85, 60,
    ]);
  });

  it('keeps a bounce back between steps and skips drafts', () => {
    const xs = [
      exp('x1', { stage: 'done', beliefBefore: 70, beliefAfter: 40 }),
      exp('x2', { stage: 'planned', beliefBefore: 40, createdAt: '2026-12-03T10:00:00Z' }),
      exp('x3', { stage: 'draft', beliefBefore: 10, createdAt: '2026-12-04T10:00:00Z' }),
    ];
    expect(beliefRatings(buildTrail({ entry, thought, challenge, experiments: xs }))).toEqual([
      85, 60, 70, 40,
    ]);
  });

  it('never includes the helpful thought, and ignores an unfinished challenge', () => {
    const open = { ...challenge, incomplete: true, helpfulBelief: 90 };
    expect(beliefRatings(buildTrail({ entry, thought, challenge: open, experiments: [] }))).toEqual(
      [85],
    );
  });

  it('a standalone experiment starts from its own rating', () => {
    const x = exp('s', { stage: 'done', beliefBefore: 50, beliefAfter: 20 });
    expect(beliefRatings(buildTrail({ experiments: [x] }))).toEqual([50, 20]);
  });
});

function arrow(id: string, patch: Partial<DownwardArrow>): DownwardArrow {
  return {
    id,
    entryId: 'e1',
    thoughtId: 't1',
    thought: 'Ze vinden me saai',
    layers: ['Dan hoor ik er niet bij'],
    core: 'Ik ben niet genoeg',
    coreBelief: 70,
    createdAt: '2026-12-03T10:00:00Z',
    updatedAt: '2026-12-03T10:00:00Z',
    doneAt: '2026-12-03T10:00:00Z',
    incomplete: false,
    ...patch,
  };
}

describe('trails with a missing link', () => {
  /** The record after the user removed thought t1 from it. */
  const edited = { ...entry, thoughts: [entry.thoughts[1]] } as FiveGEntry;

  it('keeps an experiment visible when its thought was removed from the record', () => {
    const x = exp('x1', { entryId: 'e1', thoughtId: 't1', thought: 'Ze vinden me saai' });
    const trails = allTrails({ entries: [edited], challenges: [], experiments: [x] });
    expect(trails.map((t) => t.key)).toEqual(['e1:t1', 'e1:t2']);
    const t = trails[0];
    expect(t.entry?.id).toBe('e1');
    expect(t.thought).toBeNull();
    expect(t.thoughtText).toBe('Ze vinden me saai');
    expect(t.experiments.map((e) => e.id)).toEqual(['x1']);
    expect(trailLink(t)).toEqual(['/thoughts', 'e1', 't1']);
  });

  it('keeps downward arrows visible when their thought was removed', () => {
    const a = arrow('a1', {});
    const d = { entries: [edited], challenges: [], experiments: [], arrows: [a] };
    const t = trailForThought(d, 'e1', 't1');
    expect(t?.arrows.map((x) => x.id)).toEqual(['a1']);
    expect(t?.thoughtText).toBe('Ze vinden me saai');
    expect(allTrails(d).map((x) => x.key)).toEqual(['e1:t1', 'e1:t2']);
  });

  it('gathers work on one thought of an unreadable record into one trail', () => {
    const d = {
      entries: [],
      challenges: [challenge],
      experiments: [
        exp('direct', { entryId: 'e1', thoughtId: 't1', createdAt: '2026-12-04T10:00:00Z' }),
        exp('via', { entryId: 'e1', thoughtId: 't1', challengeId: 'c1' }),
      ],
      arrows: [arrow('a1', {})],
    };
    const trails = allTrails(d);
    expect(trails.length).toBe(1);
    expect(trails[0].key).toBe('e1:t1');
    expect(trails[0].entry).toBeNull();
    expect(trails[0].challenge?.id).toBe('c1');
    expect(trails[0].experiments.map((x) => x.id)).toEqual(['via', 'direct']);
    expect(trails[0].arrows.map((x) => x.id)).toEqual(['a1']);
  });

  it('lists no trail for drafts alone on a missing thought, but still opens their page', () => {
    const draft = { ...challenge, incomplete: true };
    const plan = exp('plan', { entryId: 'e1', thoughtId: 't1', stage: 'draft' });
    const d = { entries: [edited], challenges: [draft], experiments: [plan] };
    expect(allTrails(d).map((t) => t.key)).toEqual(['e1:t2']);
    expect(trailForThought(d, 'e1', 't1')?.challenge?.id).toBe('c1');
  });

  it('never offers to challenge a thought that is no longer in its record', () => {
    const x = exp('x1', { entryId: 'e1', thoughtId: 't1', stage: 'done', beliefBefore: 90 });
    const t = trailForThought({ entries: [edited], challenges: [], experiments: [x] }, 'e1', 't1')!;
    expect(t.beliefStart).toBe(90);
    expect(nextStep(t)).toBeNull();
  });

  it('shows an experiment as standalone when it points to a record but no thought', () => {
    const x = exp('x1', { entryId: 'e1', thoughtId: null });
    const trails = allTrails({ entries: [entry], challenges: [], experiments: [x] });
    expect(trails.map((t) => t.key)).toContain('x1');
    expect(trailLink(trails.find((t) => t.key === 'x1')!)).toEqual(['/challenge/experiment', 'x1']);
  });

  it('finds nothing for a thought nobody points to', () => {
    expect(
      trailForThought({ entries: [], challenges: [], experiments: [] }, 'e1', 't1'),
    ).toBeNull();
  });
});

describe('the downward arrow step', () => {
  const on = { challenge: true, experiment: true, core: true };
  const off = { challenge: true, experiment: true, core: false };

  it('comes last, apart from the chain, and counts only a finished arrow as done', () => {
    const t = buildTrail({ entry, challenge, experiments: [] });
    expect(visibleSteps(t, on)).toEqual(['fiveG', 'challenge', 'experiment', 'outcome', 'arrow']);
    expect(t.done.arrow).toBe(false);
    const started = buildTrail({
      entry,
      experiments: [],
      arrows: [arrow('a1', { incomplete: true, doneAt: null })],
    });
    expect(started.done.arrow).toBe(false);
    const finished = buildTrail({ entry, experiments: [], arrows: [arrow('a1', {})] });
    expect(finished.done.arrow).toBe(true);
  });

  it('drops out when core beliefs are off, unless the thought already has an arrow', () => {
    expect(visibleSteps(buildTrail({ entry, experiments: [] }), off)).not.toContain('arrow');
    const started = buildTrail({
      entry,
      experiments: [],
      arrows: [arrow('a1', { incomplete: true })],
    });
    expect(visibleSteps(started, off)).toContain('arrow');
  });
});
