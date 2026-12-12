import {
  Challenge,
  Circle,
  DownwardArrow,
  Experiment,
  FiveGEntry,
  LogDraft,
  MoodDay,
  PositiveLog,
} from './models';
import {
  isArrow,
  isChallenge,
  isCircle,
  isEntry,
  isExperiment,
  isLog,
  isLogDraft,
  isMood,
  isStringList,
} from './validate';

/**
 * Every kind of record Cogito stores, in one place: how its storage key is made, how it is
 * checked, and whether a backup may leave it out. Loading, backups and import all walk this list,
 * so a new record type is added here once instead of in each of them.
 */
interface ListType<T> {
  readonly kind: 'list';
  /** Each item is its own record, stored under `prefix + id`. */
  readonly prefix: string;
  readonly idOf: (v: T) => string;
  readonly valid: (v: unknown) => v is T;
  /** True when older backups may not have it yet. */
  readonly optional: boolean;
}

interface SingleType<T> {
  readonly kind: 'single';
  /** One record under a fixed key. */
  readonly key: string;
  readonly valid: (v: unknown) => v is T;
  readonly optional: boolean;
}

const list = <T>(
  prefix: string,
  idOf: (v: T) => string,
  valid: (v: unknown) => v is T,
  optional: boolean,
): ListType<T> => ({ kind: 'list', prefix, idOf, valid, optional });

const single = <T>(
  key: string,
  valid: (v: unknown) => v is T,
  optional: boolean,
): SingleType<T> => ({
  kind: 'single',
  key,
  valid,
  optional,
});

const byId = (v: { id: string }) => v.id;

export const RECORD_TYPES = {
  entries: list<FiveGEntry>('entry:', byId, isEntry, false),
  /** Missing in backups made before challenging existed. */
  challenges: list<Challenge>('challenge:', byId, isChallenge, true),
  circles: list<Circle>('circle:', byId, isCircle, true),
  /** One per day, keyed by its date. */
  moods: list<MoodDay>('mood:', (m) => m.date, isMood, true),
  experiments: list<Experiment>('experiment:', byId, isExperiment, true),
  /** Missing in backups made before the downward arrow existed. */
  arrows: list<DownwardArrow>('arrow:', byId, isArrow, true),
  /** Missing in backups made before the positive data log existed. */
  logs: list<PositiveLog>('log:', byId, isLog, true),
  tags: single<string[]>('tags', isStringList, false),
  /** Missing in backups made before behaviour labels were editable. */
  behaviourTags: single<string[]>('behaviourTags', isStringList, true),
  /** A positive data log being started; missing in older backups. */
  logDraft: single<LogDraft | null>('logDraft', isLogDraft, true),
} as const;

type Types = typeof RECORD_TYPES;
export type RecordField = keyof Types;
type ValueOf<K extends RecordField> =
  Types[K] extends ListType<infer T> ? T[] : Types[K] extends SingleType<infer T> ? T : never;

/** All user data, one field per record type. */
export type RecordData = { [K in RecordField]: ValueOf<K> };
export type ListField = {
  [K in RecordField]: Types[K] extends { kind: 'list' } ? K : never;
}[RecordField];
type SingleField = Exclude<RecordField, ListField>;
/** One item of a list type, like a single FiveGEntry for `entries`. */
export type ItemOf<K extends ListField> = ValueOf<K> extends (infer T)[] ? T : never;

export const RECORD_FIELDS = Object.keys(RECORD_TYPES) as RecordField[];

/** The id of one item of a list type (an entry id, or a mood's date). */
export function idOf<K extends ListField>(field: K, item: ItemOf<K>): string {
  return (RECORD_TYPES[field] as unknown as ListType<ItemOf<K>>).idOf(item);
}

/** The storage key of one item of a list type. */
export function recordKey<K extends ListField>(field: K, item: ItemOf<K>): string {
  return RECORD_TYPES[field].prefix + idOf(field, item);
}

/** The storage key of a list item by its id (an entry id, or a mood's date). */
export function recordKeyOf(field: ListField, id: string): string {
  return RECORD_TYPES[field].prefix + id;
}

/** The fixed storage key of a single-record type. */
export function singleKey(field: SingleField): string {
  return RECORD_TYPES[field].key;
}

/** What a field holds when there are no records of it. */
export function emptyRecordData(): RecordData {
  return {
    entries: [],
    challenges: [],
    circles: [],
    moods: [],
    experiments: [],
    arrows: [],
    logs: [],
    tags: [],
    behaviourTags: [],
    logDraft: null,
  };
}

/**
 * Sorts stored records into their types. Records that fail their check are left out and listed
 * in `invalid`; keys of no known type are ignored. A single-record type that isn't stored, or is
 * invalid, is missing from `data`, so callers can tell "absent" from "empty".
 */
export function groupRecords(all: ReadonlyMap<string, unknown>): {
  data: Partial<RecordData>;
  invalid: string[];
} {
  const data: Partial<Record<RecordField, unknown>> = {};
  const invalid: string[] = [];
  for (const field of RECORD_FIELDS) {
    const t = RECORD_TYPES[field];
    if (t.kind === 'single') {
      if (!all.has(t.key)) continue;
      const v = all.get(t.key);
      if (t.valid(v)) data[field] = v;
      else invalid.push(t.key);
    } else {
      const items: unknown[] = [];
      for (const [k, v] of all) {
        if (!k.startsWith(t.prefix)) continue;
        if (t.valid(v)) items.push(v);
        else invalid.push(k);
      }
      data[field] = items;
    }
  }
  // Keep the order records were stored in, so the invalid list reads the way it did.
  const order = [...all.keys()];
  invalid.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return { data: data as Partial<RecordData>, invalid };
}

/** True when every field is the right shape; optional fields may be missing. */
export function isValidRecordData(d: unknown): d is Partial<RecordData> {
  if (typeof d !== 'object' || d === null) return false;
  const data = d as Partial<Record<RecordField, unknown>>;
  return RECORD_FIELDS.every((field) => {
    const t = RECORD_TYPES[field];
    const v = data[field];
    if (v === undefined) return t.optional;
    return t.kind === 'single' ? t.valid(v) : Array.isArray(v) && v.every((x) => t.valid(x));
  });
}

/** Turns data (from a backup) into storage records, keyed as they are stored. */
export function toRecords(data: Partial<RecordData>): Map<string, unknown> {
  const items = new Map<string, unknown>();
  for (const field of RECORD_FIELDS) {
    const t = RECORD_TYPES[field];
    const v = data[field];
    if (v === undefined) continue;
    if (t.kind === 'single') items.set(t.key, v);
    else {
      const idOf = t.idOf as (item: unknown) => string;
      for (const item of v as unknown[]) items.set(t.prefix + idOf(item), item);
    }
  }
  return items;
}
