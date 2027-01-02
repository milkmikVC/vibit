import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type { ExportFormat, ExportProgressEvent } from '@antielement/shared';
import { useI18n } from '../i18n';
import { FloatingDismissLayer } from './ui/floating-layer';

export interface ArtboardExportTarget {
  frameId: string;
  title: string;
  width: number;
  height: number;
  x: number;
  y: number;
}

interface ArtboardExportMenuProps {
  target: ArtboardExportTarget;
  totalFrames: number;
  stageWidth: number;
  stageHeight: number;
  exporting: boolean;
  progress: ExportProgressEvent | null;
  onSelectFormat: (format: ExportFormat, frameId: string) => void;
  onClose: () => void;
}

type ExportScopeChoice = 'current' | 'all';
type ExportFileKind = 'PNG' | 'PDF' | 'HTML';
type ExportScaleChoice = 1 | 2;

function resolveArtboardExportFormat(
  scope: ExportScopeChoice,
  fileKind: ExportFileKind,
  scale: ExportScaleChoice,
  isMulti: boolean,
): ExportFormat {
  if (fileKind === 'HTML') {
    return isMulti && scope === 'all' ? 'artifact-html' : 'frame-html';
  }
  if (fileKind === 'PDF') {
    return isMulti && scope === 'all' ? 'all-pdf' : 'frame-pdf';
  }
  if (isMulti && scope === 'all') {
    return scale === 2 ? 'all-png-zip-2x' : 'all-png-zip-1x';
  }
  return scale === 2 ? 'frame-png-2x' : 'frame-png-1x';
}

export const ArtboardExportMenu: React.FC<ArtboardExportMenuProps> = ({
  target,
  totalFrames,
  stageWidth,
  stageHeight,
  exporting,
  progress,
  onSelectFormat,
  onClose,
}) => {
  const { t } = useI18n();
  const isMulti = totalFrames > 1;
  const [scope, setScope] = useState<ExportScopeChoice>('current');
  const [fileKind, setFileKind] = useState<ExportFileKind>('PNG');
  const [scale, setScale] = useState<ExportScaleChoice>(2);

  const width = Math.max(240, Math.round(target.width || 1440));
  const height = Math.max(240, Math.round(target.height || 900));
  const isPortrait = height > width * 1.1;

  const menuW = 392;
  const estH = 428;
  const left = Math.max(12, Math.min(Math.max(12, stageWidth - menuW - 12), target.x - menuW));
  const top = Math.max(12, Math.min(Math.max(12, stageHeight - estH - 12), target.y + 8));

  const effectiveScope: ExportScopeChoice = isMulti ? scope : 'current';
  const showMulti = isMulti && effectiveScope === 'all';
  const ctaExt = showMulti && fileKind === 'PNG' ? 'ZIP' : fileKind;

  const footerMeta = showMulti
    ? t('export.framesCount', { count: totalFrames })
    : fileKind === 'PNG'
      ? `${width * scale} × ${height * scale} px`
      : `${width} × ${height} px`;

  const handleConfirm = () => {
    const fmt = resolveArtboardExportFormat(effectiveScope, fileKind, scale, isMulti);
    onSelectFormat(fmt, target.frameId);
  };

  return (
    <FloatingDismissLayer
      onDismiss={onClose}
      dismissDisabled={exporting}
      style={{ left: `${left}px`, top: `${top}px`, width: `${menuW}px` }}
      className="ae-pop-in absolute rounded-[22px] bg-white p-5 text-[#15171d] shadow-[0_24px_64px_-16px_rgba(15,26,48,0.22),0_2px_8px_rgba(15,23,42,0.06)]"
    >
      {/* Header: 导出画板 + × */}
      <div className="flex items-center justify-between gap-2 border-b border-[#eef0f5] pb-3">
        <span className="text-[16.5px] font-semibold tracking-[-0.02em] text-[#15171d]">
          {t('export.dialogTitle')}
        </span>
        <button
          type="button"
          disabled={exporting}
          onClick={onClose}
          aria-label={t('export.closeAria')}
          className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
        >
          <Icon icon="vibit-solid:close" className="h-4 w-4" />
        </button>
      </div>

      {/* Scope Row */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        <b className="min-w-0 truncate text-[13.5px] font-semibold text-[#15171d]">
          {target.title}
        </b>
        <div className="inline-flex h-[30px] shrink-0 items-center rounded-[8.5px] bg-[#eff1f6] p-[2.5px]">
          {(
            [
              { id: 'current', label: t('export.scopeCurrent'), disabled: false },
              { id: 'all', label: t('export.scopeAll'), disabled: !isMulti },
            ] as const
          ).map((opt) => {
            const active = effectiveScope === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={exporting || opt.disabled}
                aria-pressed={active}
                onClick={() => setScope(opt.id)}
                className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[11.5px] transition-all duration-140 ${
                  active
                    ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                    : 'font-medium text-[#6c7586] hover:text-[#151923] disabled:cursor-default disabled:opacity-45'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dot-Grid Framed Artboard Preview */}
      <div
        className="mt-3 flex h-[146px] items-center justify-center gap-3 overflow-hidden rounded-[14px] border border-[#e6eaf2] bg-[#f6f8fb] p-4 select-none"
        style={{
          background:
            'radial-gradient(#cfd5e2 0.85px, transparent 1px) center / 14px 14px, #f6f8fb',
        }}
      >
        <div
          className={`flex flex-col justify-between rounded-[8px] bg-white p-3 shadow-[0_8px_22px_-8px_rgba(15,26,48,0.14),0_0_0_1px_rgba(15,26,48,0.06)] transition-all ${
            showMulti
              ? 'h-[100px] w-[152px]'
              : isPortrait
                ? 'h-[116px] w-[66px]'
                : 'h-[108px] w-[178px]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2864eb]" />
            <span className="h-1.5 w-7 rounded-full bg-[#e6eaf2]" />
          </div>
          <div className="my-auto flex flex-col items-center text-center">
            <div className="text-[12px] leading-tight font-bold text-[#15171d]">Design,</div>
            <div className="font-serif text-[10.5px] leading-tight italic text-[#15171d]">
              just vibe it.
            </div>
          </div>
          <span className="mx-auto h-2.5 w-9 rounded-[3px] bg-[#15171c]" />
        </div>

        {showMulti ? (
          <div className="flex h-[100px] w-[58px] flex-col justify-between rounded-[8px] bg-white p-2 shadow-[0_8px_22px_-8px_rgba(15,26,48,0.14),0_0_0_1px_rgba(15,26,48,0.06)]">
            <span className="h-1.5 w-5 rounded-full bg-[#2864eb]" />
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-[#15171d]/75" />
              <div className="h-1.5 w-2/3 rounded-full bg-[#dfe4ee]" />
            </div>
            <span className="h-2.5 w-full rounded-[3px] bg-[#15171c]" />
          </div>
        ) : null}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11.5px] text-[#7a8292]">
        <span className="truncate">{showMulti ? t('export.scopeAll') : target.title}</span>
        <span className="shrink-0 font-mono tabular-nums">
          {showMulti ? t('export.framesCount', { count: totalFrames }) : `${width} × ${height}`}
        </span>
      </div>

      {exporting ? (
        <div className="mt-2.5 flex items-center gap-2 rounded-[9px] bg-[#eef3ff] px-3 py-1.5 text-[11.5px] font-medium text-[#2864eb]">
          <Icon icon="vibit-solid:refresh" className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span className="truncate">
            {progress && progress.total > 1
              ? `${progress.current}/${progress.total} · ${progress.label}`
              : t('export.exporting')}
          </span>
        </div>
      ) : null}

      {/* Format & Scale Rows */}
      <div className="mt-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-medium text-[#3c4556]">
            {t('export.formatLabel')}
          </span>
          <div className="inline-flex h-[30px] items-center rounded-[8.5px] bg-[#eff1f6] p-[2.5px]">
            {(['PNG', 'PDF', 'HTML'] as const).map((fmt) => {
              const active = fileKind === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  disabled={exporting}
                  aria-pressed={active}
                  onClick={() => setFileKind(fmt)}
                  className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[11.5px] transition-all duration-140 ${
                    active
                      ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                      : 'font-medium text-[#6c7586] hover:text-[#151923]'
                  }`}
                >
                  {fmt}
                </button>
              );
            })}
          </div>
        </div>

        {fileKind === 'PNG' ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#3c4556]">
              {t('export.scaleLabel')}
            </span>
            <div className="inline-flex h-[30px] items-center rounded-[8.5px] bg-[#eff1f6] p-[2.5px]">
              {([1, 2] as const).map((mult) => {
                const active = scale === mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    disabled={exporting}
                    aria-pressed={active}
                    onClick={() => setScale(mult)}
                    className={`h-[25px] cursor-pointer rounded-[6.5px] px-3 text-[11.5px] tabular-nums transition-all duration-140 ${
                      active
                        ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                        : 'font-medium text-[#6c7586] hover:text-[#151923]'
                    }`}
                  >
                    {mult}×
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#eef0f5] pt-3.5">
        <span className="min-w-0 truncate font-mono text-[12px] tabular-nums text-[#7a8292]">
          {footerMeta}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            className="h-8.5 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium text-[#2b3342] transition-all duration-140 hover:bg-[#e9edf4] active:scale-[0.98] disabled:opacity-45"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleConfirm}
            className="h-8.5 cursor-pointer rounded-[9px] bg-[#15171c] px-3.5 text-[12.5px] font-medium text-white transition-all duration-140 hover:bg-[#2a2e38] active:scale-[0.98] disabled:opacity-45"
          >
            {t('export.ctaExport', { format: ctaExt })}
          </button>
        </div>
      </div>
    </FloatingDismissLayer>
  );
};
