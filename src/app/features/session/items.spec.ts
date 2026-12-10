import { Challenge, Circle, Experiment, FiveGEntry, emptyEmotions } from '../../core/models';
import { daysBack, sessionCounts, sessionItems } from './items';

const entry = (id: string, at: string, incomplete = false): FiveGEntry => ({
  id,
  occurredAt: at,
  createdAt: at,
  updatedAt: at,
  event: id,
  situationTags: [],
  thoughts: [],
  emotions: emptyEmotions(),
  behaviour: '',
  behaviourTags: [],
  consequenceShort: '',
  consequenceLong: '',
  incomplete,
  scoresLocked: false,
});
const challenge = (id: string, entryId: string, at: string, incomplete = false) =>
  ({ id, entryId, createdAt: at, incomplete }) as Challenge;
const circle = (id: string, entryId: string | null, at: string) =>
  ({ id, entryId, createdAt: at, items: [], steps: [] }) as unknown as Circle;

describe('sessionItems', () => {
  const from = new Date('2026-12-01T00:00:00Z');
  const entries = [
    entry('old', '2026-11-20T10:00:00Z'),
    entry('a', '2026-12-03T10:00:00Z'),
    entry('b', '2026-12-02T10:00:00Z', true),
  ];
  const challenges = [
    challenge('c-a', 'a', '2026-12-04T10:00:00Z'),
    challenge('c-old', 'old', '2026-12-05T10:00:00Z'),
    challenge('c-draft', 'a', '2026-12-05T11:00:00Z', true),
    challenge('c-before', 'old', '2026-11-21T10:00:00Z'),
  ];
  const circles = [
    circle('k-a', 'a', '2026-12-03T12:00:00Z'),
    circle('k-free', null, '2026-12-01T09:00:00Z'),
    circle('k-old', null, '2026-11-01T09:00:00Z'),
  ];
  const items = sessionItems(entries, challenges, circles, from);

  it('lists the period oldest first, one screen each', () => {
    expect(
      items.map(
        (i) =>
          i.kind +
          ':' +
          (i.kind === 'entry'
            ? i.entry.id
            : i.kind === 'challenge'
              ? i.challenge.id
              : i.kind === 'circle'
                ? i.circle.id
                : i.experiment.id),
      ),
    ).toEqual(['circle:k-free', 'entry:b', 'entry:a', 'challenge:c-old']);
  });

  it("keeps a record's finished challenges and circles on the record's screen", () => {
    const a = items.find((i) => i.kind === 'entry' && i.entry.id === 'a');
    expect(a?.kind === 'entry' && a.challenges.map((c) => c.id)).toEqual(['c-a']);
    expect(a?.kind === 'entry' && a.circles.map((c) => c.id)).toEqual(['k-a']);
  });

  it('counts plainly', () => {
    expect(sessionCounts(items)).toEqual({
      entries: 2,
      unfinished: 1,
      challenges: 2,
      circles: 2,
      experiments: 0,
    });
  });
});

describe('sessionItems with experiments', () => {
  const x = (id: string, at: string, stage: Experiment['stage']) =>
    ({ id, createdAt: at, stage }) as Experiment;
  const items = sessionItems([], [], [], new Date('2026-12-01T00:00:00Z'), [
    x('planned', '2026-12-02T10:00:00Z', 'planned'),
    x('done', '2026-12-03T10:00:00Z', 'done'),
    x('draft', '2026-12-03T11:00:00Z', 'draft'),
    x('old', '2026-11-03T11:00:00Z', 'done'),
  ]);

  it('shows planned and finished experiments in the period, not drafts', () => {
    expect(items.map((i) => (i.kind === 'experiment' ? i.experiment.id : ''))).toEqual([
      'planned',
      'done',
    ]);
    expect(sessionCounts(items).experiments).toBe(2);
  });
});

describe('daysBack', () => {
  it('includes today in the number of days', () => {
    const d = daysBack(7, new Date(2026, 11, 8, 15, 30));
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 2, 0]);
  });
});
