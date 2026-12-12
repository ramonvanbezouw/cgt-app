import { newId } from './models';
import {
  RECORD_FIELDS,
  RECORD_TYPES,
  groupRecords,
  isValidRecordData,
  recordKey,
  toRecords,
} from './record-types';

describe('record types', () => {
  it('keeps the storage keys existing data was saved under', () => {
    // Changing any of these would make stored data and older backups unreachable.
    expect(
      RECORD_FIELDS.map((f) => {
        const t = RECORD_TYPES[f];
        return t.kind === 'list' ? t.prefix : t.key;
      }),
    ).toEqual([
      'entry:',
      'challenge:',
      'circle:',
      'mood:',
      'experiment:',
      'arrow:',
      'log:',
      'tags',
      'behaviourTags',
      'logDraft',
    ]);
    expect(
      recordKey('moods', { date: '2026-12-11', score: 6, areas: {}, note: '', updatedAt: '' }),
    ).toBe('mood:2026-12-11');
  });

  it('sorts records into their types and lists the ones that fail their check', () => {
    const circle = { id: newId(), createdAt: 'x', items: [], steps: [] };
    const { data, invalid } = groupRecords(
      new Map<string, unknown>([
        ['circle:' + circle.id, circle],
        ['circle:broken', { id: 'broken' }],
        ['tags', 'not a list'],
        ['somethingElse', 1],
      ]),
    );
    expect(data.circles).toEqual([circle]);
    expect(data.entries).toEqual([]);
    expect('tags' in data).toBe(false);
    expect('behaviourTags' in data).toBe(false);
    expect(invalid).toEqual(['circle:broken', 'tags']);
  });

  it('accepts older backups without optional types, but not without entries or tags', () => {
    expect(isValidRecordData({ entries: [], tags: [] })).toBe(true);
    expect(isValidRecordData({ entries: [] })).toBe(false);
    expect(isValidRecordData({ tags: [] })).toBe(false);
    expect(isValidRecordData({ entries: [], tags: [], moods: [{ date: 1 }] })).toBe(false);
    expect(isValidRecordData(null)).toBe(false);
  });

  it('turns backup data into records and back', () => {
    const records = toRecords({
      entries: [],
      tags: ['werk'],
      moods: [{ date: '2026-12-01', score: 5, areas: {}, note: '', updatedAt: '' }],
    });
    expect([...records.keys()]).toEqual(['mood:2026-12-01', 'tags']);
    expect(groupRecords(records).data.moods?.[0].score).toBe(5);
  });
});
