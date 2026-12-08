/** The five basic emotions ("5 B's"), in radar order: clockwise starting at the top. */
export const EMOTIONS = ['ashamed', 'afraid', 'sad', 'angry', 'happy'] as const;
export type Emotion = (typeof EMOTIONS)[number];

export type EmotionScores = Record<Emotion, number>;

export const BEHAVIOUR_TAGS = ['avoiding', 'worrying', 'distracting', 'seekingSupport'] as const;
export type BehaviourTag = (typeof BEHAVIOUR_TAGS)[number];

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
  behaviourTags: BehaviourTag[];
  consequenceShort: string;
  consequenceLong: string;
  /** True while the entry is a draft or a quick note that still needs finishing. */
  incomplete: boolean;
  /** Set once one of the thoughts has been challenged; locks the original scores. */
  scoresLocked: boolean;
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
