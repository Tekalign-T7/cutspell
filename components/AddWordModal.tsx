'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Plus } from 'lucide-react';
import { SpellingWord } from '@/lib/types';
import { autoSplitWord } from '@/lib/words';

interface AddWordModalProps {
  open: boolean;
  onClose: () => void;
  onAddWord: (word: SpellingWord) => void;
}

export default function AddWordModal({
  open,
  onClose,
  onAddWord,
}: AddWordModalProps) {
  const [rawWord, setRawWord] = useState('');
  const [rawSplit, setRawSplit] = useState('');
  const [hiddenWord, setHiddenWord] = useState('');
  const [tip, setTip] = useState('');
  const [example, setExample] = useState('');
  const [error, setError] = useState('');

  const handleClose = () => {
    setRawWord('');
    setRawSplit('');
    setHiddenWord('');
    setTip('');
    setExample('');
    setError('');
    onClose();
  };

  const handleWordChange = (val: string) => {
    setRawWord(val);
    setError('');
    const clean = val.trim().toLowerCase();
    if (clean.length >= 3 && !rawSplit) {
      setRawSplit(autoSplitWord(clean).join(' '));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const word = rawWord.trim().toLowerCase().replace(/[^a-z]/g, '');
    if (word.length < 2) {
      setError('Enter a word with at least 2 letters.');
      return;
    }

    let chunks = rawSplit
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .map((c) => c.replace(/[^a-z]/g, ''))
      .filter(Boolean);

    if (chunks.join('') !== word) {
      chunks = autoSplitWord(word);
    }

    const cleanHidden = hiddenWord.trim().toLowerCase() || chunks[Math.min(1, chunks.length - 1)];
    const foundIdx = chunks.findIndex(
      (c) => c.includes(cleanHidden) || cleanHidden.includes(c)
    );
    const highlightIndex = foundIdx >= 0 ? foundIdx : Math.floor(chunks.length / 2);

    const newWord: SpellingWord = {
      id: `custom_${word}_${Date.now()}`,
      word,
      chunks,
      highlightIndex,
      hiddenWord: cleanHidden,
      tip:
        tip.trim() ||
        `Remember it in chunks: ${chunks.map((c) => c.toUpperCase()).join(' · ')}.`,
      phonetic: word.toUpperCase(),
      example: example.trim() || `I am practicing how to spell "${word}".`,
      category: 'Custom',
      difficulty: word.length >= 8 ? 'Tricky' : 'Common',
      confusers: [
        word.length > 3 ? word.slice(0, 2) + word[3] + word[2] + word.slice(4) : word + 'e',
        word.length > 4 ? word.slice(0, -1) + 'a' : word + 's',
      ].filter((c) => c !== word),
      isCustom: true,
    };

    onAddWord(newWord);
    handleClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131B]/45 backdrop-blur-sm p-4"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-white shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-display font-bold text-xl text-[#11131B]">
                  Add Your Own Word
                </h2>
                <p className="text-xs text-[#5D6172] mt-0.5">
                  Split any tricky word into pieces you remember.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close modal"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-[#F2F2F0] text-[#5D6172] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#11131B] mb-1.5">
                  Word
                </label>
                <input
                  type="text"
                  value={rawWord}
                  onChange={(e) => handleWordChange(e.target.value)}
                  placeholder="e.g. believe"
                  className="w-full h-11 px-4 rounded-2xl bg-[#F7F7F5] text-sm text-[#11131B] placeholder:text-[#5D6172]/60 focus:outline-none focus:ring-2 focus:ring-[#B2A0FA]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#11131B] mb-1.5">
                  Cut-Tile Split (separate chunks with spaces)
                </label>
                <input
                  type="text"
                  value={rawSplit}
                  onChange={(e) => setRawSplit(e.target.value)}
                  placeholder="e.g. be lie ve"
                  className="w-full h-11 px-4 rounded-2xl bg-[#F7F7F5] text-sm font-mono text-[#11131B] placeholder:text-[#5D6172]/60 focus:outline-none focus:ring-2 focus:ring-[#B2A0FA]"
                />
                {rawSplit.trim() && (
                  <div className="flex items-center gap-1.5 mt-2">
                    {rawSplit
                      .trim()
                      .split(/\s+/)
                      .map((chunk, i) => (
                        <span
                          key={`${chunk}-${i}`}
                          className="px-2.5 py-1 rounded-md bg-[#EFF5FC] border-t-2 border-b-2 border-[#11131B] font-display font-bold text-xs uppercase text-[#11131B]"
                        >
                          {chunk}
                        </span>
                      ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#11131B] mb-1.5">
                  Hidden word or focus letters (optional)
                </label>
                <input
                  type="text"
                  value={hiddenWord}
                  onChange={(e) => setHiddenWord(e.target.value)}
                  placeholder="e.g. lie"
                  className="w-full h-11 px-4 rounded-2xl bg-[#F7F7F5] text-sm text-[#11131B] placeholder:text-[#5D6172]/60 focus:outline-none focus:ring-2 focus:ring-[#B2A0FA]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#11131B] mb-1.5">
                  Memory tip (optional)
                </label>
                <input
                  type="text"
                  value={tip}
                  onChange={(e) => setTip(e.target.value)}
                  placeholder="e.g. Never believe a lie!"
                  className="w-full h-11 px-4 rounded-2xl bg-[#F7F7F5] text-sm text-[#11131B] placeholder:text-[#5D6172]/60 focus:outline-none focus:ring-2 focus:ring-[#B2A0FA]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#11131B] mb-1.5">
                  Example sentence (optional)
                </label>
                <input
                  type="text"
                  value={example}
                  onChange={(e) => setExample(e.target.value)}
                  placeholder="Use the word in a short sentence"
                  className="w-full h-11 px-4 rounded-2xl bg-[#F7F7F5] text-sm text-[#11131B] placeholder:text-[#5D6172]/60 focus:outline-none focus:ring-2 focus:ring-[#B2A0FA]"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-[#C53030]">{error}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] px-5 rounded-full text-sm font-semibold text-[#5D6172] hover:bg-[#F2F2F0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full bg-[#11131B] text-white text-sm font-semibold hover:bg-[#232638] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Save Word
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
