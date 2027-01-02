import { buildLockedGlyphChecker, type CommentItem } from '@antielement/shared';
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { countOpenItemComments, getItemComments } from '../sharedWorkbenchTypes';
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
  effectiveCssStyle: 'normal' | 'italic';
  activeTab: GlyphCategoryTab;
  selectedChar: string;
  lockedItems: Set<string>;
  comments: CommentItem[];
  locked: boolean;
  busy: boolean;
  onChangeTab: (tab: GlyphCategoryTab) => void;
  onSelectChar: (ch: string) => void;
  onToggleGlyphLock: (ch: string) => Promise<void>;
  onAddGlyphComment: (ch: string, styleName: string, body: string) => Promise<void>;
}

export const GlyphMatrixAndInspector: React.FC<GlyphMatrixAndInspectorProps> = ({
  previewFontStack,
  activeStyle,
  effectiveCssStyle,
  activeTab,
  selectedChar,
  lockedItems,
  comments,
  locked,
  busy,
  onChangeTab,
  onSelectChar,
  onToggleGlyphLock,
  onAddGlyphComment,
}) => {
  const { wt } = useWorkbenchText();
  const [cjkQuery, setCjkQuery] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const coveredChars = activeStyle?.coveredChars ?? [];
  const activeStyleName = activeStyle?.styleName ?? 'Regular';
  const activeWeight = activeStyle?.weight ?? 400;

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
  const isSelectedLocked = isStyleLocked || isCharLocked(selectedChar);
  const selectedComments = getItemComments(comments, 'glyph', selectedChar);

  const tabs: ReadonlyArray<{ id: GlyphCategoryTab; label: string }> = [
    { id: 'upper', label: wt('wb.font.tabUpper') },
    { id: 'lower', label: wt('wb.font.tabLower') },
    { id: 'digits-punct', label: wt('wb.font.tabDigits') },
    ...(cjkStats.coveredCount > 0 || activeTab === 'cjk'
      ? [{ id: 'cjk' as const, label: wt('wb.font.tabCjk') }]
      : []),
  ];

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentDraft.trim();
    if (!text || submitting || busy) return;
    setSubmitting(true);
    try {
      await onAddGlyphComment(selectedChar, activeStyleName, text);
      setCommentDraft('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-[14px] bg-[#eef0f4] p-[3px]">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex h-[28px] cursor-pointer items-center rounded-[11px] px-3 text-[12.5px] whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white font-semibold text-[#15171d] shadow-[0_1px_3px_rgba(33,40,58,0.1)]'
                    : 'font-medium text-[#636b7b] hover:text-[#15171d]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[13px] text-[#707784]">
          <span className="font-mono text-[12px] text-[#5c6577]">
            {selectedChar} · {formatUnicodeHex(selectedChar)}
          </span>

          <button
            type="button"
            disabled={locked || busy}
            onClick={() => void onToggleGlyphLock(selectedChar)}
            title={isSelectedLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
            aria-label={isSelectedLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
            className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              isSelectedLocked
                ? 'bg-[#e8f0ff] text-[#2864eb]'
                : 'bg-[#f3f5f9] text-[#5c6577] hover:bg-[#e8ecf4] hover:text-[#151923]'
            }`}
          >
            <Icon icon={isSelectedLocked ? 'vibit-solid:lock' : 'vibit-solid:unlock'} className="h-3.5 w-3.5" />
          </button>

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[8px] bg-[#f3f5f9] px-2 text-[12px] font-medium text-[#5c6577] transition-colors hover:bg-[#e8ecf4] hover:text-[#151923]"
              >
                <Icon icon="vibit-solid:comment-add" className="h-3.5 w-3.5" />
                {selectedComments.length > 0 ? (
                  <span className="font-mono text-[11px] font-semibold text-[#2864eb]">
                    {selectedComments.length}
                  </span>
                ) : null}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-2.5 rounded-[14px] p-3.5">
              <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#151923]">
                <span>
                  {selectedChar} ({formatUnicodeHex(selectedChar)})
                </span>
                <span className="font-mono text-[11px] font-normal text-[#707784]">
                  {activeStyleName}
                </span>
              </div>

              {selectedComments.length > 0 ? (
                <div className="max-h-32 space-y-1.5 overflow-y-auto">
                  {selectedComments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-[8.5px] bg-[#f3f5f9] px-2.5 py-2 text-[12px] text-[#252e3f]"
                    >
                      {c.body}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11.5px] text-[#858e9e]">{wt('wb.common.noComments')}</p>
              )}

              <form onSubmit={handleSubmitComment} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder={wt('wb.common.commentPlaceholder')}
                  className="h-8 min-w-0 flex-1 rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px] text-[#151923] outline-none focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
                />
                <button
                  type="submit"
                  disabled={!commentDraft.trim() || busy || submitting}
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8.5px] bg-[#2864eb] text-white hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Icon icon="vibit-solid:chevron-up" className="h-3.5 w-3.5" />
                </button>
              </form>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {activeTab === 'cjk' ? (
        <div className="flex h-[35px] items-center gap-2 rounded-[11px] bg-[#f3f5f9] px-3 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]">
          <Icon icon="vibit-solid:search" className="h-3.5 w-3.5 text-[#7c8596]" />
          <input
            type="text"
            value={cjkQuery}
            onChange={(e) => setCjkQuery(e.target.value)}
            placeholder={wt('wb.font.cjkFilterPlaceholder')}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[#151923] outline-none placeholder:text-[#8a93a4]"
          />
        </div>
      ) : null}

      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-7 xl:grid-cols-8">
        {currentStats.chars.map((ch) => {
          const covered = currentStats.coveredSet.has(ch);
          const isLocked = isStyleLocked || isCharLocked(ch);
          const isSelected = selectedChar === ch;
          const openComments = countOpenItemComments(comments, 'glyph', ch);

          return (
            <button
              key={ch}
              type="button"
              aria-label={ch}
              title={`${ch} (${formatUnicodeHex(ch)})`}
              aria-pressed={isSelected}
              onClick={() => onSelectChar(ch)}
              className={`relative flex aspect-square cursor-pointer items-center justify-center rounded-[15px] border transition-all ${
                isSelected
                  ? 'border-[#2864eb] bg-[#eef3ff] text-[#2864eb] shadow-[inset_0_0_0_0.5px_#2864eb]'
                  : covered
                    ? 'border-[#e9ebf0] bg-white text-[#15171d] hover:border-[#b1c4eb]'
                    : 'border-[#e9ebf0] bg-[#fafbfd] text-[#8a93a4] opacity-75 hover:border-[#b1c4eb] hover:opacity-100'
              }`}
            >
              {isLocked || openComments > 0 ? (
                <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5">
                  {isLocked ? (
                    <Icon icon="vibit-solid:lock" className="h-2.5 w-2.5 text-[#2864eb]" />
                  ) : null}
                  {openComments > 0 ? (
                    <span className="inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#2864eb] px-1 font-mono text-[9px] font-bold text-white">
                      {openComments}
                    </span>
                  ) : null}
                </span>
              ) : null}

              <span
                className="leading-none"
                style={{
                  fontFamily: previewFontStack,
                  fontWeight: activeWeight,
                  fontStyle: effectiveCssStyle,
                  fontSize: '44px',
                }}
              >
                {ch}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
