import { useState, useEffect } from 'react';
import type { UserProgress } from '../types';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function normalizePersianSearch(input: string): string {
  return input
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .trim()
    .toLowerCase();
}

export function parseBaram(baram: string): number {
  if (!baram) return 0.25;
  const english = baram
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace('/', '.')
    .replace('٫', '.');
  const n = parseFloat(english);
  return Number.isFinite(n) && n > 0 ? n : 0.25;
}

const DEFAULT_PROGRESS: UserProgress = {
  solvedQuestionIds: [],
  bookmarkedQuestionIds: [],
  masteredGlossaryIds: [],
  bookmarkedGlossaryIds: [],
  completedLessonNums: [],
  wrongSpellingIds: [],
  examHistory: [],
};

const STORAGE_KEY = 'farsi_nahaei_progress_v2';

export function useProgress() {
  const [progress, setProgress] = useState<UserProgress>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_PROGRESS, ...JSON.parse(raw) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PROGRESS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  const toggleSolved = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      solvedQuestionIds: prev.solvedQuestionIds.includes(id)
        ? prev.solvedQuestionIds.filter((x) => x !== id)
        : [...prev.solvedQuestionIds, id],
    }));
  };

  const toggleBookmark = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedQuestionIds: prev.bookmarkedQuestionIds.includes(id)
        ? prev.bookmarkedQuestionIds.filter((x) => x !== id)
        : [...prev.bookmarkedQuestionIds, id],
    }));
  };

  const toggleMasteredGlossary = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      masteredGlossaryIds: prev.masteredGlossaryIds.includes(id)
        ? prev.masteredGlossaryIds.filter((x) => x !== id)
        : [...prev.masteredGlossaryIds, id],
    }));
  };

  const toggleBookmarkGlossary = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedGlossaryIds: prev.bookmarkedGlossaryIds.includes(id)
        ? prev.bookmarkedGlossaryIds.filter((x) => x !== id)
        : [...prev.bookmarkedGlossaryIds, id],
    }));
  };

  const toggleLessonCompleted = (lessonNum: number) => {
    setProgress((prev) => ({
      ...prev,
      completedLessonNums: prev.completedLessonNums.includes(lessonNum)
        ? prev.completedLessonNums.filter((x) => x !== lessonNum)
        : [...prev.completedLessonNums, lessonNum],
    }));
  };

  const addWrongSpelling = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      wrongSpellingIds: prev.wrongSpellingIds.includes(id)
        ? prev.wrongSpellingIds
        : [...prev.wrongSpellingIds, id],
    }));
  };

  const removeWrongSpelling = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      wrongSpellingIds: prev.wrongSpellingIds.filter((x) => x !== id),
    }));
  };

  const addExamResult = (result: UserProgress['examHistory'][number]) => {
    setProgress((prev) => ({
      ...prev,
      examHistory: [result, ...prev.examHistory].slice(0, 20),
    }));
  };

  return {
    progress,
    toggleSolved,
    toggleBookmark,
    toggleMasteredGlossary,
    toggleBookmarkGlossary,
    toggleLessonCompleted,
    addWrongSpelling,
    removeWrongSpelling,
    addExamResult,
  };
}
