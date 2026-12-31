import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useWorkbenchText } from '../workbenchMessages';
import {
  buildDynamicFontFaceCss,
  resolveCandidateFontUrls,
  type FontLicenseAuditInfo,
  type NormalizedFontPayload,
  type NormalizedFontStyle,
} from './fontHelpers';

export type FontBoardView = 'specimen' | 'glyphs' | 'info';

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
    const isSerif = /serif/i.test(payload.family) && !/sans/i.test(payload.family);
    const fallbackStack = isSerif ? 'Georgia, "Times New Roman", serif' : 'var(--font-sans)';
    return `"${fontFaceBundle.previewFamily}", "${escapedFamily}", ${fallbackStack}`;
  }, [fontFaceBundle.previewFamily, payload.family]);
}

interface FontProvenanceToolbarProps {
  family: string;
  styles: NormalizedFontStyle[];
  activeStyleId: string | null;
  boardView: FontBoardView;
  copiedPrompt: boolean;
  isEmpty: boolean;
  locked: boolean;
  busy: boolean;
  onChangeBoardView: (view: FontBoardView) => void;
  onSelectStyle: (styleId: string) => void;
  onCopyPrompt: () => void;
  onImportFont: () => void;
  onSaveSpecimen: () => void;
  onExportPack: () => void;
}

export const FontProvenanceToolbar: React.FC<FontProvenanceToolbarProps> = ({
  family,
  styles,
  activeStyleId,
  boardView,
  copiedPrompt,
  isEmpty,
  locked,
  busy,
  onChangeBoardView,
  onSelectStyle,
  onCopyPrompt,
  onImportFont,
  onSaveSpecimen,
  onExportPack,
}) => {
  const { wt } = useWorkbenchText();

  const navItems: ReadonlyArray<{ id: FontBoardView; label: string }> = [
    { id: 'specimen', label: wt('wb.font.navSpecimen') },
    { id: 'glyphs', label: wt('wb.font.navGlyphs') },
    { id: 'info', label: wt('wb.font.navInfo') },
  ];

  return (
    <header className="shrink-0 pt-7">
      <div className="flex items-center justify-between gap-4">
        <h1 className="min-w-0 flex-1">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="group -ml-2 inline-flex max-w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2 py-1 text-left transition-colors hover:bg-[#111827]/4"
              >
                <span className="whitespace-nowrap text-[28px] leading-[1.22] font-semibold tracking-[-0.035em] text-[#15171d] sm:text-[32px]">
                  {family}
                </span>
                <Icon
                  icon="heroicons:chevron-down"
                  className="h-[18px] w-[18px] shrink-0 text-[#9096a1] transition-all group-hover:translate-y-[1px] group-hover:text-[#2864eb]"
                />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-60 space-y-1 rounded-[15px] p-1.5 text-[13px]">
              {styles.length > 0 ? (
                <div className="pb-1">
                  <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium text-[#707784]">
                    {wt('wb.font.styleLabel')}
                  </div>
                  {styles.map((st) => {
                    const selected = st.id === activeStyleId;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSelectStyle(st.id)}
                        className={`flex h-8.5 w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
                          selected
                            ? 'bg-[#eef3ff] font-semibold text-[#2864eb]'
                            : 'text-[#1c2434] hover:bg-[#f3f5f9]'
                        }`}
                      >
                        <span>{st.styleName}</span>
                        <span className="font-mono text-[11.5px] text-[#7c8596]">{st.weight}</span>
                      </button>
                    );
                  })}
                  <div className="my-1 h-px bg-[#e9ebf0]" />
                </div>
              ) : null}

              <button
                type="button"
                disabled={locked || busy}
                onClick={onImportFont}
                className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] text-[#1c2434] transition-colors hover:bg-[#f3f5f9] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4 text-[#5c6577]" />
                <span>{wt('wb.font.importFont')}</span>
              </button>

              <button
                type="button"
                onClick={onCopyPrompt}
                className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] text-[#1c2434] transition-colors hover:bg-[#f3f5f9]"
              >
                <Icon
                  icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
                  className="h-4 w-4 text-[#2864eb]"
                />
                <span>{copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}</span>
              </button>

              {!isEmpty ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onExportPack}
                  className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] text-[#1c2434] transition-colors hover:bg-[#f3f5f9] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4 text-[#5c6577]" />
                  <span>{wt('wb.font.exportPack')}</span>
                </button>
              ) : null}
            </PopoverContent>
          </Popover>
        </h1>

        <div className="shrink-0">
          {isEmpty ? (
            <button
              type="button"
              disabled={locked || busy}
              onClick={onImportFont}
              className="inline-flex h-[37px] cursor-pointer items-center justify-center rounded-[16px] bg-[#15171c] px-4 text-[13.5px] font-medium whitespace-nowrap text-white transition-all hover:bg-[#2c303a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {wt('wb.font.importFont')}
            </button>
          ) : (
            <button
              type="button"
              disabled={locked || busy}
              onClick={onSaveSpecimen}
              className="inline-flex h-[37px] cursor-pointer items-center justify-center rounded-[16px] bg-[#15171c] px-4 text-[13.5px] font-medium whitespace-nowrap text-white transition-all hover:bg-[#2c303a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {wt('wb.font.saveSpecimen')}
            </button>
          )}
        </div>
      </div>

      <nav className="mt-4 flex h-[48px] items-center gap-8 overflow-x-auto border-b border-[#e9ebf0]">
        {navItems.map((tab) => {
          const active = boardView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChangeBoardView(tab.id)}
              className={`relative inline-flex h-full shrink-0 cursor-pointer items-center text-[14.5px] whitespace-nowrap transition-colors ${
                active
                  ? 'font-semibold text-[#2864eb]'
                  : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
              }`}
            >
              <span>{tab.label}</span>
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

interface FontInfoStageProps {
  family: string;
  styles: NormalizedFontStyle[];
  licenseAudit: FontLicenseAuditInfo;
  copiedPrompt: boolean;
  locked: boolean;
  busy: boolean;
  onImportFont: () => void;
  onCopyPrompt: () => void;
  onExportPack: () => void;
}

export const FontInfoStage: React.FC<FontInfoStageProps> = ({
  family,
  styles,
  licenseAudit,
  copiedPrompt,
  locked,
  busy,
  onImportFont,
  onCopyPrompt,
  onExportPack,
}) => {
  const { wt } = useWorkbenchText();

  const licenseMeta =
    licenseAudit.status === 'commercial-risk'
      ? {
          label: wt('wb.font.licenseRisk'),
          badgeClass: 'bg-[#fcebee] text-[#ad405f]',
          icon: 'heroicons:exclamation-triangle',
        }
      : licenseAudit.status === 'unknown'
        ? {
            label: wt('wb.font.licenseUnknown'),
            badgeClass: 'bg-[#eff2f7] text-[#687285]',
            icon: 'heroicons:information-circle',
          }
        : {
            label: wt('wb.font.licenseOpen'),
            badgeClass: 'bg-[#e6f6ee] text-[#197045]',
            icon: 'heroicons:check-circle',
          };

  const totalGlyphs = styles.reduce(
    (sum, st) => Math.max(sum, st.totalGlyphCount ?? st.coveredChars.length),
    0,
  );

  return (
    <section className="space-y-6">
      <div className="rounded-[18px] bg-[#f7f8fb] p-6 shadow-[inset_0_0_0_1px_#e9ebf0]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[#151923]">
              {wt('wb.font.provenanceTitle')}
            </h2>
            <p className="mt-1 text-[13px] text-[#707784]">
              {licenseAudit.detectedLicense ?? 'SIL Open Font License 1.1'}
            </p>
          </div>
          <span
            className={`inline-flex h-[28px] items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold ${licenseMeta.badgeClass}`}
          >
            <Icon icon={licenseMeta.icon} className="h-4 w-4" />
            <span>{licenseMeta.label}</span>
          </span>
        </div>

        {licenseAudit.copyright ? (
          <p className="mt-3 text-[12.5px] text-[#5c6577]">{licenseAudit.copyright}</p>
        ) : null}
      </div>

      <div className="divide-y divide-[#e9ebf0] border-y border-[#e9ebf0]">
        <div className="flex min-h-[56px] items-center justify-between gap-4 py-3 text-[14px]">
          <span className="text-[#707784]">{wt('wb.font.styleLabel')}</span>
          <b className="font-medium text-[#15171d]">
            {styles.length > 0
              ? styles.map((s) => `${s.styleName} (${s.weight})`).join(' · ')
              : `${family} · Regular`}
          </b>
        </div>

        <div className="flex min-h-[56px] items-center justify-between gap-4 py-3 text-[14px]">
          <span className="text-[#707784]">{wt('wb.font.skeletonLineage')}</span>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {(licenseAudit.skeletonLineage.length > 0
              ? licenseAudit.skeletonLineage
              : [family]
            ).map((lin) => (
              <span
                key={lin}
                className="rounded-[8px] bg-[#eef3ff] px-2.5 py-1 font-mono text-[12px] font-medium text-[#2864eb]"
              >
                {lin}
              </span>
            ))}
          </div>
        </div>

        <div className="flex min-h-[56px] items-center justify-between gap-4 py-3 text-[14px]">
          <span className="text-[#707784]">{wt('wb.font.glyphMatrixTitle')}</span>
          <b className="font-mono font-medium text-[#15171d] tabular-nums">{totalGlyphs}</b>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          disabled={locked || busy}
          onClick={onImportFont}
          className="inline-flex h-[37px] cursor-pointer items-center gap-2 rounded-[14px] bg-[#f3f5f9] px-4 text-[13px] font-medium text-[#1c2434] transition-colors hover:bg-[#e9edf5] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4 text-[#5c6577]" />
          <span>{wt('wb.font.importFont')} (.woff2 / .ttf)</span>
        </button>

        <button
          type="button"
          onClick={onCopyPrompt}
          className="inline-flex h-[37px] cursor-pointer items-center gap-2 rounded-[14px] bg-[#eef3ff] px-4 text-[13px] font-medium text-[#2864eb] transition-colors hover:bg-[#e2ecff]"
        >
          <Icon
            icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
            className="h-4 w-4"
          />
          <span>{copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}</span>
        </button>

        <button
          type="button"
          disabled={busy || styles.length === 0}
          onClick={onExportPack}
          className="inline-flex h-[37px] cursor-pointer items-center gap-2 rounded-[14px] bg-[#15171c] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2c303a] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4" />
          <span>{wt('wb.font.exportPack')}</span>
        </button>
      </div>
    </section>
  );
};
