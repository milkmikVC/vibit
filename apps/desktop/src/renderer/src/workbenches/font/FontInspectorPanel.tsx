import { buildLockedGlyphChecker, type CommentItem } from '@antielement/shared';
import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { getItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  formatUnicodeHex,
  type NormalizedFontStyle,
} from './fontHelpers';

interface FontInspectorPanelProps {
  family: string;
  previewFontStack: string;
  styles: NormalizedFontStyle[];
  activeStyle: NormalizedFontStyle | null;
  selectedChar: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  lockedItems: Set<string>;
  comments: CommentItem[];
  highlightedCommentId?: string | null;
  isEmpty: boolean;
  locked: boolean;
  busy: boolean;
  onSelectStyle: (styleId: string) => void;
  onChangeFontSize: (next: number) => void;
  onChangeLineHeight: (next: number) => void;
  onChangeLetterSpacing: (next: number) => void;
  onToggleGlyphLock: (ch: string) => Promise<void>;
  onDownloadFontFile: (format: 'woff2' | 'ttf') => Promise<void>;
  onCopyFontCss: () => Promise<void>;
  onExportPack: () => Promise<void>;
  onAddGlyphComment: (ch: string, styleName: string, body: string) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
}

export const FontInspectorPanel: React.FC<FontInspectorPanelProps> = ({
  family,
  previewFontStack,
  styles,
  activeStyle,
  selectedChar,
  fontSize,
  lineHeight,
  letterSpacing,
  lockedItems,
  comments,
  highlightedCommentId,
  isEmpty,
  locked,
  busy,
  onSelectStyle,
  onChangeFontSize,
  onChangeLineHeight,
  onChangeLetterSpacing,
  onToggleGlyphLock,
  onDownloadFontFile,
  onCopyFontCss,
  onExportPack,
  onAddGlyphComment,
  onOpenCommentsDrawer,
}) => {
  const { wt } = useWorkbenchText();
  const [commentDraft, setCommentDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeStyleName = activeStyle?.styleName ?? 'Regular';
  const activeWeight = activeStyle?.weight ?? 400;
  const activeCssStyle = activeStyle?.cssStyle ?? 'normal';
  const unicodeHex = formatUnicodeHex(selectedChar);
  const isCovered = (activeStyle?.coveredChars ?? []).includes(selectedChar);

  const { isStyleLocked, isCharLocked } = buildLockedGlyphChecker([...lockedItems], activeStyleName);
  const isSelectedLocked = isStyleLocked || isCharLocked(selectedChar);
  const selectedComments = getItemComments(comments, 'glyph', selectedChar);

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
    <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col border-t border-[rgba(15,23,42,0.06)] bg-transparent px-5 py-5 lg:w-[320px] lg:border-t-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3.5">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[#151923]">
            {selectedChar}
          </h2>
          <span className="font-mono text-[12px] text-[#7c8596]">{unicodeHex}</span>
        </div>

        <button
          type="button"
          disabled={locked || busy || isEmpty}
          onClick={() => void onToggleGlyphLock(selectedChar)}
          className={`inline-flex h-[28px] cursor-pointer items-center gap-1 rounded-[8px] px-2 text-[11.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            isSelectedLocked
              ? 'bg-[#e8f0ff] text-[#2864eb]'
              : 'bg-[#eceff6] text-[#525b6d] hover:bg-[#e3e7f1] hover:text-[#151923]'
          }`}
        >
          <Icon
            icon={isSelectedLocked ? 'lucide:lock' : 'lucide:lock-open'}
            className="h-3.5 w-3.5"
          />
          <span>{isSelectedLocked ? wt('wb.common.lockedBadge') : wt('wb.common.lockItem')}</span>
        </button>
      </div>

      {/* Elevated Glyph Anatomy Preview (.vx-oneglyph) */}
      <div className="relative flex h-[150px] shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-white shadow-[0_1px_2px_rgba(15,26,48,0.04),inset_0_0_0_1px_rgba(15,26,48,0.06)]">
        <div className="pointer-events-none absolute right-3.5 left-3.5 top-[20%] border-t border-dashed border-[#151923]/16 pt-0.5">
          <span className="font-mono text-[9.5px] text-[#8a93a4]">
            {wt('wb.font.guideAscender')}
          </span>
        </div>
        <div className="pointer-events-none absolute right-3.5 left-3.5 top-[73%] border-t border-[#2864eb]/45 pt-0.5">
          <span className="font-mono text-[9.5px] font-medium text-[#2864eb]">
            {wt('wb.font.guideBaseline')}
          </span>
        </div>
        <div className="pointer-events-none absolute right-3.5 left-3.5 top-[88%] border-t border-dashed border-[#151923]/16 pt-0.5">
          <span className="font-mono text-[9.5px] text-[#8a93a4]">
            {wt('wb.font.guideDescender')}
          </span>
        </div>

        <span
          className="z-10 leading-none text-[#2864eb] select-all"
          style={{
            fontFamily: previewFontStack,
            fontWeight: activeWeight,
            fontStyle: activeCssStyle,
            fontSize: '96px',
          }}
        >
          {selectedChar}
        </span>
      </div>

      {/* Section 1: Typography Controls */}
      <section className="ae-inspector-sec mt-4 border-b border-[rgba(15,23,42,0.06)] pb-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.font.sectionTypography')}
        </h3>
        <div className="ae-inspector-rows space-y-2.5 pl-2.5">
          {styles.length > 0 ? (
            <div className="grid grid-cols-[62px_minmax(0,1fr)] items-center gap-2">
              <span className="text-[12px] text-[#5e6778]">{wt('wb.font.styleLabel')}</span>
              <select
                value={activeStyle?.id ?? ''}
                onChange={(e) => onSelectStyle(e.target.value)}
                aria-label={wt('wb.font.styleLabel')}
                className="ae-inspector-well h-[31px] w-full cursor-pointer rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px] font-medium text-[#181e29] outline-none focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
              >
                {styles.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.styleName} ({st.weight})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid grid-cols-[62px_minmax(0,1fr)_54px] items-center gap-2">
            <span className="text-[12px] text-[#5e6778]">{wt('wb.font.sizeLabel')}</span>
            <input
              type="range"
              min={18}
              max={112}
              step={1}
              value={fontSize}
              onChange={(e) => onChangeFontSize(Number(e.target.value))}
              aria-label={wt('wb.font.sizeLabel')}
              className="h-1.5 w-full cursor-pointer accent-[#2864eb]"
            />
            <span className="ae-inspector-well inline-flex h-[27px] items-center justify-center rounded-[7.5px] bg-[#eceff6] font-mono text-[11px] font-medium text-[#181e29] tabular-nums">
              {fontSize}px
            </span>
          </div>

          <div className="grid grid-cols-[62px_minmax(0,1fr)_54px] items-center gap-2">
            <span className="text-[12px] text-[#5e6778]">{wt('wb.font.trackingLabel')}</span>
            <input
              type="range"
              min={-0.06}
              max={0.2}
              step={0.005}
              value={letterSpacing}
              onChange={(e) => onChangeLetterSpacing(Number(Number(e.target.value).toFixed(3)))}
              aria-label={wt('wb.font.trackingLabel')}
              className="h-1.5 w-full cursor-pointer accent-[#2864eb]"
            />
            <span className="ae-inspector-well inline-flex h-[27px] items-center justify-center rounded-[7.5px] bg-[#eceff6] font-mono text-[11px] font-medium text-[#181e29] tabular-nums">
              {letterSpacing >= 0 ? `+${letterSpacing.toFixed(2)}` : letterSpacing.toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-[62px_minmax(0,1fr)_54px] items-center gap-2">
            <span className="text-[12px] text-[#5e6778]">{wt('wb.font.lineHeightLabel')}</span>
            <input
              type="range"
              min={0.95}
              max={2}
              step={0.05}
              value={lineHeight}
              onChange={(e) => onChangeLineHeight(Number(Number(e.target.value).toFixed(2)))}
              aria-label={wt('wb.font.lineHeightLabel')}
              className="h-1.5 w-full cursor-pointer accent-[#2864eb]"
            />
            <span className="ae-inspector-well inline-flex h-[27px] items-center justify-center rounded-[7.5px] bg-[#eceff6] font-mono text-[11px] font-medium text-[#181e29] tabular-nums">
              {lineHeight.toFixed(2)}
            </span>
          </div>
        </div>
      </section>

      {/* Section 2: Glyph Metrics */}
      <section className="ae-inspector-sec border-b border-[rgba(15,23,42,0.06)] py-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.font.sectionMetrics')}
        </h3>
        <div className="ae-inspector-rows space-y-1.5 pl-2.5">
          <div className="flex h-[30px] items-center justify-between rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px]">
            <span className="text-[#5e6778]">{wt('wb.font.unicodeLabel')}</span>
            <span className="font-mono font-semibold text-[#151923]">{unicodeHex}</span>
          </div>
          <div className="flex h-[30px] items-center justify-between rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px]">
            <span className="text-[#5e6778]">{wt('wb.font.weightLabel')}</span>
            <span className="font-mono font-medium text-[#151923]">
              {family} · {activeWeight}
            </span>
          </div>
          <div className="flex h-[30px] items-center justify-between rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px]">
            <span className="text-[#5e6778]">{wt('wb.font.coverageLabel')}</span>
            <span
              className={`font-medium ${
                isCovered ? 'text-[#197045]' : 'text-[#737c8e]'
              }`}
            >
              {isCovered ? wt('wb.font.statusCovered') : wt('wb.font.statusMissing')}
            </span>
          </div>
        </div>
      </section>

      {/* Section 3: Font Delivery (.woff2 / .ttf / CSS) */}
      <section className="ae-inspector-sec border-b border-[rgba(15,23,42,0.06)] py-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.font.sectionDelivery')}
        </h3>
        <div className="ae-inspector-rows space-y-2 pl-2.5">
          <button
            type="button"
            disabled={isEmpty}
            onClick={() => void onCopyFontCss()}
            className="inline-flex h-[35px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9.5px] bg-[#2864eb] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="lucide:copy" className="h-3.5 w-3.5" />
            <span>{wt('wb.font.copyFontCss')}</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isEmpty || busy}
              onClick={() => void onDownloadFontFile('woff2')}
              className="inline-flex h-[31px] cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2 text-[11.5px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5 text-[#5c6577]" />
              <span>{wt('wb.font.downloadWoff2')}</span>
            </button>
            <button
              type="button"
              disabled={isEmpty || busy}
              onClick={() => void onDownloadFontFile('ttf')}
              className="inline-flex h-[31px] cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2 text-[11.5px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5 text-[#5c6577]" />
              <span>{wt('wb.font.downloadTtf')}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isEmpty || busy}
            onClick={() => void onExportPack()}
            className="inline-flex h-[30px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 text-[11.5px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="lucide:archive" className="h-3.5 w-3.5 text-[#5c6577]" />
            <span>{wt('wb.font.exportPack')}</span>
          </button>
        </div>
      </section>

      {/* Section 4: Pinpoint Glyph Comments */}
      <section className="ae-inspector-sec pt-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="ae-inspector-sectitle text-[12.5px] font-semibold text-[#151923]">
            {wt('wb.common.comments')}
          </h3>
          {onOpenCommentsDrawer && selectedComments.length > 0 ? (
            <button
              type="button"
              onClick={onOpenCommentsDrawer}
              className="cursor-pointer text-[11.5px] font-medium text-[#2864eb] hover:underline"
            >
              {wt('wb.common.openDrawer')} ({selectedComments.length})
            </button>
          ) : null}
        </div>

        <div className="ae-inspector-rows space-y-2 pl-2.5">
          {selectedComments.length === 0 ? (
            <p className="text-[11.5px] text-[#858e9e]">{wt('wb.common.noComments')}</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {selectedComments.map((comment) => {
                const isHighlighted = comment.id === highlightedCommentId;
                return (
                  <div
                    key={comment.id}
                    className={`rounded-[8.5px] px-2.5 py-2 text-[12px] leading-relaxed ${
                      isHighlighted
                        ? 'bg-[#e9f0ff] text-[#151923] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.35)]'
                        : 'bg-[#eceff6] text-[#2b3445]'
                    } ${comment.status === 'resolved' ? 'opacity-60' : ''}`}
                  >
                    {comment.anchor.variantKey ? (
                      <div className="mb-0.5 font-mono text-[10px] font-semibold text-[#2864eb]">
                        {comment.anchor.variantKey}
                      </div>
                    ) : null}
                    <p className="whitespace-pre-wrap">{comment.body}</p>
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleSubmitComment}
            className="flex items-center gap-1.5 rounded-[9px] bg-[#eceff6] p-1 pl-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]"
          >
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder={wt('wb.common.commentPlaceholder')}
              disabled={busy || submitting}
              className="min-w-0 flex-1 bg-transparent text-[12px] text-[#151923] outline-none placeholder:text-[#8891a2]"
            />
            <button
              type="submit"
              disabled={!commentDraft.trim() || busy || submitting}
              aria-label={wt('wb.common.addComment')}
              className="inline-flex h-[26px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] bg-[#2864eb] text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:bg-[#d5dbe7] disabled:text-[#8a93a5]"
            >
              <Icon icon="lucide:message-circle-more" className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </section>
    </aside>
  );
};
