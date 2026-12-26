'use client';

import {
  AppState,
  DailyChallengeRecord,
  MasteryStatus,
  MistakeEntry,
  SpellingWord,
  TestResult,
  WordProgress,
} from './types';
import { CORE_WORDS } from './words';

const STORAGE_KEY = 'cutspell_state_v1';

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildDailyChallenge(
  allWords: SpellingWord[],
  dateKey: string = getTodayKey()
): DailyChallengeRecord {
  // Deterministic daily seed from date string
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const pool = [...allWords];
  const picked: string[] = [];
  const count = Math.min(5, pool.length);
  for (let i = 0; i < count; i++) {
    const idx = (hash + i * 17) % pool.length;
    picked.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return {
    dateKey,
    wordIds: picked,
    completedWordIds: [],
  };
}

export function createInitialState(): AppState {
  const today = getTodayKey();
  return {
    progress: {},
    mistakes: [],
    testHistory: [],
    customWords: [],
    practiceDates: [],
    dailyChallenge: buildDailyChallenge(CORE_WORDS, today),
    soundEnabled: true,
    autoSpeak: false,
    userName: 'Speller',
  };
}

export function loadState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const allWords = [...CORE_WORDS, ...(parsed.customWords || [])];
    const today = getTodayKey();
    const daily =
      parsed.dailyChallenge && parsed.dailyChallenge.dateKey === today
        ? parsed.dailyChallenge
        : buildDailyChallenge(allWords, today);
    return {
      progress: parsed.progress || {},
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      testHistory: Array.isArray(parsed.testHistory) ? parsed.testHistory : [],
      customWords: Array.isArray(parsed.customWords) ? parsed.customWords : [],
      practiceDates: Array.isArray(parsed.practiceDates) ? parsed.practiceDates : [],
      dailyChallenge: daily,
      soundEnabled: parsed.soundEnabled !== false,
      autoSpeak: Boolean(parsed.autoSpeak),
      userName: parsed.userName || 'Speller',
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllWords(state: AppState): SpellingWord[] {
  return [...state.customWords, ...CORE_WORDS];
}

export function getWordStatus(progress?: WordProgress): MasteryStatus {
  if (!progress || (progress.correctCount === 0 && progress.wrongCount === 0)) {
    return 'new';
  }
  if (progress.level >= 3) return 'mastered';
  if (progress.nextReviewAt <= Date.now()) return 'review';
  return 'learning';
}

export function applyPracticeOutcome(
  state: AppState,
  word: SpellingWord,
  outcome: 'again' | 'good' | 'mastered',
  typed?: string,
  mode: string = 'learn'
): AppState {
  const now = Date.now();
  const today = getTodayKey();
  const existing: WordProgress = state.progress[word.id] || {
    wordId: word.id,
    level: 0,
    correctCount: 0,
    wrongCount: 0,
    lastPracticedAt: now,
    nextReviewAt: now,
    intervalDays: 0,
  };

  let nextLevel = existing.level;
  let intervalDays = existing.intervalDays;
  let correctCount = existing.correctCount;
  let wrongCount = existing.wrongCount;

  if (outcome === 'again') {
    nextLevel = Math.max(0, existing.level - 1);
    intervalDays = 0; // Due immediately
    wrongCount += 1;
  } else if (outcome === 'good') {
    nextLevel = Math.min(3, existing.level + 1);
    intervalDays = nextLevel === 1 ? 1 : nextLevel === 2 ? 3 : 7;
    correctCount += 1;
  } else {
    nextLevel = Math.max(3, existing.level + 1);
    intervalDays = 14;
    correctCount += 1;
  }

  const nextProgress: WordProgress = {
    ...existing,
    level: nextLevel,
    correctCount,
    wrongCount,
    lastPracticedAt: now,
    intervalDays,
    nextReviewAt:
      intervalDays === 0 ? now : now + intervalDays * 24 * 60 * 60 * 1000,
    lastTyped: typed ?? existing.lastTyped,
  };

  let nextMistakes: MistakeEntry[] = state.mistakes;
  if (outcome === 'again' && typed && typed.trim().toLowerCase() !== word.word) {
    const entry: MistakeEntry = {
      id: `${word.id}_${now}`,
      wordId: word.id,
      word: word.word,
      typed: typed.trim().toLowerCase(),
      mode,
      timestamp: now,
    };
    nextMistakes = [entry, ...state.mistakes.filter((m) => m.wordId !== word.id || m.typed !== entry.typed)].slice(0, 40);
  }

  const practiceDates = state.practiceDates.includes(today)
    ? state.practiceDates
    : [...state.practiceDates, today];

  // Track daily challenge progress if this word is inside today's challenge
  let dailyChallenge = state.dailyChallenge;
  if (
    dailyChallenge.dateKey === today &&
    dailyChallenge.wordIds.includes(word.id) &&
    outcome !== 'again' &&
    !dailyChallenge.completedWordIds.includes(word.id)
  ) {
    const updatedCompleted = [...dailyChallenge.completedWordIds, word.id];
    dailyChallenge = {
      ...dailyChallenge,
      completedWordIds: updatedCompleted,
      finishedAt:
        updatedCompleted.length === dailyChallenge.wordIds.length
          ? now
          : dailyChallenge.finishedAt,
    };
  }

  return {
    ...state,
    progress: {
      ...state.progress,
      [word.id]: nextProgress,
    },
    mistakes: nextMistakes,
    practiceDates,
    dailyChallenge,
  };
}

export function toggleStarWord(state: AppState, wordId: string): AppState {
  const existing = state.progress[wordId] || {
    wordId,
    level: 0,
    correctCount: 0,
    wrongCount: 0,
    lastPracticedAt: 0,
    nextReviewAt: 0,
    intervalDays: 0,
    starred: false,
  };
  return {
    ...state,
    progress: {
      ...state.progress,
      [wordId]: { ...existing, starred: !existing.starred },
    },
  };
}

export function recordTestResult(state: AppState, result: TestResult): AppState {
  return {
    ...state,
    testHistory: [result, ...state.testHistory].slice(0, 20),
  };
}

export function computeStreak(practiceDates: string[]): number {
  if (!practiceDates.length) return 0;
  const set = new Set(practiceDates);
  const cursor = new Date();
  const todayKey = getTodayKey(cursor);
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(getTodayKey(cursor))) return 0;
  }
  let streak = 0;
  while (set.has(getTodayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getDueReviewWords(state: AppState): SpellingWord[] {
  const all = getAllWords(state);
  const now = Date.now();
  const due = all.filter((w) => {
    const p = state.progress[w.id];
    if (!p) return false;
    if (p.starred && p.level < 3) return true;
    return p.wrongCount > p.correctCount || (p.level < 3 && p.nextReviewAt <= now);
  });
  if (due.length > 0) return due;
  // If nothing is overdue yet, surface tricky words so the review queue is always ready
  return all.filter((w) => w.difficulty === 'Tricky').slice(0, 8);
}

export function getAccuracy(state: AppState): number {
  const values = Object.values(state.progress);
  const correct = values.reduce((acc, p) => acc + p.correctCount, 0);
  const wrong = values.reduce((acc, p) => acc + p.wrongCount, 0);
  const total = correct + wrong;
  if (total === 0) return 0;
  return Math.round((correct / total) * 100);
}
