import { DownwardArrow, PositiveLog } from '../../core/models';
import { isLog, isLogDraft } from '../../core/validate';
import { linkOptions } from './start';
import { logDays } from './log-model';

function arrow(id: string, core: string, patch: Partial<DownwardArrow> = {}): DownwardArrow {
  return {
    id,
    entryId: 'e-' + id,
    thoughtId: 't-' + id,
    thought: 'Gedachte ' + id,
    layers: [],
    core,
    coreBelief: 80,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    doneAt: '2026-12-01T10:00:00Z',
    incomplete: false,
    ...patch,
  };
}

function log(id: string, patch: Partial<PositiveLog> = {}): PositiveLog {
  return {
    id,
    oldBelief: 'Ik ben niet goed genoeg',
    newBelief: 'Ik ben op veel punten best oké',
    arrowIds: [],
    ratings: [{ at: '2026-12-01T10:00:00Z', old: 85, new: 20 }],
    entries: [],
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    closedAt: null,
    ...patch,
  };
}

describe('starting a log: which belief it can join', () => {
  const me = arrow('a1', 'Ik ben niet goed genoeg');

  it('offers the running log and other cores without a log, once per wording', () => {
    const running = log('l1', { arrowIds: ['a9'] });
    const options = linkOptions(
      me,
      [
        me,
        arrow('a2', 'Anderen laten me vallen'),
        arrow('a3', 'anderen laten me vallen '),
        arrow('a4', 'Ik ben niet goed genoeg'),
        arrow('a5', 'Nog bezig', { incomplete: true }),
        arrow('a9', 'Al in een logboek'),
      ],
      [running],
    );
    expect(
      options.map((o) => (o.kind === 'log' ? o.log.id : o.kind === 'arrow' ? o.arrow.id : '')),
    ).toEqual(['l1', 'a2']);
  });

  it('offers nothing when there is nothing to join, so the step is skipped', () => {
    expect(linkOptions(me, [me], [log('old', { closedAt: '2026-12-02T10:00:00Z' })])).toEqual([]);
  });
});

describe('log days', () => {
  it('groups what was written and later ratings per day, newest first', () => {
    const days = logDays(
      log('l1', {
        entries: [
          { id: '1', date: '2026-12-08', text: 'Buurman bedankte me' },
          { id: '2', date: '2026-12-10', text: 'Presentatie ging redelijk' },
          { id: '3', date: '2026-12-08', text: 'Fout rustig opgelost' },
        ],
        ratings: [
          { at: '2026-12-01T10:00:00Z', old: 85, new: 20 },
          { at: '2026-12-10T12:00:00Z', old: 60, new: 55 },
        ],
      }),
    );
    expect(days.map((d) => [d.date, d.texts, d.rating?.old ?? null])).toEqual([
      ['2026-12-10', ['Presentatie ging redelijk'], 60],
      ['2026-12-08', ['Buurman bedankte me', 'Fout rustig opgelost'], null],
    ]);
  });
});

describe('log check', () => {
  it('accepts a log and refuses one without a start rating or with broken entries', () => {
    expect(isLog(log('l1'))).toBe(true);
    expect(isLog(log('l1', { ratings: [] }))).toBe(false);
    expect(isLog({ ...log('l1'), entries: [{ id: 'x' }] })).toBe(false);
    expect(isLog({ ...log('l1'), arrowIds: [3] })).toBe(false);
  });

  it('accepts no draft, or a draft with what was typed', () => {
    expect(isLogDraft(null)).toBe(true);
    const d = {
      arrowId: 'a1',
      joinLogId: null,
      joinArrowId: 'a2',
      newBelief: 'x',
      old: 80,
      new: 20,
      step: 1,
    };
    expect(isLogDraft(d)).toBe(true);
    expect(isLogDraft({ ...d, step: '1' })).toBe(false);
  });
});
