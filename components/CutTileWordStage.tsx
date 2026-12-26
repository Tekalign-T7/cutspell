'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Combine,
  Scissors,
  Volume2,
  Turtle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { SpellingWord } from '@/lib/types';
import { playSlideSound, playSnapSound, speakText } from '@/lib/audio';

interface CutTileWordStageProps {
  word: SpellingWord;
  size?: 'lg' | 'md' | 'sm';
  soundEnabled?: boolean;
  /** Initial split state when mounted or word changes */
  autoPlay?: boolean;
  /** Hide letters (e.g. for audio quiz prompts before reveal) */
  masked?: boolean;
  /** Hide a specific chunk index (e.g. for fill-the-chunk mode) */
  hiddenChunkIndex?: number | null;
  /** Show bottom control bar inside the stage */
  showControls?: boolean;
  /** Override background surface style */
  surface?: 'blue' | 'lavender' | 'amber' | 'plain';
  /** Trigger key to replay split externally */
  replayKey?: number;
}

const SURFACE_STYLES: Record<NonNullable<CutTileWordStageProps['surface']>, string> = {
  blue: 'bg-[#6AA8E8] bg-[radial-gradient(circle_at_50%_20%,rgba(255,255,255,0.28),transparent_70%)]',
  lavender:
    'bg-[#B2A0FA] bg-[radial-gradient(circle_at_50%_20%,rgba(255,255,255,0.28),transparent_70%)]',
  amber:
    'bg-[#FEC96B] bg-[radial-gradient(circle_at_50%_20%,rgba(255,255,255,0.34),transparent_70%)]',
  plain: 'bg-[#EFF5FC]',
};

export default function CutTileWordStage({
  word,
  size = 'lg',
  soundEnabled = true,
  autoPlay = true,
  masked = false,
  hiddenChunkIndex = null,
  showControls = true,
  surface = 'blue',
  replayKey = 0,
}: CutTileWordStageProps) {
  const [isSplit, setIsSplit] = useState<boolean>(false);
  const [slowMo, setSlowMo] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(true);
  const [activeChunk, setActiveChunk] = useState<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const runSequence = useCallback(() => {
    clearTimers();
    const speed = slowMo ? 1.85 : 1;

    const t0 = window.setTimeout(() => {
      setIsSplit(false);
      setActiveChunk(null);
    }, 0);
    timersRef.current.push(t0);

    // Step 1: pause briefly as whole word capsule, then slice apart!
    const t1 = window.setTimeout(() => {
      setIsSplit(true);
      playSlideSound(soundEnabled);
    }, 360 * speed);
    timersRef.current.push(t1);

    // Step 2: softly spotlight each chunk in rhythm
    word.chunks.forEach((_, idx) => {
      const t = window.setTimeout(() => {
        setActiveChunk(idx);
      }, (820 + idx * 420) * speed);
      timersRef.current.push(t);
    });

    // Step 3: settle focus on the hidden word / tricky chunk
    const tFinal = window.setTimeout(() => {
      setActiveChunk(word.highlightIndex);
    }, (820 + word.chunks.length * 420) * speed);
    timersRef.current.push(tFinal);
  }, [clearTimers, slowMo, soundEnabled, word.chunks, word.highlightIndex]);

  useEffect(() => {
    if (masked) {
      clearTimers();
      const t = window.setTimeout(() => {
        setIsSplit(true);
        setActiveChunk(null);
      }, 0);
      timersRef.current.push(t);
      return () => clearTimers();
    }
    if (autoPlay) {
      runSequence();
    } else {
      const t = window.setTimeout(() => {
        setIsSplit(true);
        setActiveChunk(word.highlightIndex);
      }, 0);
      timersRef.current.push(t);
    }
    return () => clearTimers();
  }, [word.id, autoPlay, masked, replayKey, clearTimers, runSequence, word.highlightIndex]);

  const handleToggleSplit = () => {
    clearTimers();
    const next = !isSplit;
    setIsSplit(next);
    if (next) {
      playSlideSound(soundEnabled);
      setActiveChunk(word.highlightIndex);
    } else {
      playSnapSound(soundEnabled);
      setActiveChunk(null);
    }
  };

  const handleChunkClick = (idx: number) => {
    if (masked) return;
    setActiveChunk(idx);
    playSnapSound(soundEnabled);
    if (isSplit) {
      speakText(word.chunks[idx], 0.8);
    }
  };

  const paddingClass =
    size === 'lg'
      ? 'px-3 sm:px-8 py-9 sm:py-16 min-h-[210px] sm:min-h-[320px]'
      : size === 'md'
      ? 'px-3 sm:px-6 py-7 sm:py-10 min-h-[168px] sm:min-h-[190px]'
      : 'px-3 py-5 min-h-[108px]';

  const isLongWord = word.word.length >= 10;

  const tileHeight =
    size === 'lg'
      ? isLongWord
        ? 'h-[58px] sm:h-[94px] md:h-[112px] text-[clamp(1.18rem,4.6vw,3.5rem)]'
        : 'h-[66px] sm:h-[98px] md:h-[112px] text-[clamp(1.45rem,5.2vw,3.85rem)]'
      : size === 'md'
      ? isLongWord
        ? 'h-[52px] sm:h-[74px] text-[clamp(1.08rem,3.9vw,2.35rem)]'
        : 'h-[58px] sm:h-[78px] text-[clamp(1.3rem,4.5vw,2.6rem)]'
      : 'h-[46px] text-[1.35rem]';

  const tilePadX =
    size === 'lg'
      ? isLongWord
        ? 'px-2.5 sm:px-5 md:px-6'
        : 'px-3 sm:px-6 md:px-7'
      : size === 'md'
      ? isLongWord
        ? 'px-2 sm:px-4'
        : 'px-2.5 sm:px-5'
      : 'px-2.5 sm:px-3.5';

  const borderThickness =
    size === 'lg'
      ? 'border-t-[3.5px] border-b-[3.5px] sm:border-t-[5px] sm:border-b-[5px]'
      : size === 'md'
      ? 'border-t-[3.5px] border-b-[3.5px] sm:border-t-[4px] sm:border-b-[4px]'
      : 'border-t-[3px] border-b-[3px]';

  const count = word.chunks.length;
  const gapPx = isSplit
    ? size === 'lg'
      ? isLongWord
        ? 10
        : 18
      : size === 'md'
      ? isLongWord
        ? 8
        : 14
      : 10
    : 0;

  return (
    <div
      className={`relative rounded-[24px] sm:rounded-[28px] overflow-hidden select-none transition-colors ${SURFACE_STYLES[surface]}`}
    >
      {/* Subtle overhead lighting sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.14)_0%,transparent_45%,rgba(17,19,27,0.08)_100%)]"
      />

      {/* Main Cut-Tile Tabletop Stage */}
      <div
        className={`relative z-10 flex flex-col items-center justify-center ${paddingClass}`}
      >
        <div
          className="flex items-center justify-center flex-nowrap max-w-full"
          style={{
            gap: `${gapPx}px`,
            transition: `gap ${slowMo ? '0.9s' : '0.48s'} cubic-bezier(0.22, 1, 0.36, 1)`,
          }}
        >
          {word.chunks.map((chunk, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === count - 1;
            const isSingle = count === 1;
            const isHighlight = idx === word.highlightIndex;
            const isActive = activeChunk === idx;
            const isHiddenChunk = hiddenChunkIndex === idx;

            // Tilt gently when separated like physical paper cutouts on a desk
            const tiltAngle = !isSplit
              ? 0
              : isFirst
              ? -2.2
              : isLast
              ? 2.2
              : idx % 2 === 1
              ? 0.9
              : -0.9;

            const offsetY = !isSplit
              ? 0
              : isActive
              ? -8
              : isHighlight && showHint
              ? -3
              : 0;

            const cornerClass = isSingle
              ? 'rounded-full border-l-[4px] border-r-[4px]'
              : isFirst
              ? `rounded-l-full rounded-r-[4px] ${
                  size === 'lg' ? 'border-l-[4px] sm:border-l-[5px]' : 'border-l-[3px]'
                } border-r-0`
              : isLast
              ? `rounded-r-full rounded-l-[4px] ${
                  size === 'lg' ? 'border-r-[4px] sm:border-r-[5px]' : 'border-r-[3px]'
                } border-l-0`
              : 'rounded-[3px] border-l-0 border-r-0';

            const bgClass =
              isHiddenChunk
                ? 'bg-white/60 border-dashed text-[#11131B]/45'
                : masked
                ? 'bg-white/90 text-[#11131B]/30'
                : showHint && isSplit && isHighlight
                ? 'bg-[#FFE7AC] text-[#11131B]'
                : 'bg-white text-[#11131B]';

            // Inner vertical cut edge hairline shown when split apart
            const showLeftSeam = isSplit && !isFirst && !isHiddenChunk;
            const showRightSeam = isSplit && !isLast && !isHiddenChunk;

            return (
              <motion.button
                type="button"
                key={`${word.id}-${idx}-${chunk}`}
                onClick={() => handleChunkClick(idx)}
                aria-label={
                  masked
                    ? 'Hidden word tile'
                    : isHiddenChunk
                    ? 'Missing chunk'
                    : `Chunk ${chunk}`
                }
                initial={false}
                animate={{
                  rotate: tiltAngle,
                  y: offsetY,
                  scale: isActive && isSplit ? 1.05 : 1,
                }}
                whileHover={masked ? undefined : { y: offsetY - 4, scale: 1.04 }}
                whileTap={masked ? undefined : { scale: 0.97 }}
                transition={{
                  type: 'spring',
                  stiffness: slowMo ? 120 : 280,
                  damping: slowMo ? 19 : 22,
                }}
                className={`relative flex items-center justify-center font-display font-extrabold uppercase tracking-[-0.02em] leading-none cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/80 ${tileHeight} ${tilePadX} ${borderThickness} border-[#11131B] ${cornerClass} ${bgClass} ${
                  isSplit ? 'cut-tile-shadow' : 'shadow-[0_12px_28px_-8px_rgba(17,19,27,0.28)]'
                }`}
                style={{
                  transformOrigin: 'center center',
                }}
              >
                {/* Thin crisp scissor-cut side edge indicator when separated */}
                {showLeftSeam && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-0 bottom-0 w-[1.5px] bg-[#11131B]/25"
                  />
                )}
                {showRightSeam && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 top-0 bottom-0 w-[1.5px] bg-[#11131B]/25"
                  />
                )}

                <span
                  className={`inline-block ${
                    isSingle || size === 'sm' ? '' : '-skew-x-[6deg]'
                  }`}
                >
                  {isHiddenChunk ? '___' : masked ? '•'.repeat(chunk.length) : chunk}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Dynamic bottom caption revealing the word-inside-a-word anchor */}
        <div className="mt-6 min-h-[28px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {!masked && hiddenChunkIndex === null && isSplit && showHint && (
              <motion.p
                key={`${word.id}-hint`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className={`font-medium tracking-tight ${
                  surface === 'plain' ? 'text-[#11131B]/75' : 'text-[#11131B]/85'
                } ${size === 'sm' ? 'text-xs' : 'text-sm'}`}
              >
                Hidden hook:{' '}
                <span className="font-display font-bold uppercase text-[#11131B]">
                  {word.hiddenWord}
                </span>
                {size !== 'sm' && (
                  <>
                    <span className="mx-2 opacity-40">·</span>
                    <span className="font-mono text-xs tabular-nums">
                      {word.chunks.length} parts
                    </span>
                  </>
                )}
              </motion.p>
            )}
            {!masked && !isSplit && (
              <motion.p
                key={`${word.id}-merged`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className={`font-medium text-[#11131B]/75 ${
                  size === 'sm' ? 'text-xs' : 'text-sm'
                }`}
              >
                One solid word · Tap separate to slice it apart
              </motion.p>
            )}
            {masked && (
              <motion.p
                key="masked"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-sm font-medium text-[#11131B]/80"
              >
                Listen carefully and spell the word from memory
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Stage Controls Bar */}
      {showControls && !masked && (
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 px-4 pb-5">
          <button
            type="button"
            onClick={runSequence}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-[#11131B] text-white text-xs font-semibold hover:bg-[#232638] active:scale-[0.97] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Replay Split
          </button>

          <button
            type="button"
            onClick={handleToggleSplit}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-white/95 text-[#11131B] text-xs font-semibold hover:bg-white active:scale-[0.97] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSplit ? (
              <>
                <Combine className="w-3.5 h-3.5" />
                Snap Together
              </>
            ) : (
              <>
                <Scissors className="w-3.5 h-3.5" />
                Separate
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => speakText(word.word, slowMo ? 0.6 : 0.9)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-white/90 text-[#11131B] text-xs font-semibold hover:bg-white active:scale-[0.97] transition whitespace-nowrap shrink-0 cursor-pointer"
            title="Hear word pronounced"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Hear Word
          </button>

          <button
            type="button"
            onClick={() => setSlowMo((s) => !s)}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold active:scale-[0.97] transition whitespace-nowrap shrink-0 cursor-pointer ${
              slowMo
                ? 'bg-[#FEC96B] text-[#11131B]'
                : 'bg-white/75 text-[#11131B] hover:bg-white'
            }`}
            title="Toggle slow-motion animation and speech"
          >
            <Turtle className="w-3.5 h-3.5" />
            Slow-Mo
          </button>

          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold active:scale-[0.97] transition whitespace-nowrap shrink-0 cursor-pointer ${
              showHint
                ? 'bg-white/75 text-[#11131B] hover:bg-white'
                : 'bg-[#11131B]/15 text-[#11131B]'
            }`}
            title="Show or hide highlighted chunk"
          >
            {showHint ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                Cue On
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                Cue Off
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
