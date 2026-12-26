'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X, ArrowRight } from 'lucide-react';
import { SpellingWord, WordProgress } from '@/lib/types';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  words: SpellingWord[];
  progress: Record<string, WordProgress>;
  onSelectWord: (word: SpellingWord) => void;
}

export default function SearchModal({
  open,
  onClose,
  words,
  progress,
  onSelectWord,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => {
        setQuery('');
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return words.slice(0, 12);
    return words
      .filter(
        (w) =>
          w.word.includes(q) ||
          w.hiddenWord.includes(q) ||
          w.category.toLowerCase().includes(q) ||
          w.confusers.some((c) => c.toLowerCase().includes(q))
      )
      .slice(0, 20);
  }, [query, words]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#11131B]/45 backdrop-blur-sm p-4 pt-[10vh]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[28px] bg-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[#11131B]/8">
              <Search className="w-5 h-5 text-[#5D6172] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any word, hidden chunk, or misspelling..."
                className="flex-1 text-base text-[#11131B] placeholder:text-[#5D6172]/65 bg-transparent focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-[#F2F2F0] text-[#5D6172] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[58vh] overflow-y-auto divide-y divide-[#11131B]/6">
              {matches.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[#5D6172]">
                  No words matched &ldquo;{query}&rdquo;. You can add it in the Learn studio.
                </div>
              ) : (
                matches.map((w) => {
                  const p = progress[w.id];
                  const mastered = p && p.level >= 3;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        onSelectWord(w);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[#F7F7F5] transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="font-display font-bold text-base text-[#11131B]">
                            {w.word}
                          </span>
                          <span className="text-xs font-mono text-[#5D6172]">
                            {w.chunks.join(' · ')}
                          </span>
                        </div>
                        <p className="text-xs text-[#5D6172] truncate mt-0.5">
                          {w.category} · {w.difficulty}
                          {mastered ? ' · Mastered' : ''}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#5D6172] shrink-0" />
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
