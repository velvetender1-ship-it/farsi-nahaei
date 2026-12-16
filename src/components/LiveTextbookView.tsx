import React, { useMemo, useState } from 'react';
import {
  BookA,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Flame,
  Lightbulb,
  Search,
} from 'lucide-react';
import type {
  ExamQuestion,
  GlossaryEntry,
  LessonMeta,
  VerseEntry,
} from '../types';
import { normalizePersianSearch, toPersianDigits } from '../utils/format';

interface LiveTextbookViewProps {
  verses: VerseEntry[];
  lessons: LessonMeta[];
  questions: ExamQuestion[];
  glossary: GlossaryEntry[];
  completedLessonNums: number[];
  onToggleLessonCompleted: (lessonNum: number) => void;
  onOpenLessonQuestions?: (lessonNum: number) => void;
}

const LESSON_TITLES: Record<number, { title: string; chapter: string }> = {
  0: { title: 'ستایش: ملکا، ذکر تو گویم', chapter: 'مقدمه' },
  1: { title: 'درس ۱: شکرِ نعمت', chapter: 'فصل ۱: ادبیات تعلیمی' },
  2: { title: 'درس ۲: مست و هُشیار', chapter: 'فصل ۱: ادبیات تعلیمی' },
  3: { title: 'درس ۳: آزادی', chapter: 'فصل ۲: ادبیات پایداری' },
  5: { title: 'درس ۵: دماوندیه', chapter: 'فصل ۲: ادبیات پایداری' },
  6: { title: 'درس ۶: نی‌نامه', chapter: 'فصل ۳: ادبیات غنایی' },
  7: { title: 'درس ۷: در حقیقت عشق', chapter: 'فصل ۳: ادبیات غنایی' },
  8: { title: 'درس ۸: از پاریز تا پاریس', chapter: 'فصل ۴: سفر و زندگی' },
  9: { title: 'درس ۹: کویر', chapter: 'فصل ۴: سفر و زندگی' },
  10: { title: 'درس ۱۰: خاموشی دریا', chapter: 'فصل ۵: انقلاب اسلامی' },
  11: { title: 'درس ۱۱: فصل شکوفایی', chapter: 'فصل ۵: انقلاب اسلامی' },
  12: { title: 'درس ۱۲: گذر سیاوش از آتش', chapter: 'فصل ۶: ادبیات حماسی' },
  13: { title: 'درس ۱۳: خوان هشتم', chapter: 'فصل ۶: ادبیات حماسی' },
  14: { title: 'درس ۱۴: سی مرغ و سیمرغ', chapter: 'فصل ۷: ادبیات داستانی' },
  16: { title: 'درس ۱۶: کباب غاز', chapter: 'فصل ۷: ادبیات داستانی' },
  17: { title: 'درس ۱۷: خاموشی‌ها', chapter: 'فصل ۸: ادبیات جهان' },
  18: { title: 'درس ۱۸: در کوچهٔ آفتاب', chapter: 'فصل ۸: ادبیات جهان' },
  19: { title: 'نیایش', chapter: 'پایان کتاب' },
};

function renderUnderlined(text: string): React.ReactNode {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('[[') && part.endsWith(']]')) {
      return (
        <span
          key={idx}
          className="px-1 mx-0.5 rounded-xs font-extrabold"
          style={{
            backgroundColor: 'var(--hw-hl)',
            borderBottom: '2px solid var(--hw-red)',
            color: 'var(--hw-text)',
          }}
        >
          {part.slice(2, -2)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const LiveTextbookView: React.FC<LiveTextbookViewProps> = ({
  verses,
  lessons,
  questions,
  glossary,
  completedLessonNums,
  onToggleLessonCompleted,
  onOpenLessonQuestions,
}) => {
  const [selectedLesson, setSelectedLesson] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchAllLessons, setSearchAllLessons] = useState(false);
  const [onlyHot, setOnlyHot] = useState(false);
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedMeanings, setRevealedMeanings] = useState<string[]>([]);
  const [openExamVerseIds, setOpenExamVerseIds] = useState<string[]>([]);
  const [showLessonGlossary, setShowLessonGlossary] = useState(false);

  // Map question ID -> ExamQuestion
  const questionMap = useMemo(() => {
    const m = new Map<string, ExamQuestion>();
    for (const q of questions) m.set(q.id, q);
    return m;
  }, [questions]);

  // Available lesson numbers from verses
  const lessonList = useMemo(() => {
    const counts = new Map<number, { total: number; hot: number }>();
    for (const v of verses) {
      const cur = counts.get(v.lessonNum) || { total: 0, hot: 0 };
      cur.total += 1;
      if (v.matchedQuestionIds.length > 0) cur.hot += 1;
      counts.set(v.lessonNum, cur);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([num, c]) => ({
        num,
        title: LESSON_TITLES[num]?.title || `درس ${toPersianDigits(num)}`,
        chapter: LESSON_TITLES[num]?.chapter || '',
        total: c.total,
        hot: c.hot,
      }));
  }, [verses]);

  const currentLessonMeta = useMemo(
    () => lessons.find((l) => l.lessonNum === selectedLesson) || null,
    [lessons, selectedLesson]
  );

  const currentLessonGlossary = useMemo(
    () => glossary.filter((g) => g.lessonNum === selectedLesson),
    [glossary, selectedLesson]
  );

  const displayedVerses = useMemo(() => {
    const nq = normalizePersianSearch(searchQuery);
    return verses.filter((v) => {
      if (!searchAllLessons && v.lessonNum !== selectedLesson) return false;
      if (onlyHot && v.matchedQuestionIds.length === 0) return false;
      if (nq) {
        const hay = normalizePersianSearch(`${v.text} ${v.meaning} ${v.lessonLabel}`);
        return hay.includes(nq);
      }
      return true;
    });
  }, [verses, selectedLesson, searchQuery, searchAllLessons, onlyHot]);

  const toggleMeaningReveal = (id: string) => {
    setRevealedMeanings((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleExamDrawer = (id: string) => {
    setOpenExamVerseIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const isLessonDone = completedLessonNums.includes(selectedLesson);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Sidebar: Lesson Navigator */}
      <aside className="lg:col-span-4 xl:col-span-3 hw-sheet p-3.5 space-y-2 lg:sticky lg:top-28 no-print">
        <div
          className="pb-2.5 mb-1 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--hw-line-strong)' }}
        >
          <div className="flex items-center gap-2 font-head font-extrabold text-sm" style={{ color: 'var(--hw-ink)' }}>
            <BookOpen className="w-4 h-4" />
            <span>فهرست درس‌ها ({toPersianDigits(lessonList.length)})</span>
          </div>
          <span className="text-[11px] font-bold" style={{ color: 'var(--hw-green-ink)' }}>
            {toPersianDigits(completedLessonNums.length)} خوانده‌شده
          </span>
        </div>

        <div className="max-h-[68vh] overflow-y-auto space-y-1.5 pl-1">
          {lessonList.map((item) => {
            const active = !searchAllLessons && selectedLesson === item.num;
            const done = completedLessonNums.includes(item.num);
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => {
                  setSelectedLesson(item.num);
                  setSearchAllLessons(false);
                  setShowLessonGlossary(false);
                }}
                className="w-full text-right p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2"
                style={{
                  backgroundColor: active
                    ? 'var(--hw-ink)'
                    : done
                    ? 'var(--hw-green-soft)'
                    : 'var(--hw-paper-warm)',
                  borderColor: active ? 'var(--hw-ink)' : 'var(--hw-line-strong)',
                  color: active ? 'var(--hw-paper)' : 'var(--hw-text)',
                }}
              >
                <div className="min-w-0">
                  <div className="font-head font-bold text-xs sm:text-[13px] truncate">
                    {done && <span className="ml-1">✓</span>}
                    {item.title}
                  </div>
                  <div
                    className="text-[10.5px] mt-0.5 truncate"
                    style={{
                      color: active ? 'rgba(255,253,246,0.75)' : 'var(--hw-muted)',
                    }}
                  >
                    {toPersianDigits(item.total)} بیت/عبارت
                    {item.hot > 0 ? ` · 🔥 ${toPersianDigits(item.hot)} نهایی‌خیز` : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Canvas: Interactive Verse-by-Verse Textbook */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-5">
        {/* Lesson Header Sheet */}
        <section className="hw-sheet p-5 relative overflow-hidden">
          <div
            className="hidden sm:block absolute top-0 bottom-0 right-5 w-[2px] opacity-60 pointer-events-none"
            style={{ backgroundColor: 'var(--hw-margin)' }}
          />
          <div className="sm:pr-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span
                    className="hw-badge px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--hw-yellow-soft)',
                      color: 'var(--hw-ink)',
                    }}
                  >
                    {LESSON_TITLES[selectedLesson]?.chapter || 'کتاب درسی فارسی ۳'}
                  </span>
                  <span
                    className="hw-badge px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--hw-blue-soft)',
                      color: 'var(--hw-ink)',
                    }}
                  >
                    معنی روان: استاد احسان محسنی
                  </span>
                </div>
                <h1
                  className="font-head font-extrabold text-xl sm:text-2xl"
                  style={{ color: 'var(--hw-ink)' }}
                >
                  {searchAllLessons
                    ? `جستجو در تمام ${toPersianDigits(verses.length)} بیت و عبارت کتاب درسی`
                    : LESSON_TITLES[selectedLesson]?.title ||
                      `درس ${toPersianDigits(selectedLesson)}`}
                </h1>
              </div>

              {!searchAllLessons && (
                <div className="flex flex-wrap items-center gap-2 no-print">
                  {currentLessonMeta && onOpenLessonQuestions && (
                    <button
                      type="button"
                      onClick={() => onOpenLessonQuestions(selectedLesson)}
                      className="hw-btn px-3.5 py-2 text-xs flex items-center gap-1.5"
                    >
                      <span>حل سؤالات نهایی این درس ←</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleLessonCompleted(selectedLesson)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                    style={{
                      backgroundColor: isLessonDone
                        ? 'var(--hw-green-ink)'
                        : 'var(--hw-paper)',
                      borderColor: isLessonDone
                        ? 'var(--hw-green-ink)'
                        : 'var(--hw-ink)',
                      color: isLessonDone ? '#FFFFFF' : 'var(--hw-ink)',
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isLessonDone ? 'این درس خوانده شد' : 'علامت زدن: خواندم'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Maze Exam Analysis for this Lesson */}
            {!searchAllLessons && currentLessonMeta && (
              <div className="hw-dashed-box p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs leading-6">
                <p className="m-0" style={{ color: 'var(--hw-text)' }}>
                  <strong className="font-head ml-1" style={{ color: 'var(--hw-ink)' }}>
                    نقشهٔ امتحان نهایی این درس:
                  </strong>
                  {currentLessonMeta.advice}
                </p>
                {currentLessonMeta.weights.zabani !== null && (
                  <div className="flex items-center gap-1.5 shrink-0 font-head font-bold">
                    <span className="px-2 py-0.5 rounded border" style={{ backgroundColor: 'var(--hw-blue-soft)', borderColor: 'var(--hw-ink)', color: 'var(--hw-ink)' }}>
                      زبانی {toPersianDigits(currentLessonMeta.weights.zabani)}٪
                    </span>
                    <span className="px-2 py-0.5 rounded border" style={{ backgroundColor: 'var(--hw-purple-soft)', borderColor: 'var(--hw-ink)', color: 'var(--hw-ink)' }}>
                      ادبی {toPersianDigits(currentLessonMeta.weights.adabi ?? 0)}٪
                    </span>
                    <span className="px-2 py-0.5 rounded border" style={{ backgroundColor: 'var(--hw-green-soft)', borderColor: 'var(--hw-ink)', color: 'var(--hw-green-ink)' }}>
                      فکری {toPersianDigits(currentLessonMeta.weights.fekri ?? 0)}٪
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Controls Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--hw-muted)' }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی بیت، مصرع یا معنی..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl text-xs sm:text-sm border-2 focus:outline-none"
                  style={{
                    backgroundColor: 'var(--hw-paper-warm)',
                    borderColor: 'var(--hw-ink)',
                    color: 'var(--hw-text)',
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => setSearchAllLessons((v) => !v)}
                className="px-3 py-2 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                style={{
                  backgroundColor: searchAllLessons
                    ? 'var(--hw-ink)'
                    : 'var(--hw-paper)',
                  borderColor: 'var(--hw-ink)',
                  color: searchAllLessons ? 'var(--hw-paper)' : 'var(--hw-ink)',
                }}
              >
                {searchAllLessons ? 'در کل کتاب ✓' : 'جستجو در کل کتاب'}
              </button>

              <button
                type="button"
                onClick={() => setOnlyHot((v) => !v)}
                className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                style={{
                  backgroundColor: onlyHot
                    ? 'var(--hw-pink-soft)'
                    : 'var(--hw-paper)',
                  borderColor: onlyHot ? 'var(--hw-red)' : 'var(--hw-line-strong)',
                  color: onlyHot ? 'var(--hw-red)' : 'var(--hw-text)',
                }}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>فقط نهایی‌خیزها</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHideMeanings((v) => !v);
                  setRevealedMeanings([]);
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                style={{
                  backgroundColor: hideMeanings
                    ? 'var(--hw-yellow)'
                    : 'var(--hw-paper)',
                  borderColor: 'var(--hw-ink)',
                  color: hideMeanings ? '#1B243B' : 'var(--hw-ink)',
                }}
              >
                {hideMeanings ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                <span>{hideMeanings ? 'نمایش معنی‌ها' : 'معنی را بپوشان'}</span>
              </button>

              {!searchAllLessons && currentLessonGlossary.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowLessonGlossary((v) => !v)}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                  style={{
                    backgroundColor: showLessonGlossary
                      ? 'var(--hw-blue-soft)'
                      : 'var(--hw-paper)',
                    borderColor: 'var(--hw-ink)',
                    color: 'var(--hw-ink)',
                  }}
                >
                  <BookA className="w-3.5 h-3.5" />
                  <span>
                    واژگان درس ({toPersianDigits(currentLessonGlossary.length)})
                  </span>
                </button>
              )}
            </div>

            {/* Expandable Lesson Glossary Strip */}
            {showLessonGlossary && !searchAllLessons && (
              <div
                className="p-3.5 rounded-xl border-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"
                style={{
                  backgroundColor: 'var(--hw-blue-soft)',
                  borderColor: 'var(--hw-ink)',
                }}
              >
                {currentLessonGlossary.map((g) => (
                  <div
                    key={g.id}
                    className="p-2 rounded-lg"
                    style={{ backgroundColor: 'var(--hw-paper)' }}
                  >
                    <strong className="font-head ml-1" style={{ color: 'var(--hw-ink)' }}>
                      {g.word}:
                    </strong>
                    <span style={{ color: 'var(--hw-text)' }}>{g.meaning}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Verse-by-Verse Cards */}
        {displayedVerses.length === 0 ? (
          <div className="hw-sheet p-10 text-center space-y-2">
            <div className="font-head font-extrabold text-base" style={{ color: 'var(--hw-ink)' }}>
              بیت یا عبارتی با این فیلتر پیدا نشد.
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setOnlyHot(false);
              }}
              className="hw-btn px-4 py-1.5 text-xs"
            >
              نمایش همهٔ ابیات درس
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedVerses.map((v) => {
              const linkedQs = v.matchedQuestionIds
                .map((id) => questionMap.get(id))
                .filter((x): x is ExamQuestion => Boolean(x));
              const isMeaningHidden =
                hideMeanings && !revealedMeanings.includes(v.id);
              const isExamOpen = openExamVerseIds.includes(v.id);

              return (
                <article
                  key={v.id}
                  className="hw-card p-4 sm:p-5 space-y-3"
                  style={{
                    borderRightWidth: linkedQs.length >= 2 ? '5px' : '2px',
                    borderRightColor:
                      linkedQs.length >= 2 ? 'var(--hw-red)' : 'var(--hw-ink)',
                  }}
                >
                  {/* Top Row: Number + Lesson + Heatmap Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-head font-extrabold px-2 py-0.5 rounded-md"
                        style={{
                          backgroundColor: 'var(--hw-ink-soft)',
                          color: 'var(--hw-ink)',
                        }}
                      >
                        #{toPersianDigits(v.num)}
                      </span>
                      <span
                        className="font-head font-bold"
                        style={{ color: 'var(--hw-muted)' }}
                      >
                        {v.lessonLabel}
                      </span>
                    </div>

                    {linkedQs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleExamDrawer(v.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-head font-extrabold border cursor-pointer transition-colors"
                        style={{
                          backgroundColor:
                            linkedQs.length >= 2
                              ? 'var(--hw-pink-soft)'
                              : 'var(--hw-yellow-soft)',
                          borderColor:
                            linkedQs.length >= 2
                              ? 'var(--hw-red)'
                              : 'var(--hw-ink)',
                          color:
                            linkedQs.length >= 2
                              ? 'var(--hw-red)'
                              : 'var(--hw-ink)',
                        }}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>
                          {toPersianDigits(linkedQs.length)} سؤال امتحان نهایی
                        </span>
                        {isExamOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Verse / Passage Body */}
                  {v.isPoetry && v.lines.length >= 2 && v.lines.length % 2 === 0 ? (
                    <div
                      className="py-3 px-4 rounded-xl space-y-2.5 font-head font-bold text-base sm:text-[17px] leading-9"
                      style={{
                        backgroundColor: 'var(--hw-paper-warm)',
                        color: 'var(--hw-ink-dark)',
                      }}
                    >
                      {Array.from({ length: v.lines.length / 2 }).map((_, cIdx) => (
                        <div
                          key={cIdx}
                          className="grid grid-cols-1 md:grid-cols-2 gap-1.5 md:gap-8 text-center"
                        >
                          <div>{v.lines[cIdx * 2]}</div>
                          <div>{v.lines[cIdx * 2 + 1]}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="py-3 px-4 rounded-xl font-head font-bold text-[15px] sm:text-base leading-9 text-right"
                      style={{
                        backgroundColor: 'var(--hw-paper-warm)',
                        color: 'var(--hw-ink-dark)',
                      }}
                    >
                      {v.text}
                    </div>
                  )}

                  {/* Plain Meaning (Ustad Mohseni) — Clean InDesign Block Layout */}
                  <div
                    onClick={() => hideMeanings && toggleMeaningReveal(v.id)}
                    className={`rounded-xl p-3.5 text-sm leading-8 border text-right ${
                      hideMeanings ? 'cursor-pointer select-none' : ''
                    }`}
                    style={{
                      backgroundColor: isMeaningHidden
                        ? 'var(--hw-yellow-soft)'
                        : 'var(--hw-paper)',
                      borderColor: 'var(--hw-line-strong)',
                    }}
                  >
                    {isMeaningHidden ? (
                      <div
                        className="text-center font-head font-bold text-xs py-1"
                        style={{ color: 'var(--hw-ink)' }}
                      >
                        برای مشاهدهٔ معنی روان کلیک کنید 👁️
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div>
                          <span
                            className="inline-block font-head font-extrabold text-[11px] px-2.5 py-0.5 rounded-md"
                            style={{
                              backgroundColor: 'var(--hw-green-soft)',
                              color: 'var(--hw-green-ink)',
                            }}
                          >
                            معنی روان
                          </span>
                        </div>
                        <p
                          className="m-0 text-sm sm:text-[15px] leading-8"
                          style={{ color: 'var(--hw-text)' }}
                        >
                          {v.meaning}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Linked Final Exam Questions Drawer */}
                  {isExamOpen && linkedQs.length > 0 && (
                    <div
                      className="pt-3 border-t-2 border-dashed space-y-2.5"
                      style={{ borderColor: 'var(--hw-margin)' }}
                    >
                      <div
                        className="text-xs font-head font-extrabold"
                        style={{ color: 'var(--hw-red)' }}
                      >
                        سؤالات واقعی امتحان نهایی از همین بیت / عبارت:
                      </div>
                      {linkedQs.map((lq) => (
                        <div
                          key={lq.id}
                          className="p-3 rounded-xl border space-y-1.5 text-xs sm:text-sm"
                          style={{
                            backgroundColor: 'var(--hw-paper-warm)',
                            borderColor: 'var(--hw-line-strong)',
                          }}
                        >
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-head font-bold">
                            <span
                              className="px-2 py-0.5 rounded"
                              style={{
                                backgroundColor: 'var(--hw-ink)',
                                color: 'var(--hw-paper)',
                              }}
                            >
                              {lq.realm} · {lq.subtopic}
                            </span>
                            {lq.examDate && (
                              <span
                                className="px-2 py-0.5 rounded"
                                style={{
                                  backgroundColor: 'var(--hw-pink-soft)',
                                  color: 'var(--hw-red)',
                                }}
                              >
                                {lq.examDate}
                              </span>
                            )}
                            <span
                              className="px-2 py-0.5 rounded"
                              style={{
                                backgroundColor: 'var(--hw-yellow-soft)',
                                color: 'var(--hw-text)',
                              }}
                            >
                              بارم {toPersianDigits(lq.baram)}
                            </span>
                          </div>
                          <div className="leading-7 font-medium" style={{ color: 'var(--hw-text)' }}>
                            {renderUnderlined(lq.question)}
                          </div>
                          <div
                            className="pt-1.5 border-t leading-7"
                            style={{
                              borderColor: 'var(--hw-line)',
                              color: 'var(--hw-green-ink)',
                            }}
                          >
                            <strong className="font-head ml-1">پاسخ:</strong>
                            {lq.answer}
                          </div>
                          {lq.tip && (
                            <div
                              className="flex items-start gap-1.5 pt-1 text-xs"
                              style={{ color: 'var(--hw-orange-ink)' }}
                            >
                              <Lightbulb className="w-3.5 h-3.5 mt-1 shrink-0" />
                              <span>{lq.tip}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
