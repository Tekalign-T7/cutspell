'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Volume2,
  Puzzle,
  Plus,
  RefreshCw,
  BookOpen,
  RotateCcw,
} from 'lucide-react';
import { AppState, NavTab, SpellingWord, TestMode } from '@/lib/types';
import {
  computeStreak,
  getAccuracy,
  getAllWords,
  getDueReviewWords,
  getTodayKey,
} from '@/lib/storage';
import CutTileWordStage from './CutTileWordStage';

const SHOWCASE_IDS = [
  'believe',
  'reliable',
  'together',
  'separate',
  'necessary',
  'definitely',
];

interface DashboardViewProps {
  state: AppState;
  hydrated: boolean;
  onNavigate: (tab: NavTab) => void;
  onStartDaily: () => void;
  onStartTricky: () => void;
  onStartTestMode: (mode: TestMode) => void;
  onOpenWord: (word: SpellingWord) => void;
  onOpenAddWord: () => void;
  onToggleSound: () => void;
}

export default function DashboardView({
  state,
  hydrated,
  onNavigate,
  onStartDaily,
  onStartTricky,
  onStartTestMode,
  onOpenWord,
  onOpenAddWord,
  onToggleSound,
}: DashboardViewProps) {
  const allWords = useMemo(() => getAllWords(state), [state]);
  const dueWords = useMemo(() => getDueReviewWords(state), [state]);
  const streak = useMemo(() => computeStreak(state.practiceDates), [state.practiceDates]);
  const accuracy = useMemo(() => getAccuracy(state), [state]);

  const masteredCount = useMemo(
    () => Object.values(state.progress).filter((p) => p.level >= 3).length,
    [state.progress]
  );

  // Featured live preview word right on home so the signature animation shines immediately
  const showcaseWords = useMemo(
    () =>
      SHOWCASE_IDS.map((id) => allWords.find((w) => w.id === id)).filter(
        (w): w is SpellingWord => Boolean(w)
      ),
    [allWords]
  );
  const [showcaseIdx, setShowcaseIdx] = useState(0);
  const showcaseWord = showcaseWords[showcaseIdx] || allWords[0];

  // Build real Sun-Sat week strip around today (client-only after mount for zero hydration mismatch)
  const weekDays = useMemo(() => {
    const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    if (!hydrated) {
      return labels.map((label, i) => ({
        label,
        dayNum: null as number | null,
        key: `ssr-${i}`,
        isToday: false,
        practiced: false,
      }));
    }
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    const todayKey = getTodayKey(today);
    const practicedSet = new Set(state.practiceDates);

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const key = getTodayKey(d);
      return {
        label: labels[i],
        dayNum: d.getDate() as number | null,
        key,
        isToday: key === todayKey,
        practiced: practicedSet.has(key),
      };
    });
  }, [state.practiceDates, hydrated]);

  const dailyDone = state.dailyChallenge.completedWordIds.length;
  const dailyTotal = state.dailyChallenge.wordIds.length || 5;
  const dailyPercent = Math.round((dailyDone / dailyTotal) * 100);

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-8">
      {/* Top Hero Grid: Lavender Daily Challenge + Signature Live Cut-Tile Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-6 items-stretch">
        {/* Daily Challenge Card (Lavender — clean flex split with transparent 3D cutout) */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 relative overflow-hidden rounded-[26px] sm:rounded-[28px] bg-[#B2A0FA] p-5 sm:p-7 flex items-stretch justify-between gap-3 sm:gap-5 min-h-[212px] sm:min-h-[260px]"
        >
          <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between">
            <div>
              <p className="text-[11px] sm:text-xs font-semibold text-[#11131B]/70 mb-1.5">
                Daily mission · {dailyDone}/{dailyTotal} words
              </p>
              <h1 className="font-display font-bold text-[clamp(1.7rem,3.4vw,2.6rem)] leading-[1.06] tracking-[-0.025em] text-[#11131B] text-balance">
                Daily challenge
              </h1>
              <p className="mt-2 text-[13px] sm:text-[15px] text-[#11131B]/80 leading-snug sm:leading-relaxed max-w-[26ch]">
                Split 5 tricky words apart and lock them in.
              </p>
            </div>

            <div className="mt-5 sm:mt-6 space-y-2.5 max-w-[240px]">
              <div className="h-1.5 sm:h-2 w-full rounded-full bg-[#11131B]/15 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${dailyPercent}%` }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full bg-[#11131B]"
                />
              </div>

              <button
                type="button"
                onClick={onStartDaily}
                className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[44px] px-5 rounded-full bg-[#11131B] text-white text-[13px] sm:text-sm font-semibold hover:bg-[#232638] active:scale-[0.97] transition whitespace-nowrap cursor-pointer"
              >
                {dailyDone === dailyTotal
                  ? 'Play Again'
                  : dailyDone > 0
                  ? 'Continue'
                  : 'Start'}
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>

          {/* Transparent 3D ceramic block cutout — zero box, zero overlap */}
          <div
            aria-hidden="true"
            className="relative shrink-0 self-center w-[108px] sm:w-[148px] h-[184px] sm:h-[238px] -mr-1 sm:mr-1"
          >
            <Image
              src="/images/daily-challenge-cutout.png"
              alt="Matte geometric stacked blocks illustration"
              fill
              sizes="(max-width: 640px) 108px, 148px"
              priority
              referrerPolicy="no-referrer"
              className="object-contain object-bottom drop-shadow-[0_12px_18px_rgba(17,19,27,0.12)]"
            />
          </div>
        </motion.section>

        {/* 7-Day Calendar Strip tucked right under Daily Challenge on mobile (exact reference order!) */}
        <section
          aria-label="Weekly practice streak"
          className="lg:hidden bg-white rounded-[24px] p-2 border border-[#11131B]/6"
        >
          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((day) => (
              <button
                key={day.key}
                type="button"
                onClick={onStartDaily}
                className={`flex flex-col items-center justify-center py-2.5 rounded-[18px] transition active:scale-95 cursor-pointer ${
                  day.isToday
                    ? 'bg-[#11131B] text-white shadow-sm'
                    : 'bg-[#F7F7F5] text-[#11131B]'
                }`}
              >
                <span
                  className={`text-[10px] font-medium ${
                    day.isToday ? 'text-white/75' : 'text-[#5D6172]'
                  }`}
                >
                  {day.label}
                </span>
                <span className="font-display font-bold text-[15px] tabular-nums mt-0.5 leading-none min-h-[15px]">
                  {day.dayNum ?? ''}
                </span>
                <span
                  className={`mt-1 w-1 h-1 rounded-full ${
                    day.practiced
                      ? day.isToday
                        ? 'bg-[#FEC96B]'
                        : 'bg-[#11131B]'
                      : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </section>

        {/* Live Signature Cut-Tile Stage Preview */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 flex flex-col justify-between gap-2.5 sm:gap-3"
        >
          <div className="flex items-center justify-between gap-3 px-0.5">
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base sm:text-lg text-[#11131B] leading-tight">
                Word inside word
              </h2>
              <p className="text-xs text-[#5D6172] truncate">
                {showcaseWord.tip}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowcaseIdx((i) => (i + 1) % showcaseWords.length)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-white text-xs font-semibold text-[#11131B] border border-[#11131B]/10 hover:bg-[#F2F2F0] active:scale-95 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Next
            </button>
          </div>

          <CutTileWordStage
            word={showcaseWord}
            size="md"
            soundEnabled={state.soundEnabled}
            surface="blue"
          />

          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs text-[#5D6172]">
              {showcaseWord.category} · {showcaseWord.difficulty}
            </span>
            <button
              type="button"
              onClick={() => onOpenWord(showcaseWord)}
              className="text-xs font-semibold text-[#11131B] hover:underline underline-offset-4 cursor-pointer"
            >
              Study word →
            </button>
          </div>
        </motion.section>
      </div>

      {/* Desktop 7-Day Weekly Calendar Strip */}
      <section
        aria-label="Weekly practice streak"
        className="hidden lg:block bg-white rounded-[28px] p-5 border border-[#11131B]/6"
      >
        <div className="grid grid-cols-7 gap-3">
          {weekDays.map((day) => (
            <button
              key={day.key}
              type="button"
              onClick={onStartDaily}
              className={`flex flex-col items-center justify-center py-3.5 rounded-[22px] transition cursor-pointer ${
                day.isToday
                  ? 'bg-[#11131B] text-white shadow-sm'
                  : 'bg-[#F7F7F5] text-[#11131B] hover:bg-[#ECECE8]'
              }`}
            >
              <span
                className={`text-xs font-medium ${
                  day.isToday ? 'text-white/75' : 'text-[#5D6172]'
                }`}
              >
                {day.label}
              </span>
              <span className="font-display font-bold text-lg tabular-nums mt-0.5 leading-none min-h-[18px]">
                {day.dayNum ?? ''}
              </span>
              <span
                className={`mt-1.5 w-1.5 h-1.5 rounded-full ${
                  day.practiced
                    ? day.isToday
                      ? 'bg-[#FEC96B]'
                      : 'bg-[#11131B]'
                    : 'bg-transparent'
                }`}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </section>

      {/* "Your plan" Section — Exact 2-Column Pastel Bento on Phones just like reference! */}
      <section className="space-y-3 sm:space-y-4">
        <div className="flex items-end justify-between px-0.5">
          <h2 className="font-display font-bold text-[22px] sm:text-[26px] tracking-[-0.02em] text-[#11131B]">
            Your plan
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className="text-xs sm:text-sm font-semibold text-[#5D6172] hover:text-[#11131B] transition cursor-pointer"
          >
            All {allWords.length} words
          </button>
        </div>

        {/* Mobile 2-col native app bento mirroring screenshot + spacious desktop 12-col */}
        <div className="grid grid-cols-2 md:grid-cols-12 gap-3 sm:gap-5 items-stretch">
          {/* Left Tall Warm Amber Card — Weak Words Revision */}
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onNavigate('review')}
            className="col-span-1 row-span-2 md:row-span-1 md:col-span-5 text-left rounded-[24px] sm:rounded-[28px] bg-[#FEC96B] p-4 sm:p-6 flex flex-col justify-between min-h-[228px] sm:min-h-[210px] cursor-pointer transition-shadow hover:shadow-md"
          >
            <div>
              <p className="text-[11px] sm:text-xs font-semibold text-[#11131B]/70">
                Review · {dueWords.length} due
              </p>
              <h3 className="font-display font-bold text-[19px] sm:text-2xl leading-[1.15] text-[#11131B] mt-2">
                Weak Words
              </h3>
              <p className="text-[12px] sm:text-sm text-[#11131B]/80 mt-2 leading-snug sm:leading-relaxed max-w-[26ch]">
                Revisit missed spellings with letter-by-letter checks.
              </p>
            </div>
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-semibold text-[#11131B]">
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Start
              </span>
              <span className="font-mono text-[11px] sm:text-xs font-semibold tabular-nums text-[#11131B]/70">
                {state.mistakes.length} logged
              </span>
            </div>
          </motion.button>

          {/* Right Top Sky Blue Card — Tricky Word Lab with seamless transparent cutout */}
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={onStartTricky}
            className="col-span-1 md:col-span-4 relative overflow-hidden text-left rounded-[24px] sm:rounded-[28px] bg-[#A7D2FA] p-4 sm:p-6 flex flex-col justify-between min-h-[158px] sm:min-h-[214px] cursor-pointer transition-shadow hover:shadow-md"
          >
            <div className="relative z-10 max-w-[92%] sm:max-w-[78%]">
              <p className="text-[11px] sm:text-xs font-semibold text-[#11131B]/70">
                Tricky set
              </p>
              <h3 className="font-display font-bold text-[18px] sm:text-2xl leading-[1.15] text-[#11131B] mt-1.5">
                Word Lab
              </h3>
              <p className="hidden sm:block text-sm text-[#11131B]/80 mt-2 leading-relaxed max-w-[20ch]">
                Necessary, separate, accommodate, definitely.
              </p>
            </div>

            <div className="relative z-10 mt-6 flex items-end justify-between gap-2 w-full">
              <span className="inline-flex items-center gap-1 text-[12px] sm:text-sm font-semibold text-[#11131B] shrink-0 pb-0.5">
                <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Open
              </span>

              <div
                aria-hidden="true"
                className="relative w-[96px] sm:w-[168px] h-[34px] sm:h-[54px] -mr-2 -mb-1 shrink-0"
              >
                <Image
                  src="/images/balance-lab-cutout.png"
                  alt="Minimalist matte ceramic spheres illustration"
                  fill
                  sizes="(max-width: 640px) 96px, 168px"
                  referrerPolicy="no-referrer"
                  className="object-contain object-right-bottom"
                />
              </div>
            </div>
          </motion.button>

          {/* Right Bottom Pink Quick Action Circles (exact reference motif!) */}
          <div className="col-span-1 md:col-span-3 flex flex-col gap-3 justify-between">
            <div className="flex-1 rounded-[24px] sm:rounded-[28px] bg-[#F8A6EE] p-3 sm:p-5 flex flex-col justify-center gap-2">
              <div className="flex items-center justify-around gap-1">
                <button
                  type="button"
                  onClick={() => onStartTestMode('audio')}
                  title="Listen and spell test"
                  aria-label="Audio test"
                  className="flex flex-col items-center gap-1 active:scale-90 transition cursor-pointer"
                >
                  <span className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white flex items-center justify-center text-[#11131B] shadow-xs">
                    <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onStartTestMode('tiles')}
                  title="Rebuild cut tiles game"
                  aria-label="Tiles game"
                  className="flex flex-col items-center gap-1 active:scale-90 transition cursor-pointer"
                >
                  <span className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white flex items-center justify-center text-[#11131B] shadow-xs">
                    <Puzzle className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenAddWord}
                  title="Add your own word"
                  aria-label="Add word"
                  className="flex flex-col items-center gap-1 active:scale-90 transition cursor-pointer"
                >
                  <span className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white flex items-center justify-center text-[#11131B] shadow-xs">
                    <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                </button>
              </div>
              <p className="text-[10px] sm:text-xs font-semibold text-[#11131B]/75 text-center">
                Audio · Tiles · Add
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('test')}
              className="hidden md:flex w-full min-h-[54px] px-5 rounded-[24px] bg-[#11131B] text-white text-sm font-semibold items-center justify-between hover:bg-[#232638] active:scale-[0.98] transition cursor-pointer"
            >
              <span>Take a Spelling Test</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Full-Width Primary CTA + Sound Toggle */}
        <div className="flex sm:hidden items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('test')}
            className="flex-1 min-h-[50px] px-5 rounded-full bg-[#11131B] text-white text-sm font-semibold flex items-center justify-between active:scale-[0.98] transition cursor-pointer"
          >
            <span>Take a Spelling Test</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={state.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="min-w-[50px] min-h-[50px] rounded-full bg-white border border-[#11131B]/10 flex items-center justify-center text-[#11131B] text-xs font-semibold active:scale-95 transition cursor-pointer"
          >
            <Volume2 className={`w-4 h-4 ${state.soundEnabled ? '' : 'opacity-35'}`} />
          </button>
        </div>
      </section>

      {/* Clean Full-Width Tabular Mastery Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 bg-white rounded-[24px] sm:rounded-[28px] p-5 sm:p-6 border border-[#11131B]/6">
        <div>
          <p className="text-[11px] sm:text-xs font-medium text-[#5D6172]">Mastered</p>
          <p className="font-display font-bold text-2xl sm:text-3xl text-[#11131B] tabular-nums mt-0.5 sm:mt-1">
            {masteredCount}
            <span className="text-sm sm:text-base font-medium text-[#5D6172]">
              {' '}/ {allWords.length}
            </span>
          </p>
        </div>
        <div>
          <p className="text-[11px] sm:text-xs font-medium text-[#5D6172]">Streak</p>
          <p className="font-display font-bold text-2xl sm:text-3xl text-[#11131B] tabular-nums mt-0.5 sm:mt-1">
            {streak}
            <span className="text-sm sm:text-base font-medium text-[#5D6172]">
              {' '}{streak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>
        <div>
          <p className="text-[11px] sm:text-xs font-medium text-[#5D6172]">Accuracy</p>
          <p className="font-display font-bold text-2xl sm:text-3xl text-[#11131B] tabular-nums mt-0.5 sm:mt-1">
            {accuracy}%
          </p>
        </div>
        <div>
          <p className="text-[11px] sm:text-xs font-medium text-[#5D6172]">Tests Taken</p>
          <p className="font-display font-bold text-2xl sm:text-3xl text-[#11131B] tabular-nums mt-0.5 sm:mt-1">
            {state.testHistory.length}
          </p>
        </div>
      </section>
    </div>
  );
}
