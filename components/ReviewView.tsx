'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Volume2,
  Eye,
  Check,
  X,
  ArrowRight,
  Search,
  RotateCcw,
} from 'lucide-react';
import { AppState, SpellingWord } from '@/lib/types';
import {
  getAllWords,
  getDueReviewWords,
  getWordStatus,
} from '@/lib/storage';
import {
  diffSpelling,
  playCorrectSound,
  playWrongSound,
  speakText,
} from '@/lib/audio';
import CutTileWordStage from './CutTileWordStage';

interface ReviewViewProps {
  state: AppState;
  onOutcome: (
    word: SpellingWord,
    outcome: 'again' | 'good' | 'mastered',
    typed?: string
  ) => void;
  onOpenWord: (word: SpellingWord) => void;
  onClearMistakes: () => void;
}

type ReviewTab = 'queue' | 'mistakes' | 'bank';

export default function ReviewView({
  state,
  onOutcome,
  onOpenWord,
  onClearMistakes,
}: ReviewViewProps) {
  const [tab, setTab] = useState<ReviewTab>('queue');
  const allWords = useMemo(() => getAllWords(state), [state]);
  const dueWords = useMemo(() => getDueReviewWords(state), [state]);

  // Flashcard Queue State
  const [queueIdx, setQueueIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [wasCorrect, setWasCorrect] = useState<boolean | null>(null);
  const [sessionDone, setSessionDone] = useState(0);

  // Word Bank search & filter
  const [bankQuery, setBankQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'mastered' | 'learning' | 'new'>('all');

  const currentWord = dueWords[queueIdx % Math.max(1, dueWords.length)];

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord) return;
    if (!answer.trim()) {
      setRevealed(true);
      return;
    }
    const ok = answer.trim().toLowerCase() === currentWord.word;
    setWasCorrect(ok);
    setRevealed(true);
    if (ok) playCorrectSound(state.soundEnabled);
    else playWrongSound(state.soundEnabled);
  };

  const handleAdvance = (outcome: 'again' | 'good') => {
    if (!currentWord) return;
    onOutcome(currentWord, outcome, answer || undefined);
    setSessionDone((n) => n + 1);
    setAnswer('');
    setRevealed(false);
    setWasCorrect(null);
    setQueueIdx((i) => i + 1);
  };

  const bankWords = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    return allWords.filter((w) => {
      const s = getWordStatus(state.progress[w.id]);
      if (statusFilter === 'mastered' && s !== 'mastered') return false;
      if (statusFilter === 'learning' && s !== 'learning' && s !== 'review') return false;
      if (statusFilter === 'new' && s !== 'new') return false;
      if (!q) return true;
      return (
        w.word.includes(q) ||
        w.hiddenWord.includes(q) ||
        w.category.toLowerCase().includes(q)
      );
    });
  }, [allWords, bankQuery, statusFilter, state.progress]);

  return (
    <div className="space-y-6">
      {/* Header + Segmented Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <div className="hidden md:block">
          <h1 className="font-display font-bold text-3xl tracking-[-0.02em] text-[#11131B]">
            Revision Hub
          </h1>
          <p className="text-sm text-[#5D6172] mt-0.5">
            Active recall drills, your logged mistakes, and the complete English word bank.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[#11131B]/8 w-full sm:w-auto">
          {(
            [
              { id: 'queue', label: `Queue (${dueWords.length})` },
              { id: 'mistakes', label: `Misses (${state.mistakes.length})` },
              { id: 'bank', label: `Bank (${allWords.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-2 sm:px-4 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                tab === item.id
                  ? 'bg-[#11131B] text-white'
                  : 'text-[#5D6172] hover:text-[#11131B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* TAB 1: SPACED REPETITION QUEUE */}
        {tab === 'queue' && currentWord && (
          <motion.div
            key="queue"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between px-1 text-xs font-medium text-[#5D6172]">
                <span>
                  Reviewed this session: <span className="font-mono tabular-nums text-[#11131B] font-semibold">{sessionDone}</span>
                </span>
                <span>
                  {currentWord.category} · {currentWord.difficulty}
                </span>
              </div>

              <CutTileWordStage
                word={currentWord}
                size="lg"
                soundEnabled={state.soundEnabled}
                masked={!revealed}
                showControls={revealed}
                surface={revealed ? (wasCorrect === false ? 'amber' : 'blue') : 'lavender'}
              />

              {/* Prompt Sentence Clue & Controls */}
              <div className="rounded-[28px] bg-white p-6 border border-[#11131B]/6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#5D6172]">Clue sentence</p>
                    <p className="text-sm sm:text-base text-[#11131B] font-medium">
                      &ldquo;
                      {currentWord.example.replace(
                        new RegExp(currentWord.word, 'gi'),
                        '______'
                      )}
                      &rdquo;
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakText(currentWord.word, 0.85)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#F7F7F5] text-xs font-semibold text-[#11131B] hover:bg-[#EAEAE6] cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      Hear Word
                    </button>
                    <button
                      type="button"
                      onClick={() => speakText(currentWord.word, 0.58)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full bg-[#F7F7F5] text-xs font-semibold text-[#5D6172] hover:text-[#11131B] cursor-pointer"
                    >
                      Slow
                    </button>
                  </div>
                </div>

                {!revealed ? (
                  <form onSubmit={handleCheck} className="flex flex-col sm:flex-row gap-3 pt-1">
                    <input
                      type="text"
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="Type the spelling before revealing..."
                      className="flex-1 h-12 px-4 rounded-2xl bg-[#F7F7F5] text-base font-display font-bold text-[#11131B] placeholder:font-sans placeholder:font-normal placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#B2A0FA]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 sm:flex-none min-h-[48px] px-6 rounded-2xl bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] cursor-pointer"
                      >
                        Check
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRevealed(true);
                          setWasCorrect(null);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[48px] px-4 rounded-2xl bg-[#F7F7F5] text-[#11131B] text-sm font-semibold hover:bg-[#EAEAE6] cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        Reveal
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4 pt-2 border-t border-[#11131B]/8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {wasCorrect === true && (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D]">
                          <Check className="w-4 h-4" />
                          Correct! Memory strengthened.
                        </span>
                      )}
                      {wasCorrect === false && (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C53030]">
                            <X className="w-4 h-4" />
                            Not quite — spot the tricky letters:
                          </span>
                          <div className="flex flex-wrap items-center gap-1 font-mono text-sm font-bold">
                            {diffSpelling(answer, currentWord.word).map((d, i) => (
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
                            ))}
                          </div>
                        </div>
                      )}
                      {wasCorrect === null && (
                        <span className="text-sm font-medium text-[#5D6172]">
                          Study the split tiles above, then rate yourself.
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleAdvance('again')}
                        className="flex-1 min-h-[46px] px-4 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-sm font-semibold hover:bg-[#FECACA] cursor-pointer"
                      >
                        Practice Again Soon
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdvance('good')}
                        className="flex-1 min-h-[46px] px-4 rounded-2xl bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        Got It · Next Word
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <aside className="lg:col-span-4 rounded-[28px] bg-[#FEC96B] p-6 space-y-4">
              <p className="text-xs font-semibold text-[#11131B]/70">
                Why chunking works
              </p>
              <h2 className="font-display font-bold text-xl text-[#11131B]">
                Hide, recall, then watch the cut tiles
              </h2>
              <p className="text-sm text-[#11131B]/80 leading-relaxed">
                Trying to spell a word before looking forces your brain to build real recall pathways. When the white tiles slide apart, your eye locks onto the hidden word inside.
              </p>
              {revealed && (
                <div className="pt-3 border-t border-[#11131B]/12">
                  <p className="text-xs font-semibold text-[#11131B]/70">
                    Memory hook for &ldquo;{currentWord.word}&rdquo;
                  </p>
                  <p className="font-display font-bold text-base text-[#11131B] mt-1">
                    {currentWord.tip}
                  </p>
                </div>
              )}
            </aside>
          </motion.div>
        )}

        {/* TAB 2: MISTAKE NOTEBOOK */}
        {tab === 'mistakes' && (
          <motion.div
            key="mistakes"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="rounded-[28px] bg-white border border-[#11131B]/6 overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#11131B]/8">
              <div>
                <h2 className="font-display font-bold text-lg text-[#11131B]">
                  Logged Mistakes
                </h2>
                <p className="text-xs text-[#5D6172]">
                  Every misspelling from Learn, Review, or Tests appears here automatically.
                </p>
              </div>
              {state.mistakes.length > 0 && (
                <button
                  type="button"
                  onClick={onClearMistakes}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#F7F7F5] text-xs font-semibold text-[#5D6172] hover:text-[#11131B] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Log
                </button>
              )}
            </div>

            {state.mistakes.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="font-display font-bold text-lg text-[#11131B]">
                  No mistakes logged yet
                </p>
                <p className="text-sm text-[#5D6172] mt-1">
                  As you take tests or practice typing words, any tricky typos will be saved here for easy review.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#11131B]/6">
                {state.mistakes.map((m) => {
                  const wordObj = allWords.find((w) => w.id === m.wordId);
                  return (
                    <div
                      key={m.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 hover:bg-[#F7F7F5]/60 transition"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono text-sm text-[#C53030] line-through">
                            {m.typed}
                          </span>
                          <span className="text-[#5D6172]">→</span>
                          <span className="font-display font-bold text-lg text-[#11131B]">
                            {m.word}
                          </span>
                          {wordObj && (
                            <span className="text-xs font-mono text-[#5D6172]">
                              ({wordObj.chunks.join(' · ')})
                            </span>
                          )}
                        </div>
                        {wordObj && (
                          <p className="text-xs text-[#5D6172]">{wordObj.tip}</p>
                        )}
                      </div>

                      {wordObj && (
                        <button
                          type="button"
                          onClick={() => onOpenWord(wordObj)}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#11131B] text-white text-xs font-semibold hover:bg-[#232638] shrink-0 self-start sm:self-center cursor-pointer"
                        >
                          See Split
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {/* TAB 3: FULL WORD BANK */}
        {tab === 'bank' && (
          <motion.div
            key="bank"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#5D6172] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bankQuery}
                  onChange={(e) => setBankQuery(e.target.value)}
                  placeholder="Filter by word, hidden word, or category..."
                  className="w-full h-11 pl-10 pr-4 rounded-full bg-white border border-[#11131B]/8 text-sm text-[#11131B] focus:outline-none focus:ring-2 focus:ring-[#6AA8E8]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(['all', 'mastered', 'learning', 'new'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer transition ${
                      statusFilter === s
                        ? 'bg-[#11131B] text-white'
                        : 'bg-white text-[#5D6172] border border-[#11131B]/8 hover:text-[#11131B]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[28px] bg-white border border-[#11131B]/6 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#11131B]/8 text-xs font-medium text-[#5D6172]">
                    <th className="py-3.5 pl-6 pr-4">Word</th>
                    <th className="py-3.5 px-4">Cut-Tile Split</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Hidden Word</th>
                    <th className="py-3.5 px-4 hidden sm:table-cell">Category</th>
                    <th className="py-3.5 px-4">Progress</th>
                    <th className="py-3.5 pl-4 pr-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#11131B]/6 text-sm">
                  {bankWords.map((w) => {
                    const status = getWordStatus(state.progress[w.id]);
                    return (
                      <tr key={w.id} className="hover:bg-[#F7F7F5]/70 transition">
                        <td className="py-3.5 pl-6 pr-4 font-display font-bold text-[#11131B]">
                          {w.word}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#11131B]/85 whitespace-nowrap">
                          {w.chunks.join(' · ')}
                        </td>
                        <td className="py-3.5 px-4 hidden md:table-cell font-mono text-xs text-[#5D6172]">
                          {w.hiddenWord}
                        </td>
                        <td className="py-3.5 px-4 hidden sm:table-cell text-xs text-[#5D6172]">
                          {w.category}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                          {status === 'mastered' ? (
                            <span className="text-[#15803D]">Mastered</span>
                          ) : status === 'review' ? (
                            <span className="text-[#B45309]">Due</span>
                          ) : status === 'learning' ? (
                            <span className="text-[#1D4ED8]">Learning</span>
                          ) : (
                            <span className="text-[#5D6172]">New</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-4 pr-6 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenWord(w)}
                            className="text-xs font-semibold text-[#11131B] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                          >
                            Learn →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
