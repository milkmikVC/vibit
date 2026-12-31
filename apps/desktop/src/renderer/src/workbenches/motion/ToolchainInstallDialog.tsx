import React, { useEffect } from 'react';
import { Icon } from '@iconify/react';
import type { MotionToolchainStatus } from '@antielement/shared';
import { useI18n } from '../../i18n';
import { formatMotionBytes } from './motionModelHelpers';

export interface ToolchainInstallDialogProps {
  open: boolean;
  status: MotionToolchainStatus | null;
  installing: boolean;
  error: string | null;
  onClose: () => void;
  onInstall: () => Promise<void>;
}

export const ToolchainInstallDialog: React.FC<ToolchainInstallDialogProps> = ({
  open,
  status,
  installing,
  error,
  onClose,
  onInstall,
}) => {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !installing) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, installing, onClose]);

  if (!open) {
    return null;
  }

  const isBusy =
    installing || status?.state === 'downloading' || status?.state === 'verifying';
  const progressPct =
    typeof status?.downloadProgressRatio === 'number'
      ? Math.max(2, Math.min(100, Math.round(status.downloadProgressRatio * 100)))
      : isBusy
        ? 35
        : 0;

  const components = [
    {
      id: 'ffmpeg',
      title: 'Managed FFmpeg',
      subtitle: t('motion.toolchainFfmpegDesc'),
      info: status?.ffmpeg,
    },
    {
      id: 'ffprobe',
      title: 'Managed FFprobe',
      subtitle: t('motion.toolchainFfprobeDesc'),
      info: status?.ffprobe,
    },
    {
      id: 'browser',
      title: 'Managed Headless Browser',
      subtitle: t('motion.toolchainBrowserDesc'),
      info: status?.headlessBrowser,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('motion.toolchainDialogTitle')}
      onClick={() => {
        if (!isBusy) {
          onClose();
        }
      }}
      className="ae-fade-in ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-slate-950/32 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in w-full max-w-[460px] rounded-[18px] bg-white p-5 text-[#151923] shadow-[0_24px_64px_-12px_rgba(15,23,42,0.24),0_0_0_1px_rgba(15,23,42,0.08)]"
      >
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <h2 className="text-[15.5px] font-[640] tracking-[-0.015em] text-[#151923]">
            {t('motion.toolchainDialogTitle')}
          </h2>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label={t('common.close')}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821] disabled:pointer-events-none disabled:opacity-45"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-3.5 text-[12.3px] leading-[1.56] text-[#5f687a]">
          {t('motion.toolchainDialogSubtitle')}
        </p>

        {/* `#f6f8fc` Component List */}
        <div className="flex flex-col rounded-[11px] bg-[#f6f8fc] px-3 py-1.5">
          {components.map((comp) => {
            const installed = Boolean(comp.info?.installed);
            return (
              <div
                key={comp.id}
                className="flex items-center justify-between gap-2.5 border-b border-[#e8ecf4] py-[9px] last:border-b-0"
              >
                <div className="flex min-w-0 items-center gap-[9px]">
                  <span
                    className={`inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6.5px] ${
                      installed ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-[#e8eefc] text-[#2864eb]'
                    }`}
                  >
                    <Icon
                      icon={installed ? 'heroicons:check' : 'heroicons:arrow-down-tray'}
                      className="h-3.5 w-3.5"
                    />
                  </span>
                  <div className="min-w-0">
                    <b className="block truncate text-[12.5px] font-[590] text-[#181e29]">
                      {comp.title}
                    </b>
                    <small className="block truncate text-[11px] text-[#7f8899]">
                      {comp.subtitle}
                    </small>
                  </div>
                </div>
                <code className="shrink-0 rounded-[6px] bg-white px-[7px] py-0.5 font-mono text-[10.5px] text-[#4b5568] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.07)]">
                  {installed
                    ? comp.info?.version || 'Ready'
                    : comp.info?.sizeBytes
                      ? formatMotionBytes(comp.info.sizeBytes)
                      : 'On-demand'}
                </code>
              </div>
            );
          })}
        </div>

        {/* Install Path + SHA-256 Badge */}
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[8.5px] bg-[#f3f5f9] px-[11px] py-[7.5px] font-mono text-[11px] text-[#555f73]">
          <span className="truncate">{status?.toolchainsDir || '~/.vibit/toolchains/motion'}</span>
          <span className="shrink-0 font-sans text-[11px] text-[#6e778a]">
            {t('motion.toolchainChecksumTag')}
          </span>
        </div>

        {/* `#2864eb` Progress Bar */}
        {isBusy ? (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-[11.3px] text-[#525b6d]">
              <span>{t('motion.toolchainInstalling')}</span>
              <code className="font-mono font-semibold text-[#2864eb] tabular-nums">
                {progressPct}%
              </code>
            </div>
            <div className="h-[4.5px] w-full overflow-hidden rounded-full bg-[#dce2ee]">
              <i
                style={{ width: `${progressPct}%` }}
                className="block h-full rounded-full bg-[#2864eb] transition-all duration-200"
              />
            </div>
          </div>
        ) : null}

        {error || status?.error ? (
          <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
            <Icon icon="heroicons:exclamation-triangle" className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 break-words">{error || status?.error}</span>
          </div>
        ) : null}

        <p className="mt-2.5 text-[11px] leading-[1.5] text-[#858e9f]">
          {t('motion.toolchainLicenseNote')}
        </p>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#eef0f5] pt-3.5">
          <span className="text-[11.5px] text-[#858ea0]">{t('motion.toolchainSandboxTag')}</span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="inline-flex h-8 cursor-pointer items-center rounded-[8.5px] px-3 text-[12.5px] font-[540] text-[#596377] transition-colors hover:bg-[#f2f4f9] hover:text-[#151923] disabled:opacity-45"
            >
              {t('common.cancel')}
            </button>

            {status?.tierBReady ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#2864eb] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#2257cf]"
              >
                <Icon icon="heroicons:check" className="h-3.5 w-3.5" />
                <span>{t('motion.toolchainReady')}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onInstall()}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#2864eb] px-3.5 text-[12.5px] font-semibold text-white shadow-[0_3px_10px_-3px_rgba(40,100,235,0.4)] transition-colors hover:bg-[#2257cf] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5" />
                <span>
                  {isBusy ? t('motion.toolchainInstalling') : t('motion.toolchainInstallBtn')}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
