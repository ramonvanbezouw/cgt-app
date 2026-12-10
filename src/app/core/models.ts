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
  /** True while the entry is a draft or a quick note that still needs finishing. */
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
/** Belief at or above which a thought is listed as "still to challenge". */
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
