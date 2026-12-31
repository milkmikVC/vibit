import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import {
  copyTextToClipboard,
  triggerBrowserDownload,
  type ExtendedCommentItem,
} from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  computeApcaContrast,
  computeWcagContrast,
  formatOklchCss,
  formatRgbCss,
  pickReadableTextOn,
} from './paletteColorMath';
import {
  exportPaletteAsCssVariables,
  serializePalettePayload,
  type NormalizedPalettePayload,
} from './paletteHelpers';

interface PaletteSwatchInspectorProps {
  artifactId: string;
  payload: NormalizedPalettePayload;
  swatch: { itemKey: string; label: string; hex: string } | null;
  isLocked: boolean;
  comments: ExtendedCommentItem[];
  highlightedCommentId?: string | null;
  locked: boolean;
  busy: boolean;
  onToggleLock: () => Promise<void>;
  onAddComment: (text: string) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
  onCopyCssVars: () => void;
  onCopyTailwindTheme: () => void;
  onExportZip: () => void;
  onNotify?: (message: string) => void;
}

export const PaletteSwatchInspector: React.FC<PaletteSwatchInspectorProps> = ({
  artifactId,
  payload,
  swatch,
  isLocked,
  comments,
  highlightedCommentId,
  locked,
  busy,
  onToggleLock,
  onAddComment,
  onOpenCommentsDrawer,
  onCopyCssVars,
  onCopyTailwindTheme,
  onExportZip,
  onNotify,
}) => {
  const { wt } = useWorkbenchText();
  const [commentDraft, setCommentDraft] = useState('');

  if (!swatch) {
    return (
      <aside className="ae-layered-inspector flex w-full shrink-0 flex-col border-t border-[rgba(15,23,42,0.06)] bg-transparent px-5 py-5 lg:w-[320px] lg:overflow-y-auto lg:border-t-0">
        <div className="my-auto py-12 text-center text-[12.5px] text-[#7c8596]">
          {wt('wb.common.noSelection')}
        </div>
      </aside>
    );
  }

  const inkOnSwatch = pickReadableTextOn(swatch.hex);
  const hexValue = swatch.hex.toUpperCase();
  const oklchValue = formatOklchCss(swatch.hex);
  const rgbValue = formatRgbCss(swatch.hex);

  const whiteContrast = computeWcagContrast('#ffffff', swatch.hex);
  const whiteApca = computeApcaContrast('#ffffff', swatch.hex);
  const darkContrast = computeWcagContrast('#111318', swatch.hex);
  const darkApca = computeApcaContrast('#111318', swatch.hex);

  const copyFormat = (label: string, val: string) => {
    void copyTextToClipboard(val).then((ok) => {
      if (ok) {
        onNotify?.(wt('wb.common.copied', { label: `${label} (${val})` }));
      }
    });
  };

  return (
    <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col border-t border-[rgba(15,23,42,0.06)] bg-transparent px-5 py-5 lg:w-[320px] lg:border-t-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3.5">
        <h2 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[#151923]">
          {swatch.label}
        </h2>
        <button
          type="button"
          disabled={locked || busy}
          onClick={() => void onToggleLock()}
          title={isLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
          className={`inline-flex h-[28px] cursor-pointer items-center gap-1 rounded-[8px] px-2 text-[11.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            isLocked
              ? 'bg-[#e8f0ff] text-[#2864eb]'
              : 'bg-[#eceff6] text-[#525b6d] hover:bg-[#e3e7f1] hover:text-[#151923]'
          }`}
        >
          <Icon icon={isLocked ? 'lucide:lock' : 'lucide:lock-open'} className="h-3.5 w-3.5" />
          <span>{isLocked ? wt('wb.common.lockedBadge') : wt('wb.common.lockItem')}</span>
        </button>
      </div>

      {/* Hero Swatch Sample (.bigcolor) */}
      <div
        className="relative flex h-[138px] shrink-0 items-end justify-between overflow-hidden rounded-[13px] p-4 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]"
        style={{ backgroundColor: swatch.hex, color: inkOnSwatch }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(circle, currentColor 1.1px, transparent 1.3px)',
            backgroundSize: '7px 7px',
          }}
        />
        <span className="relative font-serif text-[56px] leading-[0.82] tracking-[-0.03em]">
          Aa
        </span>
        <span className="relative font-mono text-[13.5px] font-semibold tracking-wide">
          {hexValue}
        </span>
      </div>

      {/* Section 1: Color Values */}
      <section className="ae-inspector-sec mt-4 border-b border-[rgba(15,23,42,0.06)] pb-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.palette.sectionValues')}
        </h3>
        <div className="ae-inspector-rows space-y-1.5 pl-2.5">
          {[
            { label: 'HEX', value: hexValue },
            { label: 'OKLCH', value: oklchValue },
            { label: 'RGB', value: rgbValue },
          ].map((fmt) => (
            <button
              key={fmt.label}
              type="button"
              onClick={() => copyFormat(fmt.label, fmt.value)}
              className="ae-inspector-well flex h-[32px] w-full cursor-pointer items-center justify-between gap-2 rounded-[8.5px] bg-[#eceff6] px-2.5 text-left transition-colors hover:bg-[#e4e8f2]"
            >
              <span className="w-12 shrink-0 text-[11px] font-semibold text-[#737b8c]">
                {fmt.label}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] font-medium text-[#181e29]">
                {fmt.value}
              </span>
              <Icon icon="lucide:copy" className="h-3.5 w-3.5 shrink-0 text-[#858e9e]" />
            </button>
          ))}
        </div>
      </section>

      {/* Section 2: Text Contrast */}
      <section className="ae-inspector-sec border-b border-[rgba(15,23,42,0.06)] py-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.palette.sectionContrast')}
        </h3>
        <div className="ae-inspector-rows space-y-2 pl-2.5">
          {[
            {
              key: 'white',
              label: wt('wb.palette.whiteText'),
              fg: '#ffffff',
              wcag: whiteContrast,
              apca: whiteApca,
            },
            {
              key: 'dark',
              label: wt('wb.palette.darkText'),
              fg: '#111318',
              wcag: darkContrast,
              apca: darkApca,
            },
          ].map((row) => {
            const pass = row.wcag.ratio >= 4.5;
            const largeOnly = !pass && row.wcag.ratio >= 3.0;
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-2 rounded-[8.5px] bg-[#eceff6] px-2.5 py-1.5"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex h-6 w-7 items-center justify-center rounded-[6px] text-[11.5px] font-semibold shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)]"
                    style={{ backgroundColor: swatch.hex, color: row.fg }}
                  >
                    Aa
                  </span>
                  <span className="text-[12px] font-medium text-[#3b4354]">{row.label}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11.5px] font-semibold text-[#151923] tabular-nums">
                    {row.wcag.ratio}:1
                  </span>
                  <span className="font-mono text-[10px] text-[#737c8e] tabular-nums">
                    Lc {Math.round(row.apca.absLc)}
                  </span>
                  <span
                    className={`rounded-[5px] px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      pass
                        ? 'bg-[#e6f6ee] text-[#197045]'
                        : largeOnly
                          ? 'bg-[#e2e7f1] text-[#4b5568]'
                          : 'bg-[#fcebee] text-[#ad405f]'
                    }`}
                  >
                    {row.wcag.level}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Token Export */}
      <section className="ae-inspector-sec border-b border-[rgba(15,23,42,0.06)] py-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.palette.sectionDelivery')}
        </h3>
        <div className="ae-inspector-rows space-y-2 pl-2.5">
          <button
            type="button"
            disabled={!payload.hasExplicitContent}
            onClick={onCopyCssVars}
            className="inline-flex h-[35px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9.5px] bg-[#2864eb] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="lucide:copy" className="h-3.5 w-3.5" />
            <span>{wt('wb.palette.copyCssVars')}</span>
          </button>

          <button
            type="button"
            disabled={!payload.hasExplicitContent}
            onClick={onCopyTailwindTheme}
            className="inline-flex h-[31px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="lucide:code-xml" className="h-3.5 w-3.5 text-[#5c6577]" />
            <span>{wt('wb.palette.copyTailwind')}</span>
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={!payload.hasExplicitContent}
              onClick={() =>
                triggerBrowserDownload(
                  `${artifactId}-tokens.css`,
                  exportPaletteAsCssVariables(payload),
                  'text/css;charset=utf-8',
                )
              }
              className="inline-flex h-[30px] cursor-pointer items-center justify-center rounded-[8px] bg-[#eceff6] px-2 text-[11px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:opacity-45"
            >
              .css
            </button>
            <button
              type="button"
              disabled={!payload.hasExplicitContent}
              onClick={() =>
                triggerBrowserDownload(
                  `${artifactId}-tokens.json`,
                  JSON.stringify(serializePalettePayload(payload), null, 2),
                  'application/json;charset=utf-8',
                )
              }
              className="inline-flex h-[30px] cursor-pointer items-center justify-center rounded-[8px] bg-[#eceff6] px-2 text-[11px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:opacity-45"
            >
              .json
            </button>
            <button
              type="button"
              disabled={!payload.hasExplicitContent || busy}
              onClick={onExportZip}
              className="inline-flex h-[30px] cursor-pointer items-center justify-center rounded-[8px] bg-[#eceff6] px-2 text-[11px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:opacity-45"
            >
              ZIP
            </button>
          </div>
        </div>
      </section>

      {/* Section 4: Pinpoint Comments */}
      <section className="ae-inspector-sec pt-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="ae-inspector-sectitle text-[12.5px] font-semibold text-[#151923]">
            {wt('wb.common.comments')}
          </h3>
          {onOpenCommentsDrawer && comments.length > 0 ? (
            <button
              type="button"
              onClick={onOpenCommentsDrawer}
              className="cursor-pointer text-[11.5px] font-medium text-[#2864eb] hover:underline"
            >
              {wt('wb.common.openDrawer')} ({comments.length})
            </button>
          ) : null}
        </div>

        <div className="ae-inspector-rows space-y-2 pl-2.5">
          {comments.length === 0 ? (
            <div className="text-[11.5px] text-[#858e9e]">{wt('wb.common.noComments')}</div>
          ) : (
            <div className="space-y-1.5">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-[8.5px] px-2.5 py-2 text-[12px] leading-relaxed ${
                    c.id === highlightedCommentId
                      ? 'bg-[#e9f0ff] text-[#151923] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.35)]'
                      : 'bg-[#eceff6] text-[#2b3445]'
                  }`}
                >
                  {c.body}
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const text = commentDraft.trim();
              if (!text || busy) return;
              await onAddComment(text);
              setCommentDraft('');
            }}
            className="flex items-center gap-1.5 rounded-[9px] bg-[#eceff6] p-1 pl-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]"
          >
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder={wt('wb.common.commentPlaceholder')}
              className="min-w-0 flex-1 bg-transparent text-[12px] text-[#151923] outline-none placeholder:text-[#8891a2]"
            />
            <button
              type="submit"
              disabled={!commentDraft.trim() || busy}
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
