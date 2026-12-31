import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useWorkbenchText } from '../workbenchMessages';
import {
  buildDynamicFontFaceCss,
  resolveCandidateFontUrls,
  type FontLicenseAuditInfo,
  type NormalizedFontPayload,
} from './fontHelpers';

export type FontBoardView = 'all' | 'specimen' | 'glyphs';

export function useDynamicFontFace(
  payload: NormalizedFontPayload,
  projectId: string,
  artifactId: string,
  daemonBaseUrl?: string,
  daemonSessionToken?: string,
): string {
  const [blobUrlsByStyleId, setBlobUrlsByStyleId] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!daemonBaseUrl || payload.styles.length === 0) {
      setBlobUrlsByStyleId({});
      return;
    }
    let cancelled = false;
    const createdObjectUrls: string[] = [];

    const hydrateFonts = async () => {
      const nextMap: Record<string, string> = {};
      for (const st of payload.styles) {
        if (st.dataUri) continue;
        const candidates = resolveCandidateFontUrls(st, projectId, artifactId, daemonBaseUrl);
        for (const candidateUrl of candidates) {
          try {
            const res = await fetch(candidateUrl, {
              headers: daemonSessionToken
                ? { 'X-Antielement-Token': daemonSessionToken }
                : undefined,
            });
            if (res.ok) {
              const blob = await res.blob();
              if (blob.size > 0) {
                const objUrl = URL.createObjectURL(blob);
                createdObjectUrls.push(objUrl);
                nextMap[st.id] = objUrl;
                break;
              }
            }
          } catch {
            // Fall back to direct @font-face URL.
          }
        }
      }
      if (!cancelled) {
        setBlobUrlsByStyleId(nextMap);
      }
    };

    void hydrateFonts();

    return () => {
      cancelled = true;
      for (const url of createdObjectUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [artifactId, daemonBaseUrl, daemonSessionToken, payload.styles, projectId]);

  const fontFaceBundle = useMemo(
    () =>
      buildDynamicFontFaceCss(
        payload,
        projectId,
        artifactId,
        daemonBaseUrl,
        blobUrlsByStyleId,
      ),
    [artifactId, blobUrlsByStyleId, daemonBaseUrl, payload, projectId],
  );

  useEffect(() => {
    if (typeof document === 'undefined' || !fontFaceBundle.css.trim()) {
      return;
    }
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-ae-font-workbench', artifactId);
    styleEl.textContent = fontFaceBundle.css;
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, [artifactId, fontFaceBundle.css]);

  return useMemo(() => {
    const escapedFamily = payload.family.replace(/"/g, '\\"');
    return `"${fontFaceBundle.previewFamily}", "${escapedFamily}", var(--font-sans)`;
  }, [fontFaceBundle.previewFamily, payload.family]);
}

interface FontProvenanceToolbarProps {
  family: string;
  licenseAudit: FontLicenseAuditInfo;
  boardView: FontBoardView;
  styleCount: number;
  specimenDirty: boolean;
  copiedPrompt: boolean;
  isEmpty: boolean;
  locked: boolean;
  busy: boolean;
  onChangeBoardView: (view: FontBoardView) => void;
  onCopyPrompt: () => void;
  onImportFont: () => void;
  onSaveSpecimen: () => void;
  onExportPack: () => void;
}

export const FontProvenanceToolbar: React.FC<FontProvenanceToolbarProps> = ({
  family,
  licenseAudit,
  boardView,
  styleCount,
  specimenDirty,
  copiedPrompt,
  isEmpty,
  locked,
  busy,
  onChangeBoardView,
  onCopyPrompt,
  onImportFont,
  onSaveSpecimen,
  onExportPack,
}) => {
  const { wt } = useWorkbenchText();

  const licenseBadge = useMemo(() => {
    if (licenseAudit.status === 'commercial-risk') {
      return {
        label: wt('wb.font.licenseRisk'),
        className: 'bg-[#fcebee] text-[#ad405f]',
        icon: 'heroicons:exclamation-triangle',
      };
    }
    if (licenseAudit.status === 'unknown') {
      return {
        label: wt('wb.font.licenseUnknown'),
        className: 'bg-[#eff2f7] text-[#687285]',
        icon: 'heroicons:information-circle',
      };
    }
    return {
      label: wt('wb.font.licenseOpen'),
      className: 'bg-[#e6f6ee] text-[#197045]',
      icon: 'heroicons:check-circle',
    };
  }, [licenseAudit.status, wt]);

  const navItems: ReadonlyArray<{ id: FontBoardView; label: string; count?: number }> = [
    { id: 'all', label: wt('wb.common.viewAll') },
    { id: 'specimen', label: wt('wb.font.navSpecimen'), count: styleCount > 0 ? styleCount : undefined },
    { id: 'glyphs', label: wt('wb.font.navGlyphs') },
  ];

  return (
    <header className="shrink-0 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h1 className="truncate text-[26px] font-semibold tracking-[-0.03em] text-[#15171d]">
            {family}
          </h1>

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={`inline-flex h-[27px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-semibold transition-opacity hover:opacity-90 ${licenseBadge.className}`}
              >
                <Icon icon={licenseBadge.icon} className="h-3.5 w-3.5" />
                <span>{licenseBadge.label}</span>
                <Icon icon="heroicons:chevron-down" className="h-3 w-3 opacity-75" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80 space-y-2.5 rounded-[14px] p-3.5 text-[12px]">
              <div className="font-semibold text-[#151923]">{wt('wb.font.provenanceTitle')}</div>
              {licenseAudit.detectedLicense ? (
                <div className="rounded-[8.5px] bg-[#eceff6] p-2.5 font-mono text-[11px] text-[#181e29]">
                  {licenseAudit.detectedLicense}
                </div>
              ) : null}
              {licenseAudit.skeletonLineage.length > 0 ? (
                <div>
                  <div className="text-[11px] font-medium text-[#707784]">
                    {wt('wb.font.skeletonLineage')}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {licenseAudit.skeletonLineage.map((lin) => (
                      <span
                        key={lin}
                        className="rounded-[6px] bg-[#eef3ff] px-2 py-0.5 font-mono text-[11px] font-medium text-[#2864eb]"
                      >
                        {lin}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              {licenseAudit.copyright ? (
                <p className="text-[11px] text-[#707784]">{licenseAudit.copyright}</p>
              ) : null}
            </PopoverContent>
          </Popover>

          {licenseAudit.skeletonLineage.length > 0 ? (
            <span className="hidden rounded-[7px] bg-[#f3f5f9] px-2 py-0.5 font-mono text-[11px] text-[#5c6577] xl:inline-block">
              {wt('wb.font.skeletonLineage')}: {licenseAudit.skeletonLineage.join(' + ')}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyPrompt}
            className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#2b3445] transition-colors hover:bg-[#e9edf5] hover:text-[#2864eb]"
          >
            <Icon
              icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
              className="h-3.5 w-3.5 text-[#2864eb]"
            />
            <span>{copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}</span>
          </button>

          <button
            type="button"
            disabled={locked || busy}
            onClick={onImportFont}
            className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#2b3445] transition-colors hover:bg-[#e9edf5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="heroicons:arrow-up-tray" className="h-3.5 w-3.5" />
            <span>{wt('wb.font.importFont')}</span>
          </button>

          {specimenDirty && !locked ? (
            <button
              type="button"
              disabled={busy}
              onClick={onSaveSpecimen}
              className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[13px] bg-[#2864eb] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="heroicons:check" className="h-4 w-4" />
              <span>{wt('wb.font.saveSpecimen')}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || isEmpty}
              onClick={onExportPack}
              className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[13px] bg-[#15171c] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#272b35] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4" />
              <span>{wt('wb.font.exportPack')}</span>
            </button>
          )}
        </div>
      </div>

      <nav className="mt-4 flex h-[40px] items-center gap-6 overflow-x-auto border-b border-[#e9ebf0]">
        {navItems.map((tab) => {
          const active = boardView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeBoardView(tab.id)}
              className={`relative inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 text-[14px] transition-colors ${
                active
                  ? 'font-semibold text-[#2864eb]'
                  : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' ? (
                <span
                  className={`font-mono text-[11.5px] tabular-nums ${
                    active ? 'text-[#2864eb]' : 'text-[#929aa8]'
                  }`}
                >
                  {tab.count}
                </span>
              ) : null}
              {active ? (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#2864eb]" />
              ) : null}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
