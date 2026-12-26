'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Home,
  BookOpen,
  RotateCcw,
  Trophy,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AppState,
  NavTab,
  SpellingWord,
  TestMode,
  TestResult,
  WordCategory,
} from '@/lib/types';
import {
  applyPracticeOutcome,
  createInitialState,
  getAllWords,
  loadState,
  recordTestResult,
  saveState,
  toggleStarWord,
} from '@/lib/storage';
import DashboardView from './DashboardView';
import LearnView from './LearnView';
import ReviewView from './ReviewView';
import TestView from './TestView';
import SearchModal from './SearchModal';
import AddWordModal from './AddWordModal';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
  { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
  { id: 'learn', label: 'Learn', icon: <BookOpen className="w-5 h-5" /> },
  { id: 'review', label: 'Review', icon: <RotateCcw className="w-5 h-5" /> },
  { id: 'test', label: 'Test', icon: <Trophy className="w-5 h-5" /> },
];

export default function SpellingApp() {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<NavTab>('home');
  const [learnCategory, setLearnCategory] = useState<WordCategory | 'All'>('All');
  const [learnWordId, setLearnWordId] = useState<string | null>(null);
  const [testLaunchMode, setTestLaunchMode] = useState<TestMode | null>(null);
  const [testLaunchSource, setTestLaunchSource] = useState<
    'mixed' | 'daily' | 'due' | 'tricky' | null
  >(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [addWordOpen, setAddWordOpen] = useState(false);

  // Hydrate persisted state from localStorage on client mount
  useEffect(() => {
    const id = window.setTimeout(() => {
      setState(loadState());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (hydrated) {
      saveState(state);
    }
  }, [state, hydrated]);

  // Shortcut: Cmd/Ctrl + K opens word search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleNavigate = useCallback((next: NavTab) => {
    if (next !== 'test') {
      setTestLaunchMode(null);
      setTestLaunchSource(null);
    }
    setTab(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenWord = useCallback((word: SpellingWord) => {
    setLearnCategory('All');
    setLearnWordId(word.id);
    setTab('learn');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartDaily = useCallback(() => {
    setTestLaunchMode('mixed');
    setTestLaunchSource('daily');
    setTab('test');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartTricky = useCallback(() => {
    setLearnCategory('Tricky');
    setLearnWordId(null);
    setTab('learn');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartTestMode = useCallback((mode: TestMode) => {
    setTestLaunchMode(mode);
    setTestLaunchSource('mixed');
    setTab('test');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOutcome = useCallback(
    (
      word: SpellingWord,
      outcome: 'again' | 'good' | 'mastered',
      typed?: string,
      mode: string = 'learn'
    ) => {
      setState((prev) => applyPracticeOutcome(prev, word, outcome, typed, mode));
    },
    []
  );

  const handleToggleStar = useCallback((wordId: string) => {
    setState((prev) => toggleStarWord(prev, wordId));
  }, []);

  const handleAddWord = useCallback((word: SpellingWord) => {
    setState((prev) => ({
      ...prev,
      customWords: [word, ...prev.customWords],
    }));
    setLearnCategory('Custom');
    setLearnWordId(word.id);
    setTab('learn');
  }, []);

  const handleDeleteCustomWord = useCallback((wordId: string) => {
    setState((prev) => ({
      ...prev,
      customWords: prev.customWords.filter((w) => w.id !== wordId),
    }));
  }, []);

  const handleSaveResult = useCallback((result: TestResult) => {
    setState((prev) => recordTestResult(prev, result));
  }, []);

  const handleClearMistakes = useCallback(() => {
    setState((prev) => ({ ...prev, mistakes: [] }));
  }, []);

  const handleToggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const allWords = getAllWords(state);

  const todayFormatted = hydrated
    ? new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }).format(new Date())
    : '';

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip bg-[#F7F7F5] text-[#11131B] flex flex-col">
      {/* Top Bar: App-native compact header on mobile, clean 3-zone bar on desktop */}
      <header className="sticky top-0 z-30 safe-top bg-[#F7F7F5]/92 backdrop-blur-md border-b border-[#11131B]/6">
        <div className="max-w-6xl mx-auto h-[60px] md:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 md:gap-8">
          {/* Mobile Zone Left: App Avatar Monogram */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            aria-label="CutSpell Home"
            className="md:hidden w-10 h-10 rounded-full bg-[#11131B] text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0 active:scale-95 transition cursor-pointer"
          >
            CS
          </button>

          {/* Mobile Zone Center: Greeting + Date */}
          <div className="md:hidden text-center min-w-0 flex-1">
            <p className="text-[14px] font-display font-bold text-[#11131B] leading-tight truncate">
              {tab === 'home'
                ? `Hello, ${state.userName}`
                : tab === 'learn'
                ? 'Learn Studio'
                : tab === 'review'
                ? 'Revision Hub'
                : 'Spelling Tests'}
            </p>
            <p className="text-[11px] font-medium text-[#5D6172] leading-tight mt-0.5 min-h-[14px]">
              {tab === 'home' ? todayFormatted : 'CutSpell'}
            </p>
          </div>

          {/* Desktop Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="hidden md:inline-flex font-display font-extrabold text-xl tracking-[-0.03em] text-[#11131B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            CutSpell
          </button>

          {/* Desktop Zone 2: 4 clean single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? 'text-[#11131B] font-semibold'
                      : 'text-[#5D6172] hover:text-[#11131B]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#11131B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Sound + Search + Desktop CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={state.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="hidden sm:flex w-10 h-10 rounded-full bg-white border border-[#11131B]/8 items-center justify-center text-[#11131B] hover:bg-[#EFEFEB] active:scale-95 transition cursor-pointer"
            >
              {state.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#5D6172]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search words"
              className="w-10 h-10 rounded-full bg-white border border-[#11131B]/8 flex items-center justify-center text-[#11131B] hover:bg-[#EFEFEB] active:scale-95 transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('test')}
              className="hidden md:inline-flex items-center justify-center min-h-[40px] px-4 rounded-full bg-[#11131B] text-white text-xs font-semibold hover:bg-[#232638] transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Test
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-28 md:pb-12">
        {tab === 'home' && (
          <div className="hidden md:flex mb-5 items-center justify-between px-1">
            <div>
              <p className="text-sm font-semibold text-[#11131B]">
                Hello, {state.userName}
              </p>
              <p className="text-xs text-[#5D6172] min-h-[16px]">{todayFormatted}</p>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {tab === 'home' && (
              <DashboardView
                state={state}
                hydrated={hydrated}
                onNavigate={handleNavigate}
                onStartDaily={handleStartDaily}
                onStartTricky={handleStartTricky}
                onStartTestMode={handleStartTestMode}
                onOpenWord={handleOpenWord}
                onOpenAddWord={() => setAddWordOpen(true)}
                onToggleSound={handleToggleSound}
              />
            )}
            {tab === 'learn' && (
              <LearnView
                key={`${learnCategory}-${learnWordId || 'default'}`}
                state={state}
                initialCategory={learnCategory}
                initialWordId={learnWordId}
                onOutcome={(w, o, t) => handleOutcome(w, o, t, 'learn')}
                onToggleStar={handleToggleStar}
                onDeleteCustomWord={handleDeleteCustomWord}
                onOpenAddWord={() => setAddWordOpen(true)}
              />
            )}
            {tab === 'review' && (
              <ReviewView
                state={state}
                onOutcome={(w, o, t) => handleOutcome(w, o, t, 'review')}
                onOpenWord={handleOpenWord}
                onClearMistakes={handleClearMistakes}
              />
            )}
            {tab === 'test' && (
              <TestView
                key={`${testLaunchMode || 'setup'}-${testLaunchSource || 'mixed'}`}
                state={state}
                initialMode={testLaunchMode}
                initialSource={testLaunchSource}
                onOutcome={handleOutcome}
                onSaveResult={handleSaveResult}
                onOpenWord={handleOpenWord}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Dark Floating Bottom Dock (matches reference phone mockup cleanly) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed safe-bottom left-1/2 -translate-x-1/2 z-40 w-[calc(100%-28px)] max-w-[380px] h-[64px] rounded-full bg-[#11131B] px-2 flex items-center justify-between gap-1 shadow-[0_14px_30px_-8px_rgba(17,19,27,0.48)]"
      >
        {NAV_ITEMS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-label={item.label}
              className={`h-[48px] flex-1 rounded-full flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer ${
                active
                  ? 'bg-white text-[#11131B] font-semibold'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {item.icon}
              {active && (
                <span className="text-[12px] font-semibold leading-none">
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Global Search & Custom Word Modals */}
      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        words={allWords}
        progress={state.progress}
        onSelectWord={handleOpenWord}
      />

      <AddWordModal
        open={addWordOpen}
        onClose={() => setAddWordOpen(false)}
        onAddWord={handleAddWord}
      />
    </div>
  );
}
