import { Challenge, EmotionScores, Experiment, FiveGEntry, Thought } from '../../core/models';

export type TrailStep = 'fiveG' | 'challenge' | 'experiment' | 'outcome';
export const TRAIL_STEPS: readonly TrailStep[] = ['fiveG', 'challenge', 'experiment', 'outcome'];

/**
 * The path one thought took: the record it came from, its challenge, and every experiment that
 * tested it. It only collects what the user wrote; it draws no conclusions.
 */
export interface Trail {
  /** Stable key: the record and thought, or the challenge/experiment it rests on. */
  key: string;
  /** Missing when the record was deleted later, or for a standalone experiment. */
  entry: FiveGEntry | null;
  thought: Thought | null;
  thoughtText: string;
  challenge: Challenge | null;
  /** Experiments on this thought, oldest first. */
  experiments: Experiment[];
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
  entry?: FiveGEntry | null;
  thought?: Thought | null;
  challenge?: Challenge | null;
  experiments: readonly Experiment[];
}

export function onThought(x: Experiment, entryId: string, thoughtId: string): boolean {
  return x.entryId === entryId && x.thoughtId === thoughtId;
}

export function buildTrail({ entry, thought, challenge, experiments: xs }: TrailParts): Trail {
  const experiments = [...xs].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const finished = experiments
    .filter((x) => x.stage === 'done')
    .sort((a, b) => (a.doneAt ?? a.updatedAt).localeCompare(b.doneAt ?? b.updatedAt));
  const latest = finished.at(-1);
  const challenged = !!challenge && !challenge.incomplete;
  const first = experiments[0];
  const firstAt = entry?.occurredAt ?? challenge?.createdAt ?? first?.createdAt ?? '';
  const times = [
    firstAt,
    ...(challenge ? [challenge.updatedAt] : []),
    ...experiments.map((x) => x.doneAt ?? x.updatedAt),
  ];
  const emotionsStart = challenge?.emotionsBefore ?? entry?.emotions ?? null;
  return {
    key: entry && thought ? `${entry.id}:${thought.id}` : (challenge?.id ?? first?.id ?? ''),
    entry: entry ?? null,
    thought: thought ?? null,
    thoughtText: thought?.text ?? challenge?.thoughtText ?? first?.thought ?? '',
    challenge: challenge ?? null,
    experiments,
    beliefStart: challenge?.beliefBefore ?? thought?.belief ?? first?.beliefBefore ?? 0,
    beliefLatest: latest ? latest.beliefAfter : challenged ? challenge.beliefAfter : null,
    emotionsStart,
    emotionsLatest: challenged ? challenge.emotionsAfter : emotionsStart,
    done: {
      fiveG: !!entry && !entry.incomplete,
      challenge: challenged,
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
}

/** A finished challenge wins over a draft; otherwise the latest. */
function challengeFor(cs: readonly Challenge[], entryId: string, thoughtId: string) {
  const mine = cs.filter((c) => c.entryId === entryId && c.thoughtId === thoughtId);
  return mine.find((c) => !c.incomplete) ?? mine.at(-1) ?? null;
}

/** The trail of one thought in a record. */
export function trailForThought(d: TrailData, entryId: string, thoughtId: string): Trail | null {
  const entry = d.entries.find((e) => e.id === entryId);
  const thought = entry?.thoughts.find((t) => t.id === thoughtId);
  const challenge = challengeFor(d.challenges, entryId, thoughtId);
  if (!thought && !challenge) return null;
  return buildTrail({
    entry,
    thought,
    challenge,
    experiments: d.experiments.filter(
      (x) => onThought(x, entryId, thoughtId) || (!!challenge && x.challengeId === challenge.id),
    ),
  });
}

/**
 * Every thought as a trail, newest activity first: each thought of each record (unfinished ones
 * too, so a hot thought written down in the moment is not hidden), plus
 * challenges whose record was deleted and experiments that started without a record.
 */
export function allTrails(d: TrailData): Trail[] {
  const trails: Trail[] = [];
  const seen = new Set<string>();
  for (const e of d.entries) {
    for (const t of e.thoughts) {
      if (!t.text.trim()) continue;
      const trail = trailForThought(d, e.id, t.id);
      if (!trail) continue;
      trails.push(trail);
      if (trail.challenge) seen.add(trail.challenge.id);
      for (const x of trail.experiments) seen.add(x.id);
    }
  }
  for (const c of d.challenges) {
    if (seen.has(c.id) || c.incomplete) continue;
    if (d.entries.some((e) => e.id === c.entryId && e.thoughts.some((t) => t.id === c.thoughtId)))
      continue;
    const xs = d.experiments.filter((x) => x.challengeId === c.id);
    xs.forEach((x) => seen.add(x.id));
    trails.push(buildTrail({ challenge: c, experiments: xs }));
  }
  for (const x of d.experiments) {
    if (seen.has(x.id) || x.stage === 'draft') continue;
    if (x.entryId && d.entries.some((e) => e.id === x.entryId)) continue;
    trails.push(buildTrail({ experiments: [x] }));
  }
  return trails.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

/** Belief from which an untouched thought is offered for challenging (as "nog uitdagen" was). */
export const CHALLENGE_FROM = 60;

/**
 * The next step on a trail, or null when nothing waits. Work already started comes first;
 * a fresh challenge is only offered for a strongly believed thought.
 */
export function nextStep(t: Trail, tools: Tools = ALL_TOOLS): TrailStep | null {
  if (t.entry?.incomplete) return 'fiveG';
  if (tools.challenge && t.challenge?.incomplete) return 'challenge';
  if (tools.experiment && t.experiments.some((x) => x.stage === 'draft')) return 'experiment';
  if (tools.experiment && t.experiments.some((x) => x.stage === 'planned')) return 'outcome';
  if (tools.challenge && !t.challenge && t.entry && t.beliefStart >= CHALLENGE_FROM)
    return 'challenge';
  if (tools.experiment && t.done.challenge && !t.experiments.length) return 'experiment';
  return null;
}

/** Tools the user has switched on (see Settings > Mijn onderdelen). */
export interface Tools {
  challenge: boolean;
  experiment: boolean;
}
export const ALL_TOOLS: Tools = { challenge: true, experiment: true };

/**
 * Steps to show in a trail's step row: a switched-off tool drops out, unless this trail already
 * holds work from it.
 */
export function visibleSteps(t: Trail, tools: Tools): TrailStep[] {
  return TRAIL_STEPS.filter(
    (s) => t.done[s] || s === 'fiveG' || (s === 'challenge' ? tools.challenge : tools.experiment),
  );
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
