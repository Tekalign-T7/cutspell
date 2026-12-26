export type WordCategory =
  | 'Everyday'
  | 'Tricky'
  | 'Double Letters'
  | 'Silent Letters'
  | 'Work & Study'
  | 'Custom';

export type Difficulty = 'Starter' | 'Common' | 'Tricky';

export interface SpellingWord {
  id: string;
  word: string;
  /** Exact chunks whose concatenation equals `word` (case-insensitive). */
  chunks: string[];
  /** Index in `chunks` containing the hidden word or main spelling trap. */
  highlightIndex: number;
  /** The real mini-word hidden inside, or the tricky letter cluster to remember. */
  hiddenWord: string;
  /** Short human-friendly mnemonic memory hook. */
  tip: string;
  /** Simple phonetic pronunciation helper. */
  phonetic: string;
  /** Natural everyday sentence showing the word in context. */
  example: string;
  category: WordCategory;
  difficulty: Difficulty;
  /** Common misspellings used as quiz distractors and trap warnings. */
  confusers: string[];
  isCustom?: boolean;
}

export type MasteryStatus = 'new' | 'learning' | 'review' | 'mastered';

export interface WordProgress {
  wordId: string;
  /** 0 = new, 1 = still tricky, 2 = getting it, 3+ = mastered */
  level: number;
  correctCount: number;
  wrongCount: number;
  lastPracticedAt: number;
  nextReviewAt: number;
  intervalDays: number;
  lastTyped?: string;
  starred?: boolean;
}

export interface MistakeEntry {
  id: string;
  wordId: string;
  word: string;
  typed: string;
  mode: string;
  timestamp: number;
}

export type TestMode = 'audio' | 'chunk' | 'spot' | 'tiles' | 'mixed';

export interface TestAnswerRecord {
  wordId: string;
  word: string;
  userAnswer: string;
  isCorrect: boolean;
  mode: Exclude<TestMode, 'mixed'>;
}

export interface TestResult {
  id: string;
  date: number;
  mode: TestMode;
  total: number;
  correct: number;
  durationSec: number;
  answers: TestAnswerRecord[];
}

export interface DailyChallengeRecord {
  dateKey: string;
  wordIds: string[];
  completedWordIds: string[];
  finishedAt?: number;
}

export interface AppState {
  progress: Record<string, WordProgress>;
  mistakes: MistakeEntry[];
  testHistory: TestResult[];
  customWords: SpellingWord[];
  practiceDates: string[]; // YYYY-MM-DD
  dailyChallenge: DailyChallengeRecord;
  soundEnabled: boolean;
  autoSpeak: boolean;
  userName: string;
}

export type NavTab = 'home' | 'learn' | 'review' | 'test';
