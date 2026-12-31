import React, { useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import {
  VENDOR_LIB_CATALOG,
  type DownloadableVendorLibId,
  type VendorLibStatus,
  type VendorMotionLibId,
} from '@antielement/shared';
import { useI18n } from '../i18n';
import { cn } from '../lib/utils';

export interface MissingVendorLibBannerProps {
  missingLibs: VendorLibStatus[];
  onInstallLib: (libId: DownloadableVendorLibId) => Promise<unknown>;
  onDismiss?: (libId: VendorMotionLibId) => void;
  installingLibIds?: Iterable<string>;
  installErrors?: Readonly<Record<string, string | null | undefined>>;
  className?: string;
}

export function formatApproxBytes(approxBytes: number): string {
  if (!Number.isFinite(approxBytes) || approxBytes <= 0) {
    return '~0 KB';
  }
  if (approxBytes < 1024) {
    return `~${Math.max(1, Math.round(approxBytes))} B`;
  }
  if (approxBytes < 1024 * 1024) {
    return `~${Math.round(approxBytes / 1024)} KB`;
  }
  const mb = (approxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
  return `~${mb} MB`;
}

export const MissingVendorLibBanner: React.FC<MissingVendorLibBannerProps> = ({
  missingLibs,
  onInstallLib,
  onDismiss,
  installingLibIds,
  installErrors,
  className,
}) => {
  const { t } = useI18n();
  const [localInstalling, setLocalInstalling] = useState<Record<string, boolean>>({});
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const inFlightRef = useRef<Set<string>>(new Set());

  const controlledInstallingSet = useMemo(
    () => new Set<string>(installingLibIds ? Array.from(installingLibIds) : []),
    [installingLibIds],
  );

  const visibleLibs = useMemo(
    () =>
      missingLibs.filter(
        (lib) => !lib.installed && lib.tier === 'downloadable' && !dismissedIds[lib.id],
      ),
    [missingLibs, dismissedIds],
  );

  if (visibleLibs.length === 0) {
    return null;
  }

  const handleInstall = async (libId: DownloadableVendorLibId) => {
    if (inFlightRef.current.has(libId) || controlledInstallingSet.has(libId)) {
      return;
    }
    inFlightRef.current.add(libId);
    setLocalErrors((prev) => {
      if (!(libId in prev)) return prev;
      const next = { ...prev };
      delete next[libId];
      return next;
    });
    setLocalInstalling((prev) => ({ ...prev, [libId]: true }));

    try {
      await onInstallLib(libId);
    } catch (err) {
      const reason =
        err instanceof Error && err.message.trim()
          ? err.message.trim()
          : t('vendorLib.errorFallback');
      setLocalErrors((prev) => ({ ...prev, [libId]: reason }));
    } finally {
      inFlightRef.current.delete(libId);
      setLocalInstalling((prev) => ({ ...prev, [libId]: false }));
    }
  };

  const handleDismiss = (libId: VendorMotionLibId) => {
    setDismissedIds((prev) => ({ ...prev, [libId]: true }));
    onDismiss?.(libId);
  };

  return (
    <div
      role="region"
      aria-label={t('vendorLib.bannerAria')}
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        'pointer-events-auto absolute top-3.5 left-1/2 z-30 flex w-[540px] max-w-[calc(100%-28px)] -translate-x-1/2 flex-col gap-2',
        className,
      )}
    >
      {visibleLibs.map((lib) => {
        const catalogEntry = VENDOR_LIB_CATALOG[lib.id];
        const displayName = lib.name || catalogEntry?.name || lib.id;
        const approxSize = formatApproxBytes(lib.approxBytes || catalogEntry?.approxBytes || 0);
        const isDownloading = Boolean(
          controlledInstallingSet.has(lib.id) || localInstalling[lib.id],
        );
        const controlledErr = installErrors?.[lib.id];
        const errorMessage =
          !isDownloading && controlledErr !== undefined
            ? controlledErr
            : !isDownloading
              ? (localErrors[lib.id] ?? null)
              : null;
        const stateKind = isDownloading ? 'downloading' : errorMessage ? 'error' : 'prompt';
        const purposeText =
          lib.id === 'three'
            ? t('vendorLib.purposeThree')
            : t('vendorLib.purposeGeneric', { version: lib.version });

        return (
          <div
            key={lib.id}
            data-vendor-lib={lib.id}
            data-banner-state={stateKind}
            className="ae-toast-in flex items-center justify-between gap-3 rounded-[14px] border border-slate-900/[0.085] bg-white/95 px-3 py-2.5 text-[#151923] shadow-[0_12px_30px_-10px_rgba(15,26,48,0.15),0_2px_6px_rgba(15,23,42,0.05)] backdrop-blur-xl"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div
                className={cn(
                  'grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8.5px]',
                  errorMessage
                    ? 'bg-red-50 text-red-600'
                    : 'bg-[#eef3ff] text-[#2864eb]',
                )}
              >
                {isDownloading ? (
                  <span className="inline-grid animate-spin" aria-hidden="true">
                    <Icon icon="heroicons:arrow-path" className="h-4 w-4" />
                  </span>
                ) : errorMessage ? (
                  <Icon icon="heroicons:exclamation-triangle" className="h-4 w-4" />
                ) : (
                  <svg
                    viewBox="0 0 20 20"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.65"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m10 2.4 6.6 3.8v7.6L10 17.6l-6.6-3.8V6.2L10 2.4Z" />
                    <path d="M10 10v7.6M10 10l6.6-3.8M10 10 3.4 6.2" />
                  </svg>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                {isDownloading ? (
                  <>
                    <div className="text-[12.5px] font-semibold text-[#151923]">
                      {t('vendorLib.downloading', { name: displayName })}
                    </div>
                    <div className="text-[11.2px] text-[#7c8596]">
                      {t('vendorLib.downloadingHint')}
                    </div>
                  </>
                ) : errorMessage ? (
                  <>
                    <div className="text-[12.5px] font-semibold text-red-600">
                      {t('vendorLib.errorTitle', { name: displayName })}
                    </div>
                    <div className="break-words text-[11.2px] text-[#687285]">
                      {errorMessage}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12.5px] font-semibold text-[#151923]">
                        {t('vendorLib.title', { name: displayName, size: approxSize })}
                      </span>
                      <code className="rounded-[5px] bg-[#f2f4f8] px-1.5 py-0.2 font-mono text-[10px] font-medium text-[#6c7586]">
                        v{lib.version} · {lib.license}
                      </code>
                    </div>
                    <div className="truncate text-[11.2px] text-[#7c8596]">
                      {purposeText} · {t('vendorLib.offlineCacheHint')}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {errorMessage ? (
                <button
                  type="button"
                  onClick={() => void handleInstall(lib.id as DownloadableVendorLibId)}
                  className="inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] bg-[#2864eb] px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#1e54d4]"
                >
                  {t('vendorLib.retry')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isDownloading}
                  aria-busy={isDownloading}
                  onClick={() => void handleInstall(lib.id as DownloadableVendorLibId)}
                  className="inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] bg-[#2864eb] px-2.5 text-[11.5px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#1e54d4] disabled:cursor-default disabled:opacity-55"
                >
                  {isDownloading
                    ? t('vendorLib.downloading', { name: displayName })
                    : t('vendorLib.downloadAndEnable')}
                </button>
              )}

              {!isDownloading ? (
                <button
                  type="button"
                  onClick={() => handleDismiss(lib.id)}
                  aria-label={t('vendorLib.dismissAria', { name: displayName })}
                  className="inline-grid h-[25px] w-[25px] cursor-pointer place-items-center rounded-[7px] text-[#858e9e] transition-colors hover:bg-[#f2f4f8] hover:text-[#151923]"
                >
                  <Icon icon="heroicons:x-mark" className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};
