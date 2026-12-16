import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import type { GlossaryEntry } from '../types';
import { normalizePersianSearch, toPersianDigits } from '../utils/format';

interface GlossaryViewProps {
  entries: GlossaryEntry[];
  masteredIds: string[];
  bookmarkedIds: string[];
  onToggleMastered: (id: string) => void;
  onToggleBookmark: (id: string) => void;
}

type SearchMode = 'all' | 'word' | 'synonym';
type FilterMode = 'all' | 'textbook' | 'exam_only' | 'has_exam' | 'bookmarked' | 'unmastered';
type ViewLayout = 'cards' | 'table';

const QUICK_SYNONYMS = ['بخشش', 'برگزیده', 'شادی', 'خداوند', 'پادشاه', 'جنگ', 'روش', 'فراوان'];

function highlightMatch(text: string, query: string): React.ReactNode {
  const nq = normalizePersianSearch(query);
  if (!nq || nq.length < 2) return text;

  // Build index map from diacritic-stripped string back to original text indices
  const normChars: string[] = [];
  const origIndices: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/[\u064b-\u065f\u0670]/.test(ch)) continue;
    normChars.push(ch.replace('ي', 'ی').replace('ك', 'ک').toLowerCase());
    origIndices.push(i);
  }
  const normStr = normChars.join('');
  const matchIdx = normStr.indexOf(nq);
  if (matchIdx === -1) return text;

  const startOrig = origIndices[matchIdx];
  const endNormIdx = matchIdx + nq.length;
  const endOrig =
    endNormIdx < origIndices.length ? origIndices[endNormIdx] : text.length;

  return (
    <>
      {text.slice(0, startOrig)}
      <mark className="hw-mark font-bold">{text.slice(startOrig, endOrig)}</mark>
      {text.slice(endOrig)}
    </>
  );
}

export const GlossaryView: React.FC<GlossaryViewProps> = ({
  entries,
  masteredIds,
  bookmarkedIds,
  onToggleMastered,
  onToggleBookmark,
}) => {
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState<SearchMode>('all');
  const [selectedLesson, setSelectedLesson] = useState<string>('all');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [layout, setLayout] = useState<ViewLayout>('cards');
  const [visibleCount, setVisibleCount] = useState(48);

  // Build lesson dropdown options with exact counts
  const lessonOptions = useMemo(() => {
    const map = new Map<number, { num: number; title: string; count: number }>();
    for (const e of entries) {
      const existing = map.get(e.lessonNum);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(e.lessonNum, {
          num: e.lessonNum,
          title: e.lessonTitle,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.num - b.num);
  }, [entries]);

  const stats = useMemo(() => {
    const textbook = entries.filter((e) => e.source === 'textbook').length;
    const examExtra = entries.filter((e) => e.source === 'exam').length;
    const withHistory = entries.filter((e) => e.examAppearances.length > 0).length;
    const mastered = masteredIds.length;
    const pct = entries.length > 0 ? Math.round((mastered / entries.length) * 100) : 0;
    return { textbook, examExtra, withHistory, mastered, pct };
  }, [entries, masteredIds]);

  const filtered = useMemo(() => {
    const nq = normalizePersianSearch(query);
    return entries.filter((e) => {
      if (selectedLesson !== 'all' && e.lessonNum !== Number(selectedLesson)) {
        return false;
      }
      if (filterMode === 'textbook' && e.source !== 'textbook') return false;
      if (filterMode === 'exam_only' && e.source !== 'exam') return false;
      if (filterMode === 'has_exam' && e.examAppearances.length === 0) return false;
      if (filterMode === 'bookmarked' && !bookmarkedIds.includes(e.id)) return false;
      if (filterMode === 'unmastered' && masteredIds.includes(e.id)) return false;

      if (nq) {
        const wNorm = normalizePersianSearch(e.wordPlain || e.word);
        const mNorm = normalizePersianSearch(e.meaning);
        if (searchMode === 'word') return wNorm.includes(nq);
        if (searchMode === 'synonym') return mNorm.includes(nq);
        return wNorm.includes(nq) || mNorm.includes(nq);
      }
      return true;
    });
  }, [entries, query, searchMode, selectedLesson, filterMode, bookmarkedIds, masteredIds]);

  const toggleRevealCard = (id: string) => {
    setRevealedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setQuery('');
    setSearchMode('all');
    setSelectedLesson('all');
    setFilterMode('all');
    setVisibleCount(48);
  };

  const shownEntries = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-6">
      {/* Notebook Hero Sheet */}
      <section className="hw-sheet p-5 sm:p-7 relative overflow-hidden">
        {/* Decorative red notebook margin accent on right */}
        <div
          className="hidden sm:block absolute top-0 bottom-0 right-5 w-[2px] opacity-60 pointer-events-none"
          style={{ backgroundColor: 'var(--hw-margin)' }}
        />

        <div className="sm:pr-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className="hw-badge px-3 py-0.5 text-xs font-bold"
                style={{ backgroundColor: 'var(--hw-yellow-soft)', color: 'var(--hw-ink)' }}
              >
                بخش اختصاصی واژگان و مترادف‌ها
              </span>
              <span
                className="hw-badge px-3 py-0.5 text-xs font-bold"
                style={{ backgroundColor: 'var(--hw-pink-soft)', color: 'var(--hw-red)' }}
              >
                پوشش کامل ۱۸ درس + ستایش و نیایش
              </span>
            </div>
            <h1
              className="font-head font-extrabold text-2xl sm:text-3xl mb-1.5"
              style={{ color: 'var(--hw-ink)' }}
            >
              واژه‌نامهٔ جامع امتحان نهایی فارسی ۳
            </h1>
            <p className="text-sm leading-7 max-w-2xl" style={{ color: 'var(--hw-muted)' }}>
              شامل تمام <strong>{toPersianDigits(stats.textbook)} واژهٔ واژه‌نامهٔ کتاب درسی</strong> به همراه{' '}
              <strong>{toPersianDigits(stats.examExtra)} واژهٔ پرتکرار داخل متن</strong> که در امتحانات نهایی
              ۱۳۹۸ تا ۱۴۰۴ سؤال شده‌اند. برای پیدا کردن <strong>مترادف‌ها</strong> کافی است معنی مورد نظر را جستجو کنید.
            </p>
          </div>

          {/* Mastery Progress Box */}
          <div className="hw-dashed-box p-4 min-w-[240px] shrink-0">
            <div className="flex items-center justify-between text-xs font-head font-bold mb-1.5">
              <span style={{ color: 'var(--hw-ink)' }}>پیشرفت تسلط واژگان</span>
              <span style={{ color: 'var(--hw-red)' }}>
                {toPersianDigits(stats.mastered)} از {toPersianDigits(entries.length)} ({toPersianDigits(stats.pct)}٪)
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
                  width: `${stats.pct}%`,
                  backgroundColor: 'var(--hw-ink)',
                }}
              />
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div
                className="px-2 py-1 rounded-md text-center font-bold"
                style={{ backgroundColor: 'var(--hw-paper)', color: 'var(--hw-ink)' }}
              >
                🔥 {toPersianDigits(stats.withHistory)} لغت نهایی‌دار
              </div>
              <div
                className="px-2 py-1 rounded-md text-center font-bold"
                style={{ backgroundColor: 'var(--hw-paper)', color: 'var(--hw-orange-ink)' }}
              >
                ★ {toPersianDigits(bookmarkedIds.length)} نشان‌دار
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search, Synonym Finder & Filter Toolbar */}
      <section className="hw-sheet p-4 sm:p-5 space-y-4 no-print">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="lg:col-span-6 relative">
            <Search
              className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--hw-muted)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(48);
              }}
              placeholder={
                searchMode === 'synonym'
                  ? 'معنی را بنویسید تا همهٔ مترادف‌های کتاب پیدا شوند (مثلاً: بخشش، برگزیده)...'
                  : 'جستجوی واژه یا معنی (مثلاً: فایق، جیب، بخشش)...'
              }
              className="w-full pr-10 pl-3 py-2.5 rounded-xl text-sm border-2 focus:outline-none transition-colors"
              style={{
                backgroundColor: 'var(--hw-paper-warm)',
                borderColor: 'var(--hw-ink)',
                color: 'var(--hw-text)',
              }}
            />
          </div>

          {/* Search Mode Toggle */}
          <div className="lg:col-span-3 flex items-center gap-1 p-1 rounded-xl border-2" style={{ borderColor: 'var(--hw-line-strong)', backgroundColor: 'var(--hw-paper-warm)' }}>
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'word', label: 'واژه' },
                { id: 'synonym', label: 'مترادف‌یاب' },
              ] as { id: SearchMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSearchMode(m.id)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-head font-bold cursor-pointer transition-colors ${
                  searchMode === m.id ? 'shadow-xs' : ''
                }`}
                style={{
                  backgroundColor: searchMode === m.id ? 'var(--hw-ink)' : 'transparent',
                  color: searchMode === m.id ? 'var(--hw-paper)' : 'var(--hw-muted)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Lesson Filter */}
          <div className="lg:col-span-3">
            <select
              aria-label="انتخاب درس"
              value={selectedLesson}
              onChange={(e) => {
                setSelectedLesson(e.target.value);
                setVisibleCount(48);
              }}
              className="w-full py-2.5 px-3 rounded-xl text-sm font-bold border-2 cursor-pointer focus:outline-none"
              style={{
                backgroundColor: 'var(--hw-paper-warm)',
                borderColor: 'var(--hw-ink)',
                color: 'var(--hw-text)',
              }}
            >
              <option value="all">همهٔ درس‌ها ({toPersianDigits(entries.length)} لغت)</option>
              {lessonOptions.map((opt) => (
                <option key={opt.num} value={opt.num}>
                  {opt.num === 0
                    ? opt.title
                    : opt.num === 19
                    ? 'نیایش'
                    : `درس ${toPersianDigits(opt.num)}: ${opt.title}`}{' '}
                  ({toPersianDigits(opt.count)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Synonym Chips */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="flex items-center gap-1 font-head font-bold" style={{ color: 'var(--hw-ink)' }}>
            <Sparkles className="w-3.5 h-3.5" />
            مترادف‌یاب سریع:
          </span>
          {QUICK_SYNONYMS.map((chip) => {
            const isSelected = query === chip && searchMode === 'synonym';
            return (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    setQuery('');
                    setSearchMode('all');
                  } else {
                    setQuery(chip);
                    setSearchMode('synonym');
                    setVisibleCount(48);
                  }
                }}
                className="px-2.5 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor: isSelected ? 'var(--hw-hl)' : 'var(--hw-paper-warm)',
                  borderColor: isSelected ? 'var(--hw-ink)' : 'var(--hw-line-strong)',
                  color: 'var(--hw-text)',
                }}
              >
                {chip}
              </button>
            );
          })}
        </div>

        {/* Filter Pills + Study Controls */}
        <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--hw-line-strong)' }}>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'has_exam', label: '🔥 آمده در نهایی' },
                { id: 'textbook', label: 'واژه‌نامهٔ کتاب' },
                { id: 'exam_only', label: 'لغات ویژهٔ متن نهایی' },
                { id: 'bookmarked', label: `★ نشان‌دار (${toPersianDigits(bookmarkedIds.length)})` },
                { id: 'unmastered', label: 'یاد نگرفته‌ام' },
              ] as { id: FilterMode; label: string }[]
            ).map((f) => {
              const active = filterMode === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFilterMode(f.id);
                    setVisibleCount(48);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-head font-bold border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--hw-ink)' : 'var(--hw-paper)',
                    borderColor: active ? 'var(--hw-ink)' : 'var(--hw-line-strong)',
                    color: active ? 'var(--hw-paper)' : 'var(--hw-text)',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Hide Meanings (Self-Test Mode) */}
            <button
              type="button"
              onClick={() => {
                setHideMeanings((v) => !v);
                setRevealedIds([]);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-head font-bold border-2 cursor-pointer transition-colors"
              style={{
                backgroundColor: hideMeanings ? 'var(--hw-yellow)' : 'var(--hw-paper)',
                borderColor: 'var(--hw-ink)',
                color: hideMeanings ? '#1B243B' : 'var(--hw-ink)',
              }}
            >
              {hideMeanings ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{hideMeanings ? 'نمایش همهٔ معنی‌ها' : 'معنی‌ها را بپوشان (آزمون چشمی)'}</span>
            </button>

            {/* Layout Toggle */}
            <div className="flex items-center border-2 rounded-lg overflow-hidden" style={{ borderColor: 'var(--hw-ink)' }}>
              <button
                type="button"
                onClick={() => setLayout('cards')}
                title="نمای کارت دفترچه‌ای"
                className="p-1.5 cursor-pointer"
                style={{
                  backgroundColor: layout === 'cards' ? 'var(--hw-ink)' : 'var(--hw-paper)',
                  color: layout === 'cards' ? 'var(--hw-paper)' : 'var(--hw-ink)',
                }}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLayout('table')}
                title="نمای جدول چاپی"
                className="p-1.5 cursor-pointer"
                style={{
                  backgroundColor: layout === 'table' ? 'var(--hw-ink)' : 'var(--hw-paper)',
                  color: layout === 'table' ? 'var(--hw-paper)' : 'var(--hw-ink)',
                }}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Results Count Bar */}
      <div className="flex items-center justify-between px-1 text-xs sm:text-sm">
        <div className="font-head font-bold" style={{ color: 'var(--hw-ink)' }}>
          نمایش {toPersianDigits(shownEntries.length)} از {toPersianDigits(filtered.length)} واژه
          {searchMode === 'synonym' && query.trim() && (
            <span className="mr-2 px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: 'var(--hw-hl)', color: 'var(--hw-text)' }}>
              مترادف‌های «{query.trim()}»
            </span>
          )}
        </div>
        {(query || selectedLesson !== 'all' || filterMode !== 'all') && (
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

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="hw-sheet p-10 text-center space-y-3">
          <div className="font-head font-extrabold text-lg" style={{ color: 'var(--hw-ink)' }}>
            واژه‌ای با این فیلتر پیدا نشد!
          </div>
          <p className="text-sm" style={{ color: 'var(--hw-muted)' }}>
            عبارت جستجو را تغییر دهید یا فیلتر درس و نشان‌دارها را بازنشانی کنید.
          </p>
          <button type="button" onClick={resetFilters} className="hw-btn px-4 py-2 text-sm">
            نمایش همهٔ واژگان
          </button>
        </div>
      ) : layout === 'cards' ? (
        /* Notebook Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shownEntries.map((entry) => {
            const isMastered = masteredIds.includes(entry.id);
            const isBookmarked = bookmarkedIds.includes(entry.id);
            const isHidden = hideMeanings && !revealedIds.includes(entry.id);
            const hasExam = entry.examAppearances.length > 0;

            return (
              <article
                key={entry.id}
                className="hw-card p-4 flex flex-col justify-between gap-3"
                style={{
                  backgroundColor: isMastered ? 'var(--hw-green-soft)' : 'var(--hw-paper)',
                }}
              >
                <div>
                  {/* Card Top Row */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className="font-head font-extrabold text-lg leading-snug"
                        style={{ color: 'var(--hw-ink)' }}
                      >
                        {highlightMatch(entry.word, searchMode !== 'synonym' ? query : '')}
                      </h3>
                      <span
                        className="text-[11px] font-head font-bold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor:
                            entry.source === 'exam'
                              ? 'var(--hw-orange-soft)'
                              : 'var(--hw-blue-soft)',
                          borderColor: 'var(--hw-line-strong)',
                          color:
                            entry.source === 'exam'
                              ? 'var(--hw-orange-ink)'
                              : 'var(--hw-ink)',
                        }}
                      >
                        {entry.lessonNum === 0
                          ? 'ستایش'
                          : entry.lessonNum === 19
                          ? 'نیایش'
                          : `درس ${toPersianDigits(entry.lessonNum)}`}
                        {entry.source === 'exam' ? ' · متن نهایی' : ''}
                      </span>
                    </div>

                    {/* Action Icons */}
                    <div className="flex items-center gap-1 shrink-0 no-print">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(entry.id)}
                        title={isBookmarked ? 'حذف از نشان‌دارها' : 'نشان‌دار کردن (واژه فرّار)'}
                        className="p-1.5 rounded-lg border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: isBookmarked ? 'var(--hw-yellow)' : 'transparent',
                          borderColor: isBookmarked ? 'var(--hw-ink)' : 'var(--hw-line-strong)',
                          color: isBookmarked ? '#1B243B' : 'var(--hw-muted)',
                        }}
                      >
                        <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMastered(entry.id)}
                        title={isMastered ? 'برگرداندن به لیست مرور' : 'یاد گرفتم'}
                        className="p-1.5 rounded-lg border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: isMastered ? 'var(--hw-green-ink)' : 'transparent',
                          borderColor: isMastered ? 'var(--hw-green-ink)' : 'var(--hw-line-strong)',
                          color: isMastered ? '#FFFFFF' : 'var(--hw-muted)',
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Meaning Area (supports self-test blur) */}
                  <div
                    onClick={() => hideMeanings && toggleRevealCard(entry.id)}
                    className={`text-sm leading-7 pt-2 border-t ${
                      hideMeanings ? 'cursor-pointer select-none' : ''
                    }`}
                    style={{ borderColor: 'var(--hw-line)' }}
                  >
                    {isHidden ? (
                      <div
                        className="py-2 px-3 rounded-lg text-center text-xs font-head font-bold border border-dashed"
                        style={{
                          backgroundColor: 'var(--hw-yellow-soft)',
                          borderColor: 'var(--hw-ink)',
                          color: 'var(--hw-ink)',
                        }}
                      >
                        برای دیدن معنی کلیک کنید 👁️
                      </div>
                    ) : (
                      <p className="m-0" style={{ color: 'var(--hw-text)' }}>
                        {highlightMatch(entry.meaning, searchMode !== 'word' ? query : '')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer: Lesson Title & Final Exam History */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <span style={{ color: 'var(--hw-muted)' }}>{entry.lessonTitle}</span>
                  {hasExam && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-head font-bold border"
                      style={{
                        backgroundColor: 'var(--hw-pink-soft)',
                        borderColor: 'var(--hw-margin)',
                        color: 'var(--hw-red)',
                      }}
                    >
                      <Flame className="w-3 h-3" />
                      نهایی:{' '}
                      {entry.examAppearances
                        .map((a) => a.examDate)
                        .filter(Boolean)
                        .slice(0, 2)
                        .join('، ') || 'پرتکرار'}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Clean Printable Notebook Table View */
        <div className="hw-sheet overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr
                  className="font-head font-extrabold text-xs border-b-2"
                  style={{
                    backgroundColor: 'var(--hw-blue-soft)',
                    borderColor: 'var(--hw-ink)',
                    color: 'var(--hw-ink)',
                  }}
                >
                  <th className="py-3 px-3 text-right w-12">ردیف</th>
                  <th className="py-3 px-3 text-right w-40">واژه</th>
                  <th className="py-3 px-3 text-right">معنی و توضیح</th>
                  <th className="py-3 px-3 text-right w-32">درس</th>
                  <th className="py-3 px-3 text-right w-36">سابقهٔ نهایی</th>
                </tr>
              </thead>
              <tbody>
                {shownEntries.map((entry, idx) => {
                  const isHidden = hideMeanings && !revealedIds.includes(entry.id);
                  return (
                    <tr
                      key={entry.id}
                      className="border-b transition-colors"
                      style={{
                        borderColor: 'var(--hw-line)',
                        backgroundColor: idx % 2 === 1 ? 'var(--hw-paper-warm)' : 'transparent',
                      }}
                    >
                      <td className="py-2.5 px-3 text-xs font-bold" style={{ color: 'var(--hw-muted)' }}>
                        {toPersianDigits(idx + 1)}
                      </td>
                      <td className="py-2.5 px-3 font-head font-extrabold" style={{ color: 'var(--hw-ink)' }}>
                        {highlightMatch(entry.word, searchMode !== 'synonym' ? query : '')}
                      </td>
                      <td
                        className={`py-2.5 px-3 leading-7 ${hideMeanings ? 'cursor-pointer' : ''}`}
                        onClick={() => hideMeanings && toggleRevealCard(entry.id)}
                      >
                        {isHidden ? (
                          <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--hw-yellow-soft)', color: 'var(--hw-ink)' }}>
                            کلیک برای نمایش معنی
                          </span>
                        ) : (
                          highlightMatch(entry.meaning, searchMode !== 'word' ? query : '')
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs whitespace-nowrap" style={{ color: 'var(--hw-muted)' }}>
                        {entry.lessonNum === 0
                          ? 'ستایش'
                          : entry.lessonNum === 19
                          ? 'نیایش'
                          : `درس ${toPersianDigits(entry.lessonNum)}`}
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        {entry.examAppearances.length > 0 ? (
                          <span className="font-bold" style={{ color: 'var(--hw-red)' }}>
                            {entry.examAppearances
                              .map((a) => a.examDate)
                              .filter(Boolean)
                              .slice(0, 2)
                              .join('، ')}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--hw-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Load More Button */}
      {visibleCount < filtered.length && (
        <div className="text-center pt-2 no-print">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 48)}
            className="hw-btn hw-btn-primary px-6 py-2.5 text-sm"
          >
            نمایش واژگان بیشتر ({toPersianDigits(filtered.length - visibleCount)} واژه باقی‌مانده)
          </button>
        </div>
      )}
    </div>
  );
};
