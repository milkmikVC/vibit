import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { WorkspaceFontEntry } from '@antielement/shared';
import { useI18n } from '../i18n';
import type { SelectedElementInfo } from '../lib/styleOverrides';
import { FontPicker } from './FontPicker';
import {
  DraftInput,
  InspectorColorControl,
  PropertiesAppearanceSections,
  type ExtendedComputedElementStyles,
} from './PropertiesAppearanceSections';
import { TweaksPanel, type TweaksPanelProps } from './TweaksPanel';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Tabs, TabsList, TabsTrigger } from './ui/tabs';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
export type PropertiesDrawerTab = 'element' | 'tweaks';

export type PropertiesDrawerTweaksConfig = Omit<
  TweaksPanelProps,
  'onClose' | 'embedded' | 'className'
>;

interface PropertiesDrawerProps {
  selection: SelectedElementInfo | null;
  artifactLocked?: boolean;
  saveState: SaveState;
  saveError: string | null;
  workspaceFonts: WorkspaceFontEntry[];
  pageFonts: string[];
  systemFonts: string[];
  fontsLoading?: boolean;
  tweaks?: PropertiesDrawerTweaksConfig | null;
  preferredTab?: PropertiesDrawerTab;
  preferredTabSeq?: number;
  onApplyStyle: (patch: Record<string, string | null>) => void;
  onPreviewStyle?: (patch: Record<string, string> | null) => void;
  onExportWorkspaceFont?: (font: WorkspaceFontEntry) => Promise<void> | void;
  onRemoveWorkspaceFont?: (font: WorkspaceFontEntry) => Promise<void> | void;
  onResetElement: () => void;
  onToggleLock?: () => void;
  onRetrySave: () => void;
  onClose: () => void;
}

const WeightPopoverPicker: React.FC<{
  value: string;
  options: Array<{ label: string; value: string }>;
  ariaLabel: string;
  onSelect: (next: string) => void;
}> = ({ value, options, ariaLabel, onSelect }) => {
  const [open, setOpen] = useState(false);
  const current = options.find((opt) => opt.value === value) ?? {
    label: value || '400',
    value: value || '400',
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className="flex h-[31px] w-full min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 text-left text-[12.5px] text-[#181e29] transition-all hover:bg-[#e5e9f2] data-[state=open]:bg-white data-[state=open]:ring-[1.5px] data-[state=open]:ring-[#2864eb]"
        >
          <span className="truncate">{current.label}</span>
          <Icon icon="heroicons:chevron-down" className="h-3.5 w-3.5 shrink-0 text-[#858e9e]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-44 rounded-[11px] border-slate-900/[0.085] bg-white/98 p-1 shadow-[0_12px_30px_-8px_rgba(15,23,42,0.16),0_2px_6px_rgba(15,23,42,0.05)]"
      >
        <div className="space-y-0.5">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onSelect(opt.value);
                  setOpen(false);
                }}
                className={`flex h-[29px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] transition-colors ${
                  active
                    ? 'bg-[#eef3ff] font-semibold text-[#2864eb]'
                    : 'text-[#222937] hover:bg-[#f3f5f9]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active ? (
                  <Icon icon="heroicons:check" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
                ) : null}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export const PropertiesDrawer: React.FC<PropertiesDrawerProps> = ({
  selection,
  artifactLocked = false,
  saveState,
  saveError,
  workspaceFonts,
  pageFonts,
  systemFonts,
  fontsLoading = false,
  tweaks = null,
  preferredTab,
  preferredTabSeq = 0,
  onApplyStyle,
  onPreviewStyle,
  onExportWorkspaceFont,
  onRemoveWorkspaceFont,
  onResetElement,
  onToggleLock,
  onRetrySave,
  onClose,
}) => {
  const { t } = useI18n();
  const hasTweaks = Boolean(
    tweaks &&
      ((tweaks.tweakState &&
        (Object.keys(tweaks.tweakState.designDefaults).length > 0 ||
          Object.keys(tweaks.tweakState.effectiveValues).length > 0)) ||
        (tweaks.conflicts && tweaks.conflicts.length > 0)),
  );
  const overriddenCount = tweaks?.tweakState
    ? Object.keys(tweaks.tweakState.userOverrides).length
    : 0;

  const [activeTab, setActiveTab] = useState<PropertiesDrawerTab>(() =>
    preferredTab === 'tweaks' && hasTweaks ? 'tweaks' : 'element',
  );
  const lastSelectionKeyRef = useRef<string | null>(
    selection ? `${selection.frameId}::${selection.selector}` : null,
  );

  useEffect(() => {
    if (preferredTab === 'tweaks' && hasTweaks) {
      setActiveTab('tweaks');
    } else if (preferredTab === 'element' && selection) {
      setActiveTab('element');
    }
  }, [preferredTab, preferredTabSeq, hasTweaks, selection]);

  useEffect(() => {
    const nextKey = selection ? `${selection.frameId}::${selection.selector}` : null;
    if (nextKey && nextKey !== lastSelectionKeyRef.current) {
      setActiveTab('element');
    }
    lastSelectionKeyRef.current = nextKey;
  }, [selection]);

  const fontWeights = [
    { label: t('properties.weightLight'), value: '300' },
    { label: t('properties.weightRegular'), value: '400' },
    { label: t('properties.weightMedium'), value: '500' },
    { label: t('properties.weightSemibold'), value: '600' },
    { label: t('properties.weightBold'), value: '700' },
    { label: t('properties.weightExtraBold'), value: '800' },
  ];

  if (!selection) {
    if (hasTweaks && tweaks) {
      return <TweaksPanel {...tweaks} locked={tweaks.locked ?? artifactLocked} onClose={onClose} />;
    }
    return (
      <aside
        aria-label={t('properties.asideAria')}
        onPointerDown={(e) => e.stopPropagation()}
        className="flex h-full w-[320px] shrink-0 flex-col overflow-hidden bg-gradient-to-b from-[#f8f9fc] to-[#f7f8fb] text-[#181d27]"
      >
        <div className="flex items-center justify-between border-b border-slate-900/[0.06] px-[18px] pt-[15px] pb-3">
          <span className="text-[15px] font-semibold tracking-[-0.012em] text-[#151821]">
            {t('properties.title')}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('properties.closeAria')}
            className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#eceff5] hover:text-[#151821]"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="mb-2.5 grid h-9 w-9 place-items-center rounded-[10px] bg-[#eceff6] text-[#7a8292]">
            <Icon icon="lucide:mouse-pointer-2" className="h-4.5 w-4.5" />
          </div>
          <div className="text-[13px] font-semibold text-[#151923]">
            {t('properties.emptyTitle')}
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7c8494]">
            {t('properties.emptyDesc')}
          </p>
        </div>
      </aside>
    );
  }

  const resolvedTab: PropertiesDrawerTab =
    hasTweaks && activeTab === 'tweaks' ? 'tweaks' : 'element';
  const { styles, elementKind, tagName, text } = selection;
  const extStyles = styles as ExtendedComputedElementStyles;
  const showTextFirst = elementKind === 'text' || elementKind === 'text-box';
  const isBold = Number(styles.fontWeight) >= 600 || styles.fontWeight === 'bold';
  const isItalic = styles.fontStyle === 'italic';
  const isUnderline = styles.textDecoration.includes('underline');

  const summaryTitle =
    text && showTextFirst
      ? text
      : selection.dcId
        ? selection.dcId
        : tagName;
  const summarySubtitle = `${tagName}${selection.dcId ? `#${selection.dcId}` : ''} · ${selection.frameId}`;

  const isElementLocked = Boolean(selection.isLocked || artifactLocked);
  const lockLabel = isElementLocked ? t('properties.unlockElement') : t('properties.lockElement');

  const headerActions = (showElementActions: boolean) => (
    <div className="flex items-center gap-0.5">
      {showElementActions && !isElementLocked && selection.hasOverrides ? (
        <button
          type="button"
          onClick={onResetElement}
          title={t('properties.resetTitle')}
          aria-label={t('properties.resetTitle')}
          className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#eceff5] hover:text-[#151821]"
        >
          <Icon icon="heroicons:arrow-path" className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {showElementActions && onToggleLock && !artifactLocked ? (
        <button
          type="button"
          onClick={onToggleLock}
          title={lockLabel}
          aria-label={lockLabel}
          className={`inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] transition-colors ${
            isElementLocked
              ? 'bg-[#e8f0ff] text-[#2864eb]'
              : 'text-[#788192] hover:bg-[#eceff5] hover:text-[#151821]'
          }`}
        >
          <Icon icon={isElementLocked ? 'lucide:lock' : 'lucide:lock-open'} className="h-3.5 w-3.5" />
        </button>
      ) : null}
      <button
        type="button"
        onClick={onClose}
        aria-label={t('properties.closeAria')}
        className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#eceff5] hover:text-[#151821]"
      >
        <Icon icon="heroicons:x-mark" className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <aside
      aria-label={resolvedTab === 'tweaks' ? t('tweaks.asideAria') : t('properties.asideAria')}
      onPointerDown={(e) => e.stopPropagation()}
      className="flex h-full w-[320px] shrink-0 flex-col overflow-hidden bg-gradient-to-b from-[#f8f9fc] to-[#f7f8fb] text-[#181d27]"
    >
      {hasTweaks ? (
        <Tabs
          value={resolvedTab}
          onValueChange={(v) => setActiveTab(v === 'tweaks' ? 'tweaks' : 'element')}
          className="shrink-0"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-900/[0.06] px-[18px] pt-[14px] pb-3">
            <TabsList className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] border-0 bg-[#eceff5] p-[2.5px]">
              <TabsTrigger
                value="element"
                className="h-[25px] flex-initial rounded-[6.5px] border-0 px-3 py-0 text-[12px] font-medium text-[#6c7586] hover:text-[#151923] data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#151923] data-[state=active]:shadow-[0_1px_3px_rgba(20,28,45,0.085)]"
              >
                <span>{t('tweaks.tabElement')}</span>
              </TabsTrigger>
              <TabsTrigger
                value="tweaks"
                className="h-[25px] flex-initial rounded-[6.5px] border-0 px-3 py-0 text-[12px] font-medium text-[#6c7586] hover:text-[#151923] data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#151923] data-[state=active]:shadow-[0_1px_3px_rgba(20,28,45,0.085)]"
              >
                <span>{t('tweaks.tabTweaks')}</span>
                {overriddenCount > 0 ? (
                  <span className="rounded-full bg-[#e8eefc] px-1.5 py-0.2 text-[10.5px] font-semibold tabular-nums text-[#2864eb]">
                    {overriddenCount}
                  </span>
                ) : null}
              </TabsTrigger>
            </TabsList>
            {headerActions(resolvedTab === 'element')}
          </div>
        </Tabs>
      ) : (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-900/[0.06] px-[18px] pt-[15px] pb-3">
          <span className="text-[15px] font-semibold tracking-[-0.012em] text-[#151821]">
            {t('properties.title')}
          </span>
          {headerActions(true)}
        </div>
      )}

      {resolvedTab === 'tweaks' && tweaks ? (
        <TweaksPanel {...tweaks} locked={tweaks.locked ?? artifactLocked} embedded />
      ) : (
        <>
          {/* Selected Element Summary Row: Tt soft blue icon badge + bold title + frame subtitle + lock icon */}
          <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-900/[0.06] px-[18px] py-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#e9f0ff] text-[12px] font-bold tracking-tight text-[#2864eb]">
                {showTextFirst ? 'Tt' : <Icon icon="lucide:square" className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-[#151923]">
                  {summaryTitle}
                </div>
                <div className="mt-0.5 truncate text-[11.5px] text-[#858ea0]">
                  {summarySubtitle}
                </div>
              </div>
            </div>
            {onToggleLock && !artifactLocked ? (
              <button
                type="button"
                onClick={onToggleLock}
                title={
                  isElementLocked ? t('properties.unlockElement') : t('properties.lockElement')
                }
                aria-label={
                  isElementLocked ? t('properties.unlockElement') : t('properties.lockElement')
                }
                className={`inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] transition-colors ${
                  isElementLocked
                    ? 'bg-[#e8f0ff] text-[#2864eb]'
                    : 'text-[#858ea0] hover:bg-[#eceff5] hover:text-[#151821]'
                }`}
              >
                <Icon
                  icon={isElementLocked ? 'lucide:lock' : 'lucide:lock-open'}
                  className="h-3.5 w-3.5"
                />
              </button>
            ) : isElementLocked ? (
              <Icon icon="lucide:lock" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
            ) : null}
          </div>

          {isElementLocked ? (
            <div className="mx-[18px] mt-3 flex shrink-0 items-center justify-between gap-2 rounded-[9px] bg-[#eef1f7] px-3 py-2 text-[12px] text-[#5d6677]">
              <span className="flex items-center gap-1.5 font-medium">
                <Icon icon="lucide:lock" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
                <span>
                  {artifactLocked
                    ? t('properties.artifactLockedBanner')
                    : t('properties.elementLockedBanner')}
                </span>
              </span>
              {onToggleLock && !artifactLocked ? (
                <button
                  type="button"
                  onClick={onToggleLock}
                  className="cursor-pointer font-semibold text-[#2864eb] hover:underline"
                >
                  {t('common.unlock')}
                </button>
              ) : null}
            </div>
          ) : null}

          <div
            className={`ae-scroll-y min-h-0 flex-1 px-[18px] ${
              isElementLocked ? 'pointer-events-none opacity-45 select-none' : ''
            }`}
          >
            {showTextFirst ? (
              <section className="border-b border-slate-900/[0.06] py-[14px]">
                <div className="mb-2.5 text-[12.5px] font-semibold tracking-[-0.005em] text-[#151923]">
                  {t('properties.sectionText')}
                </div>

                <div className="flex flex-col gap-2 pl-2.5">
                  <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2">
                    <span className="truncate text-[12px] text-[#7a8292]">
                      {t('properties.font')}
                    </span>
                    <FontPicker
                      value={styles.fontFamily}
                      workspaceFonts={workspaceFonts}
                      pageFonts={pageFonts}
                      systemFonts={systemFonts}
                      loading={fontsLoading}
                      onSelectFont={(cssFontFamily) => onApplyStyle({ fontFamily: cssFontFamily })}
                      onPreviewFont={(cssFontFamily) =>
                        onPreviewStyle?.(cssFontFamily ? { fontFamily: cssFontFamily } : null)
                      }
                      onExportWorkspaceFont={onExportWorkspaceFont}
                      onRemoveWorkspaceFont={onRemoveWorkspaceFont}
                    />
                  </div>

                  <div className="grid grid-cols-[44px_minmax(0,1.22fr)_minmax(0,0.78fr)] items-center gap-2">
                    <span className="truncate text-[12px] text-[#7a8292]">
                      {t('properties.style')}
                    </span>
                    <WeightPopoverPicker
                      value={styles.fontWeight}
                      options={fontWeights}
                      ariaLabel={t('properties.weight')}
                      onSelect={(nextW) => onApplyStyle({ fontWeight: nextW })}
                    />
                    <DraftInput
                      value={String(Math.round(parseFloat(styles.fontSize) || 14))}
                      suffix="px"
                      ariaLabel={t('properties.size')}
                      onCommit={(v) => {
                        const n = parseFloat(v);
                        if (Number.isFinite(n) && n > 0) onApplyStyle({ fontSize: `${n}px` });
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                    <span className="truncate text-[12px] text-[#7a8292]">
                      {t('properties.spacing')}
                    </span>
                    <DraftInput
                      prefix={t('properties.lineHeightTag')}
                      value={styles.lineHeight}
                      onCommit={(v) => {
                        if (v) onApplyStyle({ lineHeight: v });
                      }}
                    />
                    <DraftInput
                      prefix={t('properties.letterSpacingTag')}
                      value={styles.letterSpacing.replace(/em$/, '')}
                      onCommit={(v) => {
                        if (v) onApplyStyle({ letterSpacing: /[a-z]/i.test(v) ? v : `${v}em` });
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2">
                    <span className="truncate text-[12px] text-[#7a8292]">
                      {t('properties.align')}
                    </span>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <div className="flex h-[31px] flex-1 items-center gap-0.5 rounded-[8.5px] bg-[#eceff6] p-[3px]">
                        {(['left', 'center', 'right', 'justify'] as const).map((al) => {
                          const active = styles.textAlign === al;
                          return (
                            <button
                              key={al}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onApplyStyle({ textAlign: al })}
                              className={`inline-flex h-[25px] flex-1 cursor-pointer items-center justify-center rounded-[6.5px] transition-all ${
                                active
                                  ? 'bg-white text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                                  : 'text-[#6c7586] hover:text-[#151923]'
                              }`}
                              aria-label={t('properties.alignAria', { align: t(`align.${al}`) })}
                            >
                              <Icon icon={`lucide:align-${al}`} className="h-3.5 w-3.5" />
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex h-[31px] shrink-0 items-center gap-0.5 rounded-[8.5px] bg-[#eceff6] p-[3px]">
                        <button
                          type="button"
                          aria-pressed={isBold}
                          onClick={() => onApplyStyle({ fontWeight: isBold ? '400' : '700' })}
                          className={`inline-flex h-[25px] w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[12px] font-bold transition-all ${
                            isBold
                              ? 'bg-white text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                              : 'text-[#6c7586] hover:text-[#151923]'
                          }`}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          aria-pressed={isItalic}
                          onClick={() =>
                            onApplyStyle({ fontStyle: isItalic ? 'normal' : 'italic' })
                          }
                          className={`inline-flex h-[25px] w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] font-serif text-[12.5px] italic transition-all ${
                            isItalic
                              ? 'bg-white text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                              : 'text-[#6c7586] hover:text-[#151923]'
                          }`}
                        >
                          I
                        </button>
                        <button
                          type="button"
                          aria-pressed={isUnderline}
                          onClick={() =>
                            onApplyStyle({ textDecoration: isUnderline ? 'none' : 'underline' })
                          }
                          className={`inline-flex h-[25px] w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[12px] underline transition-all ${
                            isUnderline
                              ? 'bg-white text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                              : 'text-[#6c7586] hover:text-[#151923]'
                          }`}
                        >
                          U
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2">
                    <span className="truncate text-[12px] text-[#7a8292]">
                      {t('properties.color')}
                    </span>
                    <InspectorColorControl
                      value={styles.color}
                      tokenVar={extStyles.colorVar}
                      colorTokens={extStyles.colorTokens}
                      hasRawHexOverride={extStyles.hasRawColorOverride?.color}
                      ariaLabel={t('properties.color')}
                      onCommit={(nextColor) => onApplyStyle({ color: nextColor })}
                    />
                  </div>
                </div>
              </section>
            ) : null}

            <PropertiesAppearanceSections styles={styles} onApplyStyle={onApplyStyle} />
          </div>

          <div className="flex shrink-0 items-center justify-between border-t border-slate-900/[0.06] px-[18px] py-2.5 text-[11.5px]">
            {saveState === 'saving' ? (
              <span className="flex items-center gap-1.5 text-[#687285]">
                <Icon
                  icon="heroicons:arrow-path"
                  className="h-3.5 w-3.5 animate-spin text-[#2864eb]"
                />
                <span>{t('properties.savingChanges')}</span>
              </span>
            ) : saveState === 'error' ? (
              <div className="flex w-full items-center justify-between gap-2 text-red-600">
                <span className="truncate">{saveError || t('properties.failedToSave')}</span>
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="cursor-pointer rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600 hover:bg-red-100"
                >
                  {t('common.retry')}
                </button>
              </div>
            ) : saveState === 'saved' ? (
              <span className="flex items-center gap-1.5 font-medium text-[#15803d]">
                <Icon icon="heroicons:check-circle" className="h-3.5 w-3.5" />
                <span>{t('properties.savedToArtifact')}</span>
              </span>
            ) : (
              <span className="text-[#8a93a4]">{t('properties.autoSaveHint')}</span>
            )}
          </div>
        </>
      )}
    </aside>
  );
};
