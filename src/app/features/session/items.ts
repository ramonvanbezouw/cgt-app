import { Challenge, Circle, Experiment, FiveGEntry } from '../../core/models';

/** One screen of the session overview. */
export type SessionItem =
  | { kind: 'entry'; at: string; entry: FiveGEntry; challenges: Challenge[]; circles: Circle[] }
  | { kind: 'challenge'; at: string; challenge: Challenge }
  | { kind: 'circle'; at: string; circle: Circle }
  | { kind: 'experiment'; at: string; experiment: Experiment };

export interface SessionCounts {
  entries: number;
  unfinished: number;
  challenges: number;
  circles: number;
  experiments: number;
}

/**
 * Everything done from `from` up to now, oldest first. A record carries its finished challenges
 * and linked circles on its own screen; a challenge or circle whose record falls outside the
 * period (or a circle without a record) gets a screen of its own. Experiments (planned or done,
 * not drafts) always get their own screen, at the time they were planned.
 */
export function sessionItems(
  entries: FiveGEntry[],
  challenges: Challenge[],
  circles: Circle[],
  from: Date,
  experiments: Experiment[] = [],
): SessionItem[] {
  const start = from.toISOString();
  const inPeriod = (iso: string) => iso >= start;
  const done = challenges.filter((c) => !c.incomplete);
  const shown = new Set<string>();
  const items: SessionItem[] = [];

  for (const entry of entries.filter((e) => inPeriod(e.occurredAt))) {
    shown.add(entry.id);
    items.push({
      kind: 'entry',
      at: entry.occurredAt,
      entry,
      challenges: done.filter((c) => c.entryId === entry.id),
      circles: circles.filter((c) => c.entryId === entry.id),
    });
  }
  for (const challenge of done) {
    if (!shown.has(challenge.entryId) && inPeriod(challenge.createdAt))
      items.push({ kind: 'challenge', at: challenge.createdAt, challenge });
  }
  for (const circle of circles) {
    if (!(circle.entryId && shown.has(circle.entryId)) && inPeriod(circle.createdAt))
      items.push({ kind: 'circle', at: circle.createdAt, circle });
  }
  for (const experiment of experiments) {
    if (experiment.stage !== 'draft' && inPeriod(experiment.createdAt))
      items.push({ kind: 'experiment', at: experiment.createdAt, experiment });
  }
  return items.sort((a, b) => a.at.localeCompare(b.at));
}

/** Plain counts for the first screen; facts only, no judgement. */
export function sessionCounts(items: SessionItem[]): SessionCounts {
  const out: SessionCounts = {
    entries: 0,
    unfinished: 0,
    challenges: 0,
    circles: 0,
    experiments: 0,
  };
  for (const i of items) {
    if (i.kind === 'entry') {
      out.entries++;
      if (i.entry.incomplete) out.unfinished++;
      out.challenges += i.challenges.length;
      out.circles += i.circles.length;
    } else if (i.kind === 'challenge') out.challenges++;
    else if (i.kind === 'experiment') out.experiments++;
    else out.circles++;
  }
  return out;
}

/** Start of the day `days - 1` days before today, so "7 days" includes today. */
export function daysBack(days: number, now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - (days - 1));
  return d;
}
