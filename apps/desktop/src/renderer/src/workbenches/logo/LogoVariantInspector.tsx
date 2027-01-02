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
  formatClearspaceRatio,
  LOGO_COLORWAYS,
  makeLogoCellKey,
  type LogoColorwayKind,
  type LogoLockupKind,
  type NormalizedLogoCell,
} from './logoHelpers';
import { LogoLockupGraphic } from './LogoMatrixAndInspector';

interface LogoVariantInspectorProps {
  brandName: string;
  revision: number;
  primaryColorHex: string;
  linkedPaletteTitle: string | null;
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

function pctBetween(val: number, min: number, max: number): string {
  const ratio = Math.max(0, Math.min(1, (val - min) / Math.max(0.0001, max - min)));
  return `${(ratio * 100).toFixed(1)}%`;
}

export const LogoVariantInspector: React.FC<LogoVariantInspectorProps> = ({
  brandName,
  revision,
  primaryColorHex,
  linkedPaletteTitle,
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
  const [sourceOpen, setSourceOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedCell = cells[selectedCellKey] ?? cells[makeLogoCellKey('horizontal', 'full')]!;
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

  const handleExportCurrentLockup = async () => {
    const activeSvg =
      selectedCell.svg ||
      cells[makeLogoCellKey(selectedCell.lockup, 'full')]?.svg ||
      cells[makeLogoCellKey('mark', 'full')]?.svg ||
      '';
    if (activeSvg) {
      const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'logo';
      triggerBrowserDownload(
        `${slug}-${selectedCell.lockup}-${selectedCell.colorway}.svg`,
        activeSvg,
        'image/svg+xml;charset=utf-8',
      );
      onNotify?.(wt('wb.common.exportReady'));
      return;
    }
    if (populatedCount > 0) {
      await onExportBrandKit();
    }
  };

  return (
    <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col border-t border-[rgba(15,23,42,0.06)] bg-transparent px-6 pt-7 pb-6 lg:w-[320px] lg:border-t-0">
      {/* Header matching 06_logo.png 1:1 */}
      <div className="flex items-center justify-between gap-2 pb-5">
        <h2 className="truncate text-[18px] font-semibold tracking-[-0.02em] text-[#151923]">
          {lockupLabel(selectedCell.lockup)}
        </h2>
        <button
          type="button"
          disabled={locked || busy}
          onClick={() => void onToggleCellLock(selectedCell.key)}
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

      {/* 3 Colorway Selector Cards (.vx-colorways) matching 06_logo.png 1:1 */}
      <div className="grid grid-cols-3 gap-2.5">
        {LOGO_COLORWAYS.map((cw) => {
          const active = selectedCell.colorway === cw;
          const isRev = cw === 'mono-light';
          return (
            <button
              key={cw}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCell(makeLogoCellKey(selectedCell.lockup, cw))}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-[12px] bg-white p-2 pb-3 text-center transition-all ${
                active
                  ? 'border-[1.5px] border-[#2864eb] text-[#2864eb] shadow-[0_3px_10px_-3px_rgba(40,100,235,0.2)]'
                  : 'border border-[rgba(15,26,48,0.08)] text-[#242b38] shadow-[0_1px_2px_rgba(15,26,48,0.02)] hover:border-[#b1c4eb]'
              }`}
            >
              <div
                className={`grid h-[62px] w-full place-items-center overflow-hidden rounded-[9px] ${
                  isRev ? 'bg-[#141824]' : 'bg-[#f7f9fe]'
                }`}
              >
                <LogoLockupGraphic
                  lockup="mark"
                  colorway={cw}
                  cells={cells}
                  brandName={brandName}
                  sizeClass="text-[32px]"
                  svgMaxClass="[&>svg]:h-8 [&>svg]:w-8"
                />
              </div>
              <span
                className={`text-[12.5px] whitespace-nowrap ${
                  active ? 'font-semibold text-[#2864eb]' : 'font-medium text-[#242b38]'
                }`}
              >
                {colorwayLabel(cw)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Safe Clearspace Toggle & Ratio Slider */}
      <div className="mt-5 space-y-3 border-t border-[rgba(15,26,48,0.065)] pt-4">
        <div className="flex h-[34px] items-center justify-between gap-3 text-[13px]">
          <span className="text-[#6c7585]">{wt('wb.logo.showGuides')}</span>
          <button
            type="button"
            role="switch"
            aria-label={wt('wb.logo.showGuides')}
            aria-checked={showClearspace}
            onClick={() => onToggleShowClearspace(!showClearspace)}
            className={`relative inline-flex h-[18px] w-[31px] cursor-pointer items-center rounded-full p-[2.5px] transition-colors ${
              showClearspace ? 'bg-[#2864eb]' : 'bg-[#c6cbd4]'
            }`}
          >
            <span
              className={`h-[13px] w-[13px] rounded-full bg-white shadow-[0_1px_3px_rgba(25,53,91,0.2)] transition-transform ${
                showClearspace ? 'translate-x-[13px]' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <label className="flex min-h-[31px] items-center gap-3 text-[12.5px] text-[#6c7585]">
          <span className="w-[56px] shrink-0 whitespace-nowrap">
            {wt('wb.logo.clearspaceSlider')}
          </span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            disabled={locked || busy}
            value={clearspaceRatio}
            onChange={(e) => void onChangeClearspaceRatio(Number(Number(e.target.value).toFixed(2)))}
            aria-label={wt('wb.logo.clearspaceSlider')}
            className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#2864eb]"
            style={{
              background: `linear-gradient(to right, #2864eb ${pctBetween(clearspaceRatio, 0.1, 1)}, rgba(15,26,48,0.12) ${pctBetween(clearspaceRatio, 0.1, 1)})`,
            }}
          />
          <output className="inline-flex h-[29px] min-w-[58px] items-center justify-center rounded-[8px] bg-white px-2 text-[12px] font-medium text-[#151923] tabular-nums shadow-[inset_0_0_0_1px_rgba(15,26,48,0.065),0_1px_2px_rgba(15,26,48,0.025)]">
            {formatClearspaceRatio(clearspaceRatio)}×
          </output>
        </label>
      </div>

      {/* Metadata Rows: Format, Primary Color, Linked Palette */}
      <div className="mt-4 space-y-1.5 border-t border-[rgba(15,26,48,0.065)] pt-3.5 text-[13px]">
        <div className="flex h-[36px] items-center justify-between gap-3">
          <span className="text-[#6c7585]">{wt('wb.logo.formatLabel')}</span>
          <b className="font-semibold text-[#151923]">SVG</b>
        </div>

        <div className="flex h-[36px] items-center justify-between gap-3">
          <span className="text-[#6c7585]">{wt('wb.logo.primaryColorLabel')}</span>
          <b className="inline-flex items-center gap-2 font-mono text-[13px] font-medium text-[#151923]">
            <i
              className="block h-4 w-4 rounded-[5px] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
              style={{ backgroundColor: primaryColorHex }}
            />
            <span>{primaryColorHex}</span>
          </b>
        </div>

        <div className="flex h-[36px] items-center justify-between gap-3">
          <span className="text-[#6c7585]">{wt('wb.logo.linkedPaletteLabel')}</span>
          <span className="inline-flex items-center gap-1 font-medium text-[#2864eb]">
            <span className="truncate">{linkedPaletteTitle ?? 'Vibit Colors'}</span>
            <Icon icon="vibit-solid:chevron-right" className="h-3.5 w-3.5 shrink-0" />
          </span>
        </div>
      </div>

      {/* Full-Width Primary Blue CTA: Export Current Lockup */}
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleExportCurrentLockup()}
        className="mt-5 inline-flex h-[37px] w-full cursor-pointer items-center justify-center gap-2 rounded-[9.5px] bg-[#2864eb] px-3 text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(20,56,145,0.15),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#1f55d1] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Icon icon="vibit-solid:export" className="h-3.5 w-3.5" />
        <span>{wt('wb.logo.exportCurrent')}</span>
      </button>

      {/* Expandable Bottom Folds: Logo Source & Version History */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setSourceOpen((v) => !v)}
          className="flex h-[42px] w-full cursor-pointer items-center justify-between border-t border-[rgba(15,26,48,0.065)] text-left text-[13px] font-medium text-[#454e5e] transition-colors hover:text-[#151923]"
        >
          <span>{wt('wb.logo.foldSource')}</span>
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
            <span className="truncate">{brandName} · SVG</span>
            <span className="font-mono text-[11px]">{populatedCount}/15</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              disabled={locked || busy || isSelectedLocked}
              onClick={onClickUploadForSelected}
              className="inline-flex h-[30px] cursor-pointer items-center justify-center gap-1 rounded-[8px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#273042] hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="vibit-solid:export" className="h-3.5 w-3.5" />
              <span>{wt('wb.logo.replaceSvg')}</span>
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
              className="inline-flex h-[30px] cursor-pointer items-center justify-center gap-1 rounded-[8px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#273042] hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="vibit-solid:copy" className="h-3.5 w-3.5" />
              <span>{wt('wb.icon.copySvg')}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={busy || populatedCount === 0}
            onClick={() => void onExportBrandKit()}
            className="inline-flex h-[30px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8px] bg-[#f3f5f9] px-2.5 text-[11.5px] font-medium text-[#273042] hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="vibit-solid:archive" className="h-3.5 w-3.5" />
            <span>{wt('wb.logo.exportBrandKit')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setHistoryOpen((v) => !v)}
          className="flex h-[42px] w-full cursor-pointer items-center justify-between border-t border-[rgba(15,26,48,0.065)] text-left text-[13px] font-medium text-[#454e5e] transition-colors hover:text-[#151923]"
        >
          <span>{wt('wb.logo.foldHistory')}</span>
          <Icon
            icon="vibit-solid:chevron-right"
            className={`h-3.5 w-3.5 text-[#838b99] transition-transform ${historyOpen ? 'rotate-90' : ''}`}
          />
        </button>

        <div
          hidden={!historyOpen}
          className={
            historyOpen
              ? 'space-y-2.5 rounded-[10px] border border-[rgba(15,26,48,0.06)] bg-white p-3 text-[12px]'
              : 'hidden'
          }
        >
          <div className="flex items-center justify-between text-[#5c6577]">
            <span>{selectedLabel}</span>
            <span className="font-mono text-[11px]">
              {wt('wb.common.revision', { rev: revision })}
            </span>
          </div>

          <div className="border-t border-[#eef0f5] pt-2">
            <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-[#151923]">{wt('wb.common.comments')}</span>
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
            ) : (
              <p className="mb-2 text-[11.5px] text-[#858e9e]">{wt('wb.common.noComments')}</p>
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
              className="flex items-center gap-1.5"
            >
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
