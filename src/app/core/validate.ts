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

/**
 * Light shape checks for stored and imported records. They only cover the fields the app reads
 * without a fallback (ids, dates it sorts on, lists it maps over), so older records that lack
 * newer optional fields still pass.
 */
type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isArr = Array.isArray;
/** An optional link to another record: an id, or nothing. */
const isLink = (v: unknown): boolean => v === null || v === undefined || isStr(v);

export function isStringList(v: unknown): v is string[] {
  return isArr(v) && v.every(isStr);
}

export function isEntry(v: unknown): v is FiveGEntry {
  return (
    isObj(v) &&
    isStr(v['id']) &&
    isStr(v['occurredAt']) &&
    isArr(v['thoughts']) &&
    v['thoughts'].every((t) => isObj(t) && isStr(t['id']) && isStr(t['text'])) &&
    isStringList(v['situationTags']) &&
    isStringList(v['behaviourTags']) &&
    isObj(v['emotions'])
  );
}

export function isChallenge(v: unknown): v is Challenge {
  return (
    isObj(v) &&
    isStr(v['id']) &&
    isStr(v['entryId']) &&
    isStr(v['thoughtId']) &&
    isStr(v['createdAt']) &&
    isArr(v['answers']) &&
    isArr(v['distortions'])
  );
}

export function isCircle(v: unknown): v is Circle {
  return (
    isObj(v) &&
    isStr(v['id']) &&
    isStr(v['createdAt']) &&
    isLink(v['entryId']) &&
    isArr(v['items']) &&
    v['items'].every((i) => isObj(i) && isStr(i['id']) && isStr(i['text'])) &&
    isArr(v['steps']) &&
    v['steps'].every(
      (st) => isObj(st) && isStr(st['id']) && isStr(st['itemId']) && isStr(st['text']),
    )
  );
}

export function isMood(v: unknown): v is MoodDay {
  return isObj(v) && isStr(v['date']) && typeof v['score'] === 'number' && isObj(v['areas']);
}

export function isExperiment(v: unknown): v is Experiment {
  return (
    isObj(v) &&
    isStr(v['id']) &&
    isStr(v['createdAt']) &&
    isStr(v['thought']) &&
    isLink(v['entryId']) &&
    isLink(v['thoughtId']) &&
    isLink(v['challengeId']) &&
    (v['stage'] === 'draft' || v['stage'] === 'planned' || v['stage'] === 'done')
  );
}

export function isArrow(v: unknown): v is DownwardArrow {
  return (
    isObj(v) &&
    isStr(v['id']) &&
    isStr(v['entryId']) &&
    isStr(v['thoughtId']) &&
    isStr(v['createdAt']) &&
    isStr(v['thought']) &&
    isStr(v['core']) &&
    isStringList(v['layers'])
  );
}

export function isLog(v: unknown): v is PositiveLog {
  const isNum = (x: unknown) => typeof x === 'number';
  return (
    isObj(v) &&
    isStr(v['id']) &&
    isStr(v['createdAt']) &&
    isStr(v['oldBelief']) &&
    isStr(v['newBelief']) &&
    isStringList(v['arrowIds']) &&
    isLink(v['closedAt']) &&
    isArr(v['ratings']) &&
    v['ratings'].length > 0 &&
    v['ratings'].every((r) => isObj(r) && isStr(r['at']) && isNum(r['old']) && isNum(r['new'])) &&
    isArr(v['entries']) &&
    v['entries'].every((e) => isObj(e) && isStr(e['id']) && isStr(e['date']) && isStr(e['text']))
  );
}

/** The log being started; null when there is none. */
export function isLogDraft(v: unknown): v is LogDraft | null {
  const isNum = (x: unknown) => typeof x === 'number';
  return (
    v === null ||
    (isObj(v) &&
      isStr(v['arrowId']) &&
      isLink(v['joinLogId']) &&
      isLink(v['joinArrowId']) &&
      isStr(v['newBelief']) &&
      isNum(v['old']) &&
      isNum(v['new']) &&
      isNum(v['step']))
  );
}
