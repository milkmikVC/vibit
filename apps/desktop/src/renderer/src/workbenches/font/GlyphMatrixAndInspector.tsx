import { buildLockedGlyphChecker, type CommentItem } from '@antielement/shared';
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { countOpenItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  computeGlyphCoverageStats,
  formatUnicodeHex,
  type GlyphCategoryTab,
  type NormalizedFontStyle,
} from './fontHelpers';

interface GlyphMatrixAndInspectorProps {
  previewFontStack: string;
  activeStyle: NormalizedFontStyle | null;
  activeTab: GlyphCategoryTab;
  selectedChar: string;
  lockedItems: Set<string>;
  comments: CommentItem[];
  onChangeTab: (tab: GlyphCategoryTab) => void;
  onSelectChar: (ch: string) => void;
}

export const GlyphMatrixAndInspector: React.FC<GlyphMatrixAndInspectorProps> = ({
  previewFontStack,
  activeStyle,
  activeTab,
  selectedChar,
  lockedItems,
  comments,
  onChangeTab,
  onSelectChar,
}) => {
  const { wt } = useWorkbenchText();
  const [cjkQuery, setCjkQuery] = useState('');

  const coveredChars = activeStyle?.coveredChars ?? [];
  const activeStyleName = activeStyle?.styleName ?? 'Regular';
  const activeWeight = activeStyle?.weight ?? 400;
  const activeCssStyle = activeStyle?.cssStyle ?? 'normal';

  const upperStats = useMemo(() => computeGlyphCoverageStats(coveredChars, 'upper'), [coveredChars]);
  const lowerStats = useMemo(() => computeGlyphCoverageStats(coveredChars, 'lower'), [coveredChars]);
  const digitsStats = useMemo(
    () => computeGlyphCoverageStats(coveredChars, 'digits-punct'),
    [coveredChars],
  );
  const cjkStats = useMemo(
    () => computeGlyphCoverageStats(coveredChars, 'cjk', cjkQuery),
    [coveredChars, cjkQuery],
  );

  const currentStats =
    activeTab === 'upper'
      ? upperStats
      : activeTab === 'lower'
        ? lowerStats
        : activeTab === 'digits-punct'
          ? digitsStats
          : cjkStats;

  const { isStyleLocked, isCharLocked } = buildLockedGlyphChecker([...lockedItems], activeStyleName);

  const tabs: ReadonlyArray<{ id: GlyphCategoryTab; label: string; badge: string }> = [
    {
      id: 'upper',
      label: wt('wb.font.tabUpper'),
      badge: `${upperStats.coveredCount}/${upperStats.totalCount}`,
    },
    {
      id: 'lower',
      label: wt('wb.font.tabLower'),
      badge: `${lowerStats.coveredCount}/${lowerStats.totalCount}`,
    },
    {
      id: 'digits-punct',
      label: wt('wb.font.tabDigits'),
      badge: `${digitsStats.coveredCount}/${digitsStats.totalCount}`,
    },
    {
      id: 'cjk',
      label: wt('wb.font.tabCjk'),
      badge: `${cjkStats.coveredCount}`,
    },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-[11px] bg-[#eff2f7] p-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex h-[28px] cursor-pointer items-center gap-1.5 rounded-[8.5px] px-3 text-[12.5px] transition-all ${
                  active
                    ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.09)]'
                    : 'font-medium text-[#687285] hover:text-[#151923]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[10.5px] tabular-nums ${
                    active ? 'text-[#2864eb]' : 'text-[#8e97a8]'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[12px] text-[#7c8596]">
          {activeTab === 'cjk'
            ? wt('wb.font.cjkCoveredCount', { covered: cjkStats.coveredCount })
            : wt('wb.font.coveredCount', {
                covered: currentStats.coveredCount,
                total: currentStats.totalCount,
              })}
        </span>
      </div>

      {activeTab === 'cjk' ? (
        <div className="flex h-[34px] items-center gap-2 rounded-[10px] bg-[#f3f5f9] px-3 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]">
          <Icon icon="heroicons:magnifying-glass" className="h-3.5 w-3.5 text-[#7c8596]" />
          <input
            type="text"
            value={cjkQuery}
            onChange={(e) => setCjkQuery(e.target.value)}
            placeholder={wt('wb.font.cjkFilterPlaceholder')}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[#151923] outline-none placeholder:text-[#8a93a4]"
          />
        </div>
      ) : null}

      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-9">
        {currentStats.chars.map((ch) => {
          const covered = currentStats.coveredSet.has(ch);
          const isLocked = isStyleLocked || isCharLocked(ch);
          const isSelected = selectedChar === ch;
          const openComments = countOpenItemComments(comments, 'glyph', ch);

          return (
            <button
              key={ch}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectChar(ch)}
              className={`group relative flex aspect-square cursor-pointer flex-col items-center justify-between overflow-hidden rounded-[13px] p-2 transition-all ${
                isSelected
                  ? 'bg-[#eef3ff] text-[#2864eb] shadow-[inset_0_0_0_1.5px_#2864eb]'
                  : covered
                    ? 'bg-white text-[#15171d] shadow-[inset_0_0_0_1px_#e9ebf0] hover:bg-[#f6f8fc] hover:shadow-[inset_0_0_0_1px_#b1c4eb]'
                    : 'bg-[#f8f9fc] text-[#8a93a4] opacity-70 shadow-[inset_0_0_0_1px_#e9ebf0] hover:opacity-95'
              }`}
            >
              {/* Ascender & Baseline typographic guides */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2 left-2 top-[22%] border-t border-dashed border-[#151923]/10"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2 left-2 top-[73%] border-t border-[#2864eb]/25"
              />

              <div className="z-10 flex w-full items-center justify-between">
                <span
                  className={`font-mono text-[9.5px] ${
                    isSelected ? 'font-semibold text-[#2864eb]' : 'text-[#8e97a8]'
                  }`}
                >
                  {formatUnicodeHex(ch)}
                </span>
                <div className="flex items-center gap-0.5">
                  {isLocked ? (
                    <Icon icon="lucide:lock" className="h-2.5 w-2.5 text-[#2864eb]" />
                  ) : null}
                  {openComments > 0 ? (
                    <span className="inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#2864eb] px-1 font-mono text-[9px] font-bold text-white">
                      {openComments}
                    </span>
                  ) : null}
                </div>
              </div>

              <span
                className="z-10 leading-none"
                style={{
                  fontFamily: previewFontStack,
                  fontWeight: activeWeight,
                  fontStyle: activeCssStyle,
                  fontSize: '36px',
                }}
              >
                {ch}
              </span>

              <span className="h-1" />
            </button>
          );
        })}
      </div>
    </section>
  );
};
