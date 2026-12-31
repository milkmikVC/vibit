import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@iconify/react';
import type { ExportFormat, ExportProgressEvent } from '@antielement/shared';
import { useI18n } from '../i18n';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

interface ArtifactExportPopoverProps {
  artifactTitle: string;
  totalFrames: number;
  activeFrameLabel?: string;
  activeFrameWidth?: number;
  activeFrameHeight?: number;
  exporting: boolean;
  progress: ExportProgressEvent | null;
  onExport: (format: ExportFormat) => Promise<void>;
}

type ExportScopeChoice = 'current' | 'all';
type ExportFileKind = 'PNG' | 'PDF' | 'HTML';
type ExportScaleChoice = 1 | 2;

function resolveExportFormat(
  scope: ExportScopeChoice,
  fileKind: ExportFileKind,
  scale: ExportScaleChoice,
  isMulti: boolean,
): ExportFormat {
  if (fileKind === 'HTML') {
    return isMulti && scope === 'current' ? 'frame-html' : 'artifact-html';
  }
  if (fileKind === 'PDF') {
    return isMulti && scope === 'all' ? 'all-pdf' : 'frame-pdf';
  }
  if (isMulti && scope === 'all') {
    return scale === 2 ? 'all-png-zip-2x' : 'all-png-zip-1x';
  }
  return scale === 2 ? 'frame-png-2x' : 'frame-png-1x';
}

export const ArtifactExportPopover: React.FC<ArtifactExportPopoverProps> = ({
  artifactTitle,
  totalFrames,
  activeFrameLabel,
  activeFrameWidth,
  activeFrameHeight,
  exporting,
  progress,
  onExport,
}) => {
  const { t } = useI18n();
  const isMulti = totalFrames > 1;
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<ExportScopeChoice>('current');
  const [fileKind, setFileKind] = useState<ExportFileKind>('PNG');
  const [scale, setScale] = useState<ExportScaleChoice>(2);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exporting) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, exporting]);

  const effectiveScope: ExportScopeChoice = isMulti ? scope : 'current';
  const showMulti = isMulti && effectiveScope === 'all';
  const frameW = Math.max(240, Math.round(activeFrameWidth || 1440));
  const frameH = Math.max(240, Math.round(activeFrameHeight || 900));
  const isPortrait = !showMulti && frameH > frameW * 1.1;

  const handleRunExport = async () => {
    const fmt = resolveExportFormat(effectiveScope, fileKind, scale, isMulti);
    await onExport(fmt);
    setOpen(false);
  };

  const ctaExt = showMulti && fileKind === 'PNG' ? 'ZIP' : fileKind;
  const captionLabel = showMulti
    ? t('export.scopeAll')
    : activeFrameLabel || t('export.currentPreviewTitle');
  const captionDim = showMulti
    ? t('export.framesCount', { count: totalFrames })
    : `${frameW} × ${frameH}`;

  const footerMeta = showMulti
    ? t('export.framesCount', { count: totalFrames })
    : fileKind === 'PNG'
      ? `${frameW * scale} × ${frameH * scale} px`
      : `${frameW} × ${frameH} px`;

  const modalNode = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('export.dialogTitle')}
      onClick={() => {
        if (!exporting) setOpen(false);
      }}
      className="ae-no-drag ae-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/24 p-4 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in w-[min(92vw,480px)] rounded-[22px] bg-white p-6 text-[#15171d] shadow-[0_24px_64px_-16px_rgba(15,26,48,0.22),0_2px_8px_rgba(15,23,42,0.06)]"
      >
        {/* Header: 导出画板 + × */}
        <div className="flex items-center justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#15171d]">
            {t('export.dialogTitle')}
          </h3>
          <button
            type="button"
            disabled={exporting}
            onClick={() => setOpen(false)}
            aria-label={t('export.closeAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>

        {/* Row 2: Bold Artifact Title + [当前画板 | 全部画板] Segmented Pill */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <b className="min-w-0 truncate text-[14.5px] font-semibold text-[#15171d]">
            {artifactTitle}
          </b>
          <div className="inline-flex h-[32px] shrink-0 items-center rounded-[9px] bg-[#eff1f6] p-[3px]">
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
                  className={`h-[26px] cursor-pointer rounded-[7px] px-3 text-[12px] transition-all duration-140 ${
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

        {/* Dot-Grid Artboard Preview Well */}
        <div
          className="mt-3.5 flex h-[194px] items-center justify-center gap-4 overflow-hidden rounded-[14px] border border-[#e6eaf2] bg-[#f6f8fb] p-4 select-none"
          style={{
            background:
              'radial-gradient(#cfd5e2 0.85px, transparent 1px) center / 14px 14px, #f6f8fb',
          }}
        >
          <div
            className={`relative flex flex-col justify-between overflow-hidden rounded-[9px] bg-white p-3.5 shadow-[0_10px_28px_-10px_rgba(15,26,48,0.14),0_0_0_1px_rgba(15,26,48,0.06)] transition-all duration-200 ${
              showMulti
                ? 'h-[136px] w-[212px]'
                : isPortrait
                  ? 'h-[156px] w-[86px]'
                  : 'h-[154px] w-[246px]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#2864eb]" />
                <span className="text-[8.5px] font-bold tracking-tight text-[#15171d]">
                  {artifactTitle.slice(0, 12)}
                </span>
              </div>
              <span className="h-2.5 w-8 rounded-full border border-[#e5e9f2] bg-[#fafbfd]" />
            </div>

            <div className="my-auto flex flex-col items-center text-center">
              <div className="text-[16px] leading-tight font-bold tracking-[-0.03em] text-[#15171d]">
                Design,
              </div>
              <div className="font-serif text-[14px] leading-tight italic text-[#15171d]">
                just vibe it.
              </div>
              <span className="mt-2 inline-block h-3.5 w-11 rounded-[4px] bg-[#15171c]" />
            </div>

            <div className="pointer-events-none absolute -right-6 -bottom-5 h-16 w-20 rounded-full bg-gradient-to-tr from-[#2864eb]/16 to-transparent blur-[6px]" />
          </div>

          {showMulti ? (
            <div className="flex h-[136px] w-[74px] flex-col justify-between rounded-[9px] bg-white p-2.5 shadow-[0_10px_28px_-10px_rgba(15,26,48,0.14),0_0_0_1px_rgba(15,26,48,0.06)]">
              <span className="h-1.5 w-6 rounded-full bg-[#2864eb]" />
              <div className="my-auto flex flex-col items-center gap-1">
                <div className="text-[10px] leading-none font-bold text-[#15171d]">Design,</div>
                <div className="font-serif text-[9px] leading-none italic text-[#15171d]">
                  vibe it.
                </div>
                <span className="mt-1 h-2.5 w-8 rounded-[3px] bg-[#15171c]" />
              </div>
              <span className="h-1 w-full rounded-full bg-[#eef2f8]" />
            </div>
          ) : null}
        </div>

        {/* Caption Row: {frameLabel}  1440 × 900 */}
        <div className="mt-2 flex items-center justify-between text-[12px] text-[#7a8292]">
          <span className="truncate">{captionLabel}</span>
          <span className="shrink-0 font-mono tabular-nums">{captionDim}</span>
        </div>

        {exporting ? (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-[#eef3ff] px-3 py-2 text-[12px] font-medium text-[#2864eb]">
            <Icon icon="heroicons:arrow-path" className="h-4 w-4 shrink-0 animate-spin" />
            <span className="truncate">
              {progress && progress.total > 1
                ? t('export.progressItem', {
                    current: progress.current,
                    total: progress.total,
                    label: progress.label,
                  })
                : t('export.rendering')}
            </span>
          </div>
        ) : null}

        {/* Format & Resolution Controls */}
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-[#3c4556]">
              {t('export.formatLabel')}
            </span>
            <div className="inline-flex h-[32px] items-center rounded-[9px] bg-[#eff1f6] p-[3px]">
              {(['PNG', 'PDF', 'HTML'] as const).map((fmt) => {
                const active = fileKind === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    disabled={exporting}
                    aria-pressed={active}
                    onClick={() => setFileKind(fmt)}
                    className={`h-[26px] cursor-pointer rounded-[7px] px-3 text-[12px] transition-all duration-140 ${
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
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-[#3c4556]">
                {t('export.scaleLabel')}
              </span>
              <div className="inline-flex h-[32px] items-center rounded-[9px] bg-[#eff1f6] p-[3px]">
                {([1, 2] as const).map((mult) => {
                  const active = scale === mult;
                  return (
                    <button
                      key={mult}
                      type="button"
                      disabled={exporting}
                      aria-pressed={active}
                      onClick={() => setScale(mult)}
                      className={`h-[26px] cursor-pointer rounded-[7px] px-3 text-[12px] tabular-nums transition-all duration-140 ${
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

        {/* Footer: Resolution Summary + [取消] + [导出 PNG / PDF / HTML] */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#eef0f5] pt-4">
          <span className="min-w-0 truncate font-mono text-[12.5px] tabular-nums text-[#7a8292]">
            {footerMeta}
          </span>
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              disabled={exporting}
              onClick={() => setOpen(false)}
              className="h-9 cursor-pointer rounded-[10px] bg-[#f3f5f9] px-4 text-[13px] font-medium text-[#2b3342] transition-all duration-140 hover:bg-[#e9edf4] active:scale-[0.98] disabled:opacity-45"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleRunExport()}
              className="h-9 cursor-pointer rounded-[10px] bg-[#15171c] px-4 text-[13px] font-medium text-white transition-all duration-140 hover:bg-[#2a2e38] active:scale-[0.98] disabled:opacity-45"
            >
              {t('export.ctaExport', { format: ctaExt })}
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t('export.triggerAria')}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-[10px] transition-all duration-140 active:scale-[0.96] ${
              open
                ? 'bg-accent-soft text-accent'
                : 'text-[#5d6471] hover:bg-[#111827]/[0.045] hover:text-foreground dark:text-muted-foreground'
            }`}
          >
            <Icon icon="heroicons:arrow-up-tray" className="h-[17px] w-[17px]" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{t('export.triggerTitle')}</TooltipContent>
      </Tooltip>
      {modalNode
        ? typeof document !== 'undefined'
          ? createPortal(modalNode, document.body)
          : modalNode
        : null}
    </>
  );
};
