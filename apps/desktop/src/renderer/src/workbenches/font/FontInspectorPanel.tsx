import { buildLockedGlyphChecker, type ArtifactMeta, type CommentItem } from '@antielement/shared';
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { getItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  formatUnicodeHex,
  type FontLicenseAuditInfo,
  type NormalizedFontStyle,
} from './fontHelpers';
import type { SpecimenAlignMode, SpecimenPaperMode } from './TypeSpecimenStage';

interface FontInspectorPanelProps {
  family: string;
  previewFontStack: string;
  styles: NormalizedFontStyle[];
  activeStyle: NormalizedFontStyle | null;
  italicPreview: boolean;
  selectedChar: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  paperMode: SpecimenPaperMode;
  textAlign: SpecimenAlignMode;
  licenseAudit: FontLicenseAuditInfo;
  linkedArtifacts: ArtifactMeta[];
  lockedItems: Set<string>;
  comments: CommentItem[];
  highlightedCommentId?: string | null;
  isEmpty: boolean;
  locked: boolean;
  busy: boolean;
  onSelectStyle: (styleId: string, italicOverride: boolean) => void;
  onChangeFontSize: (next: number) => void;
  onChangeLineHeight: (next: number) => void;
  onChangeLetterSpacing: (next: number) => void;
  onChangePaperMode: (mode: SpecimenPaperMode) => void;
  onChangeTextAlign: (align: SpecimenAlignMode) => void;
  onToggleGlyphLock: (ch: string) => Promise<void>;
  onDownloadFontFile: (format: 'woff2' | 'ttf') => Promise<void>;
  onCopyFontCss: () => Promise<void>;
  onExportPack: () => Promise<void>;
  onAddGlyphComment: (ch: string, styleName: string, body: string) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
}

function pctBetween(val: number, min: number, max: number): string {
  const ratio = Math.max(0, Math.min(1, (val - min) / Math.max(0.0001, max - min)));
  return `${(ratio * 100).toFixed(1)}%`;
}

export const FontInspectorPanel: React.FC<FontInspectorPanelProps> = ({
  family,
  previewFontStack,
  styles,
  activeStyle,
  italicPreview,
  selectedChar,
  fontSize,
  lineHeight,
  letterSpacing,
  paperMode,
  textAlign,
  licenseAudit,
  linkedArtifacts,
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
  onChangePaperMode,
  onChangeTextAlign,
  onToggleGlyphLock,
  onDownloadFontFile,
  onCopyFontCss,
  onExportPack,
  onAddGlyphComment,
  onOpenCommentsDrawer,
}) => {
  const { wt } = useWorkbenchText();
  const [sourceOpen, setSourceOpen] = useState(false);
  const [linkedOpen, setLinkedOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeStyleName = activeStyle?.styleName ?? 'Regular';
  const activeWeight = activeStyle?.weight ?? 400;
  const unicodeHex = formatUnicodeHex(selectedChar);

  const { isStyleLocked, isCharLocked } = buildLockedGlyphChecker([...lockedItems], activeStyleName);
  const isSelectedLocked = isStyleLocked || isCharLocked(selectedChar);
  const selectedComments = getItemComments(comments, 'glyph', selectedChar);

  const styleCards = useMemo(() => {
    if (styles.length >= 2) {
      return styles.map((st) => ({
        key: st.id,
        styleId: st.id,
        label: st.styleName,
        weight: st.weight,
        cssStyle: st.cssStyle,
        selected: !italicPreview && activeStyle?.id === st.id,
        italicOverride: false,
      }));
    }
    const base = styles[0];
    const baseId = base?.id ?? 'regular';
    const baseIsItalic = base?.cssStyle === 'italic';
    if (baseIsItalic) {
      return [
        {
          key: baseId,
          styleId: baseId,
          label: base?.styleName ?? 'Italic',
          weight: activeWeight,
          cssStyle: 'italic' as const,
          selected: true,
          italicOverride: false,
        },
      ];
    }
    return [
      {
        key: `${baseId}-regular`,
        styleId: baseId,
        label: base?.styleName ?? 'Regular',
        weight: activeWeight,
        cssStyle: 'normal' as const,
        selected: !italicPreview,
        italicOverride: false,
      },
      {
        key: `${baseId}-italic`,
        styleId: baseId,
        label: 'Italic',
        weight: activeWeight,
        cssStyle: 'italic' as const,
        selected: italicPreview,
        italicOverride: true,
      },
    ];
  }, [activeStyle?.id, activeWeight, italicPreview, styles]);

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
    <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col border-t border-[rgba(15,23,42,0.06)] bg-transparent px-6 pt-7 pb-6 lg:w-[320px] lg:border-t-0">
      {/* Header matching 05_type.png 1:1 */}
      <div className="flex items-center justify-between gap-2 pb-5">
        <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#151923]">
          {wt('wb.font.inspectorTitle')}
        </h2>

        <button
          type="button"
          disabled={locked || busy || isEmpty}
          onClick={() => void onToggleGlyphLock(selectedChar)}
          title={isSelectedLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
          aria-label={isSelectedLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            isSelectedLocked
              ? 'bg-[#e8f0ff] text-[#2864eb]'
              : 'text-[#5d6471] hover:bg-white hover:text-[#151923]'
          }`}
        >
          <Icon icon={isSelectedLocked ? 'vibit-solid:lock' : 'vibit-solid:unlock'} className="h-4 w-4" />
        </button>
      </div>

      {/* 2-Column Visual Style Cards ([Aa Regular] [Aa Italic]) */}
      <div className="grid grid-cols-2 gap-2.5">
        {styleCards.map((card) => (
          <button
            key={card.key}
            type="button"
            aria-pressed={card.selected}
            disabled={isEmpty}
            onClick={() => onSelectStyle(card.styleId, card.italicOverride)}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] bg-white p-3.5 text-center transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
              card.selected
                ? 'border-[1.5px] border-[#2864eb] text-[#2864eb] shadow-[0_3px_10px_-3px_rgba(40,100,235,0.2)]'
                : 'border border-[rgba(15,26,48,0.08)] text-[#15171d] shadow-[0_1px_2px_rgba(15,26,48,0.02)] hover:border-[#b1c4eb]'
            }`}
          >
            <strong
              className="leading-[1.08] font-normal tracking-[-0.03em]"
              style={{
                fontFamily: previewFontStack,
                fontWeight: card.weight,
                fontStyle: card.cssStyle,
                fontSize: '42px',
              }}
            >
              Aa
            </strong>
            <span
              className={`text-[12.5px] ${
                card.selected ? 'font-semibold text-[#2864eb]' : 'font-medium text-[#3b4252]'
              }`}
            >
              {card.label}
            </span>
          </button>
        ))}
      </div>

      {/* Single-Row Parameter Sliders + Right Value Pills */}
      <div className="mt-5 space-y-2.5">
        <label className="flex min-h-[31px] items-center gap-3 text-[12.5px] text-[#6c7585]">
          <span className="w-[46px] shrink-0 whitespace-nowrap">{wt('wb.font.sizeLabel')}</span>
          <input
            type="range"
            min={24}
            max={128}
            step={1}
            value={fontSize}
            onChange={(e) => onChangeFontSize(Number(e.target.value))}
            aria-label={wt('wb.font.sizeLabel')}
            className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#2864eb]"
            style={{
              background: `linear-gradient(to right, #2864eb ${pctBetween(fontSize, 24, 128)}, rgba(15,26,48,0.12) ${pctBetween(fontSize, 24, 128)})`,
            }}
          />
          <output className="inline-flex h-[29px] min-w-[60px] items-center justify-center rounded-[8px] bg-white px-2 text-[12px] font-medium text-[#151923] tabular-nums shadow-[inset_0_0_0_1px_rgba(15,26,48,0.065),0_1px_2px_rgba(15,26,48,0.025)]">
            {fontSize} px
          </output>
        </label>

        <label className="flex min-h-[31px] items-center gap-3 text-[12.5px] text-[#6c7585]">
          <span className="w-[46px] shrink-0 whitespace-nowrap">{wt('wb.font.trackingLabel')}</span>
          <input
            type="range"
            min={-8}
            max={16}
            step={0.5}
            value={letterSpacing}
            onChange={(e) => onChangeLetterSpacing(Number(e.target.value))}
            aria-label={wt('wb.font.trackingLabel')}
            className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#2864eb]"
            style={{
              background: `linear-gradient(to right, #2864eb ${pctBetween(letterSpacing, -8, 16)}, rgba(15,26,48,0.12) ${pctBetween(letterSpacing, -8, 16)})`,
            }}
          />
          <output className="inline-flex h-[29px] min-w-[60px] items-center justify-center rounded-[8px] bg-white px-2 text-[12px] font-medium text-[#151923] tabular-nums shadow-[inset_0_0_0_1px_rgba(15,26,48,0.065),0_1px_2px_rgba(15,26,48,0.025)]">
            {letterSpacing} px
          </output>
        </label>

        <label className="flex min-h-[31px] items-center gap-3 text-[12.5px] text-[#6c7585]">
          <span className="w-[46px] shrink-0 whitespace-nowrap">{wt('wb.font.lineHeightLabel')}</span>
          <input
            type="range"
            min={0.9}
            max={2}
            step={0.05}
            value={lineHeight}
            onChange={(e) => onChangeLineHeight(Number(Number(e.target.value).toFixed(2)))}
            aria-label={wt('wb.font.lineHeightLabel')}
            className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#2864eb]"
            style={{
              background: `linear-gradient(to right, #2864eb ${pctBetween(lineHeight, 0.9, 2)}, rgba(15,26,48,0.12) ${pctBetween(lineHeight, 0.9, 2)})`,
            }}
          />
          <output className="inline-flex h-[29px] min-w-[60px] items-center justify-center rounded-[8px] bg-white px-2 text-[12px] font-medium text-[#151923] tabular-nums shadow-[inset_0_0_0_1px_rgba(15,26,48,0.065),0_1px_2px_rgba(15,26,48,0.025)]">
            {lineHeight.toFixed(2)}
          </output>
        </label>
      </div>

      {/* Hairline Property Rows: Weight, Alignment, Background */}
      <div className="mt-5 space-y-2 border-t border-[rgba(15,26,48,0.065)] pt-4">
        <div className="flex h-[38px] items-center justify-between gap-3 text-[13px]">
          <span className="text-[#6c7585]">{wt('wb.font.weightLabel')}</span>
          <b className="font-semibold text-[#151923] tabular-nums">{activeWeight}</b>
        </div>

        <div className="flex h-[38px] items-center justify-between gap-3 text-[13px]">
          <span className="whitespace-nowrap text-[#6c7585]">{wt('wb.font.alignLabel')}</span>
          <div className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] bg-[rgba(15,26,48,0.052)] p-[2.5px]">
            {(
              [
                { id: 'left', label: wt('wb.font.alignLeft') },
                { id: 'center', label: wt('wb.font.alignCenter') },
                { id: 'right', label: wt('wb.font.alignRight') },
              ] as const
            ).map((al) => (
              <button
                key={al.id}
                type="button"
                aria-pressed={textAlign === al.id}
                onClick={() => onChangeTextAlign(al.id)}
                className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[12px] whitespace-nowrap transition-all ${
                  textAlign === al.id
                    ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                    : 'font-medium text-[#636b7b] hover:text-[#151923]'
                }`}
              >
                {al.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex h-[38px] items-center justify-between gap-3 text-[13px]">
          <span className="whitespace-nowrap text-[#6c7585]">{wt('wb.font.paperLabel')}</span>
          <div className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] bg-[rgba(15,26,48,0.052)] p-[2.5px]">
            {(
              [
                { id: 'warm', label: wt('wb.font.paperWarm') },
                { id: 'white', label: wt('wb.font.paperWhite') },
                { id: 'dark', label: wt('wb.font.paperDark') },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={paperMode === p.id}
                onClick={() => onChangePaperMode(p.id)}
                className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[12px] whitespace-nowrap transition-all ${
                  paperMode === p.id
                    ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                    : 'font-medium text-[#636b7b] hover:text-[#151923]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Primary Blue CTA: Copy CSS */}
      <button
        type="button"
        disabled={isEmpty}
        onClick={() => void onCopyFontCss()}
        className="mt-5 inline-flex h-[37px] w-full cursor-pointer items-center justify-center gap-2 rounded-[9.5px] bg-[#2864eb] px-3 text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(20,56,145,0.15),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#1f55d1] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Icon icon="vibit-solid:copy" className="h-3.5 w-3.5" />
        <span>{wt('wb.font.copyCssShort')}</span>
      </button>

      {/* Expandable Bottom Folds: Font Source & Linked Assets */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setSourceOpen((v) => !v)}
          className="flex h-[42px] w-full cursor-pointer items-center justify-between border-t border-[rgba(15,26,48,0.065)] text-left text-[13px] font-medium text-[#454e5e] transition-colors hover:text-[#151923]"
        >
          <span>{wt('wb.font.foldSource')}</span>
          <Icon
            icon="vibit-solid:chevron-right"
            className={`h-3.5 w-3.5 text-[#838b99] transition-transform ${sourceOpen ? 'rotate-90' : ''}`}
          />
        </button>

        <div
          hidden={!sourceOpen}
          className={
            sourceOpen
              ? 'mb-3 space-y-2 rounded-[10px] border border-[rgba(15,26,48,0.06)] bg-white p-3 text-[12px]'
              : 'hidden'
          }
        >
          <div className="flex items-center justify-between text-[#5c6577]">
            <span>{family}</span>
            <span className="font-mono text-[11px] font-semibold text-[#197045]">
              {licenseAudit.status === 'commercial-risk' ? 'Risk' : 'SIL OFL'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              disabled={isEmpty || busy}
              onClick={() => void onDownloadFontFile('woff2')}
              className="inline-flex h-[30px] cursor-pointer items-center justify-center gap-1 rounded-[8px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#273042] hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="vibit-solid:download" className="h-3.5 w-3.5" />
              <span>.woff2</span>
            </button>
            <button
              type="button"
              disabled={isEmpty || busy}
              onClick={() => void onDownloadFontFile('ttf')}
              className="inline-flex h-[30px] cursor-pointer items-center justify-center gap-1 rounded-[8px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#273042] hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="vibit-solid:download" className="h-3.5 w-3.5" />
              <span>.ttf</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isEmpty || busy}
            onClick={() => void onExportPack()}
            className="inline-flex h-[30px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8px] bg-[#f3f5f9] px-2.5 text-[11.5px] font-medium text-[#273042] hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="vibit-solid:archive" className="h-3.5 w-3.5" />
            <span>{wt('wb.font.exportPack')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setLinkedOpen((v) => !v)}
          className="flex h-[42px] w-full cursor-pointer items-center justify-between border-t border-[rgba(15,26,48,0.065)] text-left text-[13px] font-medium text-[#454e5e] transition-colors hover:text-[#151923]"
        >
          <span>{wt('wb.font.foldLinked')}</span>
          <Icon
            icon="vibit-solid:chevron-right"
            className={`h-3.5 w-3.5 text-[#838b99] transition-transform ${linkedOpen ? 'rotate-90' : ''}`}
          />
        </button>

        <div
          hidden={!linkedOpen}
          className={
            linkedOpen
              ? 'space-y-2.5 rounded-[10px] border border-[rgba(15,26,48,0.06)] bg-white p-3 text-[12px]'
              : 'hidden'
          }
        >
          {linkedArtifacts.length > 0 ? (
            <div className="space-y-1">
              {linkedArtifacts.map((art) => (
                <div
                  key={art.id}
                  className="flex items-center justify-between rounded-[7px] bg-[#f6f8fb] px-2.5 py-1.5"
                >
                  <span className="truncate font-medium text-[#151923]">{art.title}</span>
                  <span className="font-mono text-[10.5px] text-[#7c8596]">{art.kind ?? 'design'}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11.5px] text-[#858e9e]">{wt('wb.font.noLinkedAssets')}</p>
          )}

          <div className="border-t border-[#eef0f5] pt-2">
            <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-[#151923]">
                {selectedChar} · <code className="font-mono text-[#7c8596]">{unicodeHex}</code>
              </span>
              {onOpenCommentsDrawer && selectedComments.length > 0 ? (
                <button
                  type="button"
                  onClick={onOpenCommentsDrawer}
                  className="cursor-pointer text-[11px] font-medium text-[#2864eb] hover:underline"
                >
                  {wt('wb.common.openDrawer')} ({selectedComments.length})
                </button>
              ) : null}
            </div>

            {selectedComments.length > 0 ? (
              <div className="mb-2 max-h-28 space-y-1 overflow-y-auto">
                {selectedComments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-[7px] px-2 py-1.5 text-[11.5px] ${
                      c.id === highlightedCommentId
                        ? 'bg-[#e9f0ff] text-[#151923]'
                        : 'bg-[#f3f5f9] text-[#2b3445]'
                    }`}
                  >
                    {c.body}
                  </div>
                ))}
              </div>
            ) : null}

            <form onSubmit={handleSubmitComment} className="flex items-center gap-1.5">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder={wt('wb.common.commentPlaceholder')}
                disabled={busy || submitting}
                className="h-7 min-w-0 flex-1 rounded-[7px] bg-[#f3f5f9] px-2 text-[11.5px] text-[#151923] outline-none focus:bg-white focus:ring-1 focus:ring-[#2864eb]"
              />
              <button
                type="submit"
                disabled={!commentDraft.trim() || busy || submitting}
                aria-label={wt('wb.common.addComment')}
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] bg-[#2864eb] text-white hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="vibit-solid:comment" className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </aside>
  );
};
