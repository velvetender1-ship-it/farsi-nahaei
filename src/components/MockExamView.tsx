import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileCheck2,
  FileText,
  Printer,
  RotateCcw,
  Shuffle,
  Square,
  Zap,
} from 'lucide-react';
import type { ExamQuestion, LessonMeta, UserProgress } from '../types';
import { parseBaram, toPersianDigits } from '../utils/format';

interface MockExamViewProps {
  questions: ExamQuestion[];
  lessons: LessonMeta[];
  examHistory: UserProgress['examHistory'];
  onSaveResult: (result: UserProgress['examHistory'][number]) => void;
}

type ExamMode = 'setup' | 'taking' | 'grading' | 'result' | 'print_sheet';
type PresetType = 'full20' | 'night8020' | 'custom';
type PrintVariant = 'questions_only' | 'answers_only' | 'both';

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

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(
    String(s).padStart(2, '0')
  )}`;
}

/** Build an exam sheet whose baram sums as close as possible to targetScore, ordered by realm */
function generateExamQuestions(
  allQuestions: ExamQuestion[],
  opts: {
    preset: PresetType;
    targetScore: number;
    selectedLessons: number[];
    realmFilter: 'all' | 'زبانی' | 'ادبی' | 'فکری';
  }
): ExamQuestion[] {
  let pool = allQuestions.filter((q) => {
    if (opts.selectedLessons.length > 0 && !opts.selectedLessons.includes(q.lessonNum)) {
      return false;
    }
    if (opts.realmFilter !== 'all' && !q.realm.includes(opts.realmFilter)) {
      return false;
    }
    if (opts.preset === 'night8020') {
      // Prioritize recent years 1401-1404
      return /۱۴۰[۱-۴]|140[1-4]/.test(q.examDate);
    }
    return true;
  });

  if (pool.length < 10) pool = allQuestions;

  const pickUpToScore = (items: ExamQuestion[], cap: number): ExamQuestion[] => {
    const shuffled = shuffleArray(items);
    const chosen: ExamQuestion[] = [];
    let sum = 0;
    for (const q of shuffled) {
      const b = parseBaram(q.baram);
      if (sum + b <= cap + 0.001) {
        chosen.push(q);
        sum += b;
      }
      if (sum >= cap - 0.001) break;
    }
    return chosen;
  };

  if (opts.realmFilter !== 'all') {
    return pickUpToScore(pool, opts.targetScore);
  }

  // Official Farsi 3 approximate distribution: 32.5% Zabani, 22.5% Adabi, 45% Fekri
  const zabaniCap = Math.round(opts.targetScore * 0.325 * 4) / 4;
  const adabiCap = Math.round(opts.targetScore * 0.225 * 4) / 4;
  const fekriCap = Math.max(0.5, opts.targetScore - zabaniCap - adabiCap);

  const zPool = pool.filter((q) => q.realm.includes('زبانی'));
  const aPool = pool.filter((q) => q.realm.includes('ادبی'));
  const fPool = pool.filter((q) => q.realm.includes('فکری'));

  const pickedZ = pickUpToScore(zPool, zabaniCap);
  const pickedA = pickUpToScore(aPool, adabiCap);
  const pickedF = pickUpToScore(fPool, fekriCap);

  const combined = [...pickedZ, ...pickedA, ...pickedF];
  let currentSum = combined.reduce((s, q) => s + parseBaram(q.baram), 0);

  // Fill any remaining baram shortfall from unused questions in pool
  if (currentSum < opts.targetScore - 0.24) {
    const usedIds = new Set(combined.map((q) => q.id));
    const extras = shuffleArray(pool.filter((q) => !usedIds.has(q.id)));
    for (const q of extras) {
      const b = parseBaram(q.baram);
      if (currentSum + b <= opts.targetScore + 0.001) {
        combined.push(q);
        currentSum += b;
      }
      if (currentSum >= opts.targetScore - 0.001) break;
    }
  }

  return combined;
}

export const MockExamView: React.FC<MockExamViewProps> = ({
  questions,
  lessons,
  examHistory,
  onSaveResult,
}) => {
  const [mode, setMode] = useState<ExamMode>('setup');
  const [preset, setPreset] = useState<PresetType>('full20');
  const [targetScore, setTargetScore] = useState<number>(20);
  const [selectedLessons, setSelectedLessons] = useState<number[]>([]);
  const [realmFilter, setRealmFilter] = useState<'all' | 'زبانی' | 'ادبی' | 'فکری'>('all');
  const [examTitle, setExamTitle] = useState('آزمون شبیه‌ساز امتحان نهایی فارسی ۳ (پایه دوازدهم)');
  const [studentName, setStudentName] = useState('');

  // Active Exam State
  const [examQs, setExamQs] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [checkedRubrics, setCheckedRubrics] = useState<Record<string, number[]>>({});
  const [timeLeftSec, setTimeLeftSec] = useState(120 * 60);
  const [initialDurationSec, setInitialDurationSec] = useState(120 * 60);
  const [printVariant, setPrintVariant] = useState<PrintVariant>('questions_only');

  // Countdown timer during online exam
  useEffect(() => {
    if (mode !== 'taking') return;
    const id = window.setTimeout(() => {
      if (timeLeftSec <= 1) {
        setTimeLeftSec(0);
        setMode('grading');
      } else {
        setTimeLeftSec((t) => t - 1);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [mode, timeLeftSec]);

  const totalMaxScore = useMemo(
    () =>
      Number(
        examQs.reduce((sum, q) => sum + parseBaram(q.baram), 0).toFixed(2)
      ),
    [examQs]
  );

  const totalEarnedScore = useMemo(
    () =>
      Number(
        examQs
          .reduce((sum, q) => sum + (scores[q.id] ?? 0), 0)
          .toFixed(2)
      ),
    [examQs, scores]
  );

  const realmAnalytics = useMemo(() => {
    const stats = {
      zabani: { earned: 0, max: 0 },
      adabi: { earned: 0, max: 0 },
      fekri: { earned: 0, max: 0 },
    };
    for (const q of examQs) {
      const b = parseBaram(q.baram);
      const e = scores[q.id] ?? 0;
      if (q.realm.includes('زبانی')) {
        stats.zabani.max += b;
        stats.zabani.earned += e;
      } else if (q.realm.includes('ادبی')) {
        stats.adabi.max += b;
        stats.adabi.earned += e;
      } else {
        stats.fekri.max += b;
        stats.fekri.earned += e;
      }
    }
    return stats;
  }, [examQs, scores]);

  const startExam = (targetMode: 'taking' | 'print_sheet') => {
    const scoreGoal =
      preset === 'full20' ? 20 : preset === 'night8020' ? 10 : targetScore;
    const generated = generateExamQuestions(questions, {
      preset,
      targetScore: scoreGoal,
      selectedLessons: preset === 'custom' ? selectedLessons : [],
      realmFilter: preset === 'custom' ? realmFilter : 'all',
    });
    const mins = Math.max(15, Math.round(scoreGoal * 5));
    setExamQs(generated);
    setAnswers({});
    setScores({});
    setCheckedRubrics({});
    setInitialDurationSec(mins * 60);
    setTimeLeftSec(mins * 60);
    setMode(targetMode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleLessonSelect = (num: number) => {
    setSelectedLessons((prev) =>
      prev.includes(num) ? prev.filter((x) => x !== num) : [...prev, num]
    );
  };

  const toggleRubric = (q: ExamQuestion, rIdx: number) => {
    setCheckedRubrics((prev) => {
      const cur = prev[q.id] || [];
      const next = cur.includes(rIdx)
        ? cur.filter((x) => x !== rIdx)
        : [...cur, rIdx];
      const sum = q.rubrics.reduce(
        (s, r, idx) => (next.includes(idx) ? s + r.score : s),
        0
      );
      const maxB = parseBaram(q.baram);
      setScores((sc) => ({ ...sc, [q.id]: Math.min(maxB, Number(sum.toFixed(2))) }));
      return { ...prev, [q.id]: next };
    });
  };

  const finalizeGrading = () => {
    const elapsed = Math.max(1, initialDurationSec - timeLeftSec);
    const today = new Date().toLocaleDateString('fa-IR');
    onSaveResult({
      id: `EX-${Date.now()}`,
      date: today,
      score: totalEarnedScore,
      maxScore: totalMaxScore,
      questionCount: examQs.length,
      durationSec: elapsed,
    });
    setMode('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ==================== VIEW 1: SETUP & PRESETS ====================
  if (mode === 'setup') {
    return (
      <div className="space-y-6">
        {/* Hero */}
        <section className="hw-sheet p-5 sm:p-7 relative overflow-hidden">
          <div
            className="hidden sm:block absolute top-0 bottom-0 right-5 w-[2px] opacity-60 pointer-events-none"
            style={{ backgroundColor: 'var(--hw-margin)' }}
          />
          <div className="sm:pr-6">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className="hw-badge px-3 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--hw-yellow-soft)',
                  color: 'var(--hw-ink)',
                }}
              >
                شبیه‌ساز آنلاین + برگه‌ساز PDF مشاور
              </span>
            </div>
            <h1
              className="font-head font-extrabold text-2xl sm:text-3xl mb-1.5"
              style={{ color: 'var(--hw-ink)' }}
            >
              آزمون‌ساز استاندارد امتحان نهایی فارسی ۳
            </h1>
            <p className="text-sm leading-7 max-w-2xl m-0" style={{ color: 'var(--hw-muted)' }}>
              با بودجه‌بندی واقعی سه‌قلمرو (زبانی، ادبی و فکری) آزمون آنلاین بدهید، خودتان را با چک‌لیست ریزبارم مصحح تصحیح کنید، یا <strong>برگهٔ امتحانی چاپی با سربرگ رسمی</strong> و پاسخ‌نامهٔ جداگانه برای دانش‌آموزان خروجی PDF بگیرید.
            </p>
          </div>
        </section>

        {/* 3 Preset Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              {
                id: 'full20',
                badge: 'استاندارد سراسری',
                title: 'شبیه‌ساز کامل ۲۰ نمره',
                desc: 'توزیع استاندارد کل ۱۶ درس (۳۲٪ زبانی، ۲۳٪ ادبی، ۴۵٪ فکری) با زمان ۱۰۰ دقیقه.',
                bg: 'var(--hw-blue-soft)',
                icon: <Award className="w-5 h-5" />,
              },
              {
                id: 'night8020',
                badge: 'ویژهٔ شب امتحان',
                title: 'فورس‌ماژور ۸۰/۲۰ (۱۰ نمره)',
                desc: 'فقط پرتکرارترین سؤالات سال‌های اخیر (۱۴۰۱ تا ۱۴۰۴) برای جمع‌بندی سریع با بیشترین بازدهی.',
                bg: 'var(--hw-pink-soft)',
                icon: <Zap className="w-5 h-5" />,
              },
              {
                id: 'custom',
                badge: 'دلخواه دانش‌آموز و مشاور',
                title: 'آزمونک فصلی / مبحثی',
                desc: 'انتخاب دقیق درس‌ها (مثلاً فقط فصل ۱ و ۲)، انتخاب قلمرو و تعیین بارم ۵ تا ۲۰ نمره.',
                bg: 'var(--hw-green-soft)',
                icon: <FileText className="w-5 h-5" />,
              },
            ] as const
          ).map((card) => {
            const active = preset === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setPreset(card.id);
                  if (card.id === 'full20') {
                    setTargetScore(20);
                    setExamTitle('آزمون شبیه‌ساز امتحان نهایی فارسی ۳ (۲۰ نمره)');
                  } else if (card.id === 'night8020') {
                    setTargetScore(10);
                    setExamTitle('آزمون جمع‌بندی شب امتحان فارسی ۳ (سؤالات ۱۴۰۱ تا ۱۴۰۴)');
                  } else {
                    setTargetScore(10);
                    setExamTitle('آزمونک مبحثی فارسی ۳ (پایه دوازدهم)');
                  }
                }}
                className="hw-card p-5 text-right space-y-2.5 cursor-pointer"
                style={{
                  backgroundColor: active ? card.bg : 'var(--hw-paper)',
                  borderWidth: active ? '3px' : '2px',
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="hw-badge px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--hw-paper)',
                      color: 'var(--hw-ink)',
                    }}
                  >
                    {card.badge}
                  </span>
                  <span style={{ color: 'var(--hw-ink)' }}>{card.icon}</span>
                </div>
                <div
                  className="font-head font-extrabold text-lg"
                  style={{ color: 'var(--hw-ink)' }}
                >
                  {card.title}
                </div>
                <p className="text-xs leading-6 m-0" style={{ color: 'var(--hw-muted)' }}>
                  {card.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Custom Options + Advisor Header Config */}
        <section className="hw-sheet p-5 space-y-5">
          {preset === 'custom' && (
            <div className="space-y-4 pb-4 border-b" style={{ borderColor: 'var(--hw-line-strong)' }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-head font-bold text-xs mb-2" style={{ color: 'var(--hw-ink)' }}>
                    بارم کل آزمون:
                  </label>
                  <div className="flex items-center gap-2">
                    {[5, 10, 15, 20].map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setTargetScore(sc)}
                        className="flex-1 py-2 rounded-xl text-xs font-head font-extrabold border-2 cursor-pointer"
                        style={{
                          backgroundColor:
                            targetScore === sc ? 'var(--hw-ink)' : 'var(--hw-paper)',
                          borderColor: 'var(--hw-ink)',
                          color:
                            targetScore === sc ? 'var(--hw-paper)' : 'var(--hw-ink)',
                        }}
                      >
                        {toPersianDigits(sc)} نمره
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-head font-bold text-xs mb-2" style={{ color: 'var(--hw-ink)' }}>
                    قلمروهای آزمون:
                  </label>
                  <div className="flex items-center gap-1.5">
                    {(['all', 'زبانی', 'ادبی', 'فکری'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRealmFilter(r)}
                        className="flex-1 py-2 rounded-xl text-xs font-head font-bold border-2 cursor-pointer"
                        style={{
                          backgroundColor:
                            realmFilter === r ? 'var(--hw-ink)' : 'var(--hw-paper)',
                          borderColor: 'var(--hw-ink)',
                          color:
                            realmFilter === r ? 'var(--hw-paper)' : 'var(--hw-ink)',
                        }}
                      >
                        {r === 'all' ? 'هر سه' : r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-head font-bold text-xs" style={{ color: 'var(--hw-ink)' }}>
                    انتخاب درس‌ها (اگر خالی بماند، از همهٔ ۱۶ درس طرح می‌شود):
                  </span>
                  {selectedLessons.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedLessons([])}
                      className="text-xs font-bold underline cursor-pointer"
                      style={{ color: 'var(--hw-red)' }}
                    >
                      پاک کردن انتخاب ({toPersianDigits(selectedLessons.length)})
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {lessons.map((l) => {
                    const picked = selectedLessons.includes(l.lessonNum);
                    return (
                      <button
                        key={l.lessonNum}
                        type="button"
                        onClick={() => toggleLessonSelect(l.lessonNum)}
                        className="p-2 rounded-xl text-xs font-head font-bold border text-right truncate cursor-pointer"
                        style={{
                          backgroundColor: picked
                            ? 'var(--hw-ink)'
                            : 'var(--hw-paper-warm)',
                          borderColor: picked
                            ? 'var(--hw-ink)'
                            : 'var(--hw-line-strong)',
                          color: picked ? 'var(--hw-paper)' : 'var(--hw-text)',
                        }}
                      >
                        درس {toPersianDigits(l.lessonNum)}: {l.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Advisor / Sheet Header Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-head font-bold text-xs mb-1.5" style={{ color: 'var(--hw-ink)' }}>
                عنوان سربرگ آزمون (برای چاپ PDF / مشاور):
              </label>
              <input
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm border-2 focus:outline-none"
                style={{
                  backgroundColor: 'var(--hw-paper-warm)',
                  borderColor: 'var(--hw-ink)',
                  color: 'var(--hw-text)',
                }}
              />
            </div>
            <div>
              <label className="block font-head font-bold text-xs mb-1.5" style={{ color: 'var(--hw-ink)' }}>
                نام دانش‌آموز یا مجموعهٔ مشاوره (اختیاری):
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="مثلاً: برنامهٔ مشاوره ۱۴۰۶"
                className="w-full px-3 py-2 rounded-xl text-sm border-2 focus:outline-none"
                style={{
                  backgroundColor: 'var(--hw-paper-warm)',
                  borderColor: 'var(--hw-line-strong)',
                  color: 'var(--hw-text)',
                }}
              />
            </div>
          </div>

          {/* Start Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => startExam('taking')}
              className="hw-btn hw-btn-primary px-6 py-3 text-sm flex items-center gap-2"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>شروع آزمون آنلاین (با تایمر و تصحیح ریزبارم)</span>
            </button>
            <button
              type="button"
              onClick={() => startExam('print_sheet')}
              className="hw-btn px-5 py-3 text-sm flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>تولید برگهٔ امتحانی چاپی / PDF (ویژهٔ مشاور)</span>
            </button>
          </div>
        </section>

        {/* Exam History */}
        {examHistory.length > 0 && (
          <section className="hw-sheet p-5 space-y-3">
            <h2 className="font-head font-extrabold text-base m-0" style={{ color: 'var(--hw-ink)' }}>
              کارنامهٔ آزمون‌های قبلی شما
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {examHistory.slice(0, 6).map((h) => {
                const normalized20 =
                  h.maxScore > 0 ? Number(((h.score / h.maxScore) * 20).toFixed(2)) : 0;
                return (
                  <div
                    key={h.id}
                    className="hw-card p-3.5 flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--hw-paper-warm)' }}
                  >
                    <div>
                      <div className="font-head font-extrabold text-lg" style={{ color: 'var(--hw-ink)' }}>
                        {toPersianDigits(h.score)} از {toPersianDigits(h.maxScore)}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--hw-muted)' }}>
                        {h.date} · {toPersianDigits(h.questionCount)} سؤال
                      </div>
                    </div>
                    <span
                      className="px-2.5 py-1 rounded-full font-head font-extrabold text-xs border"
                      style={{
                        backgroundColor:
                          normalized20 >= 17
                            ? 'var(--hw-green-soft)'
                            : 'var(--hw-yellow-soft)',
                        borderColor: 'var(--hw-ink)',
                        color: 'var(--hw-text)',
                      }}
                    >
                      تراز {toPersianDigits(normalized20)} / ۲۰
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // ==================== VIEW 2: ONLINE EXAM TAKING ====================
  if (mode === 'taking') {
    const answeredCount = examQs.filter((q) => (answers[q.id] || '').trim().length > 0).length;
    return (
      <div className="space-y-5">
        {/* Sticky Exam Status Bar */}
        <div className="hw-sheet p-4 sticky top-28 z-30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-head font-bold">
            <span
              className="px-3 py-1 rounded-xl flex items-center gap-1.5 border-2"
              style={{
                backgroundColor:
                  timeLeftSec < 300 ? 'var(--hw-red-soft)' : 'var(--hw-yellow-soft)',
                borderColor: timeLeftSec < 300 ? 'var(--hw-red)' : 'var(--hw-ink)',
                color: timeLeftSec < 300 ? 'var(--hw-red)' : 'var(--hw-ink)',
              }}
            >
              <Clock className="w-4 h-4" />
              <span>زمان باقی‌مانده: {formatTimer(timeLeftSec)}</span>
            </span>
            <span style={{ color: 'var(--hw-ink)' }}>
              پاسخ‌داده‌شده: {toPersianDigits(answeredCount)} از {toPersianDigits(examQs.length)}
            </span>
            <span style={{ color: 'var(--hw-muted)' }}>
              بارم کل: {toPersianDigits(totalMaxScore)} نمره
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('setup')}
              className="hw-btn px-3 py-1.5 text-xs"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('grading');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hw-btn hw-btn-primary px-4 py-1.5 text-xs sm:text-sm"
            >
              پایان آزمون و شروع تصحیح ✓
            </button>
          </div>
        </div>

        {/* Questions List */}
        <div className="space-y-4">
          {examQs.map((q, idx) => (
            <article key={q.id} className="hw-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-head font-bold">
                <div className="flex items-center gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-lg"
                    style={{
                      backgroundColor: 'var(--hw-ink)',
                      color: 'var(--hw-paper)',
                    }}
                  >
                    سؤال {toPersianDigits(idx + 1)}
                  </span>
                  <span style={{ color: 'var(--hw-muted)' }}>
                    {q.realm} · درس {toPersianDigits(q.lessonNum)}
                  </span>
                </div>
                <span
                  className="px-2.5 py-0.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--hw-yellow-soft)',
                    borderColor: 'var(--hw-ink)',
                    color: 'var(--hw-text)',
                  }}
                >
                  بارم: {toPersianDigits(q.baram)}
                </span>
              </div>

              <div className="text-[15px] leading-8 font-medium" style={{ color: 'var(--hw-text)' }}>
                {renderUnderlined(q.question)}
              </div>

              <textarea
                rows={2}
                value={answers[q.id] || ''}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                placeholder="پاسخ تشریحی خود را اینجا بنویسید..."
                className="w-full p-3 rounded-xl text-sm border-2 focus:outline-none leading-7"
                style={{
                  backgroundColor: 'var(--hw-paper-warm)',
                  borderColor: 'var(--hw-line-strong)',
                  color: 'var(--hw-text)',
                }}
              />
            </article>
          ))}
        </div>

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => {
              setMode('grading');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="hw-btn hw-btn-primary px-8 py-3 text-sm"
          >
            پایان آزمون و تصحیح برگه با ریزبارم مصحح
          </button>
        </div>
      </div>
    );
  }

  // ==================== VIEW 3: SELF-GRADING WITH RUBRICS ====================
  if (mode === 'grading') {
    return (
      <div className="space-y-5">
        <div className="hw-sheet p-4 sticky top-28 z-30 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-head font-extrabold text-base" style={{ color: 'var(--hw-ink)' }}>
              تصحیح برگه با ریزبارم مصحح
            </div>
            <div className="text-xs" style={{ color: 'var(--hw-muted)' }}>
              پاسخ خود را با کلید مصحح مقایسه کنید و نمرهٔ هر سؤال را ثبت نمایید.
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="px-3.5 py-1.5 rounded-xl font-head font-extrabold text-sm border-2"
              style={{
                backgroundColor: 'var(--hw-green-soft)',
                borderColor: 'var(--hw-green-ink)',
                color: 'var(--hw-green-ink)',
              }}
            >
              جمع فعلی: {toPersianDigits(totalEarnedScore)} از {toPersianDigits(totalMaxScore)}
            </span>
            <button
              type="button"
              onClick={finalizeGrading}
              className="hw-btn hw-btn-primary px-5 py-2 text-xs sm:text-sm"
            >
              ثبت و مشاهدهٔ کارنامهٔ تحلیلی
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {examQs.map((q, idx) => {
            const maxB = parseBaram(q.baram);
            const curScore = scores[q.id] ?? 0;
            const checked = checkedRubrics[q.id] || [];

            return (
              <article key={q.id} className="hw-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-head font-extrabold text-sm" style={{ color: 'var(--hw-ink)' }}>
                    سؤال {toPersianDigits(idx + 1)} · {q.realm} (بارم: {toPersianDigits(q.baram)})
                  </span>
                  <div className="flex items-center gap-1.5 text-xs font-head font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setScores((s) => ({ ...s, [q.id]: maxB }));
                        setCheckedRubrics((c) => ({
                          ...c,
                          [q.id]: q.rubrics.map((_, i) => i),
                        }));
                      }}
                      className="px-2.5 py-1 rounded-lg border cursor-pointer"
                      style={{
                        backgroundColor:
                          curScore === maxB ? 'var(--hw-green-ink)' : 'var(--hw-paper)',
                        borderColor: 'var(--hw-green-ink)',
                        color: curScore === maxB ? '#FFFFFF' : 'var(--hw-green-ink)',
                      }}
                    >
                      کامل ({toPersianDigits(maxB)})
                    </button>
                    {maxB >= 0.5 && (
                      <button
                        type="button"
                        onClick={() =>
                          setScores((s) => ({
                            ...s,
                            [q.id]: Number((maxB / 2).toFixed(2)),
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg border cursor-pointer"
                        style={{
                          backgroundColor:
                            curScore > 0 && curScore < maxB
                              ? 'var(--hw-yellow)'
                              : 'var(--hw-paper)',
                          borderColor: 'var(--hw-ink)',
                          color:
                            curScore > 0 && curScore < maxB ? '#1B243B' : 'var(--hw-ink)',
                        }}
                      >
                        نصف ({toPersianDigits(Number((maxB / 2).toFixed(2)))})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setScores((s) => ({ ...s, [q.id]: 0 }));
                        setCheckedRubrics((c) => ({ ...c, [q.id]: [] }));
                      }}
                      className="px-2.5 py-1 rounded-lg border cursor-pointer"
                      style={{
                        backgroundColor:
                          curScore === 0 ? 'var(--hw-red-soft)' : 'var(--hw-paper)',
                        borderColor: 'var(--hw-red)',
                        color: 'var(--hw-red)',
                      }}
                    >
                      صفر
                    </button>
                  </div>
                </div>

                <div className="text-sm leading-7 font-medium" style={{ color: 'var(--hw-text)' }}>
                  {renderUnderlined(q.question)}
                </div>

                <div
                  className="p-2.5 rounded-xl border text-xs sm:text-sm"
                  style={{
                    backgroundColor: 'var(--hw-blue-soft)',
                    borderColor: 'var(--hw-line-strong)',
                    color: 'var(--hw-text)',
                  }}
                >
                  <strong className="font-head ml-1" style={{ color: 'var(--hw-ink)' }}>
                    پاسخ شما:
                  </strong>
                  {(answers[q.id] || '').trim() || '— (پاسخی ثبت نشده)'}
                </div>

                {q.rubrics.length > 0 ? (
                  <div className="space-y-1.5">
                    {q.rubrics.map((r, rIdx) => {
                      const isCk = checked.includes(rIdx);
                      return (
                        <button
                          key={rIdx}
                          type="button"
                          onClick={() => toggleRubric(q, rIdx)}
                          className="w-full text-right flex items-center justify-between gap-2 p-2 rounded-lg border text-xs sm:text-sm cursor-pointer"
                          style={{
                            backgroundColor: isCk
                              ? 'var(--hw-green-soft)'
                              : 'var(--hw-paper-warm)',
                            borderColor: isCk
                              ? 'var(--hw-green-ink)'
                              : 'var(--hw-line-strong)',
                          }}
                        >
                          <span className="flex items-center gap-2" style={{ color: 'var(--hw-text)' }}>
                            {isCk ? (
                              <CheckSquare className="w-4 h-4 shrink-0" style={{ color: 'var(--hw-green-ink)' }} />
                            ) : (
                              <Square className="w-4 h-4 shrink-0" style={{ color: 'var(--hw-muted)' }} />
                            )}
                            {r.text}
                          </span>
                          <span className="font-head font-bold shrink-0" style={{ color: 'var(--hw-ink)' }}>
                            +{toPersianDigits(r.score)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className="p-2.5 rounded-xl text-xs sm:text-sm"
                    style={{
                      backgroundColor: 'var(--hw-green-soft)',
                      color: 'var(--hw-green-ink)',
                    }}
                  >
                    <strong className="font-head ml-1">پاسخ کلیدی:</strong>
                    {q.answer}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={finalizeGrading}
            className="hw-btn hw-btn-primary px-8 py-3 text-sm"
          >
            ثبت نهایی و نمایش کارنامهٔ تحلیلی
          </button>
        </div>
      </div>
    );
  }

  // ==================== VIEW 4: ANALYTICAL REPORT CARD ====================
  if (mode === 'result') {
    const scoreOutOf20 =
      totalMaxScore > 0
        ? Number(((totalEarnedScore / totalMaxScore) * 20).toFixed(2))
        : 0;
    const realmRows = [
      {
        label: 'قلمرو زبانی (لغت، املا، دستور)',
        earned: Number(realmAnalytics.zabani.earned.toFixed(2)),
        max: Number(realmAnalytics.zabani.max.toFixed(2)),
        bg: 'var(--hw-blue-soft)',
      },
      {
        label: 'قلمرو ادبی (آرایه‌ها و قالب)',
        earned: Number(realmAnalytics.adabi.earned.toFixed(2)),
        max: Number(realmAnalytics.adabi.max.toFixed(2)),
        bg: 'var(--hw-purple-soft)',
      },
      {
        label: 'قلمرو فکری (معنی و درک مطلب)',
        earned: Number(realmAnalytics.fekri.earned.toFixed(2)),
        max: Number(realmAnalytics.fekri.max.toFixed(2)),
        bg: 'var(--hw-green-soft)',
      },
    ].filter((r) => r.max > 0);

    const weakest = [...realmRows].sort(
      (a, b) => a.earned / a.max - b.earned / b.max
    )[0];

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <section className="hw-sheet-ruled p-6 sm:p-8 text-center space-y-4">
          <span
            className="hw-badge inline-block px-3.5 py-1 text-xs font-extrabold"
            style={{ backgroundColor: 'var(--hw-yellow)', color: '#1B243B' }}
          >
            کارنامهٔ تحلیلی آزمون فارسی ۳
          </span>
          <div className="font-head font-extrabold text-4xl sm:text-5xl" style={{ color: 'var(--hw-ink)' }}>
            {toPersianDigits(totalEarnedScore)} <span className="text-2xl">از {toPersianDigits(totalMaxScore)}</span>
          </div>
          <div className="text-sm font-bold" style={{ color: 'var(--hw-muted)' }}>
            معادل نمرهٔ {toPersianDigits(scoreOutOf20)} از ۲۰ · {toPersianDigits(examQs.length)} سؤال
            {studentName ? ` · ${studentName}` : ''}
          </div>

          {/* Realm Breakdown Bars */}
          <div className="pt-4 space-y-3 text-right">
            {realmRows.map((r) => {
              const pct = r.max > 0 ? Math.round((r.earned / r.max) * 100) : 0;
              return (
                <div
                  key={r.label}
                  className="p-3.5 rounded-xl border-2"
                  style={{
                    backgroundColor: r.bg,
                    borderColor: 'var(--hw-ink)',
                  }}
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-head font-bold mb-1.5">
                    <span style={{ color: 'var(--hw-ink)' }}>{r.label}</span>
                    <span style={{ color: 'var(--hw-text)' }}>
                      {toPersianDigits(r.earned)} از {toPersianDigits(r.max)} ({toPersianDigits(pct)}٪)
                    </span>
                  </div>
                  <div
                    className="h-2.5 rounded-full overflow-hidden border"
                    style={{
                      backgroundColor: 'var(--hw-paper)',
                      borderColor: 'var(--hw-ink)',
                    }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: 'var(--hw-ink)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Advisor Recommendation */}
          {weakest && (
            <div className="hw-dashed-box p-4 text-right text-xs sm:text-sm leading-7">
              <strong className="font-head ml-1" style={{ color: 'var(--hw-red)' }}>
                توصیهٔ هوشمند مشاوره برای رسیدن به ۲۰:
              </strong>
              <span style={{ color: 'var(--hw-text)' }}>
                بیشترین نمرهٔ ازدست‌رفتهٔ شما در <strong>{weakest.label}</strong> بوده است (
                {toPersianDigits(Number((weakest.max - weakest.earned).toFixed(2)))} نمره فاصله تا سقف).
                توصیه می‌شود در بخش «بانک سؤالات نهایی» فیلتر همین قلمرو را بزنید و ۱۵ سؤال پرتکرار آن را مرور کنید.
              </span>
            </div>
          )}

          <div className="pt-3 flex flex-wrap items-center justify-center gap-3 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="hw-btn px-5 py-2.5 text-sm flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>چاپ / ذخیره PDF کارنامه</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('setup')}
              className="hw-btn hw-btn-primary px-6 py-2.5 text-sm flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ساخت آزمون جدید</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ==================== VIEW 5: OFFICIAL PRINTABLE ADVISOR SHEET ====================
  return (
    <div className="space-y-5">
      {/* Screen-only Advisor Print Controls */}
      <div className="hw-sheet p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'questions_only', label: 'فقط برگهٔ سؤال (برای دانش‌آموز)' },
              { id: 'answers_only', label: 'فقط پاسخ‌نامهٔ کلیدی (برای مصحح)' },
              { id: 'both', label: 'سؤال + پاسخ با هم' },
            ] as { id: PrintVariant; label: string }[]
          ).map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setPrintVariant(v.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-head font-bold border-2 cursor-pointer"
              style={{
                backgroundColor:
                  printVariant === v.id ? 'var(--hw-ink)' : 'var(--hw-paper)',
                borderColor: 'var(--hw-ink)',
                color:
                  printVariant === v.id ? 'var(--hw-paper)' : 'var(--hw-ink)',
              }}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => startExam('print_sheet')}
            className="hw-btn px-3 py-1.5 text-xs flex items-center gap-1"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>طرح مجدد سؤالات</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hw-btn hw-btn-primary px-4 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ / ذخیره PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('setup')}
            className="hw-btn px-3 py-1.5 text-xs"
          >
            بازگشت
          </button>
        </div>
      </div>

      {/* Official Final Exam Paper */}
      <section className="hw-sheet p-6 sm:p-8 space-y-5">
        {/* Official Header Box */}
        <div
          className="border-2 rounded-xl p-4 space-y-3"
          style={{ borderColor: 'var(--hw-ink)' }}
        >
          <div className="text-center font-head font-extrabold text-sm" style={{ color: 'var(--hw-ink)' }}>
            باسمه تعالی
          </div>
          <div className="text-center font-head font-extrabold text-lg sm:text-xl" style={{ color: 'var(--hw-ink)' }}>
            {examTitle}
            {printVariant === 'answers_only' ? ' — پاسخ‌نامهٔ کلیدی و ریزبارم' : ''}
          </div>
          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t text-xs font-bold"
            style={{ borderColor: 'var(--hw-line-strong)', color: 'var(--hw-text)' }}
          >
            <div>نام و نام خانوادگی: {studentName || '....................'}</div>
            <div>پایه: دوازدهم (مشترک همهٔ رشته‌ها)</div>
            <div>زمان پاسخ‌گویی: {toPersianDigits(Math.round(initialDurationSec / 60))} دقیقه</div>
            <div>بارم کل: {toPersianDigits(totalMaxScore)} نمره</div>
          </div>
        </div>

        {/* Questions / Answers Table */}
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr
              className="font-head font-extrabold text-xs border-2"
              style={{
                backgroundColor: 'var(--hw-blue-soft)',
                borderColor: 'var(--hw-ink)',
                color: 'var(--hw-ink)',
              }}
            >
              <th className="py-2.5 px-2 text-center w-12 border-l" style={{ borderColor: 'var(--hw-ink)' }}>
                ردیف
              </th>
              <th className="py-2.5 px-3 text-right">
                {printVariant === 'answers_only' ? 'پاسخ کلیدی و ریزبارم' : 'شرح سؤال'}
              </th>
              <th className="py-2.5 px-2 text-center w-16 border-r" style={{ borderColor: 'var(--hw-ink)' }}>
                بارم
              </th>
            </tr>
          </thead>
          <tbody>
            {examQs.map((q, idx) => (
              <tr
                key={q.id}
                className="border-2 align-top"
                style={{ borderColor: 'var(--hw-line-strong)' }}
              >
                <td
                  className="py-3 px-2 text-center font-head font-extrabold border-l"
                  style={{ borderColor: 'var(--hw-line-strong)', color: 'var(--hw-ink)' }}
                >
                  {toPersianDigits(idx + 1)}
                </td>
                <td className="py-3 px-3 space-y-2 leading-7">
                  {printVariant !== 'answers_only' && (
                    <div>
                      <span className="text-[11px] font-head font-bold ml-1.5" style={{ color: 'var(--hw-muted)' }}>
                        [{q.realm} · درس {toPersianDigits(q.lessonNum)}]
                      </span>
                      <span style={{ color: 'var(--hw-text)' }}>
                        {renderUnderlined(q.question)}
                      </span>
                    </div>
                  )}

                  {printVariant === 'questions_only' && (
                    <div
                      className="h-8 border-b border-dashed"
                      style={{ borderColor: 'var(--hw-line-strong)' }}
                    />
                  )}

                  {printVariant !== 'questions_only' && (
                    <div
                      className="p-2 rounded-lg text-xs sm:text-sm"
                      style={{
                        backgroundColor: 'var(--hw-green-soft)',
                        color: 'var(--hw-green-ink)',
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 inline ml-1" />
                      <strong>پاسخ: </strong>
                      {q.answer}
                    </div>
                  )}
                </td>
                <td
                  className="py-3 px-2 text-center font-head font-extrabold border-r"
                  style={{ borderColor: 'var(--hw-line-strong)', color: 'var(--hw-ink)' }}
                >
                  {toPersianDigits(q.baram)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
