import React from 'react';
import {
  BookA,
  BookOpen,
  FileCheck2,
  Search,
  Sparkles,
} from 'lucide-react';
import type { AppTab, FontPreset, ThemeMode } from '../types';
import { toPersianDigits } from '../utils/format';

interface StudioBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  fontPreset: FontPreset;
  onFontPresetChange: (f: FontPreset) => void;
  glossaryCount: number;
  questionCount: number;
  versesCount: number;
}

export const StudioBar: React.FC<StudioBarProps> = ({
  activeTab,
  onTabChange,
  theme,
  onThemeChange,
  fontPreset,
  onFontPresetChange,
  glossaryCount,
  questionCount,
  versesCount,
}) => {
  const navItems: {
    id: AppTab;
    label: string;
    badge?: string;
    ready: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'glossary',
      label: 'واژه‌نامهٔ هوشمند',
      badge: toPersianDigits(glossaryCount),
      ready: true,
      icon: <BookA className="w-4 h-4" />,
    },
    {
      id: 'bank',
      label: 'بانک سؤالات نهایی',
      badge: toPersianDigits(questionCount),
      ready: true,
      icon: <Search className="w-4 h-4" />,
    },
    {
      id: 'lessons',
      label: 'کتاب درسی زنده',
      badge: toPersianDigits(versesCount),
      ready: true,
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'drills',
      label: 'املا و فلش‌کارت',
      badge: '۴۰+',
      ready: true,
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'exam',
      label: 'آزمون‌ساز ۲۰ نمره',
      badge: '۲۰',
      ready: true,
      icon: <FileCheck2 className="w-4 h-4" />,
    },
  ];

  return (
    <header className="studio-bar sticky top-0 z-40 no-print">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#FFE680] text-[#1B243B] flex items-center justify-center font-head font-extrabold text-base border-2 border-[#FFFDF5]">
            ف۳
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-head font-extrabold text-sm sm:text-base tracking-tight text-[#FFFDF5]">
                دفترچهٔ نهایی فارسی ۳
              </span>
              <span className="bg-[#FFE680] text-[#1B243B] px-2 py-0.5 rounded-full text-[11px] font-head font-extrabold">
                دوازدهم
              </span>
            </div>
          </div>
        </div>

        {/* Studio Controls: Font, Theme, Print */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="انتخاب فونت"
            value={fontPreset}
            onChange={(e) => onFontPresetChange(e.target.value as FontPreset)}
            className="bg-[#273454] text-[#FFFDF5] border border-[#6B8EF5] rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer focus:outline-none"
          >
            <option value="kahroba-iransans">فونت: کهربا + ایران‌سنس</option>
            <option value="kahroba-nazanin">فونت: کهربا + بی‌نازنین (ادبی)</option>
            <option value="nozha-iransans">فونت: نزهت + ایران‌سنس</option>
            <option value="sahel-vazir">فونت: ساحل + وزیرمتن</option>
          </select>

          <div className="flex items-center bg-[#273454] border border-[#4A5B85] rounded-lg p-0.5 text-xs">
            {(
              [
                { id: 'light', label: 'کاغذی' },
                { id: 'sepia', label: 'سپیا' },
                { id: 'dark', label: 'شب' },
              ] as { id: ThemeMode; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onThemeChange(t.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  theme === t.id
                    ? 'bg-[#FFE680] text-[#1B243B]'
                    : 'text-[#DCE6F8] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation Ribbon */}
      <div className="bg-[#151D31] border-t border-[#2A3759]">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-1.5 flex items-center gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-head font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FFFDF6] text-[#1E3A8A]'
                    : 'text-[#CBD6EC] hover:bg-[#273454] hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      active
                        ? 'bg-[#FFE680] text-[#1B243B]'
                        : 'bg-[#273454] text-[#FFE680]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                {!item.ready && (
                  <span className="text-[10px] opacity-65 font-normal">
                    (مرحله بعد)
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
