import {
  Challenge,
  DownwardArrow,
  EmotionScores,
  Experiment,
  FiveGEntry,
  HIGH_BELIEF,
  Thought,
} from '../../core/models';

export type TrailStep = 'fiveG' | 'challenge' | 'arrow' | 'experiment' | 'outcome';
/**
 * The step row on a card: the chain that tests the thought itself, then the downward arrow as a
 * side branch (it goes down to a core belief; it is no stage before the experiment).
 */
export const TRAIL_STEPS: readonly TrailStep[] = [
  'fiveG',
  'challenge',
  'experiment',
  'outcome',
  'arrow',
];

/**
 * The path one thought took: the record it came from, its challenge, and every experiment that
 * tested it. It only collects what the user wrote; it draws no conclusions.
 */
export interface Trail {
  /** Stable key: the record and thought, or the challenge/experiment it rests on. */
  key: string;
  /**
   * The record and thought this trail hangs off, even when the record was deleted, can't be read,
   * or the thought was removed from it later. Null for a standalone experiment.
   */
  anchor: { entryId: string; thoughtId: string } | null;
  /** Missing when the record was deleted later, or for a standalone experiment. */
  entry: FiveGEntry | null;
  /** Missing when the thought (or its record) is gone; the texts below keep their own copy. */
  thought: Thought | null;
  thoughtText: string;
  challenge: Challenge | null;
  /** Experiments on this thought, oldest first. */
  experiments: Experiment[];
  /** Downward arrows from this thought, oldest first. */
  arrows: DownwardArrow[];
  beliefStart: number;
  /** Belief after the latest finished step, or null while nothing was re-rated yet. */
  beliefLatest: number | null;
  /** Feelings in the original situation, if a record or challenge holds them. */
  emotionsStart: EmotionScores | null;
  /**
   * Feelings about the original situation, re-rated at the end of the challenge. Experiments
   * are a different situation, so they never change this.
   */
  emotionsLatest: EmotionScores | null;
  done: Record<TrailStep, boolean>;
  firstAt: string;
  /** The latest moment anything on the trail happened. */
  lastAt: string;
}

export interface TrailParts {
  anchor?: { entryId: string; thoughtId: string } | null;
  entry?: FiveGEntry | null;
  thought?: Thought | null;
  challenge?: Challenge | null;
  experiments: readonly Experiment[];
  arrows?: readonly DownwardArrow[];
}

export function onThought(x: Experiment, entryId: string, thoughtId: string): boolean {
  return x.entryId === entryId && x.thoughtId === thoughtId;
}

export function buildTrail({
  anchor,
  entry,
  thought,
  challenge,
  experiments: xs,
  arrows: as = [],
}: TrailParts): Trail {
  const arrows = [...as].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const experiments = [...xs].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const finished = experiments
    .filter((x) => x.stage === 'done')
    .sort((a, b) => (a.doneAt ?? a.updatedAt).localeCompare(b.doneAt ?? b.updatedAt));
  const latest = finished.at(-1);
  const challenged = !!challenge && !challenge.incomplete;
  const first = experiments[0];
  const firstAt =
    entry?.occurredAt ?? challenge?.createdAt ?? first?.createdAt ?? arrows[0]?.createdAt ?? '';
  const times = [
    firstAt,
    ...(challenge ? [challenge.updatedAt] : []),
    ...experiments.map((x) => x.doneAt ?? x.updatedAt),
    ...arrows.map((a) => a.doneAt ?? a.updatedAt),
  ];
  const emotionsStart = challenge?.emotionsBefore ?? entry?.emotions ?? null;
  return {
    key: anchor
      ? `${anchor.entryId}:${anchor.thoughtId}`
      : entry && thought
        ? `${entry.id}:${thought.id}`
        : (challenge?.id ?? first?.id ?? ''),
    anchor: anchor ?? (entry && thought ? { entryId: entry.id, thoughtId: thought.id } : null),
    entry: entry ?? null,
    thought: thought ?? null,
    thoughtText:
      thought?.text ?? challenge?.thoughtText ?? first?.thought ?? arrows[0]?.thought ?? '',
    challenge: challenge ?? null,
    experiments,
    arrows,
    beliefStart: challenge?.beliefBefore ?? thought?.belief ?? first?.beliefBefore ?? 0,
    beliefLatest: latest ? latest.beliefAfter : challenged ? challenge.beliefAfter : null,
    emotionsStart,
    emotionsLatest: challenged ? challenge.emotionsAfter : emotionsStart,
    done: {
      fiveG: !!entry && !entry.incomplete,
      challenge: challenged,
      arrow: arrows.some((a) => !a.incomplete),
      experiment: experiments.some((x) => x.stage !== 'draft'),
      outcome: finished.length > 0,
    },
    firstAt,
    lastAt: times.reduce((a, b) => (b > a ? b : a)),
  };
}

export interface TrailData {
  entries: readonly FiveGEntry[];
  challenges: readonly Challenge[];
  experiments: readonly Experiment[];
  arrows?: readonly DownwardArrow[];
}

/** A finished challenge wins over a draft; otherwise the latest. */
function challengeFor(cs: readonly Challenge[], entryId: string, thoughtId: string) {
  const mine = cs.filter((c) => c.entryId === entryId && c.thoughtId === thoughtId);
  return mine.find((c) => !c.incomplete) ?? mine.at(-1) ?? null;
}

/**
 * The trail of one thought in a record. It is also found when the record is gone (deleted or
 * unreadable) or the thought was removed from it, as long as some work still hangs off it.
 */
export function trailForThought(d: TrailData, entryId: string, thoughtId: string): Trail | null {
  const entry = d.entries.find((e) => e.id === entryId);
  const thought = entry?.thoughts.find((t) => t.id === thoughtId);
  const challenge = challengeFor(d.challenges, entryId, thoughtId);
  const experiments = d.experiments.filter(
    (x) => onThought(x, entryId, thoughtId) || (!!challenge && x.challengeId === challenge.id),
  );
  const arrows = (d.arrows ?? []).filter((a) => a.entryId === entryId && a.thoughtId === thoughtId);
  if (!thought && !challenge && !experiments.length && !arrows.length) return null;
  return buildTrail({
    anchor: { entryId, thoughtId },
    entry,
    thought,
    challenge,
    experiments,
    arrows,
  });
}

/**
 * Every thought as a trail, newest activity first: each thought of each record (unfinished ones
 * too, so a hot thought written down in the moment is not hidden), plus work whose thought is
 * gone (record deleted or unreadable, or the thought removed from it) and experiments that
 * started without a record. Drafts alone don't make a trail for a thought that is gone: they
 * are listed with the unfinished work.
 */
export function allTrails(d: TrailData): Trail[] {
  const trails: Trail[] = [];
  const seen = new Set<string>();
  const anchors = new Map<string, [string, string]>();
  const add = (entryId: string | null, thoughtId: string | null) => {
    if (entryId && thoughtId) anchors.set(`${entryId}:${thoughtId}`, [entryId, thoughtId]);
  };
  for (const e of d.entries) for (const t of e.thoughts) if (t.text.trim()) add(e.id, t.id);
  for (const c of d.challenges) if (!c.incomplete) add(c.entryId, c.thoughtId);
  for (const x of d.experiments) if (x.stage !== 'draft') add(x.entryId, x.thoughtId);
  for (const a of d.arrows ?? []) add(a.entryId, a.thoughtId);
  for (const [entryId, thoughtId] of anchors.values()) {
    const trail = trailForThought(d, entryId, thoughtId);
    if (!trail) continue;
    trails.push(trail);
    if (trail.challenge) seen.add(trail.challenge.id);
    for (const x of trail.experiments) seen.add(x.id);
  }
  for (const x of d.experiments) {
    if (seen.has(x.id) || x.stage === 'draft') continue;
    trails.push(buildTrail({ experiments: [x] }));
  }
  return trails.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

/** Where a trail's page is: its thought when it has one, otherwise its first experiment. */
export function trailLink(t: Trail): string[] {
  if (t.anchor) return ['/thoughts', t.anchor.entryId, t.anchor.thoughtId];
  if (t.challenge) return ['/challenge', t.challenge.id, 'trail'];
  return ['/challenge/experiment', t.experiments[0]?.id ?? ''];
}

/**
 * The next step on a trail, or null when nothing waits. Work already started comes first;
 * a fresh challenge is only offered for a strongly believed thought.
 */
export function nextStep(t: Trail, tools: Tools = ALL_TOOLS): TrailStep | null {
  if (t.entry?.incomplete) return 'fiveG';
  if (tools.challenge && t.challenge?.incomplete) return 'challenge';
  if (tools.experiment && t.experiments.some((x) => x.stage === 'draft')) return 'experiment';
  if (tools.experiment && t.experiments.some((x) => x.stage === 'planned')) return 'outcome';
  if (tools.challenge && !t.challenge && t.thought && t.beliefStart >= HIGH_BELIEF)
    return 'challenge';
  if (tools.experiment && t.done.challenge && !t.experiments.length) return 'experiment';
  return null;
}

/** Tools the user has switched on (see Settings > Mijn onderdelen). */
export interface Tools {
  challenge: boolean;
  experiment: boolean;
  /** Core beliefs: the downward arrow. */
  core: boolean;
}
export const ALL_TOOLS: Tools = { challenge: true, experiment: true, core: true };

/**
 * Steps to show in a trail's step row: a switched-off tool drops out, unless this trail already
 * holds work from it.
 */
export function visibleSteps(t: Trail, tools: Tools): TrailStep[] {
  const on: Record<TrailStep, boolean> = {
    fiveG: true,
    challenge: tools.challenge,
    // An arrow already started stays visible, even when core beliefs were switched off later.
    arrow: tools.core || t.arrows.length > 0,
    experiment: tools.experiment,
    outcome: tools.experiment,
  };
  return TRAIL_STEPS.filter((s) => t.done[s] || on[s]);
}

/**
 * Every belief rating of the old thought along the trail, in the order the steps were taken:
 * the 5G rating, then the challenge and each experiment (before and after). A step that starts
 * at the same value the previous one ended adds no new point. The helpful thought is a different
 * thought, so its belief is never part of this line.
 */
export function beliefRatings(t: Trail): number[] {
  const out: number[] = [];
  const start = (v: number) => {
    if (out.at(-1) !== v) out.push(v);
  };
  if (t.thought) out.push(t.thought.belief);
  const c = t.challenge;
  if (c && !c.incomplete) {
    start(c.beliefBefore);
    out.push(c.beliefAfter);
  }
  for (const x of t.experiments) {
    if (x.stage === 'draft') continue;
    start(x.beliefBefore);
    if (x.stage === 'done') out.push(x.beliefAfter);
  }
  return out.length ? out : [t.beliefStart];
}
