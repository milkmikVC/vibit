import { isLogoVariantLocked, type CommentItem } from '@antielement/shared';
import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import {
  copyTextToClipboard,
  getItemComments,
  triggerBrowserDownload,
} from '../sharedWorkbenchTypes';
import { useWorkbenchText, type WorkbenchMessageKey } from '../workbenchMessages';
import {
  LOGO_COLORWAYS,
  LOGO_LOCKUPS,
  makeLogoCellKey,
  type LogoColorwayKind,
  type LogoLockupKind,
  type NormalizedLogoCell,
} from './logoHelpers';
import {
  ClearspaceSafeZoneFrame,
  getLogoColorwaySurfaceClass,
} from './LogoMatrixAndInspector';

interface LogoVariantInspectorProps {
  brandName: string;
  cells: Record<string, NormalizedLogoCell>;
  selectedCellKey: string;
  populatedCount: number;
  showClearspace: boolean;
  clearspaceRatio: number;
  lockedItems: Set<string>;
  comments: CommentItem[];
  highlightedCommentId?: string | null;
  locked: boolean;
  busy: boolean;
  onSelectCell: (cellKey: string) => void;
  onClickUploadForSelected: () => void;
  onToggleShowClearspace: (show: boolean) => void;
  onChangeClearspaceRatio: (ratio: number) => Promise<void>;
  onToggleCellLock: (cellKey: string) => Promise<void>;
  onExportBrandKit: () => Promise<void>;
  onAddCellComment: (cell: NormalizedLogoCell, label: string, body: string) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
  onNotify?: (message: string) => void;
}

export const LogoVariantInspector: React.FC<LogoVariantInspectorProps> = ({
  brandName,
  cells,
  selectedCellKey,
  populatedCount,
  showClearspace,
  clearspaceRatio,
  lockedItems,
  comments,
  highlightedCommentId,
  locked,
  busy,
  onSelectCell,
  onClickUploadForSelected,
  onToggleShowClearspace,
  onChangeClearspaceRatio,
  onToggleCellLock,
  onExportBrandKit,
  onAddCellComment,
  onOpenCommentsDrawer,
  onNotify,
}) => {
  const { wt } = useWorkbenchText();
  const [commentDraft, setCommentDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedCell = cells[selectedCellKey] ?? cells[makeLogoCellKey('mark', 'full')]!;
  const lockupLabel = (l: LogoLockupKind) =>
    wt(`wb.logo.lockup.${l}` as WorkbenchMessageKey);
  const colorwayLabel = (c: LogoColorwayKind) =>
    wt(`wb.logo.colorway.${c}` as WorkbenchMessageKey);

  const selectedLabel = `${lockupLabel(selectedCell.lockup)} · ${colorwayLabel(selectedCell.colorway)}`;
  const isSelectedLocked = isLogoVariantLocked(
    selectedCell.lockup,
    selectedCell.colorway,
    lockedItems,
  );
  const selectedComments = getItemComments(comments, 'logo-variant', selectedCell.key);

  return (
    <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col border-t border-[rgba(15,23,42,0.06)] bg-transparent px-5 py-5 lg:w-[320px] lg:border-t-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3.5">
        <h2 className="truncate text-[16.5px] font-semibold tracking-[-0.02em] text-[#151923]">
          {lockupLabel(selectedCell.lockup)}
        </h2>
        <button
          type="button"
          disabled={locked || busy}
          onClick={() => void onToggleCellLock(selectedCell.key)}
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

      {/* Elevated Colorway Preview Box */}
      <div
        className={`flex h-[142px] shrink-0 items-center justify-center overflow-hidden rounded-[13px] p-3 ${getLogoColorwaySurfaceClass(selectedCell.colorway)}`}
      >
        {selectedCell.svg ? (
          <ClearspaceSafeZoneFrame
            showClearspace={showClearspace}
            ratio={clearspaceRatio}
            darkSurface={selectedCell.colorway === 'mono-light'}
          >
            <span
              className="inline-flex items-center justify-center [&>svg]:max-h-20 [&>svg]:max-w-[210px]"
              dangerouslySetInnerHTML={{ __html: selectedCell.svg }}
            />
          </ClearspaceSafeZoneFrame>
        ) : (
          <span className="text-[12px] opacity-55">{wt('wb.logo.dropCellHint')}</span>
        )}
      </div>

      {/* Section 1: Lockup & Colorway */}
      <section className="ae-inspector-sec mt-4 border-b border-[rgba(15,23,42,0.06)] pb-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.logo.sectionVariant')}
        </h3>
        <div className="ae-inspector-rows space-y-2.5 pl-2.5">
          <div className="grid grid-cols-[62px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] text-[#5e6778]">{wt('wb.logo.lockupField')}</span>
            <select
              value={selectedCell.lockup}
              onChange={(e) =>
                onSelectCell(
                  makeLogoCellKey(e.target.value as LogoLockupKind, selectedCell.colorway),
                )
              }
              aria-label={wt('wb.logo.lockupField')}
              className="ae-inspector-well h-[31px] w-full cursor-pointer rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px] font-medium text-[#181e29] outline-none focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
            >
              {LOGO_LOCKUPS.map((l) => (
                <option key={l} value={l}>
                  {lockupLabel(l)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <span className="text-[11.5px] text-[#5e6778]">{wt('wb.logo.colorwayField')}</span>
            <div className="grid grid-cols-3 gap-1 rounded-[8.5px] bg-[#eceff6] p-1">
              {LOGO_COLORWAYS.map((cw) => {
                const active = selectedCell.colorway === cw;
                return (
                  <button
                    key={cw}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectCell(makeLogoCellKey(selectedCell.lockup, cw))}
                    className={`h-[26px] cursor-pointer truncate rounded-[6.5px] px-1.5 text-[11px] transition-all ${
                      active
                        ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                        : 'font-medium text-[#687285] hover:text-[#151923]'
                    }`}
                  >
                    {cw === 'full' ? 'Full' : cw === 'mono-dark' ? 'Dark' : 'Light'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              type="button"
              disabled={locked || busy || isSelectedLocked}
              onClick={onClickUploadForSelected}
              className="inline-flex h-[31px] cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2 text-[11.5px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="heroicons:arrow-up-tray" className="h-3.5 w-3.5 text-[#5c6577]" />
              <span>{selectedCell.svg ? wt('wb.logo.replaceSvg') : wt('wb.logo.uploadSvg')}</span>
            </button>

            <button
              type="button"
              disabled={!selectedCell.svg}
              onClick={() => {
                if (!selectedCell.svg) return;
                void copyTextToClipboard(selectedCell.svg).then((ok) => {
                  if (ok) {
                    onNotify?.(wt('wb.common.copied', { label: selectedCell.key }));
                  }
                });
              }}
              className="inline-flex h-[31px] cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2 text-[11.5px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="lucide:copy" className="h-3.5 w-3.5 text-[#5c6577]" />
              <span>{wt('wb.icon.copySvg')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Section 2: Safe Zone & Construction */}
      <section className="ae-inspector-sec border-b border-[rgba(15,23,42,0.06)] py-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.logo.sectionSafeZone')}
        </h3>
        <div className="ae-inspector-rows space-y-2.5 pl-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-[#5e6778]">{wt('wb.logo.showGuides')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={showClearspace}
              onClick={() => onToggleShowClearspace(!showClearspace)}
              className={`relative inline-flex h-[19px] w-[34px] cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                showClearspace ? 'bg-[#2864eb]' : 'bg-[#d0d7e3]'
              }`}
            >
              <span
                className={`h-[15px] w-[15px] rounded-full bg-white shadow-xs transition-transform ${
                  showClearspace ? 'translate-x-[15px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-[68px_minmax(0,1fr)_52px] items-center gap-2">
            <span className="text-[12px] text-[#5e6778]">{wt('wb.logo.clearspaceSlider')}</span>
            <input
              type="range"
              min={0.1}
              max={0.5}
              step={0.05}
              disabled={locked || busy}
              value={clearspaceRatio}
              onChange={(e) => void onChangeClearspaceRatio(Number(Number(e.target.value).toFixed(2)))}
              aria-label={wt('wb.logo.clearspaceSlider')}
              className="h-1.5 w-full cursor-pointer accent-[#2864eb]"
            />
            <span className="ae-inspector-well inline-flex h-[27px] items-center justify-center rounded-[7.5px] bg-[#eceff6] font-mono text-[11px] font-medium text-[#181e29] tabular-nums">
              {clearspaceRatio.toFixed(2)}×
            </span>
          </div>
        </div>
      </section>

      {/* Section 3: Brand Kit Delivery */}
      <section className="ae-inspector-sec border-b border-[rgba(15,23,42,0.06)] py-4">
        <h3 className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923]">
          {wt('wb.logo.sectionDelivery')}
        </h3>
        <div className="ae-inspector-rows space-y-2 pl-2.5">
          <button
            type="button"
            disabled={busy || populatedCount === 0}
            onClick={() => void onExportBrandKit()}
            className="inline-flex h-[35px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9.5px] bg-[#2864eb] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5" />
            <span>{wt('wb.logo.exportBrandKit')}</span>
          </button>

          <button
            type="button"
            disabled={!selectedCell.svg}
            onClick={() => {
              if (!selectedCell.svg) return;
              const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'logo';
              triggerBrowserDownload(
                `${slug}-${selectedCell.lockup}-${selectedCell.colorway}.svg`,
                selectedCell.svg,
                'image/svg+xml;charset=utf-8',
              );
              onNotify?.(wt('wb.common.exportReady'));
            }}
            className="inline-flex h-[31px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px] font-medium text-[#273042] transition-colors hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="lucide:code-xml" className="h-3.5 w-3.5 text-[#5c6577]" />
            <span>{wt('wb.logo.downloadSvg')}</span>
          </button>
        </div>
      </section>

      {/* Section 4: Pinpoint Variant Comments */}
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
            <div className="max-h-32 space-y-1.5 overflow-y-auto">
              {selectedComments.map((c) => (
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
              if (!text || submitting || busy) return;
              setSubmitting(true);
              try {
                await onAddCellComment(selectedCell, selectedLabel, text);
                setCommentDraft('');
              } finally {
                setSubmitting(false);
              }
            }}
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
