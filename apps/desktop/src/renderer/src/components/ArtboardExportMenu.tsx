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
type ExportFileKind = 'PNG' | 'PDF' | 'HTML' | 'ZIP';
type ExportScaleChoice = 1 | 2;

function resolveArtboardExportFormat(
  scope: ExportScopeChoice,
  fileKind: ExportFileKind,
  scale: ExportScaleChoice,
  isMulti: boolean,
): ExportFormat {
  if (fileKind === 'ZIP') {
    return 'artifact-zip';
  }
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

  const menuW = 368;
  const estH = 398;
  const left = Math.max(12, Math.min(Math.max(12, stageWidth - menuW - 12), target.x - menuW));
  const top = Math.max(12, Math.min(Math.max(12, stageHeight - estH - 12), target.y + 8));

  const effectiveScope: ExportScopeChoice = isMulti ? scope : 'current';
  const showMulti = isMulti && (effectiveScope === 'all' || fileKind === 'ZIP');
  const ctaExt =
    fileKind === 'ZIP' || (effectiveScope === 'all' && isMulti && fileKind === 'PNG')
      ? 'ZIP'
      : fileKind;

  const footerMeta =
    fileKind === 'ZIP'
      ? t('export.entireArtifactDesc')
      : showMulti
        ? t('export.framesCount', { count: totalFrames })
        : fileKind === 'PNG'
          ? `${width * scale} × ${height * scale} px`
          : `${width} × ${height}`;

  const handleConfirm = () => {
    const fmt = resolveArtboardExportFormat(effectiveScope, fileKind, scale, isMulti);
    onSelectFormat(fmt, target.frameId);
  };

  return (
    <FloatingDismissLayer
      onDismiss={onClose}
      dismissDisabled={exporting}
      style={{ left: `${left}px`, top: `${top}px`, width: `${menuW}px` }}
      className="ae-pop-in absolute rounded-[20px] border border-[#0f172a]/[0.09] bg-white p-[18px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.22),0_3px_10px_rgba(15,23,42,0.06)]"
    >
      {/* Header (.dialoghead) */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#eef0f5] pb-2.5">
        <span className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#15171d]">
          {t('export.dialogTitle')}
        </span>
        <button
          type="button"
          disabled={exporting}
          onClick={onClose}
          aria-label={t('export.closeAria')}
          className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
        >
          <Icon icon="heroicons:x-mark" className="h-4 w-4" />
        </button>
      </div>

      {/* Scope Row */}
      <div className="flex items-center justify-between gap-2">
        <b className="min-w-0 truncate text-[13px] font-semibold text-[#15171d]">
          {target.title}
        </b>
        {isMulti ? (
          <div className="inline-flex h-[28px] shrink-0 rounded-[8px] bg-[#f1f3f8] p-[2px]">
            {(
              [
                { id: 'current', label: t('export.scopeCurrent') },
                { id: 'all', label: t('export.scopeAll') },
              ] as const
            ).map((opt) => {
              const active = effectiveScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={exporting}
                  aria-pressed={active}
                  onClick={() => setScope(opt.id)}
                  className={`h-[24px] cursor-pointer rounded-[6px] px-2.5 text-[11.5px] transition-all ${
                    active
                      ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.085)]'
                      : 'font-medium text-[#6c7586] hover:text-[#151923]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Dotted Framed Artboard Preview (.vx-outcanvas) */}
      <div
        className="mt-2.5 mb-2 flex h-[136px] items-center justify-center gap-2.5 overflow-hidden rounded-[11px] p-3 shadow-[inset_0_0_0_1px_rgba(15,26,48,0.06)] select-none"
        style={{
          background:
            'radial-gradient(#cdd2dc 0.85px, transparent 1px) center / 14px 14px, #f5f6f8',
        }}
      >
        <div
          className={`flex flex-col justify-between rounded-[7px] bg-white p-2.5 shadow-[0_6px_16px_-6px_rgba(15,26,48,0.12),inset_0_0_0_1px_rgba(15,26,48,0.07)] ${
            showMulti
              ? 'h-[94px] w-[142px]'
              : isPortrait
                ? 'h-[108px] w-[62px]'
                : 'h-[98px] w-[166px]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2864eb]" />
            <span className="h-1.5 w-7 rounded-full bg-[#e6eaf2]" />
          </div>
          <div className="space-y-1">
            <div className="h-1.5 w-3/4 rounded-full bg-[#15171d]/80" />
            <div className="h-1.5 w-1/2 rounded-full bg-[#2864eb]/45" />
          </div>
          <span className="h-3.5 w-full rounded-[3px] bg-[#eef3ff]" />
        </div>

        {showMulti ? (
          <div className="flex h-[94px] w-[58px] flex-col justify-between rounded-[7px] bg-white p-2 shadow-[0_6px_16px_-6px_rgba(15,26,48,0.12),inset_0_0_0_1px_rgba(15,26,48,0.07)]">
            <span className="h-1.5 w-5 rounded-full bg-[#2864eb]" />
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-[#15171d]/75" />
              <div className="h-1.5 w-2/3 rounded-full bg-[#dfe4ee]" />
            </div>
            <span className="h-4 w-full rounded-[3px] bg-[#f3f5f9]" />
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between text-[11.5px] text-[#707784]">
        <span className="truncate">{showMulti ? t('export.scopeAll') : target.title}</span>
        <span className="shrink-0 font-mono tabular-nums">
          {showMulti ? t('export.framesCount', { count: totalFrames }) : `${width} × ${height}`}
        </span>
      </div>

      {exporting ? (
        <div className="mt-2.5 flex items-center gap-2 rounded-[9px] bg-[#eef3ff] px-3 py-1.5 text-[11.5px] font-medium text-[#2864eb]">
          <Icon icon="heroicons:arrow-path" className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span className="truncate">
            {progress && progress.total > 1
              ? `${progress.current}/${progress.total} · ${progress.label}`
              : t('export.exporting')}
          </span>
        </div>
      ) : null}

      {/* Format & Scale Rows */}
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] text-[#5c6577]">{t('export.formatLabel')}</span>
          <div className="inline-flex h-[28px] rounded-[8px] bg-[#f1f3f8] p-[2px]">
            {(['PNG', 'PDF', 'HTML', 'ZIP'] as const).map((fmt) => {
              const active = fileKind === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  disabled={exporting}
                  aria-pressed={active}
                  onClick={() => setFileKind(fmt)}
                  className={`h-[24px] cursor-pointer rounded-[6px] px-2.5 text-[11.5px] transition-all ${
                    active
                      ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.085)]'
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
            <span className="text-[12px] text-[#5c6577]">{t('export.scaleLabel')}</span>
            <div className="inline-flex h-[28px] rounded-[8px] bg-[#f1f3f8] p-[2px]">
              {([1, 2] as const).map((mult) => {
                const active = scale === mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    disabled={exporting}
                    aria-pressed={active}
                    onClick={() => setScale(mult)}
                    className={`h-[24px] cursor-pointer rounded-[6px] px-3 text-[11.5px] tabular-nums transition-all ${
                      active
                        ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.085)]'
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

      {/* Footer (.vx-foot) */}
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#eef0f5] pt-3">
        <span className="min-w-0 truncate text-[11.5px] tabular-nums text-[#707784]">
          {footerMeta}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            className="h-8 cursor-pointer rounded-[8.5px] bg-[#f3f5f9] px-3 text-[12px] font-medium text-[#2b3342] hover:bg-[#e9edf4] disabled:opacity-45"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleConfirm}
            className="h-8 cursor-pointer rounded-[8.5px] bg-[#15171c] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#2c303a] disabled:opacity-45"
          >
            {t('export.ctaExport', { format: ctaExt })}
          </button>
        </div>
      </div>
    </FloatingDismissLayer>
  );
};
