import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lightbulb,
  PenLine,
  RotateCcw,
  Search,
  Square,
} from 'lucide-react';
import type { ExamQuestion, LessonMeta } from '../types';
import {
  normalizePersianSearch,
  parseBaram,
  toPersianDigits,
} from '../utils/format';

interface QuestionBankViewProps {
  questions: ExamQuestion[];
  lessons: LessonMeta[];
  solvedIds: string[];
  bookmarkedIds: string[];
  initialLesson?: string;
  onToggleSolved: (id: string) => void;
  onToggleBookmark: (id: string) => void;
}

/** Render question text turning [[underlined]] spans into crisp highlighted underlines */
function renderQuestionWithUnderlines(text: string): React.ReactNode {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('[[') && part.endsWith(']]')) {
      const inner = part.slice(2, -2);
      return (
        <span
          key={idx}
          className="px-1 mx-0.5 rounded-xs font-extrabold"
          style={{
            backgroundColor: 'var(--hw-hl)',
            borderBottom: '2.5px solid var(--hw-red)',
            color: 'var(--hw-text)',
          }}
        >
          {inner}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function getRealmStyle(realm: string): { bg: string; color: string } {
  if (realm.includes('زبانی')) {
    return { bg: 'var(--hw-blue-soft)', color: 'var(--hw-ink)' };
  }
  if (realm.includes('ادبی')) {
    return { bg: 'var(--hw-purple-soft)', color: 'var(--hw-ink)' };
  }
  return { bg: 'var(--hw-green-soft)', color: 'var(--hw-green-ink)' };
}

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  questions,
  lessons,
  solvedIds,
  bookmarkedIds,
  initialLesson = 'all',
  onToggleSolved,
  onToggleBookmark,
}) => {
  const [query, setQuery] = useState('');
  const [selectedLesson, setSelectedLesson] = useState<string>(initialLesson);
  const [prevInitLesson, setPrevInitLesson] = useState<string>(initialLesson);
  if (initialLesson !== prevInitLesson) {
    setPrevInitLesson(initialLesson);
    setSelectedLesson(initialLesson);
  }
  const [selectedRealm, setSelectedRealm] = useState<string>('all');
  const [selectedSubtopic, setSelectedSubtopic] = useState<string>('all');
  const [specialFilter, setSpecialFilter] = useState<
    'all' | 'has_tip' | 'underlined' | 'bookmarked' | 'unsolved'
  >('all');
  const [revealAll, setRevealAll] = useState(false);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [writingOpenIds, setWritingOpenIds] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [checkedRubrics, setCheckedRubrics] = useState<Record<string, number[]>>({});
  const [visibleCount, setVisibleCount] = useState(25);

  // Per-lesson question counts
  const lessonCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const q of questions) {
      counts.set(q.lessonNum, (counts.get(q.lessonNum) || 0) + 1);
    }
    return counts;
  }, [questions]);

  const realmStats = useMemo(() => {
    let zabani = 0;
    let adabi = 0;
    let fekri = 0;
    for (const q of questions) {
      if (q.realm.includes('زبانی')) zabani++;
      else if (q.realm.includes('ادبی')) adabi++;
      else fekri++;
    }
    const pct = questions.length
      ? Math.round((solvedIds.length / questions.length) * 100)
      : 0;
    return { zabani, adabi, fekri, pct };
  }, [questions, solvedIds]);

  const filtered = useMemo(() => {
    const nq = normalizePersianSearch(query);
    return questions.filter((q) => {
      if (selectedLesson !== 'all' && q.lessonNum !== Number(selectedLesson)) {
        return false;
      }
      if (selectedRealm !== 'all' && !q.realm.includes(selectedRealm)) {
        return false;
      }
      if (selectedSubtopic !== 'all' && q.subtopic !== selectedSubtopic) {
        return false;
      }
      if (specialFilter === 'has_tip' && !q.tip) return false;
      if (specialFilter === 'underlined' && q.underlinedWords.length === 0) return false;
      if (specialFilter === 'bookmarked' && !bookmarkedIds.includes(q.id)) return false;
      if (specialFilter === 'unsolved' && solvedIds.includes(q.id)) return false;

      if (nq) {
        const haystack = normalizePersianSearch(
          `${q.question} ${q.answer} ${q.tip} ${q.examDate} ${q.lessonTitle}`
        );
        return haystack.includes(nq);
      }
      return true;
    });
  }, [
    questions,
    query,
    selectedLesson,
    selectedRealm,
    selectedSubtopic,
    specialFilter,
    bookmarkedIds,
    solvedIds,
  ]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleWriting = (id: string) => {
    setWritingOpenIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleRubricCheck = (qId: string, idx: number) => {
    setCheckedRubrics((prev) => {
      const cur = prev[qId] || [];
      const next = cur.includes(idx)
        ? cur.filter((x) => x !== idx)
        : [...cur, idx];
      return { ...prev, [qId]: next };
    });
  };

  const resetFilters = () => {
    setQuery('');
    setSelectedLesson('all');
    setSelectedRealm('all');
    setSelectedSubtopic('all');
    setSpecialFilter('all');
    setVisibleCount(25);
  };

  const shownQuestions = filtered.slice(0, visibleCount);
  const selectedLessonObj =
    selectedLesson !== 'all'
      ? lessons.find((l) => l.lessonNum === Number(selectedLesson))
      : null;

  return (
    <div className="space-y-6">
      {/* Notebook Hero Sheet */}
      <section className="hw-sheet p-5 sm:p-7 relative overflow-hidden">
        <div
          className="hidden sm:block absolute top-0 bottom-0 right-5 w-[2px] opacity-60 pointer-events-none"
          style={{ backgroundColor: 'var(--hw-margin)' }}
        />

        <div className="sm:pr-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className="hw-badge px-3 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--hw-blue-soft)',
                  color: 'var(--hw-ink)',
                }}
              >
                قلمرو زبانی: {toPersianDigits(realmStats.zabani)}
              </span>
              <span
                className="hw-badge px-3 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--hw-purple-soft)',
                  color: 'var(--hw-ink)',
                }}
              >
                قلمرو ادبی: {toPersianDigits(realmStats.adabi)}
              </span>
              <span
                className="hw-badge px-3 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--hw-green-soft)',
                  color: 'var(--hw-green-ink)',
                }}
              >
                قلمرو فکری: {toPersianDigits(realmStats.fekri)}
              </span>
            </div>
            <h1
              className="font-head font-extrabold text-2xl sm:text-3xl mb-1.5"
              style={{ color: 'var(--hw-ink)' }}
            >
              بانک سؤالات امتحان نهایی فارسی ۳
            </h1>
            <p
              className="text-sm leading-7 max-w-2xl"
              style={{ color: 'var(--hw-muted)' }}
            >
              مجموعهٔ کامل{' '}
              <strong>{toPersianDigits(questions.length)} سؤال واقعی</strong>{' '}
              امتحانات نهایی ۱۳۹۸ تا ۱۴۰۴ (خرداد، شهریور و دی) به همراه{' '}
              <span
                className="px-1 rounded-xs font-bold"
                style={{
                  backgroundColor: 'var(--hw-hl)',
                  borderBottom: '2px solid var(--hw-red)',
                  color: 'var(--hw-text)',
                }}
              >
                مشخص‌سازی دقیق واژه‌های زیرخط‌دار
              </span>
              ، <strong>چک‌لیست ریزبارم مصحح</strong> و نکات آموزشی ماز.
            </p>
          </div>

          {/* Solved Progress Box */}
          <div className="hw-dashed-box p-4 min-w-[240px] shrink-0">
            <div className="flex items-center justify-between text-xs font-head font-bold mb-1.5">
              <span style={{ color: 'var(--hw-ink)' }}>سؤالات حل‌شده</span>
              <span style={{ color: 'var(--hw-red)' }}>
                {toPersianDigits(solvedIds.length)} از{' '}
                {toPersianDigits(questions.length)} ({toPersianDigits(realmStats.pct)}٪)
              </span>
            </div>
            <div
              className="h-3 rounded-full overflow-hidden border"
              style={{
                backgroundColor: 'var(--hw-paper)',
                borderColor: 'var(--hw-ink)',
              }}
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${realmStats.pct}%`,
                  backgroundColor: 'var(--hw-ink)',
                }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] font-bold">
              <span style={{ color: 'var(--hw-orange-ink)' }}>
                ★ {toPersianDigits(bookmarkedIds.length)} نشان‌دار
              </span>
              <span style={{ color: 'var(--hw-green-ink)' }}>
                ✓ {toPersianDigits(questions.length - solvedIds.length)} باقی‌مانده
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="hw-sheet p-4 sm:p-5 space-y-4 no-print">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Search */}
          <div className="lg:col-span-5 relative">
            <Search
              className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--hw-muted)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(25);
              }}
              placeholder="جستجو در متن سؤال، بیت، پاسخ یا سال امتحان (مثلاً: خرداد ۱۴۰۴، سجع، مفعول)..."
              className="w-full pr-10 pl-3 py-2.5 rounded-xl text-sm border-2 focus:outline-none"
              style={{
                backgroundColor: 'var(--hw-paper-warm)',
                borderColor: 'var(--hw-ink)',
                color: 'var(--hw-text)',
              }}
            />
          </div>

          {/* Lesson Dropdown */}
          <div className="lg:col-span-4">
            <select
              aria-label="فیلتر درس"
              value={selectedLesson}
              onChange={(e) => {
                setSelectedLesson(e.target.value);
                setVisibleCount(25);
              }}
              className="w-full py-2.5 px-3 rounded-xl text-sm font-bold border-2 cursor-pointer focus:outline-none"
              style={{
                backgroundColor: 'var(--hw-paper-warm)',
                borderColor: 'var(--hw-ink)',
                color: 'var(--hw-text)',
              }}
            >
              <option value="all">
                همهٔ ۱۶ درس امتحانی ({toPersianDigits(questions.length)} سؤال)
              </option>
              {lessons.map((l) => (
                <option key={l.lessonNum} value={l.lessonNum}>
                  درس {toPersianDigits(l.lessonNum)}: {l.title} (
                  {toPersianDigits(lessonCounts.get(l.lessonNum) || 0)} سؤال)
                </option>
              ))}
            </select>
          </div>

          {/* Realm Filter */}
          <div className="lg:col-span-3 flex items-center gap-1 p-1 rounded-xl border-2" style={{ borderColor: 'var(--hw-line-strong)', backgroundColor: 'var(--hw-paper-warm)' }}>
            {[
              { id: 'all', label: 'همه' },
              { id: 'زبانی', label: 'زبانی' },
              { id: 'ادبی', label: 'ادبی' },
              { id: 'فکری', label: 'فکری' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedRealm(r.id);
                  setSelectedSubtopic('all');
                  setVisibleCount(25);
                }}
                className="flex-1 py-1.5 rounded-lg text-xs font-head font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    selectedRealm === r.id ? 'var(--hw-ink)' : 'transparent',
                  color:
                    selectedRealm === r.id
                      ? 'var(--hw-paper)'
                      : 'var(--hw-muted)',
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Subtopic & Special Filter Row */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--hw-line-strong)' }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(selectedRealm === 'all' || selectedRealm === 'زبانی') && (
              <>
                {['لغت', 'املا', 'دستور'].map((sub) => {
                  const active = selectedSubtopic === sub;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => {
                        setSelectedSubtopic(active ? 'all' : sub);
                        setVisibleCount(25);
                      }}
                      className="px-2.5 py-1 rounded-full text-xs font-head font-bold border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active
                          ? 'var(--hw-hl)'
                          : 'var(--hw-blue-soft)',
                        borderColor: 'var(--hw-ink)',
                        color: 'var(--hw-text)',
                      }}
                    >
                      {sub}
                    </button>
                  );
                })}
                <span className="mx-1 opacity-30">|</span>
              </>
            )}

            {(
              [
                { id: 'all', label: 'همهٔ سؤالات' },
                { id: 'has_tip', label: '💡 دارای نکتهٔ ماز' },
                { id: 'underlined', label: '✍️ زیرخط‌دار' },
                {
                  id: 'bookmarked',
                  label: `★ نشان‌دار (${toPersianDigits(bookmarkedIds.length)})`,
                },
                { id: 'unsolved', label: 'حل‌نشده' },
              ] as const
            ).map((f) => {
              const active = specialFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSpecialFilter(f.id);
                    setVisibleCount(25);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-head font-bold border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'var(--hw-ink)'
                      : 'var(--hw-paper)',
                    borderColor: active
                      ? 'var(--hw-ink)'
                      : 'var(--hw-line-strong)',
                    color: active ? 'var(--hw-paper)' : 'var(--hw-text)',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setRevealAll((v) => !v);
              setRevealedIds([]);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-head font-bold border-2 cursor-pointer"
            style={{
              backgroundColor: revealAll ? 'var(--hw-yellow)' : 'var(--hw-paper)',
              borderColor: 'var(--hw-ink)',
              color: revealAll ? '#1B243B' : 'var(--hw-ink)',
            }}
          >
            {revealAll ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>
              {revealAll ? 'مخفی کردن همهٔ پاسخ‌ها' : 'نمایش همهٔ پاسخ‌ها (مرور / چاپ)'}
            </span>
          </button>
        </div>
      </section>

      {/* Selected Lesson Advice Banner */}
      {selectedLessonObj && (
        <section className="hw-dashed-box p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="font-head font-extrabold text-sm mb-1" style={{ color: 'var(--hw-ink)' }}>
              تحلیل نهایی درس {toPersianDigits(selectedLessonObj.lessonNum)}: {selectedLessonObj.title} ({selectedLessonObj.author})
            </div>
            <p className="text-xs sm:text-sm leading-7 m-0" style={{ color: 'var(--hw-text)' }}>
              {selectedLessonObj.advice}
            </p>
          </div>
          {selectedLessonObj.weights.zabani !== null && (
            <div className="flex items-center gap-2 shrink-0 text-xs font-head font-bold">
              <span className="px-2.5 py-1 rounded-lg border" style={{ backgroundColor: 'var(--hw-blue-soft)', borderColor: 'var(--hw-ink)', color: 'var(--hw-ink)' }}>
                زبانی {toPersianDigits(selectedLessonObj.weights.zabani)}٪
              </span>
              <span className="px-2.5 py-1 rounded-lg border" style={{ backgroundColor: 'var(--hw-purple-soft)', borderColor: 'var(--hw-ink)', color: 'var(--hw-ink)' }}>
                ادبی {toPersianDigits(selectedLessonObj.weights.adabi ?? 0)}٪
              </span>
              <span className="px-2.5 py-1 rounded-lg border" style={{ backgroundColor: 'var(--hw-green-soft)', borderColor: 'var(--hw-ink)', color: 'var(--hw-green-ink)' }}>
                فکری {toPersianDigits(selectedLessonObj.weights.fekri ?? 0)}٪
              </span>
            </div>
          )}
        </section>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between px-1 text-xs sm:text-sm">
        <div className="font-head font-bold" style={{ color: 'var(--hw-ink)' }}>
          نمایش {toPersianDigits(shownQuestions.length)} از{' '}
          {toPersianDigits(filtered.length)} سؤال نهایی
        </div>
        {(query ||
          selectedLesson !== 'all' ||
          selectedRealm !== 'all' ||
          selectedSubtopic !== 'all' ||
          specialFilter !== 'all') && (
          <button
            type="button"
            onClick={resetFilters}
            className="flex items-center gap-1 text-xs font-bold cursor-pointer hover:underline no-print"
            style={{ color: 'var(--hw-red)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            پاک کردن فیلترها
          </button>
        )}
      </div>

      {/* Question Cards List */}
      {filtered.length === 0 ? (
        <div className="hw-sheet p-10 text-center space-y-3">
          <div className="font-head font-extrabold text-lg" style={{ color: 'var(--hw-ink)' }}>
            سؤالی با این فیلتر پیدا نشد!
          </div>
          <button type="button" onClick={resetFilters} className="hw-btn px-4 py-2 text-sm">
            بازنشانی فیلترها
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {shownQuestions.map((q) => {
            const isSolved = solvedIds.includes(q.id);
            const isBookmarked = bookmarkedIds.includes(q.id);
            const isRevealed = revealAll || revealedIds.includes(q.id);
            const isWriting = writingOpenIds.includes(q.id);
            const realmStyle = getRealmStyle(q.realm);
            const checkedList = checkedRubrics[q.id] || [];
            const selfScore = q.rubrics.reduce(
              (sum, r, i) => (checkedList.includes(i) ? sum + r.score : sum),
              0
            );
            const maxBaram = parseBaram(q.baram);

            return (
              <article
                key={q.id}
                className="hw-card p-4 sm:p-5 space-y-3.5"
                style={{
                  borderRightWidth: '5px',
                  borderRightColor: isSolved
                    ? 'var(--hw-green-ink)'
                    : 'var(--hw-ink)',
                }}
              >
                {/* Meta Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span
                      className="font-head font-extrabold px-2.5 py-0.5 rounded-lg"
                      style={{
                        backgroundColor: 'var(--hw-ink)',
                        color: 'var(--hw-paper)',
                      }}
                    >
                      درس {toPersianDigits(q.lessonNum)} · سؤال {toPersianDigits(q.qNum)}
                    </span>
                    <span
                      className="font-head font-bold px-2.5 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: realmStyle.bg,
                        color: realmStyle.color,
                        borderColor: 'var(--hw-line-strong)',
                      }}
                    >
                      {q.realm}
                    </span>
                    <span
                      className="font-head font-bold px-2 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: 'var(--hw-paper-warm)',
                        color: 'var(--hw-muted)',
                        borderColor: 'var(--hw-line-strong)',
                      }}
                    >
                      {q.subtopic}
                    </span>
                    {q.examDate && (
                      <span
                        className="font-head font-bold px-2.5 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--hw-pink-soft)',
                          color: 'var(--hw-red)',
                          borderColor: 'var(--hw-margin)',
                        }}
                      >
                        {q.examDate}
                      </span>
                    )}
                    <span
                      className="font-head font-extrabold px-2.5 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: 'var(--hw-yellow-soft)',
                        color: 'var(--hw-text)',
                        borderColor: 'var(--hw-ink)',
                      }}
                    >
                      بارم: {toPersianDigits(q.baram)}
                    </span>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-1.5 no-print">
                    <button
                      type="button"
                      onClick={() => toggleWriting(q.id)}
                      title="باز کردن کادر تمرین نوشتاری"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-head font-bold border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: isWriting
                          ? 'var(--hw-blue-soft)'
                          : 'transparent',
                        borderColor: isWriting
                          ? 'var(--hw-ink)'
                          : 'var(--hw-line-strong)',
                        color: 'var(--hw-ink)',
                      }}
                    >
                      <PenLine className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">پاسخ بنویسم</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(q.id)}
                      title="نشان‌دار کردن"
                      className="p-1.5 rounded-lg border cursor-pointer"
                      style={{
                        backgroundColor: isBookmarked
                          ? 'var(--hw-yellow)'
                          : 'transparent',
                        borderColor: isBookmarked
                          ? 'var(--hw-ink)'
                          : 'var(--hw-line-strong)',
                        color: isBookmarked ? '#1B243B' : 'var(--hw-muted)',
                      }}
                    >
                      <Bookmark
                        className="w-3.5 h-3.5"
                        fill={isBookmarked ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSolved(q.id)}
                      title={isSolved ? 'حل‌شده' : 'علامت زدن به عنوان حل‌شده'}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-head font-bold border cursor-pointer"
                      style={{
                        backgroundColor: isSolved
                          ? 'var(--hw-green-ink)'
                          : 'transparent',
                        borderColor: isSolved
                          ? 'var(--hw-green-ink)'
                          : 'var(--hw-line-strong)',
                        color: isSolved ? '#FFFFFF' : 'var(--hw-muted)',
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isSolved ? 'بلدم' : 'حل کردم'}</span>
                    </button>
                  </div>
                </div>

                {/* Question Body */}
                <div
                  className="text-[15px] sm:text-base leading-8 font-medium pt-1"
                  style={{ color: 'var(--hw-text)' }}
                >
                  {renderQuestionWithUnderlines(q.question)}
                </div>

                {/* Optional Written Practice Box */}
                {isWriting && (
                  <div className="no-print">
                    <textarea
                      rows={2}
                      value={drafts[q.id] || ''}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="پاسخ تشریحی خود را اینجا بنویسید، سپس پاسخ‌نامه و ریزبارم را باز کنید و خودتان را تصحیح کنید..."
                      className="w-full p-3 rounded-xl text-sm border-2 focus:outline-none leading-7"
                      style={{
                        backgroundColor: 'var(--hw-paper-warm)',
                        borderColor: 'var(--hw-line-strong)',
                        color: 'var(--hw-text)',
                      }}
                    />
                  </div>
                )}

                {/* Reveal Toggle Button */}
                {!revealAll && (
                  <div className="pt-1 no-print">
                    <button
                      type="button"
                      onClick={() => toggleReveal(q.id)}
                      className="hw-btn px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                    >
                      {isRevealed ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          <span>بستن پاسخ‌نامه و ریزبارم</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          <span>مشاهدهٔ پاسخ‌نامه تشریحی و چک‌لیست ریزبارم</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Answer & Interactive Rubric Checklist */}
                {isRevealed && (
                  <div
                    className="pt-3 mt-1 border-t-2 border-dashed space-y-3"
                    style={{ borderColor: 'var(--hw-line-strong)' }}
                  >
                    {/* Interactive Rubric Checklist */}
                    {q.rubrics.length > 0 ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-head font-extrabold">
                          <span style={{ color: 'var(--hw-green-ink)' }}>
                            چک‌لیست ریزبارم مصحح (تیک بزنید تا نمره‌تان حساب شود):
                          </span>
                          <span
                            className="px-2.5 py-0.5 rounded-full border"
                            style={{
                              backgroundColor:
                                selfScore >= maxBaram
                                  ? 'var(--hw-green-soft)'
                                  : 'var(--hw-yellow-soft)',
                              borderColor: 'var(--hw-ink)',
                              color: 'var(--hw-ink)',
                            }}
                          >
                            نمرهٔ خودارزیابی: {toPersianDigits(Number(selfScore.toFixed(2)))} از{' '}
                            {toPersianDigits(q.baram)}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {q.rubrics.map((r, rIdx) => {
                            const checked = checkedList.includes(rIdx);
                            return (
                              <button
                                key={rIdx}
                                type="button"
                                onClick={() => toggleRubricCheck(q.id, rIdx)}
                                className="w-full text-right flex items-start justify-between gap-3 p-2.5 rounded-xl border transition-colors cursor-pointer"
                                style={{
                                  backgroundColor: checked
                                    ? 'var(--hw-green-soft)'
                                    : 'var(--hw-paper-warm)',
                                  borderColor: checked
                                    ? 'var(--hw-green-ink)'
                                    : 'var(--hw-line-strong)',
                                }}
                              >
                                <div className="flex items-start gap-2 text-sm leading-7">
                                  {checked ? (
                                    <CheckSquare
                                      className="w-4 h-4 mt-1.5 shrink-0"
                                      style={{ color: 'var(--hw-green-ink)' }}
                                    />
                                  ) : (
                                    <Square
                                      className="w-4 h-4 mt-1.5 shrink-0"
                                      style={{ color: 'var(--hw-muted)' }}
                                    />
                                  )}
                                  <span style={{ color: 'var(--hw-text)' }}>
                                    {r.text}
                                  </span>
                                </div>
                                <span
                                  className="shrink-0 text-xs font-head font-extrabold px-2 py-0.5 rounded-full"
                                  style={{
                                    backgroundColor: 'var(--hw-yellow-soft)',
                                    color: 'var(--hw-text)',
                                  }}
                                >
                                  +{toPersianDigits(r.score)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div
                        className="p-3 rounded-xl text-sm leading-7 border"
                        style={{
                          backgroundColor: 'var(--hw-green-soft)',
                          borderColor: 'var(--hw-green-ink)',
                          color: 'var(--hw-text)',
                        }}
                      >
                        <strong className="font-head ml-1" style={{ color: 'var(--hw-green-ink)' }}>
                          پاسخ تشریحی:
                        </strong>
                        {q.answer}
                      </div>
                    )}

                    {/* Full Answer Text if longer than rubrics (e.g. extra explanation in answer) */}
                    {q.rubrics.length > 0 &&
                      q.answer.length >
                        q.rubrics.reduce((s, r) => s + r.text.length, 0) + 35 && (
                        <div
                          className="p-3 rounded-xl text-xs sm:text-sm leading-7 border"
                          style={{
                            backgroundColor: 'var(--hw-blue-soft)',
                            borderColor: 'var(--hw-line-strong)',
                            color: 'var(--hw-text)',
                          }}
                        >
                          <strong className="font-head ml-1" style={{ color: 'var(--hw-ink)' }}>
                            توضیح تکمیلی پاسخ‌نامه:
                          </strong>
                          {q.answer}
                        </div>
                      )}

                    {/* Maze Educational Tip */}
                    {q.tip && (
                      <div className="hw-dashed-box p-3.5 flex items-start gap-2.5 text-xs sm:text-sm leading-7">
                        <Lightbulb
                          className="w-4 h-4 mt-1.5 shrink-0"
                          style={{ color: 'var(--hw-orange-ink)' }}
                        />
                        <div>
                          <span
                            className="font-head font-extrabold ml-1.5"
                            style={{ color: 'var(--hw-orange-ink)' }}
                          >
                            نکتهٔ آموزشی:
                          </span>
                          <span style={{ color: 'var(--hw-text)' }}>{q.tip}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Load More */}
      {visibleCount < filtered.length && (
        <div className="text-center pt-2 no-print">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 25)}
            className="hw-btn hw-btn-primary px-6 py-2.5 text-sm"
          >
            نمایش سؤالات بیشتر ({toPersianDigits(filtered.length - visibleCount)} سؤال باقی‌مانده)
          </button>
        </div>
      )}
    </div>
  );
};
