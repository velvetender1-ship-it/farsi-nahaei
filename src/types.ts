export interface LessonMeta {
  lessonNum: number;
  title: string;
  chapterNum: number;
  chapter: string;
  author: string;
  advice: string;
  weights: {
    zabani: number | null;
    adabi: number | null;
    fekri: number | null;
  };
}

export interface RubricItem {
  text: string;
  score: number;
}

export interface ExamQuestion {
  id: string;
  lessonNum: number;
  lessonTitle: string;
  qNum: number;
  realm: string;
  subtopic: string;
  examDate: string;
  baram: string;
  question: string;
  underlinedWords: string[];
  answer: string;
  rubrics: RubricItem[];
  tip: string;
}

export interface GlossaryAppearance {
  questionId: string;
  examDate: string;
  lessonNum: number;
}

export interface GlossaryEntry {
  id: string;
  lessonNum: number;
  lessonTitle: string;
  sectionLabel: string;
  word: string;
  wordPlain: string;
  meaning: string;
  source: 'textbook' | 'exam';
  examAppearances: GlossaryAppearance[];
}

export interface TextbookChapter {
  file: string;
  title: string;
  pages: string[];
}

export interface VerseEntry {
  id: string;
  num: number;
  lessonNum: number;
  lessonLabel: string;
  isPoetry: boolean;
  lines: string[];
  text: string;
  meaning: string;
  matchedQuestionIds: string[];
}

export type AppTab = 'glossary' | 'bank' | 'lessons' | 'drills' | 'exam';
export type ThemeMode = 'light' | 'sepia' | 'dark';
export type FontPreset =
  | 'kahroba-iransans'
  | 'nozha-iransans'
  | 'kahroba-nazanin'
  | 'sahel-vazir';

export interface SpellingDrill {
  id: string;
  lessonNum: number;
  examDate: string;
  sentenceBefore: string;
  sentenceAfter: string;
  options: [string, string];
  correct: string;
  explanation: string;
}

export interface UserProgress {
  solvedQuestionIds: string[];
  bookmarkedQuestionIds: string[];
  masteredGlossaryIds: string[];
  bookmarkedGlossaryIds: string[];
  completedLessonNums: number[];
  wrongSpellingIds: string[];
  examHistory: {
    id: string;
    date: string;
    score: number;
    maxScore: number;
    questionCount: number;
    durationSec: number;
  }[];
}
