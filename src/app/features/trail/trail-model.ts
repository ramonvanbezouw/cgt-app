import { Challenge, EmotionScores, Experiment, FiveGEntry, Thought } from '../../core/models';

export type TrailStep = 'fiveG' | 'challenge' | 'experiment' | 'outcome';
export const TRAIL_STEPS: readonly TrailStep[] = ['fiveG', 'challenge', 'experiment', 'outcome'];

/**
 * The path one challenged thought took: the record it came from, the challenge, and every
 * experiment that tested it. It only collects what the user wrote; it draws no conclusions.
 */
export interface Trail {
  challenge: Challenge;
  /** Missing when the record was deleted later; the challenge keeps its own copies. */
  entry: FiveGEntry | null;
  thought: Thought | null;
  /** Experiments on this thought, oldest first. */
  experiments: Experiment[];
  beliefStart: number;
  /** Belief after the latest finished experiment, otherwise after the challenge. */
  beliefLatest: number;
  emotionsStart: EmotionScores;
  /** Feelings were last scored at the end of the challenge (experiments don't score them). */
  emotionsLatest: EmotionScores;
  done: Record<TrailStep, boolean>;
  /** The latest moment anything on the trail happened. */
  lastAt: string;
}

export function experimentsOnThought(c: Challenge, all: readonly Experiment[]): Experiment[] {
  return all
    .filter(
      (x) => x.challengeId === c.id || (x.entryId === c.entryId && x.thoughtId === c.thoughtId),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function buildTrail(
  c: Challenge,
  entry: FiveGEntry | undefined,
  allExperiments: readonly Experiment[],
): Trail {
  const experiments = experimentsOnThought(c, allExperiments);
  const finished = experiments
    .filter((x) => x.stage === 'done')
    .sort((a, b) => (a.doneAt ?? a.updatedAt).localeCompare(b.doneAt ?? b.updatedAt));
  const latest = finished.at(-1);
  const times = [c.updatedAt, ...experiments.map((x) => x.doneAt ?? x.updatedAt)];
  return {
    challenge: c,
    entry: entry ?? null,
    thought: entry?.thoughts.find((t) => t.id === c.thoughtId) ?? null,
    experiments,
    beliefStart: c.beliefBefore,
    beliefLatest: latest ? latest.beliefAfter : c.beliefAfter,
    emotionsStart: c.emotionsBefore,
    emotionsLatest: c.emotionsAfter,
    done: {
      fiveG: true,
      challenge: !c.incomplete,
      experiment: experiments.some((x) => x.stage !== 'draft'),
      outcome: finished.length > 0,
    },
    lastAt: times.reduce((a, b) => (b > a ? b : a)),
  };
}
