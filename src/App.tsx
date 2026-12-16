import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import glossaryData from './data/glossary.json';
import lessonsData from './data/lessons.json';
import questionsData from './data/questions.json';
import versesData from './data/verses.json';
import spellingDrillsData from './data/spellingDrills.json';
import { StudioBar } from './components/StudioBar';
import { GlossaryView } from './components/GlossaryView';
import { QuestionBankView } from './components/QuestionBankView';
import { LiveTextbookView } from './components/LiveTextbookView';
import { DrillsView } from './components/DrillsView';
import { MockExamView } from './components/MockExamView';
import type {
  AppTab,
  ExamQuestion,
  FontPreset,
  GlossaryEntry,
  LessonMeta,
  SpellingDrill,
  ThemeMode,
  VerseEntry,
} from './types';
import { toPersianDigits, useProgress } from './utils/format';

const GLOSSARY = glossaryData as GlossaryEntry[];
const QUESTIONS = questionsData as ExamQuestion[];
const LESSONS = lessonsData as LessonMeta[];
const VERSES = versesData as VerseEntry[];
const SPELLING_DRILLS = spellingDrillsData as SpellingDrill[];

const VALID_TABS: AppTab[] = ['glossary', 'bank', 'lessons', 'drills', 'exam'];
const VALID_THEMES: ThemeMode[] = ['light', 'sepia', 'dark'];
const VALID_FONTS: FontPreset[] = [
  'kahroba-iransans',
  'nozha-iransans',
  'kahroba-nazanin',
  'sahel-vazir',
];

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const saved = localStorage.getItem('farsi_active_tab') as AppTab | null;
    return saved && VALID_TABS.includes(saved) ? saved : 'glossary';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('farsi_theme') as ThemeMode | null;
    return saved && VALID_THEMES.includes(saved) ? saved : 'light';
  });
  const [fontPreset, setFontPreset] = useState<FontPreset>(() => {
    const saved = localStorage.getItem('farsi_font_preset') as FontPreset | null;
    return saved && VALID_FONTS.includes(saved) ? saved : 'kahroba-iransans';
  });
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [bankTargetLesson, setBankTargetLesson] = useState<string>('all');

  const {
    progress,
    toggleSolved,
    toggleBookmark,
    toggleMasteredGlossary,
    toggleBookmarkGlossary,
    toggleLessonCompleted,
    addWrongSpelling,
    removeWrongSpelling,
    addExamResult,
  } = useProgress();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('farsi_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.body.setAttribute('data-font-preset', fontPreset);
    localStorage.setItem('farsi_font_preset', fontPreset);
  }, [fontPreset]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleTabChange = (tab: AppTab) => {
    setActiveTab(tab);
    localStorage.setItem('farsi_active_tab', tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <StudioBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        theme={theme}
        onThemeChange={setTheme}
        fontPreset={fontPreset}
        onFontPresetChange={setFontPreset}
        glossaryCount={GLOSSARY.length}
        questionCount={QUESTIONS.length}
        versesCount={VERSES.length}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Compact User-Friendly Study Status Bar */}
        <div
          className="hw-card-soft px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs no-print"
          style={{ color: 'var(--hw-text)' }}
        >
          <div className="flex flex-wrap items-center gap-3 font-head font-bold">
            <span style={{ color: 'var(--hw-ink)' }}>وضعیت مطالعهٔ شما:</span>
            <span>
              📖 درس‌ها: {toPersianDigits(progress.completedLessonNums.length)} / ۱۸
            </span>
            <span>
              🔤 واژگان: {toPersianDigits(progress.masteredGlossaryIds.length)} /{' '}
              {toPersianDigits(GLOSSARY.length)}
            </span>
            <span>
              ✍️ سؤالات حل‌شده: {toPersianDigits(progress.solvedQuestionIds.length)} /{' '}
              {toPersianDigits(QUESTIONS.length)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {(progress.wrongSpellingIds.length > 0 ||
              progress.bookmarkedGlossaryIds.length > 0) && (
              <button
                type="button"
                onClick={() => handleTabChange('drills')}
                className="px-2.5 py-1 rounded-full font-head font-bold border cursor-pointer"
                style={{
                  backgroundColor: 'var(--hw-pink-soft)',
                  borderColor: 'var(--hw-margin)',
                  color: 'var(--hw-red)',
                }}
              >
                جعبهٔ مرور:{' '}
                {toPersianDigits(
                  progress.wrongSpellingIds.length +
                    progress.bookmarkedGlossaryIds.length
                )}{' '}
                مورد
              </button>
            )}
            {activeTab !== 'exam' && (
              <button
                type="button"
                onClick={() => handleTabChange('exam')}
                className="px-2.5 py-1 rounded-full font-head font-bold border cursor-pointer"
                style={{
                  backgroundColor: 'var(--hw-yellow-soft)',
                  borderColor: 'var(--hw-ink)',
                  color: 'var(--hw-ink)',
                }}
              >
                شروع آزمون ۲۰ نمره ←
              </button>
            )}
          </div>
        </div>

        {activeTab === 'glossary' ? (
          <GlossaryView
            entries={GLOSSARY}
            masteredIds={progress.masteredGlossaryIds}
            bookmarkedIds={progress.bookmarkedGlossaryIds}
            onToggleMastered={toggleMasteredGlossary}
            onToggleBookmark={toggleBookmarkGlossary}
          />
        ) : activeTab === 'bank' ? (
          <QuestionBankView
            questions={QUESTIONS}
            lessons={LESSONS}
            solvedIds={progress.solvedQuestionIds}
            bookmarkedIds={progress.bookmarkedQuestionIds}
            initialLesson={bankTargetLesson}
            onToggleSolved={toggleSolved}
            onToggleBookmark={toggleBookmark}
          />
        ) : activeTab === 'lessons' ? (
          <LiveTextbookView
            verses={VERSES}
            lessons={LESSONS}
            questions={QUESTIONS}
            glossary={GLOSSARY}
            completedLessonNums={progress.completedLessonNums}
            onToggleLessonCompleted={toggleLessonCompleted}
            onOpenLessonQuestions={(ln) => {
              setBankTargetLesson(String(ln));
              handleTabChange('bank');
            }}
          />
        ) : activeTab === 'drills' ? (
          <DrillsView
            drills={SPELLING_DRILLS}
            glossary={GLOSSARY}
            wrongSpellingIds={progress.wrongSpellingIds}
            masteredGlossaryIds={progress.masteredGlossaryIds}
            bookmarkedGlossaryIds={progress.bookmarkedGlossaryIds}
            onAddWrongSpelling={addWrongSpelling}
            onRemoveWrongSpelling={removeWrongSpelling}
            onToggleMasteredGlossary={toggleMasteredGlossary}
            onToggleBookmarkGlossary={toggleBookmarkGlossary}
          />
        ) : (
          <MockExamView
            questions={QUESTIONS}
            lessons={LESSONS}
            examHistory={progress.examHistory}
            onSaveResult={addExamResult}
          />
        )}
      </main>

      <footer
        className="max-w-6xl w-full mx-auto px-4 pb-8 pt-2 text-center text-xs no-print"
        style={{ color: 'var(--hw-muted)' }}
      >
        دفترچهٔ نهایی فارسی ۳ (پایه دوازدهم) · {toPersianDigits(GLOSSARY.length)} واژه ·{' '}
        {toPersianDigits(QUESTIONS.length)} سؤال نهایی (۱۳۹۸ تا ۱۴۰۴) ·{' '}
        {toPersianDigits(VERSES.length)} بیت و عبارت با معنی روان
      </footer>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="بازگشت به بالای صفحه"
          className="fixed bottom-5 left-5 z-40 hw-btn hw-btn-primary w-10 h-10 flex items-center justify-center shadow-lg no-print"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export default App;
