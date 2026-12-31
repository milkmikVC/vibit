import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type { ExportFormat, ExportProgressEvent } from '@antielement/shared';
import { useI18n } from '../i18n';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

interface ArtifactExportPopoverProps {
  artifactTitle: string;
  totalFrames: number;
  exporting: boolean;
  progress: ExportProgressEvent | null;
  onExport: (format: ExportFormat) => Promise<void>;
}

type ExportScopeChoice = 'current' | 'all';
type ExportFileKind = 'PNG' | 'PDF' | 'HTML' | 'ZIP';
type ExportScaleChoice = 1 | 2;

function resolveExportFormat(
  scope: ExportScopeChoice,
  fileKind: ExportFileKind,
  scale: ExportScaleChoice,
  isMulti: boolean,
): ExportFormat {
  if (fileKind === 'ZIP') {
    return 'artifact-zip';
  }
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
  exporting,
  progress,
  onExport,
}) => {
  const { t } = useI18n();
  const isMulti = totalFrames > 1;
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<ExportScopeChoice>(isMulti ? 'all' : 'current');
  const [fileKind, setFileKind] = useState<ExportFileKind>('PNG');
  const [scale, setScale] = useState<ExportScaleChoice>(2);

  const effectiveScope: ExportScopeChoice = isMulti ? scope : 'current';
  const showMulti = isMulti && (effectiveScope === 'all' || fileKind === 'ZIP');

  const handleRunExport = async () => {
    const fmt = resolveExportFormat(effectiveScope, fileKind, scale, isMulti);
    await onExport(fmt);
    setOpen(false);
  };

  const ctaExt =
    fileKind === 'ZIP' || (effectiveScope === 'all' && isMulti && fileKind === 'PNG')
      ? 'ZIP'
      : fileKind;

  const footerMeta =
    fileKind === 'ZIP'
      ? t('export.archiveTitle')
      : showMulti
        ? t('export.framesCount', { count: totalFrames })
        : fileKind === 'PNG'
          ? `${1440 * scale} × ${900 * scale} px`
          : fileKind === 'PDF'
            ? t('export.pdfSingleDesc')
            : t('export.htmlDesc');

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={t('export.triggerTitle')}
          aria-label={t('export.triggerAria')}
          className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-[10px] text-[#5d6471] transition-colors hover:bg-[#e4e8ef] hover:text-[#15171d]"
        >
          <Icon icon="heroicons:arrow-down-tray" className="h-[17px] w-[17px]" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[388px] rounded-[20px] border-[#0f172a]/[0.09] bg-white p-[20px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.20),0_3px_10px_rgba(15,23,42,0.06)]"
      >
        {/* Header (.dialoghead) */}
        <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#eef0f5] pb-3">
          <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#15171d]">
            {t('export.dialogTitle')}
          </h3>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t('export.closeAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d]"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>

        {/* Artifact Title & Scope Switcher */}
        <div className="flex items-center justify-between gap-2">
          <b className="min-w-0 truncate text-[13.5px] font-semibold text-[#15171d]">
            {artifactTitle}
          </b>
          {isMulti ? (
            <div className="inline-flex h-[30px] shrink-0 rounded-[8.5px] bg-[#f1f3f8] p-[2.5px]">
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
                    aria-pressed={active}
                    onClick={() => setScope(opt.id)}
                    className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[12px] transition-all ${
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
          className="mt-3 mb-2 flex h-[156px] items-center justify-center gap-3 overflow-hidden rounded-[12px] p-4 shadow-[inset_0_0_0_1px_rgba(15,26,48,0.06)] select-none"
          style={{
            background:
              'radial-gradient(#cdd2dc 0.85px, transparent 1px) center / 14px 14px, #f5f6f8',
          }}
        >
          <div
            className={`flex flex-col justify-between rounded-[8px] bg-white p-3 shadow-[0_6px_16px_-6px_rgba(15,26,48,0.12),inset_0_0_0_1px_rgba(15,26,48,0.07)] transition-all ${
              showMulti ? 'h-[104px] w-[156px]' : 'h-[114px] w-[188px]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="h-2 w-2 rounded-full bg-[#2864eb]" />
              <span className="h-1.5 w-10 rounded-full bg-[#e6eaf2]" />
            </div>
            <div className="space-y-1.5">
              <div className="h-2 w-3/4 rounded-full bg-[#15171d]/80" />
              <div className="h-1.5 w-1/2 rounded-full bg-[#2864eb]/45" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <span className="h-4 rounded-[3px] bg-[#f3f5f9]" />
              <span className="h-4 rounded-[3px] bg-[#eef3ff]" />
              <span className="h-4 rounded-[3px] bg-[#f3f5f9]" />
            </div>
          </div>

          {showMulti ? (
            <div className="flex h-[104px] w-[66px] flex-col justify-between rounded-[8px] bg-white p-2.5 shadow-[0_6px_16px_-6px_rgba(15,26,48,0.12),inset_0_0_0_1px_rgba(15,26,48,0.07)]">
              <span className="h-1.5 w-6 rounded-full bg-[#2864eb]" />
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-[#15171d]/75" />
                <div className="h-1.5 w-2/3 rounded-full bg-[#dfe4ee]" />
              </div>
              <span className="h-5 w-full rounded-[3px] bg-[#eef3ff]" />
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between text-[12px] text-[#707784]">
          <span>
            {showMulti ? t('export.scopeAll') : t('export.currentPreviewTitle')}
          </span>
          <span className="font-mono text-[11.5px] tabular-nums">
            {showMulti ? t('export.framesCount', { count: totalFrames }) : '1440 × 900'}
          </span>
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

        {/* Format & Resolution Controls (.vx-rowfield) */}
        <div className="mt-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-[#5c6577]">{t('export.formatLabel')}</span>
            <div className="inline-flex h-[30px] rounded-[8.5px] bg-[#f1f3f8] p-[2.5px]">
              {(['PNG', 'PDF', 'HTML', 'ZIP'] as const).map((fmt) => {
                const active = fileKind === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    disabled={exporting}
                    aria-pressed={active}
                    onClick={() => setFileKind(fmt)}
                    className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[12px] transition-all ${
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
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] text-[#5c6577]">{t('export.scaleLabel')}</span>
              <div className="inline-flex h-[30px] rounded-[8.5px] bg-[#f1f3f8] p-[2.5px]">
                {([1, 2] as const).map((mult) => {
                  const active = scale === mult;
                  return (
                    <button
                      key={mult}
                      type="button"
                      disabled={exporting}
                      aria-pressed={active}
                      onClick={() => setScale(mult)}
                      className={`h-[25px] cursor-pointer rounded-[6.5px] px-3 text-[12px] tabular-nums transition-all ${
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
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#eef0f5] pt-3.5">
          <span className="min-w-0 truncate text-[12px] tabular-nums text-[#707784]">
            {footerMeta}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => setOpen(false)}
              className="h-8 cursor-pointer rounded-[8.5px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4] disabled:opacity-45"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleRunExport()}
              className="h-8 cursor-pointer rounded-[8.5px] bg-[#15171c] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#2c303a] disabled:opacity-45"
            >
              {t('export.ctaExport', { format: ctaExt })}
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
