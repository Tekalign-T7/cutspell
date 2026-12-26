'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Star,
  Volume2,
  Plus,
  Check,
  X,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AppState, SpellingWord, WordCategory } from '@/lib/types';
import { WORD_CATEGORIES } from '@/lib/words';
import { getAllWords, getWordStatus } from '@/lib/storage';
import {
  diffSpelling,
  playCorrectSound,
  playWrongSound,
  speakText,
} from '@/lib/audio';
import CutTileWordStage from './CutTileWordStage';

interface LearnViewProps {
  state: AppState;
  initialCategory?: WordCategory | 'All';
  initialWordId?: string | null;
  onOutcome: (
    word: SpellingWord,
    outcome: 'again' | 'good' | 'mastered',
    typed?: string
  ) => void;
  onToggleStar: (wordId: string) => void;
  onDeleteCustomWord: (wordId: string) => void;
  onOpenAddWord: () => void;
}

export default function LearnView({
  state,
  initialCategory = 'All',
  initialWordId = null,
  onOutcome,
  onToggleStar,
  onDeleteCustomWord,
  onOpenAddWord,
}: LearnViewProps) {
  const allWords = useMemo(() => getAllWords(state), [state]);
  const [category, setCategory] = useState<WordCategory | 'All'>(initialCategory);
  const [currentId, setCurrentId] = useState<string>(
    initialWordId || allWords[0]?.id || 'believe'
  );
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [checkedResult, setCheckedResult] = useState<'correct' | 'wrong' | null>(null);
  const [replayKey, setReplayKey] = useState(0);

  const filteredWords = useMemo(() => {
    if (category === 'All') return allWords;
    return allWords.filter((w) => w.category === category);
  }, [allWords, category]);

  const currentIdx = Math.max(
    0,
    filteredWords.findIndex((w) => w.id === currentId)
  );
  const activeWord = filteredWords[currentIdx] || filteredWords[0];
  const progress = activeWord ? state.progress[activeWord.id] : undefined;
  const status = getWordStatus(progress);

  const selectWord = (word: SpellingWord) => {
    setCurrentId(word.id);
    setPracticeOpen(false);
    setTyped('');
    setCheckedResult(null);
    setReplayKey((k) => k + 1);
  };

  const goPrev = () => {
    if (!filteredWords.length) return;
    const prev = (currentIdx - 1 + filteredWords.length) % filteredWords.length;
    selectWord(filteredWords[prev]);
  };

  const goNext = () => {
    if (!filteredWords.length) return;
    const next = (currentIdx + 1) % filteredWords.length;
    selectWord(filteredWords[next]);
  };

  // Keyboard navigation when not typing inside an input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleCheckSpelling = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWord || !typed.trim()) return;
    const isCorrect = typed.trim().toLowerCase() === activeWord.word;
    setCheckedResult(isCorrect ? 'correct' : 'wrong');
    if (isCorrect) {
      playCorrectSound(state.soundEnabled);
      onOutcome(activeWord, 'good', typed);
    } else {
      playWrongSound(state.soundEnabled);
      onOutcome(activeWord, 'again', typed);
    }
    setReplayKey((k) => k + 1);
  };

  return (
    <div className="space-y-6">
      {/* Header + Category Filter Segmented Controls */}
      <div className="flex items-center justify-between gap-3">
        <div className="hidden md:block">
          <h1 className="font-display font-bold text-3xl tracking-[-0.02em] text-[#11131B]">
            Learn Studio
          </h1>
          <p className="text-sm text-[#5D6172] mt-0.5">
            Watch each word slice into smaller pieces, spot the hidden word, and practice typing it.
          </p>
        </div>

        <p className="md:hidden text-xs font-medium text-[#5D6172]">
          Tap any tile to hear it · Swipe categories
        </p>

        <button
          type="button"
          onClick={onOpenAddWord}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-4 sm:px-5 rounded-full bg-[#11131B] text-white text-xs sm:text-sm font-semibold hover:bg-[#232638] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Word
        </button>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-4 px-4 sm:mx-0 sm:px-0">
        {WORD_CATEGORIES.map((cat) => {
          const count =
            cat === 'All'
              ? allWords.length
              : allWords.filter((w) => w.category === cat).length;
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                const list =
                  cat === 'All' ? allWords : allWords.filter((w) => w.category === cat);
                if (list[0]) selectWord(list[0]);
              }}
              className={`min-h-[40px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                active
                  ? 'bg-[#11131B] text-white'
                  : 'bg-white text-[#5D6172] border border-[#11131B]/8 hover:text-[#11131B]'
              }`}
            >
              {cat} <span className="opacity-65 font-mono ml-1 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {!activeWord ? (
        <div className="rounded-[28px] bg-white p-12 text-center border border-[#11131B]/6">
          <p className="font-display font-bold text-lg text-[#11131B]">
            No custom words yet
          </p>
          <p className="text-sm text-[#5D6172] mt-1">
            Add any tricky word you run into and split it your own way.
          </p>
          <button
            type="button"
            onClick={onOpenAddWord}
            className="mt-5 inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full bg-[#11131B] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add First Word
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Stage Zone */}
          <div className="lg:col-span-8 space-y-4">
            {/* Top Word Bar */}
            <div className="flex items-center justify-between px-1">
              <div className="text-xs font-medium text-[#5D6172] tabular-nums">
                Word {currentIdx + 1} of {filteredWords.length} · {activeWord.category} ·{' '}
                {status === 'mastered'
                  ? 'Mastered'
                  : status === 'learning'
                  ? 'Learning'
                  : status === 'review'
                  ? 'Due for review'
                  : 'New'}
              </div>

              <div className="flex items-center gap-1.5">
                {activeWord.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomWord(activeWord.id)}
                    aria-label="Delete custom word"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white text-[#C53030] hover:bg-[#FEE2E2] transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleStar(activeWord.id)}
                  aria-label="Bookmark tricky word"
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition cursor-pointer ${
                    progress?.starred
                      ? 'bg-[#FEC96B] text-[#11131B]'
                      : 'bg-white text-[#5D6172] hover:text-[#11131B]'
                  }`}
                >
                  <Star
                    className="w-4 h-4"
                    fill={progress?.starred ? 'currentColor' : 'none'}
                  />
                </button>
              </div>
            </div>

            {/* Iconic Sky-Blue Cut-Tile Stage */}
            <CutTileWordStage
              word={activeWord}
              size="lg"
              soundEnabled={state.soundEnabled}
              masked={practiceOpen && checkedResult === null}
              showControls={!practiceOpen || checkedResult !== null}
              replayKey={replayKey}
              surface="blue"
            />

            {/* Prev / Try Spelling It / Next Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={goPrev}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full bg-white border border-[#11131B]/10 text-sm font-semibold text-[#11131B] hover:bg-[#F2F2F0] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>

              <button
                type="button"
                onClick={() => {
                  setPracticeOpen((p) => !p);
                  setTyped('');
                  setCheckedResult(null);
                  if (!practiceOpen) speakText(activeWord.word, 0.88);
                }}
                className={`inline-flex items-center gap-2 min-h-[44px] px-6 rounded-full text-sm font-semibold transition cursor-pointer ${
                  practiceOpen && checkedResult === null
                    ? 'bg-[#B2A0FA] text-[#11131B]'
                    : 'bg-[#11131B] text-white hover:bg-[#232638]'
                }`}
              >
                {practiceOpen && checkedResult === null
                  ? 'Show Tiles Again'
                  : 'Hide & Type It'}
              </button>

              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full bg-white border border-[#11131B]/10 text-sm font-semibold text-[#11131B] hover:bg-[#F2F2F0] cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Inline Typing Check Drawer */}
            <AnimatePresence>
              {practiceOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-[24px] bg-white p-5 border border-[#11131B]/8"
                >
                  <form onSubmit={handleCheckSpelling} className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1 relative">
                      <input
                        type="text"
                        autoFocus
                        value={typed}
                        onChange={(e) => {
                          setTyped(e.target.value);
                          if (checkedResult) setCheckedResult(null);
                        }}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="Type the whole word from memory..."
                        className="w-full h-12 px-4 pr-12 rounded-2xl bg-[#F7F7F5] text-base font-display font-bold tracking-wide text-[#11131B] placeholder:font-sans placeholder:font-normal placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-[#6AA8E8]"
                      />
                      <button
                        type="button"
                        onClick={() => speakText(activeWord.word, 0.85)}
                        aria-label="Hear word again"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-[#5D6172] hover:bg-white hover:text-[#11131B] cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="submit"
                      className="min-h-[48px] px-6 rounded-2xl bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] shrink-0 cursor-pointer"
                    >
                      Check
                    </button>
                  </form>

                  {checkedResult && (
                    <div className="mt-4 pt-4 border-t border-[#11131B]/8 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        {checkedResult === 'correct' ? (
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D]">
                            <Check className="w-4 h-4" />
                            Spot on! Watch the pieces lock in.
                          </span>
                        ) : (
                          <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C53030]">
                              <X className="w-4 h-4" />
                              Close — compare each letter:
                            </span>
                            <div className="flex items-center gap-1 font-mono text-base font-bold">
                              {diffSpelling(typed, activeWord.word).map((d, i) => (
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
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTyped('');
                          setCheckedResult(null);
                          speakText(activeWord.word, 0.85);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#F7F7F5] text-xs font-semibold text-[#11131B] hover:bg-[#EAEAE6] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Try Again
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Concept & Memory Hook Card */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[28px] bg-white p-6 border border-[#11131B]/6 space-y-5">
              <div>
                <p className="text-xs font-medium text-[#5D6172]">Pronunciation</p>
                <div className="flex items-center justify-between mt-1">
                  <p className="font-mono text-sm font-semibold text-[#11131B]">
                    {activeWord.phonetic}
                  </p>
                  <button
                    type="button"
                    onClick={() => speakText(activeWord.example, 0.92)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#5D6172] hover:text-[#11131B] cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Hear sentence
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FEC96B]/45 p-4">
                <p className="text-xs font-semibold text-[#11131B]/70">
                  Word-inside-word hook
                </p>
                <p className="font-display font-bold text-lg text-[#11131B] mt-1 leading-snug">
                  {activeWord.tip}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[#5D6172] mb-1">
                  In a sentence
                </p>
                <p className="text-sm text-[#11131B] leading-relaxed">
                  &ldquo;{activeWord.example}&rdquo;
                </p>
              </div>

              {activeWord.confusers.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#5D6172] mb-1.5">
                    Watch out for
                  </p>
                  <p className="text-sm font-mono text-[#C53030]/90 line-through">
                    {activeWord.confusers.slice(0, 2).join(' · ')}
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-[#11131B]/8">
                <p className="text-xs font-semibold text-[#5D6172] mb-2.5">
                  How well do you know this word?
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onOutcome(activeWord, 'again');
                      goNext();
                    }}
                    className="min-h-[44px] px-2 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold hover:bg-[#FECACA] transition cursor-pointer"
                  >
                    Still Tricky
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOutcome(activeWord, 'good');
                      goNext();
                    }}
                    className="min-h-[44px] px-2 rounded-2xl bg-[#FEC96B] text-[#11131B] text-xs font-semibold hover:bg-[#F5BA51] transition cursor-pointer"
                  >
                    Getting It
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOutcome(activeWord, 'mastered');
                      goNext();
                    }}
                    className="min-h-[44px] px-2 rounded-2xl bg-[#DCFCE7] text-[#166534] text-xs font-semibold hover:bg-[#BBF7D0] transition cursor-pointer"
                  >
                    Got It!
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Horizontal Quick Word Jump Ribbon */}
      {filteredWords.length > 0 && (
        <section className="space-y-2.5 pt-2">
          <h2 className="text-xs font-semibold text-[#5D6172] px-1">
            Jump to any word in {category}
          </h2>
          <div className="flex flex-wrap gap-2">
            {filteredWords.slice(0, 36).map((w) => {
              const isCurrent = w.id === activeWord?.id;
              const p = state.progress[w.id];
              const isMastered = p && p.level >= 3;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => selectWord(w)}
                  className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    isCurrent
                      ? 'bg-[#11131B] text-white'
                      : isMastered
                      ? 'bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]'
                      : 'bg-white text-[#11131B] border border-[#11131B]/8 hover:bg-[#EFEFEB]'
                  }`}
                >
                  {w.word}
                </button>
              );
            })}
            {filteredWords.length > 36 && (
              <span className="self-center text-xs text-[#5D6172] px-2">
                +{filteredWords.length - 36} more via search
              </span>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
