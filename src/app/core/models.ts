/** The five basic emotions ("5 B's"), in chart order: clockwise starting at the top. */
export const EMOTIONS = ['ashamed', 'afraid', 'sad', 'angry', 'happy'] as const;
export type Emotion = (typeof EMOTIONS)[number];

export type EmotionScores = Record<Emotion, number>;

/** Behaviour labels the app starts with; the user can rename, remove and add them in settings. */
export const DEFAULT_BEHAVIOURS = {
  nl: ['vermijden', 'piekeren', 'afleiden', 'steun zoeken'],
  en: ['avoiding', 'worrying', 'distracting', 'seeking support'],
};
/** Keys that records stored before behaviour labels were editable. */
export const LEGACY_BEHAVIOUR_KEYS = ['avoiding', 'worrying', 'distracting', 'seekingSupport'];

export interface Thought {
  id: string;
  text: string;
  /** Belief in the thought, 0-100. */
  belief: number;
}

export interface FiveGEntry {
  id: string;
  /** ISO timestamp of when the event happened (editable). */
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
  event: string;
  situationTags: string[];
  thoughts: Thought[];
  /** Intensity 0-10 per emotion; 0 means not felt. */
  emotions: EmotionScores;
  behaviour: string;
  behaviourTags: string[];
  consequenceShort: string;
  consequenceLong: string;
  /** True while the entry is a draft that still needs finishing. */
  incomplete: boolean;
  /** Set once one of the thoughts has been challenged; locks the original scores. */
  scoresLocked: boolean;
}

/** Challenge questions (uitdaagvragen). The user picks the 2-3 that fit the thought. */
export const CHALLENGE_QUESTIONS = [
  'evidenceFor',
  'evidenceAgainst',
  'friend',
  'caringOther',
  'otherView',
  'worstCase',
  'mostLikely',
  'inAYear',
  'costBenefit',
  'pastExperience',
] as const;
export type ChallengeQuestion = (typeof CHALLENGE_QUESTIONS)[number];

/** Common thinking errors (denkfouten). Optional step: pick none or several. */
export const DISTORTIONS = [
  'blackWhite',
  'overgeneralising',
  'mindReading',
  'fortuneTelling',
  'catastrophising',
  'magnifying',
  'emotionalReasoning',
  'shoulds',
  'labelling',
  'personalising',
  'discountingPositive',
  'mentalFilter',
] as const;
export type Distortion = (typeof DISTORTIONS)[number];

export interface ChallengeAnswer {
  question: ChallengeQuestion;
  answer: string;
}

/** One challenged thought from a 5G entry, with ratings before and after. */
export interface Challenge {
  id: string;
  entryId: string;
  thoughtId: string;
  /** Copy of the thought as it was when challenged. */
  thoughtText: string;
  beliefBefore: number;
  emotionsBefore: EmotionScores;
  answers: ChallengeAnswer[];
  distortions: Distortion[];
  helpfulThought: string;
  /** Belief in the old thought after challenging, 0-100. */
  beliefAfter: number;
  /** Belief in the helpful thought, 0-100. */
  helpfulBelief: number;
  emotionsAfter: EmotionScores;
  /** Set when pinned as a favourite helpful thought; the latest pin is shown on the overview. */
  pinnedAt: string | null;
  createdAt: string;
  updatedAt: string;
  incomplete: boolean;
}

/** The three rings of the circle of influence, from the inside out. */
export const RINGS = ['control', 'influence', 'none'] as const;
export type Ring = (typeof RINGS)[number];

export interface CircleItem {
  id: string;
  text: string;
  ring: Ring;
}

/** A concrete step for one item in the control or influence ring. */
export interface CircleStep {
  id: string;
  itemId: string;
  text: string;
  done: boolean;
}

export interface Circle {
  id: string;
  topic: string;
  /** The 5G entry it started from, if any; its situation is the topic. */
  entryId: string | null;
  items: CircleItem[];
  steps: CircleStep[];
  createdAt: string;
  updatedAt: string;
  incomplete: boolean;
}

export type ThemePreference = 'auto' | 'light' | 'dark';
export type Language = 'en' | 'nl';

/** The CBT steps in order; each phase includes the ones before it. */
export const PHASES = ['record', 'challenge', 'experiment', 'core'] as const;
export type Phase = (typeof PHASES)[number];

/** Non-sensitive preferences, stored unencrypted so they work before unlocking. */
export interface Settings {
  theme: ThemePreference;
  language: Language | null;
  /** Minutes in the background before locking again; 0 = immediately. */
  autoLockMinutes: 0 | 1 | 5 | 15;
  lastBackupAt: string | null;
  onboarded: boolean;
  seenIntro: Record<string, boolean>;
  /** The user closed the "add to home screen" hint; don't show it again. */
  installHintDismissed?: boolean;
  /**
   * How far along the CBT steps the user works: only recording, plus challenging, plus
   * experiments, plus core beliefs (downward arrow). Each builds on the one before; a therapist introduces them when the time is
   * right. Missing means everything.
   */
  phase?: Phase;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  language: null,
  autoLockMinutes: 1,
  lastBackupAt: null,
  onboarded: false,
  seenIntro: {},
};

export function emptyEmotions(): EmotionScores {
  return { ashamed: 0, afraid: 0, sad: 0, angry: 0, happy: 0 };
}

export function newId(): string {
  return crypto.randomUUID();
}

/** Work that hangs off one thought in a 5G record: a challenge, experiment or downward arrow. */
export interface OnThought {
  entryId: string | null;
  thoughtId: string | null;
}

/** Whether `x` was made from thought `thoughtId` of record `entryId`. */
export function isOnThought(x: OnThought, entryId: string, thoughtId: string): boolean {
  return x.entryId === entryId && x.thoughtId === thoughtId;
}

/** A pin or similar mark switched: set to now when off, back to null when on. */
export function toggledStamp(at: string | null): string | null {
  return at ? null : new Date().toISOString();
}

/** The emotion with the highest intensity, or null if none was felt. */
export function strongestEmotion(scores: EmotionScores): Emotion | null {
  let best: Emotion | null = null;
  for (const e of EMOTIONS) {
    if (scores[e] > 0 && (best === null || scores[e] > scores[best])) best = e;
  }
  return best;
}

/** Score at or above which the app shows the quiet "need help?" line. */
export const HIGH_INTENSITY = 8;
/** Belief at or above which an untouched thought is offered for challenging. */
export const HIGH_BELIEF = 60;

/** Stemmingsdagboek: one mood score per day, with optional scores per life area. */
export interface MoodDay {
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** 0 (very low) - 10 (very good). */
  score: number;
  /** Optional scores per area, keyed by situation label. Only scored areas are stored. */
  areas: Record<string, number>;
  note: string;
  updatedAt: string;
}

/** A mood score at or below this gets the same gentle help line as strong feelings. */
export const LOW_MOOD = 2;

/** The user's own judgement of whether the prediction came true. */
export const PREDICTION_RESULTS = ['yes', 'partly', 'no'] as const;
export type PredictionResult = (typeof PREDICTION_RESULTS)[number];

/**
 * Gedragsexperiment: test a thought in real life. Planned first (prediction + plan), the outcome
 * is filled in afterwards. Once the outcome is in, it is fixed, like a finished challenge.
 */
export interface Experiment {
  id: string;
  /** The 5G entry and thought it started from, if any. */
  entryId: string | null;
  thoughtId: string | null;
  /** The finished challenge it started from, if any. */
  challengeId: string | null;
  /** The thought being tested (copied, or typed for a standalone experiment). */
  thought: string;
  /** Belief in the thought before the experiment, 0-100. */
  beliefBefore: number;
  prediction: string;
  /** How you'll notice whether the prediction comes true. */
  notice: string;
  /** How sure you are the prediction comes true, 0-100. */
  predictionBelief: number;
  /** What you'll do, when and where. */
  plan: string;
  /** Optional: safety behaviour you'll leave out. */
  safetyBehaviour: string;
  /** Optional: what could get in the way, and what you'll do then. */
  obstacles: string;
  /** Optional: an alternative prediction. */
  alternative: string;
  /** Filled in afterwards. */
  outcome: string;
  result: PredictionResult | null;
  lesson: string;
  /** Belief in the thought after the experiment, 0-100. Starts at beliefBefore. */
  beliefAfter: number;
  /** The user chose to keep the lesson in "My helpful thoughts". */
  savedAsHelpful: boolean;
  pinnedAt: string | null;
  /** draft: plan not finished; planned: waiting for the outcome; done: outcome filled in. */
  stage: 'draft' | 'planned' | 'done';
  createdAt: string;
  updatedAt: string;
  /** When the outcome was filled in. */
  doneAt: string | null;
}

/** One card in "My helpful thoughts": from a challenge, or a lesson kept from an experiment. */
export interface HelpfulCard {
  kind: 'challenge' | 'experiment';
  id: string;
  text: string;
  /** The thought it answers. */
  thought: string;
  before: number;
  after: number;
  pinnedAt: string | null;
  createdAt: string;
}

/**
 * Pijltjestechniek (downward arrow): from one thought, ask again and again "suppose that's true,
 * what would it mean?" until the user feels they reached what lies underneath (a core belief).
 * The user decides when that is; the app never does.
 */
export interface DownwardArrow {
  id: string;
  /** The 5G entry and thought it started from. */
  entryId: string;
  thoughtId: string;
  /** Copy of the thought as it was when started. */
  thought: string;
  /** The answers between the thought and the core, top to bottom. */
  layers: string[];
  /** What the user marked as lying underneath; empty while unfinished. */
  core: string;
  /** Belief in the core, 0-100. */
  coreBelief: number;
  createdAt: string;
  updatedAt: string;
  /** When the core was saved; null while unfinished. */
  doneAt: string | null;
  incomplete: boolean;
}

/** One rating of both beliefs in a positive data log, 0-100 each. */
export interface LogRating {
  at: string;
  old: number;
  new: number;
}

/** Something small the user noticed that fits the new belief, on a local day (YYYY-MM-DD). */
export interface LogEntry {
  id: string;
  date: string;
  text: string;
}

/**
 * Positief logboek (positive data log): a new, realistic belief next to an old core belief, with
 * small things the user noticed that fit it, and both beliefs re-rated now and then. One runs at
 * a time; closed ones stay readable. No streaks, counts or reminders.
 */
export interface PositiveLog {
  id: string;
  /** The core belief it stands next to (copied from the downward arrow). */
  oldBelief: string;
  newBelief: string;
  /** Downward arrows that reached this core belief; links go when an arrow is deleted. */
  arrowIds: string[];
  /** Oldest first; the first is the rating at the start. */
  ratings: LogRating[];
  entries: LogEntry[];
  createdAt: string;
  updatedAt: string;
  /** Set when the user closes it. */
  closedAt: string | null;
}

/** A positive data log being started but not begun yet: kept so nothing typed is lost. */
export interface LogDraft {
  arrowId: string;
  /** What it joins: a running log, another arrow, or nothing (a new belief). */
  joinLogId: string | null;
  joinArrowId: string | null;
  newBelief: string;
  old: number;
  new: number;
  step: number;
}
