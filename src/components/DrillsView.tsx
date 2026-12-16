import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  XCircle,
} from 'lucide-react';
import type { GlossaryEntry, SpellingDrill } from '../types';
import { toPersianDigits } from '../utils/format';

interface DrillsViewProps {
  drills: SpellingDrill[];
  glossary: GlossaryEntry[];
  wrongSpellingIds: string[];
  masteredGlossaryIds: string[];
  bookmarkedGlossaryIds: string[];
  onAddWrongSpelling: (id: string) => void;
  onRemoveWrongSpelling: (id: string) => void;
  onToggleMasteredGlossary: (id: string) => void;
  onToggleBookmarkGlossary: (id: string) => void;
}

type DrillSubTab = 'duel' | 'flashcards' | 'mistakes';
type FlashDeckFilter = 'all' | 'exam_hot' | 'bookmarked' | 'unmastered';

export const DrillsView: React.FC<DrillsViewProps> = ({
  drills,
  glossary,
  wrongSpellingIds,
  masteredGlossaryIds,
  bookmarkedGlossaryIds,
  onAddWrongSpelling,
  onRemoveWrongSpelling,
  onToggleMasteredGlossary,
  onToggleBookmarkGlossary,
}) => {
  const [subTab, setSubTab] = useState<DrillSubTab>('duel');

  // --- SPELLING DUEL STATE ---
  const [duelDeck, setDuelDeck] = useState<SpellingDrill[]>(() => drills);
  const [duelIndex, setDuelIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [speedMode, setSpeedMode] = useState(false);
  const [timeLeft, setTimeLeft] = useState(7);

  // --- FLASHCARD STATE ---
  const [flashFilter, setFlashFilter] = useState<FlashDeckFilter>('exam_hot');
  const [flashIndex, setFlashIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Current duel card & deterministic option order (so correct isn't always first)
  const currentDrill = duelDeck[duelIndex] || duelDeck[0];
  const currentOptions = useMemo(() => {
    if (!currentDrill) return [];
    const opts = [...currentDrill.options];
    // Deterministic swap based on card id + index so order feels naturally varied
    const hash = currentDrill.id.charCodeAt(currentDrill.id.length - 1) + duelIndex;
    if (hash % 2 === 1) opts.reverse();
    return opts;
  }, [currentDrill, duelIndex]);

  // Speed timer effect
  useEffect(() => {
    if (subTab !== 'duel' || !speedMode || selectedOpt !== null || !currentDrill) {
      return;
    }
    const id = window.setTimeout(() => {
      if (timeLeft <= 1) {
        setTimeLeft(0);
        setSelectedOpt('__TIMEOUT__');
        setStreak(0);
        setAnsweredCount((c) => c + 1);
        onAddWrongSpelling(currentDrill.id);
      } else {
        setTimeLeft((t) => t - 1);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [subTab, speedMode, selectedOpt, timeLeft, currentDrill, onAddWrongSpelling]);

  const handleChooseOption = (opt: string) => {
    if (selectedOpt !== null || !currentDrill) return;
    setSelectedOpt(opt);
    setAnsweredCount((c) => c + 1);
    if (opt === currentDrill.correct) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
      if (wrongSpellingIds.includes(currentDrill.id)) {
        onRemoveWrongSpelling(currentDrill.id);
      }
    } else {
      setStreak(0);
      onAddWrongSpelling(currentDrill.id);
    }
  };

  const nextDrill = () => {
    setSelectedOpt(null);
    setTimeLeft(7);
    setDuelIndex((i) => (i + 1) % duelDeck.length);
  };

  const shuffleDrills = (sourceList?: SpellingDrill[]) => {
    const base = [...(sourceList || drills)];
    for (let i = base.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [base[i], base[j]] = [base[j], base[i]];
    }
    setDuelDeck(base);
    setDuelIndex(0);
    setSelectedOpt(null);
    setTimeLeft(7);
  };

  // --- FLASHCARDS DECK ---
  const flashDeck = useMemo(() => {
    let list = glossary.filter((g) => {
      if (flashFilter === 'exam_hot') return g.examAppearances.length > 0;
      if (flashFilter === 'bookmarked') return bookmarkedGlossaryIds.includes(g.id);
      if (flashFilter === 'unmastered') return !masteredGlossaryIds.includes(g.id);
      return true;
    });
    if (shuffleSeed > 0) {
      list = [...list];
      let s = shuffleSeed * 9301 + 49297;
      for (let i = list.length - 1; i > 0; i--) {
        s = (s * 9301 + 49297) % 233280;
        const j = s % (i + 1);
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    return list;
  }, [glossary, flashFilter, bookmarkedGlossaryIds, masteredGlossaryIds, shuffleSeed]);

  const safeFlashIdx = flashDeck.length > 0 ? flashIndex % flashDeck.length : 0;
  const currentCard = flashDeck[safeFlashIdx];

  // Keyboard shortcuts for Flashcards
  useEffect(() => {
    if (subTab !== 'flashcards' || flashDeck.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.code === 'ArrowLeft') {
        setIsFlipped(false);
        setFlashIndex((i) => (i + 1) % flashDeck.length);
      } else if (e.code === 'ArrowRight') {
        setIsFlipped(false);
        setFlashIndex((i) => (i - 1 + flashDeck.length) % flashDeck.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subTab, flashDeck.length]);

  const wrongDrillsList = useMemo(
    () => drills.filter((d) => wrongSpellingIds.includes(d.id)),
    [drills, wrongSpellingIds]
  );
  const bookmarkedWordsList = useMemo(
    () => glossary.filter((g) => bookmarkedGlossaryIds.includes(g.id)),
    [glossary, bookmarkedGlossaryIds]
  );

  const accuracyPct =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Mode Switcher Header */}
      <section className="hw-sheet p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1
              className="font-head font-extrabold text-2xl mb-1"
              style={{ color: 'var(--hw-ink)' }}
            >
              تمرین‌های مهارتی و تله‌های نمره‌خور نهایی
            </h1>
            <p className="text-sm m-0" style={{ color: 'var(--hw-muted)' }}>
              دوئل سریع املا و هم‌آواهای پرتکرار، فلش‌کارت هوشمند واژگان و جعبهٔ غلط‌های من برای جمع‌بندی شب امتحان.
            </p>
          </div>

          <div
            className="flex items-center gap-1.5 p-1.5 rounded-xl border-2 shrink-0 flex-wrap"
            style={{
              backgroundColor: 'var(--hw-paper-warm)',
              borderColor: 'var(--hw-ink)',
            }}
          >
            {(
              [
                {
                  id: 'duel',
                  label: '⚡ دوئل املا و هم‌آوا',
                  count: drills.length,
                },
                {
                  id: 'flashcards',
                  label: '🃏 فلش‌کارت واژگان',
                  count: glossary.length,
                },
                {
                  id: 'mistakes',
                  label: '📦 جعبهٔ غلط‌های من',
                  count: wrongDrillsList.length + bookmarkedWordsList.length,
                },
              ] as { id: DrillSubTab; label: string; count: number }[]
            ).map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className="px-3 py-2 rounded-lg text-xs sm:text-sm font-head font-bold cursor-pointer transition-colors flex items-center gap-1.5"
                  style={{
                    backgroundColor: active ? 'var(--hw-ink)' : 'transparent',
                    color: active ? 'var(--hw-paper)' : 'var(--hw-text)',
                  }}
                >
                  <span>{t.label}</span>
                  <span
                    className="px-1.5 py-0.2 rounded-full text-[10px]"
                    style={{
                      backgroundColor: active
                        ? 'var(--hw-yellow)'
                        : 'var(--hw-ink-soft)',
                      color: active ? '#1B243B' : 'var(--hw-ink)',
                    }}
                  >
                    {toPersianDigits(t.count)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== TAB 1: SPELLING & HOMOPHONE DUEL ==================== */}
      {subTab === 'duel' && currentDrill && (
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Stats & Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-head font-bold">
              <span
                className="px-3 py-1.5 rounded-xl border-2 flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--hw-orange-soft)',
                  borderColor: 'var(--hw-ink)',
                  color: 'var(--hw-orange-ink)',
                }}
              >
                <Flame className="w-4 h-4" />
                رکورد پی‌درپی: {toPersianDigits(streak)} (بهترین: {toPersianDigits(bestStreak)})
              </span>
              <span
                className="px-3 py-1.5 rounded-xl border-2"
                style={{
                  backgroundColor: 'var(--hw-green-soft)',
                  borderColor: 'var(--hw-ink)',
                  color: 'var(--hw-green-ink)',
                }}
              >
                دقت: {toPersianDigits(accuracyPct)}٪ ({toPersianDigits(correctCount)} از {toPersianDigits(answeredCount)})
              </span>
            </div>

            <div className="flex items-center gap-2">
              {duelDeck.length < drills.length && (
                <button
                  type="button"
                  onClick={() => shuffleDrills(drills)}
                  className="px-3 py-1.5 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--hw-pink-soft)',
                    borderColor: 'var(--hw-red)',
                    color: 'var(--hw-red)',
                  }}
                >
                  بازگشت به همهٔ {toPersianDigits(drills.length)} کارت
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSpeedMode((v) => !v);
                  setTimeLeft(7);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                style={{
                  backgroundColor: speedMode
                    ? 'var(--hw-yellow)'
                    : 'var(--hw-paper)',
                  borderColor: 'var(--hw-ink)',
                  color: speedMode ? '#1B243B' : 'var(--hw-ink)',
                }}
              >
                <Timer className="w-3.5 h-3.5" />
                <span>{speedMode ? 'حالت سرعتی روشن (۷ ثانیه)' : 'حالت سرعتی'}</span>
              </button>
              <button
                type="button"
                onClick={() => shuffleDrills(drills)}
                className="hw-btn px-3 py-1.5 text-xs flex items-center gap-1"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>بُر زدن</span>
              </button>
            </div>
          </div>

          {/* Main Duel Notebook Sheet */}
          <section className="hw-sheet-ruled p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-2 text-xs font-head font-bold">
              <div className="flex items-center gap-2">
                <span
                  className="px-2.5 py-0.5 rounded-lg"
                  style={{
                    backgroundColor: 'var(--hw-ink)',
                    color: 'var(--hw-paper)',
                  }}
                >
                  کارت {toPersianDigits(duelIndex + 1)} از {toPersianDigits(duelDeck.length)}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--hw-blue-soft)',
                    borderColor: 'var(--hw-line-strong)',
                    color: 'var(--hw-ink)',
                  }}
                >
                  {currentDrill.lessonNum === 0
                    ? 'ستایش'
                    : `درس ${toPersianDigits(currentDrill.lessonNum)}`}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--hw-pink-soft)',
                    borderColor: 'var(--hw-margin)',
                    color: 'var(--hw-red)',
                  }}
                >
                  {currentDrill.examDate}
                </span>
              </div>

              {speedMode && selectedOpt === null && (
                <span
                  className="px-3 py-1 rounded-full font-extrabold text-sm border-2"
                  style={{
                    backgroundColor:
                      timeLeft <= 2 ? 'var(--hw-red-soft)' : 'var(--hw-yellow)',
                    borderColor: timeLeft <= 2 ? 'var(--hw-red)' : 'var(--hw-ink)',
                    color: timeLeft <= 2 ? 'var(--hw-red)' : '#1B243B',
                  }}
                >
                  ⏱ {toPersianDigits(timeLeft)} ثانیه
                </span>
              )}
            </div>

            {/* Sentence with Blank */}
            <div
              className="p-5 rounded-2xl border-2 text-center font-head font-bold text-lg sm:text-xl leading-10"
              style={{
                backgroundColor: 'var(--hw-paper)',
                borderColor: 'var(--hw-ink)',
                color: 'var(--hw-text)',
              }}
            >
              <span>{currentDrill.sentenceBefore} </span>
              <span
                className="inline-block px-3 py-0.5 mx-1 rounded-lg border-2 border-dashed"
                style={{
                  backgroundColor:
                    selectedOpt === null
                      ? 'var(--hw-yellow-soft)'
                      : selectedOpt === currentDrill.correct
                      ? 'var(--hw-green-soft)'
                      : 'var(--hw-red-soft)',
                  borderColor:
                    selectedOpt === null
                      ? 'var(--hw-ink)'
                      : selectedOpt === currentDrill.correct
                      ? 'var(--hw-green-ink)'
                      : 'var(--hw-red)',
                  color:
                    selectedOpt === null
                      ? 'var(--hw-ink)'
                      : selectedOpt === currentDrill.correct
                      ? 'var(--hw-green-ink)'
                      : 'var(--hw-red)',
                }}
              >
                {selectedOpt === null ? '........' : currentDrill.correct}
              </span>
              <span> {currentDrill.sentenceAfter}</span>
            </div>

            {/* Two Big Tactile Options */}
            <div className="grid grid-cols-2 gap-4">
              {currentOptions.map((opt) => {
                const isPicked = selectedOpt === opt;
                const isCorrect = opt === currentDrill.correct;
                let bg = 'var(--hw-paper)';
                let border = 'var(--hw-ink)';
                let textCol = 'var(--hw-ink)';

                if (selectedOpt !== null) {
                  if (isCorrect) {
                    bg = 'var(--hw-green-soft)';
                    border = 'var(--hw-green-ink)';
                    textCol = 'var(--hw-green-ink)';
                  } else if (isPicked) {
                    bg = 'var(--hw-red-soft)';
                    border = 'var(--hw-red)';
                    textCol = 'var(--hw-red)';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={selectedOpt !== null}
                    onClick={() => handleChooseOption(opt)}
                    className="p-4 sm:p-5 rounded-2xl border-2 font-head font-extrabold text-xl transition-transform active:scale-98 cursor-pointer disabled:cursor-default flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: bg,
                      borderColor: border,
                      color: textCol,
                      boxShadow:
                        selectedOpt === null ? '4px 5px 0 var(--hw-shadow)' : 'none',
                    }}
                  >
                    {selectedOpt !== null && isCorrect && (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                    {selectedOpt !== null && isPicked && !isCorrect && (
                      <XCircle className="w-5 h-5" />
                    )}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Instant Feedback & Explanation */}
            {selectedOpt !== null && (
              <div className="space-y-4">
                <div
                  className="p-4 rounded-xl border-2 text-sm leading-7 flex items-start gap-2.5"
                  style={{
                    backgroundColor:
                      selectedOpt === currentDrill.correct
                        ? 'var(--hw-green-soft)'
                        : 'var(--hw-red-soft)',
                    borderColor:
                      selectedOpt === currentDrill.correct
                        ? 'var(--hw-green-ink)'
                        : 'var(--hw-red)',
                    color: 'var(--hw-text)',
                  }}
                >
                  <Sparkles className="w-4 h-4 mt-1.5 shrink-0" />
                  <div>
                    <strong className="font-head ml-1.5">
                      {selectedOpt === currentDrill.correct
                        ? 'آفرین! دقیقاً درسته:'
                        : selectedOpt === '__TIMEOUT__'
                        ? 'وقت تمام شد! به جعبهٔ غلط‌ها اضافه شد:'
                        : 'اشتباه بود! به «جعبهٔ غلط‌های من» اضافه شد:'}
                    </strong>
                    <span>{currentDrill.explanation}</span>
                  </div>
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={nextDrill}
                    className="hw-btn hw-btn-primary px-8 py-2.5 text-sm inline-flex items-center gap-2"
                  >
                    <span>سؤال بعدی</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: VOCABULARY FLASHCARDS ==================== */}
      {subTab === 'flashcards' && (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Deck Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'exam_hot', label: '🔥 فقط نهایی‌دارها' },
                  { id: 'unmastered', label: 'یاد نگرفته‌ام' },
                  { id: 'bookmarked', label: '★ نشان‌دارها' },
                  { id: 'all', label: 'همهٔ ۴۶۴ لغت' },
                ] as { id: FlashDeckFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFlashFilter(f.id);
                    setFlashIndex(0);
                    setIsFlipped(false);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                  style={{
                    backgroundColor:
                      flashFilter === f.id ? 'var(--hw-ink)' : 'var(--hw-paper)',
                    borderColor: 'var(--hw-ink)',
                    color:
                      flashFilter === f.id ? 'var(--hw-paper)' : 'var(--hw-ink)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setShuffleSeed((s) => s + 1);
                setFlashIndex(0);
                setIsFlipped(false);
              }}
              className="hw-btn px-3 py-1.5 text-xs flex items-center gap-1"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>بُر زدن کارت‌ها</span>
            </button>
          </div>

          {flashDeck.length === 0 ? (
            <div className="hw-sheet p-10 text-center space-y-3">
              <div
                className="font-head font-extrabold text-lg"
                style={{ color: 'var(--hw-ink)' }}
              >
                کارتی در این دسته باقی نمانده است! 🎉
              </div>
              <button
                type="button"
                onClick={() => setFlashFilter('all')}
                className="hw-btn px-4 py-2 text-sm"
              >
                نمایش همهٔ واژگان
              </button>
            </div>
          ) : (
            currentCard && (
              <div className="space-y-4">
                {/* Interactive Flashcard */}
                <div
                  onClick={() => setIsFlipped((f) => !f)}
                  className="hw-sheet-ruled p-7 sm:p-10 min-h-[290px] flex flex-col justify-between cursor-pointer select-none transition-transform active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between text-xs font-head font-bold">
                    <span
                      className="px-2.5 py-0.5 rounded-lg"
                      style={{
                        backgroundColor: 'var(--hw-ink)',
                        color: 'var(--hw-paper)',
                      }}
                    >
                      کارت {toPersianDigits(safeFlashIdx + 1)} از{' '}
                      {toPersianDigits(flashDeck.length)}
                    </span>
                    <span style={{ color: 'var(--hw-muted)' }}>
                      {currentCard.lessonNum === 0
                        ? 'ستایش'
                        : currentCard.lessonNum === 19
                        ? 'نیایش'
                        : `درس ${toPersianDigits(currentCard.lessonNum)} · ${currentCard.lessonTitle}`}
                    </span>
                  </div>

                  <div className="py-6 text-center space-y-4">
                    <div
                      className="font-head font-extrabold text-3xl sm:text-4xl"
                      style={{ color: 'var(--hw-ink)' }}
                    >
                      {currentCard.word}
                    </div>

                    {isFlipped ? (
                      <div className="space-y-3 pt-3 border-t-2 border-dashed" style={{ borderColor: 'var(--hw-line-strong)' }}>
                        <p
                          className="text-base sm:text-lg leading-8 font-bold m-0"
                          style={{ color: 'var(--hw-text)' }}
                        >
                          {currentCard.meaning}
                        </p>
                        {currentCard.examAppearances.length > 0 && (
                          <span
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-head font-bold border"
                            style={{
                              backgroundColor: 'var(--hw-pink-soft)',
                              borderColor: 'var(--hw-margin)',
                              color: 'var(--hw-red)',
                            }}
                          >
                            <Flame className="w-3.5 h-3.5" />
                            سابقه در نهایی:{' '}
                            {currentCard.examAppearances
                              .map((a) => a.examDate)
                              .filter(Boolean)
                              .slice(0, 2)
                              .join('، ')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div
                        className="inline-block px-4 py-1.5 rounded-full text-xs font-head font-bold border border-dashed"
                        style={{
                          backgroundColor: 'var(--hw-yellow-soft)',
                          borderColor: 'var(--hw-ink)',
                          color: 'var(--hw-ink)',
                        }}
                      >
                        برای دیدن معنی کلیک کنید یا کلید Space را بزنید
                      </div>
                    )}
                  </div>

                  <div
                    className="text-center text-[11px]"
                    style={{ color: 'var(--hw-muted)' }}
                  >
                    کلیدهای کیبورد: Space (برگرداندن) · ← بعدی · → قبلی
                  </div>
                </div>

                {/* Flashcard Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFlipped(false);
                      setFlashIndex(
                        (i) => (i - 1 + flashDeck.length) % flashDeck.length
                      );
                    }}
                    className="hw-btn px-3.5 py-2 text-xs flex items-center gap-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>قبلی</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!bookmarkedGlossaryIds.includes(currentCard.id)) {
                          onToggleBookmarkGlossary(currentCard.id);
                        }
                        setIsFlipped(false);
                        setFlashIndex((i) => (i + 1) % flashDeck.length);
                      }}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-head font-bold border-2 cursor-pointer flex items-center gap-1.5"
                      style={{
                        backgroundColor: 'var(--hw-yellow-soft)',
                        borderColor: 'var(--hw-ink)',
                        color: 'var(--hw-text)',
                      }}
                    >
                      <Bookmark className="w-4 h-4" />
                      <span>بفرست به جعبهٔ مرور</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const wasMastered = masteredGlossaryIds.includes(currentCard.id);
                        if (!wasMastered) {
                          onToggleMasteredGlossary(currentCard.id);
                        }
                        setIsFlipped(false);
                        // In 'unmastered' mode, removing the current card automatically shifts the next card into safeFlashIdx
                        if (flashFilter !== 'unmastered' || wasMastered) {
                          setFlashIndex((i) => (i + 1) % flashDeck.length);
                        }
                      }}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-head font-bold border-2 cursor-pointer flex items-center gap-1.5"
                      style={{
                        backgroundColor: 'var(--hw-green-ink)',
                        borderColor: 'var(--hw-green-ink)',
                        color: '#FFFFFF',
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>یاد گرفتم ✓</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsFlipped(false);
                      setFlashIndex((i) => (i + 1) % flashDeck.length);
                    }}
                    className="hw-btn px-3.5 py-2 text-xs flex items-center gap-1"
                  >
                    <span>بعدی</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* ==================== TAB 3: MY MISTAKE BOX ==================== */}
      {subTab === 'mistakes' && (
        <div className="space-y-6">
          {wrongDrillsList.length === 0 && bookmarkedWordsList.length === 0 ? (
            <div className="hw-sheet p-10 text-center space-y-3">
              <div
                className="font-head font-extrabold text-xl"
                style={{ color: 'var(--hw-green-ink)' }}
              >
                جعبهٔ غلط‌های شما فعلاً خالی است! 🎉
              </div>
              <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--hw-muted)' }}>
                هر سؤال املایی که در «دوئل املا» اشتباه بزنید یا هر لغتی که نشان‌دار کنید، خودکار اینجا جمع می‌شود تا شب امتحان فقط نقاط ضعفتان را مرور کنید.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('duel')}
                className="hw-btn hw-btn-primary px-5 py-2 text-sm"
              >
                شروع دوئل املا و هم‌آواها
              </button>
            </div>
          ) : (
            <>
              {/* Wrong Spelling Traps */}
              {wrongDrillsList.length > 0 && (
                <section className="hw-sheet p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 font-head font-extrabold text-base" style={{ color: 'var(--hw-red)' }}>
                      <AlertTriangle className="w-5 h-5" />
                      <span>
                        غلط‌های املا و هم‌آوا ({toPersianDigits(wrongDrillsList.length)} مورد)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        shuffleDrills(wrongDrillsList);
                        setSubTab('duel');
                      }}
                      className="hw-btn hw-btn-primary px-4 py-1.5 text-xs flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>تمرین مجدد فقط همین غلط‌ها</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {wrongDrillsList.map((d) => (
                      <div
                        key={d.id}
                        className="hw-card p-4 space-y-2"
                        style={{ backgroundColor: 'var(--hw-red-soft)' }}
                      >
                        <div className="flex items-center justify-between text-xs font-head font-bold">
                          <span style={{ color: 'var(--hw-red)' }}>
                            درست: «{d.correct}» (گزینه‌ها: {d.options.join(' / ')})
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveWrongSpelling(d.id)}
                            className="underline cursor-pointer"
                            style={{ color: 'var(--hw-ink)' }}
                          >
                            یاد گرفتم ×
                          </button>
                        </div>
                        <div className="text-sm font-bold" style={{ color: 'var(--hw-text)' }}>
                          {d.sentenceBefore}{' '}
                          <mark className="hw-mark">{d.correct}</mark>{' '}
                          {d.sentenceAfter}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--hw-muted)' }}>
                          {d.explanation}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Bookmarked Vocabulary */}
              {bookmarkedWordsList.length > 0 && (
                <section className="hw-sheet p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 font-head font-extrabold text-base" style={{ color: 'var(--hw-ink)' }}>
                      <Layers className="w-5 h-5" />
                      <span>
                        واژگان نشان‌دار و فرّار ({toPersianDigits(bookmarkedWordsList.length)} واژه)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFlashFilter('bookmarked');
                        setFlashIndex(0);
                        setIsFlipped(false);
                        setSubTab('flashcards');
                      }}
                      className="hw-btn hw-btn-primary px-4 py-1.5 text-xs"
                    >
                      مرور فلش‌کارتی این واژگان
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {bookmarkedWordsList.map((g) => (
                      <div key={g.id} className="hw-card p-3.5 flex items-start justify-between gap-3">
                        <div>
                          <div className="font-head font-extrabold text-base" style={{ color: 'var(--hw-ink)' }}>
                            {g.word}
                          </div>
                          <div className="text-xs sm:text-sm mt-1 leading-6" style={{ color: 'var(--hw-text)' }}>
                            {g.meaning}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleBookmarkGlossary(g.id)}
                          className="text-xs font-bold shrink-0 underline cursor-pointer"
                          style={{ color: 'var(--hw-muted)' }}
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
