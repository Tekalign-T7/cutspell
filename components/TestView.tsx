'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Volume2,
  Puzzle,
  Type,
  CheckCircle2,
  Shuffle,
  ArrowRight,
  RotateCcw,
  Check,
  X,
} from 'lucide-react';
import {
  AppState,
  SpellingWord,
  TestAnswerRecord,
  TestMode,
  TestResult,
} from '@/lib/types';
import { getAllWords, getDueReviewWords } from '@/lib/storage';
import {
  diffSpelling,
  playCorrectSound,
  playSnapSound,
  playWrongSound,
  speakText,
} from '@/lib/audio';
import CutTileWordStage from './CutTileWordStage';

interface TestViewProps {
  state: AppState;
  initialMode?: TestMode | null;
  initialSource?: 'mixed' | 'daily' | 'due' | 'tricky' | null;
  onOutcome: (
    word: SpellingWord,
    outcome: 'again' | 'good' | 'mastered',
    typed?: string,
    mode?: string
  ) => void;
  onSaveResult: (result: TestResult) => void;
  onOpenWord: (word: SpellingWord) => void;
}

type QuestionKind = Exclude<TestMode, 'mixed'>;

interface ActiveQuestion {
  word: SpellingWord;
  kind: QuestionKind;
  options: string[];
  shuffledTiles: Array<{ id: string; text: string }>;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestion(word: SpellingWord, mode: TestMode): ActiveQuestion {
  const kinds: QuestionKind[] = ['audio', 'chunk', 'spot', 'tiles'];
  const kind: QuestionKind =
    mode === 'mixed'
      ? word.chunks.length >= 2
        ? kinds[Math.floor(Math.random() * kinds.length)]
        : 'audio'
      : mode === 'tiles' && word.chunks.length < 2
      ? 'audio'
      : mode === 'chunk' && word.chunks.length < 2
      ? 'spot'
      : mode;

  let options: string[] = [];
  if (kind === 'spot') {
    const rawOptions = [word.word, ...word.confusers.slice(0, 3)];
    options = shuffle(Array.from(new Set(rawOptions)));
  } else if (kind === 'chunk') {
    const target = word.chunks[word.highlightIndex];
    const decoys = new Set<string>();
    // Generate realistic chunk decoys
    if (target.includes('ie')) decoys.add(target.replace('ie', 'ei'));
    if (target.includes('ei')) decoys.add(target.replace('ei', 'ie'));
    if (target.includes('a')) decoys.add(target.replace('a', 'e'));
    if (target.includes('e')) decoys.add(target.replace('e', 'a'));
    if (target.includes('i')) decoys.add(target.replace('i', 'y'));
    if (target.length >= 2) {
      decoys.add(target.slice(0, -1) + target[target.length - 1] + target[target.length - 1]);
      decoys.add(target.slice(1) + target[0]);
    }
    const fallbacks = ['er', 'ar', 'ie', 'ei', 'al', 'el', 'or', 'an', 'en', 'ss'];
    for (const fb of fallbacks) {
      if (decoys.size >= 3) break;
      if (fb !== target) decoys.add(fb);
    }
    options = shuffle([target, ...Array.from(decoys).filter((d) => d !== target).slice(0, 3)]);
  }

  const shuffledTiles =
    kind === 'tiles'
      ? shuffle(word.chunks.map((text, idx) => ({ id: `${idx}-${text}`, text })))
      : [];

  return { word, kind, options, shuffledTiles };
}

const MODE_CARDS: Array<{
  id: TestMode;
  title: string;
  desc: string;
  bg: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'mixed',
    title: 'Mixed Challenge',
    desc: 'A playful blend of audio, missing chunks, spotting typos, and tile rebuilding.',
    bg: 'bg-[#B2A0FA]',
    icon: <Shuffle className="w-5 h-5" />,
  },
  {
    id: 'audio',
    title: 'Listen & Spell',
    desc: 'Hear the word aloud and type the complete spelling from memory.',
    bg: 'bg-[#A7D2FA]',
    icon: <Volume2 className="w-5 h-5" />,
  },
  {
    id: 'chunk',
    title: 'Missing Chunk',
    desc: 'Spot the hidden piece missing from the middle of the cut-tile capsule.',
    bg: 'bg-[#FEC96B]',
    icon: <Type className="w-5 h-5" />,
  },
  {
    id: 'tiles',
    title: 'Rebuild Cut Tiles',
    desc: 'Tap shuffled cardstock pieces in order to snap the word back together.',
    bg: 'bg-[#F8A6EE]',
    icon: <Puzzle className="w-5 h-5" />,
  },
  {
    id: 'spot',
    title: 'Spot the Real Word',
    desc: 'Beat the most common real-life misspellings under pressure.',
    bg: 'bg-white border border-[#11131B]/10',
    icon: <CheckCircle2 className="w-5 h-5" />,
  },
];

export default function TestView({
  state,
  initialMode = null,
  initialSource = null,
  onOutcome,
  onSaveResult,
  onOpenWord,
}: TestViewProps) {
  const allWords = useMemo(() => getAllWords(state), [state]);

  const [selectedMode, setSelectedMode] = useState<TestMode>(initialMode || 'mixed');
  const [source, setSource] = useState<'mixed' | 'daily' | 'due' | 'tricky'>(
    initialSource || 'mixed'
  );
  const [length, setLength] = useState<5 | 10 | 15>(5);

  // Active test session
  const [phase, setPhase] = useState<'setup' | 'running' | 'summary'>('setup');
  const [questions, setQuestions] = useState<ActiveQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<TestAnswerRecord[]>([]);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(0);

  // Current question state
  const [typed, setTyped] = useState('');
  const [pickedTileIds, setPickedTileIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    userAnswer: string;
  } | null>(null);

  const startTest = (
    overrideMode?: TestMode,
    overrideSource?: 'mixed' | 'daily' | 'due' | 'tricky',
    customWordList?: SpellingWord[]
  ) => {
    const modeToUse = overrideMode || selectedMode;
    const sourceToUse = overrideSource || source;

    let pool: SpellingWord[] = [];
    if (customWordList && customWordList.length > 0) {
      pool = [...customWordList];
    } else if (sourceToUse === 'daily') {
      pool = state.dailyChallenge.wordIds
        .map((id) => allWords.find((w) => w.id === id))
        .filter((w): w is SpellingWord => Boolean(w));
    } else if (sourceToUse === 'due') {
      pool = getDueReviewWords(state);
    } else if (sourceToUse === 'tricky') {
      pool = allWords.filter((w) => w.difficulty === 'Tricky' || w.category === 'Tricky');
    } else {
      pool = [...allWords];
    }

    if (pool.length === 0) pool = [...allWords];
    const picked =
      sourceToUse === 'daily' && !customWordList
        ? pool
        : shuffle(pool).slice(0, Math.min(length, pool.length));

    const built = picked.map((w) => buildQuestion(w, modeToUse));
    setQuestions(built);
    setQIndex(0);
    setAnswers([]);
    setTyped('');
    setPickedTileIds([]);
    setFeedback(null);
    setStartedAt(Date.now());
    setPhase('running');

    if (built[0] && (built[0].kind === 'audio' || built[0].kind === 'chunk')) {
      window.setTimeout(() => speakText(built[0].word.word, 0.88), 220);
    }
  };

  // Auto-launch if routed directly from Dashboard quick buttons
  useEffect(() => {
    if (!initialMode && initialSource !== 'daily') return;
    const id = window.setTimeout(() => {
      if (initialSource === 'daily') {
        setSource('daily');
        startTest('mixed', 'daily');
      } else if (initialMode) {
        setSelectedMode(initialMode);
        startTest(initialMode, source);
      }
    }, 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode, initialSource]);

  const currentQ = questions[qIndex];

  const submitAnswer = (userAnswer: string, isCorrect: boolean) => {
    if (!currentQ || feedback) return;
    setFeedback({ isCorrect, userAnswer });
    const record: TestAnswerRecord = {
      wordId: currentQ.word.id,
      word: currentQ.word.word,
      userAnswer,
      isCorrect,
      mode: currentQ.kind,
    };
    setAnswers((prev) => [...prev, record]);
    if (isCorrect) {
      playCorrectSound(state.soundEnabled);
      onOutcome(currentQ.word, 'good', userAnswer, currentQ.kind);
    } else {
      playWrongSound(state.soundEnabled);
      onOutcome(currentQ.word, 'again', userAnswer, currentQ.kind);
    }
  };

  const handleNextQuestion = () => {
    if (qIndex + 1 >= questions.length) {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      setDurationSec(elapsed);
      const correctCount = answers.filter((a) => a.isCorrect).length;
      onSaveResult({
        id: `test_${Date.now()}`,
        date: Date.now(),
        mode: selectedMode,
        total: questions.length,
        correct: correctCount,
        durationSec: elapsed,
        answers,
      });
      setPhase('summary');
      return;
    }

    const nextIdx = qIndex + 1;
    setQIndex(nextIdx);
    setTyped('');
    setPickedTileIds([]);
    setFeedback(null);

    const nextQ = questions[nextIdx];
    if (nextQ && (nextQ.kind === 'audio' || nextQ.kind === 'chunk')) {
      window.setTimeout(() => speakText(nextQ.word.word, 0.88), 220);
    }
  };

  const handleTileTap = (tileId: string) => {
    if (feedback || !currentQ) return;
    playSnapSound(state.soundEnabled);
    const next = pickedTileIds.includes(tileId)
      ? pickedTileIds.filter((id) => id !== tileId)
      : [...pickedTileIds, tileId];
    setPickedTileIds(next);

    if (next.length === currentQ.shuffledTiles.length) {
      const assembled = next
        .map((id) => currentQ.shuffledTiles.find((t) => t.id === id)?.text || '')
        .join('');
      const ok = assembled.toLowerCase() === currentQ.word.word;
      submitAnswer(assembled, ok);
    }
  };

  // SETUP SCREEN
  if (phase === 'setup') {
    return (
      <div className="space-y-4 sm:space-y-6">
        <div className="hidden md:block">
          <h1 className="font-display font-bold text-3xl tracking-[-0.02em] text-[#11131B]">
            Spelling Tests
          </h1>
          <p className="text-sm text-[#5D6172] mt-0.5">
            Pick a game mode, choose how many words to test, and earn real mastery progress.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {MODE_CARDS.map((card, idx) => {
            const active = selectedMode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setSelectedMode(card.id)}
                className={`text-left rounded-[24px] sm:rounded-[28px] p-4 sm:p-6 flex flex-col justify-between min-h-[142px] sm:min-h-[168px] transition active:scale-[0.98] cursor-pointer ${card.bg} ${
                  idx === 0 ? 'col-span-2 lg:col-span-1' : ''
                } ${
                  active ? 'ring-[3px] ring-[#11131B] ring-offset-2 ring-offset-[#F7F7F5]' : 'hover:-translate-y-0.5'
                }`}
              >
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/85 flex items-center justify-center text-[#11131B]">
                  {card.icon}
                </div>
                <div className="mt-3 sm:mt-5">
                  <h2 className="font-display font-bold text-[16px] sm:text-xl leading-snug text-[#11131B]">
                    {card.title}
                  </h2>
                  <p className="text-[11px] sm:text-sm text-[#11131B]/75 mt-1 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
                    {card.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Test Configuration Strip */}
        <div className="rounded-[28px] bg-white p-6 border border-[#11131B]/6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs font-medium text-[#5D6172] mb-2">Word set</p>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'mixed', label: 'All Words' },
                    { id: 'daily', label: 'Daily 5' },
                    { id: 'due', label: 'Due Review' },
                    { id: 'tricky', label: 'Tricky Only' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSource(s.id)}
                    className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      source === s.id
                        ? 'bg-[#11131B] text-white'
                        : 'bg-[#F7F7F5] text-[#5D6172] hover:text-[#11131B]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {source !== 'daily' && (
              <div>
                <p className="text-xs font-medium text-[#5D6172] mb-2">Length</p>
                <div className="flex items-center gap-1.5">
                  {([5, 10, 15] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setLength(n)}
                      className={`min-h-[38px] min-w-[46px] rounded-full text-xs font-mono font-semibold transition cursor-pointer ${
                        length === n
                          ? 'bg-[#11131B] text-white'
                          : 'bg-[#F7F7F5] text-[#5D6172] hover:text-[#11131B]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => startTest()}
            className="inline-flex items-center justify-center gap-2 min-h-[50px] px-7 rounded-full bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
          >
            Start Test
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Recent Test History */}
        {state.testHistory.length > 0 && (
          <section className="rounded-[28px] bg-white border border-[#11131B]/6 overflow-hidden">
            <div className="px-6 py-4 border-b border-[#11131B]/8">
              <h2 className="font-display font-bold text-base text-[#11131B]">
                Recent Scores
              </h2>
            </div>
            <div className="divide-y divide-[#11131B]/6">
              {state.testHistory.slice(0, 5).map((r) => {
                const pct = Math.round((r.correct / Math.max(1, r.total)) * 100);
                return (
                  <div
                    key={r.id}
                    className="flex items-center justify-between px-6 py-3.5 text-sm"
                  >
                    <div className="text-[#11131B] font-medium capitalize">
                      {r.mode} test ·{' '}
                      <span className="text-[#5D6172] font-normal">
                        {new Date(r.date).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="font-mono font-semibold tabular-nums text-[#11131B]">
                      {r.correct}/{r.total} ({pct}%) · {r.durationSec}s
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // SUMMARY SCREEN
  if (phase === 'summary') {
    const correctCount = answers.filter((a) => a.isCorrect).length;
    const pct = Math.round((correctCount / Math.max(1, questions.length)) * 100);
    const missedWords = answers
      .filter((a) => !a.isCorrect)
      .map((a) => allWords.find((w) => w.id === a.wordId))
      .filter((w): w is SpellingWord => Boolean(w));

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl mx-auto space-y-6"
      >
        <div
          className={`rounded-[32px] p-8 text-center space-y-3 ${
            pct >= 80 ? 'bg-[#B2A0FA]' : pct >= 50 ? 'bg-[#FEC96B]' : 'bg-[#A7D2FA]'
          }`}
        >
          <p className="text-xs font-semibold text-[#11131B]/75">
            Test complete · {durationSec}s
          </p>
          <h1 className="font-display font-extrabold text-5xl sm:text-6xl text-[#11131B] tabular-nums">
            {pct}%
          </h1>
          <p className="text-base font-medium text-[#11131B]/85">
            You spelled <span className="font-bold">{correctCount}</span> out of{' '}
            <span className="font-bold">{questions.length}</span> words correctly.
          </p>
          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            {missedWords.length > 0 && (
              <button
                type="button"
                onClick={() => startTest('audio', 'mixed', missedWords)}
                className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-full bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Retry {missedWords.length} Missed
              </button>
            )}
            <button
              type="button"
              onClick={() => startTest()}
              className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-full bg-white text-[#11131B] text-sm font-semibold hover:bg-[#F7F7F5] cursor-pointer"
            >
              Take Another Test
            </button>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="min-h-[46px] px-5 rounded-full bg-[#11131B]/10 text-[#11131B] text-sm font-semibold hover:bg-[#11131B]/15 cursor-pointer"
            >
              All Modes
            </button>
          </div>
        </div>

        <div className="rounded-[28px] bg-white border border-[#11131B]/6 divide-y divide-[#11131B]/6 overflow-hidden">
          {answers.map((ans, idx) => {
            const wordObj = allWords.find((w) => w.id === ans.wordId);
            return (
              <div
                key={`${ans.wordId}-${idx}`}
                className="flex items-center justify-between gap-4 px-6 py-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                      ans.isCorrect
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#FEE2E2] text-[#C53030]'
                    }`}
                  >
                    {ans.isCorrect ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <X className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-base text-[#11131B]">
                        {ans.word}
                      </span>
                      {wordObj && (
                        <span className="text-xs font-mono text-[#5D6172]">
                          {wordObj.chunks.join(' · ')}
                        </span>
                      )}
                    </div>
                    {!ans.isCorrect && (
                      <p className="text-xs text-[#C53030]">
                        Your answer: <span className="font-mono">{ans.userAnswer}</span>
                      </p>
                    )}
                  </div>
                </div>
                {wordObj && (
                  <button
                    type="button"
                    onClick={() => onOpenWord(wordObj)}
                    className="text-xs font-semibold text-[#11131B] hover:underline underline-offset-4 shrink-0 cursor-pointer"
                  >
                    View Split →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </motion.div>
    );
  }

  // RUNNING TEST SESSION
  if (!currentQ) return null;
  const progressPct = ((qIndex + (feedback ? 1 : 0)) / questions.length) * 100;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Progress Header */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => setPhase('setup')}
          className="text-xs font-semibold text-[#5D6172] hover:text-[#11131B] shrink-0 cursor-pointer"
        >
          ← Exit
        </button>
        <div className="flex-1 h-2.5 rounded-full bg-[#11131B]/10 overflow-hidden">
          <motion.div
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.3 }}
            className="h-full rounded-full bg-[#11131B]"
          />
        </div>
        <span className="font-mono text-xs font-semibold tabular-nums text-[#11131B] shrink-0">
          {qIndex + 1}/{questions.length}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${currentQ.word.id}-${qIndex}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="space-y-5"
        >
          {/* Visual Cut-Tile Stage */}
          <CutTileWordStage
            word={currentQ.word}
            size="md"
            soundEnabled={state.soundEnabled}
            masked={!feedback && (currentQ.kind === 'audio' || currentQ.kind === 'spot' || currentQ.kind === 'tiles')}
            hiddenChunkIndex={!feedback && currentQ.kind === 'chunk' ? currentQ.word.highlightIndex : null}
            showControls={Boolean(feedback)}
            surface={
              feedback
                ? feedback.isCorrect
                  ? 'blue'
                  : 'amber'
                : currentQ.kind === 'audio'
                ? 'blue'
                : currentQ.kind === 'chunk'
                ? 'amber'
                : currentQ.kind === 'tiles'
                ? 'lavender'
                : 'plain'
            }
          />

          {/* Interactive Question Card */}
          <div className="rounded-[28px] bg-white p-6 border border-[#11131B]/6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#5D6172]">
                  {currentQ.kind === 'audio'
                    ? 'Listen & spell the word'
                    : currentQ.kind === 'chunk'
                    ? 'Pick the missing chunk'
                    : currentQ.kind === 'tiles'
                    ? 'Tap the cut tiles in the right order'
                    : 'Choose the correct spelling'}
                </p>
                <p className="text-sm text-[#11131B]/80 mt-1">
                  &ldquo;
                  {currentQ.word.example.replace(
                    new RegExp(currentQ.word.word, 'gi'),
                    '______'
                  )}
                  &rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakText(currentQ.word.word, 0.85)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#F7F7F5] text-xs font-semibold text-[#11131B] hover:bg-[#EAEAE6] shrink-0 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Hear
              </button>
            </div>

            {/* MODE: AUDIO INPUT */}
            {currentQ.kind === 'audio' && !feedback && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!typed.trim()) return;
                  submitAnswer(
                    typed.trim().toLowerCase(),
                    typed.trim().toLowerCase() === currentQ.word.word
                  );
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  autoFocus
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Type the word you heard..."
                  className="flex-1 h-12 px-4 rounded-2xl bg-[#F7F7F5] text-base font-display font-bold text-[#11131B] placeholder:font-sans placeholder:font-normal placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#6AA8E8]"
                />
                <button
                  type="submit"
                  className="min-h-[48px] px-7 rounded-2xl bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] cursor-pointer"
                >
                  Check
                </button>
              </form>
            )}

            {/* MODE: MISSING CHUNK OR SPOT REAL WORD */}
            {(currentQ.kind === 'chunk' || currentQ.kind === 'spot') && !feedback && (
              <div className="grid grid-cols-2 gap-3">
                {currentQ.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      const expected =
                        currentQ.kind === 'chunk'
                          ? currentQ.word.chunks[currentQ.word.highlightIndex]
                          : currentQ.word.word;
                      const fullUserAnswer =
                        currentQ.kind === 'chunk'
                          ? currentQ.word.chunks
                              .map((c, idx) =>
                                idx === currentQ.word.highlightIndex ? opt : c
                              )
                              .join('')
                          : opt;
                      submitAnswer(fullUserAnswer, opt === expected);
                    }}
                    className={`min-h-[56px] px-4 rounded-2xl bg-[#F7F7F5] border-2 border-[#11131B]/10 hover:border-[#11131B] hover:bg-white font-display font-bold text-lg text-[#11131B] transition cursor-pointer ${
                      currentQ.kind === 'chunk' ? 'uppercase tracking-wide' : ''
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}

            {/* MODE: REBUILD CUT TILES */}
            {currentQ.kind === 'tiles' && !feedback && (
              <div className="space-y-4">
                {/* Assembled preview tray */}
                <div className="min-h-[68px] rounded-2xl bg-[#F7F7F5] px-4 py-3 flex items-center justify-center gap-2 border border-dashed border-[#11131B]/20">
                  {pickedTileIds.length === 0 ? (
                    <span className="text-xs font-medium text-[#5D6172]">
                      Tap the tiles below in the right order
                    </span>
                  ) : (
                    pickedTileIds.map((id) => {
                      const t = currentQ.shuffledTiles.find((x) => x.id === id);
                      if (!t) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleTileTap(id)}
                          className="h-12 px-4 rounded-xl bg-white border-t-[3px] border-b-[3px] border-[#11131B] font-display font-extrabold text-lg uppercase text-[#11131B] cut-tile-shadow cursor-pointer"
                        >
                          {t.text}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Shuffled tile bank */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {currentQ.shuffledTiles.map((tile) => {
                    const used = pickedTileIds.includes(tile.id);
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        disabled={used}
                        onClick={() => handleTileTap(tile.id)}
                        className={`h-14 px-6 rounded-xl border-t-[4px] border-b-[4px] font-display font-extrabold text-xl uppercase transition ${
                          used
                            ? 'bg-[#F0F0EC] border-[#11131B]/10 text-[#11131B]/20 cursor-default'
                            : 'bg-white border-[#11131B] text-[#11131B] cut-tile-shadow hover:-translate-y-1 cursor-pointer'
                        }`}
                      >
                        {tile.text}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* FEEDBACK BANNER */}
            {feedback && (
              <div className="space-y-4 pt-2 border-t border-[#11131B]/8">
                <div className="space-y-1.5">
                  <p
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                      feedback.isCorrect ? 'text-[#15803D]' : 'text-[#C53030]'
                    }`}
                  >
                    {feedback.isCorrect ? (
                      <>
                        <Check className="w-4 h-4" />
                        Nailed it!
                      </>
                    ) : (
                      <>
                        <X className="w-4 h-4" />
                        Correct spelling: {currentQ.word.word}
                      </>
                    )}
                  </p>
                  {!feedback.isCorrect && (
                    <div className="flex flex-wrap items-center gap-1 font-mono text-sm font-bold">
                      {diffSpelling(feedback.userAnswer, currentQ.word.word).map(
                        (d, i) => (
                          <span
                            key={`${d.char}-${i}`}
                            className={`px-1.5 py-0.5 rounded-md ${
                              d.status === 'correct'
                                ? 'bg-[#DCFCE7] text-[#166534]'
                                : d.status === 'missing'
                                ? 'bg-[#FEF3C7] text-[#92400E] underline'
                                : 'bg-[#FEE2E2] text-[#991B1B] line-through'
                            }`}
                          >
                            {d.char}
                          </span>
                        )
                      )}
                    </div>
                  )}
                  <p className="text-xs text-[#5D6172]">{currentQ.word.tip}</p>
                </div>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="w-full min-h-[48px] rounded-full bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {qIndex + 1 >= questions.length ? 'View Results' : 'Next Question'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
