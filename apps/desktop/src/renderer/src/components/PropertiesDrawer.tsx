import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { WorkspaceFontEntry } from '@antielement/shared';
import { useI18n } from '../i18n';
import type { SelectedElementInfo } from '../lib/styleOverrides';
import { FontPicker } from './FontPicker';
import {
  DraftInput,
  PropertiesAppearanceSections,
  PropertiesLayoutSection,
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

const DRAWER_CARD_CLASSES =
  'ae-drawer-in flex h-full w-full flex-col overflow-hidden rounded-[18px] border border-slate-900/[0.075] bg-white text-[#181d27] shadow-[0_14px_36px_-12px_rgba(15,26,48,0.13),0_2px_6px_rgba(15,23,42,0.04)] [.ae-layered-inspector>&]:rounded-none [.ae-layered-inspector>&]:border-0 [.ae-layered-inspector>&]:bg-transparent [.ae-layered-inspector>&]:shadow-none';

function stripWeightCode(label: string): string {
  return label.replace(/\s*\(\d+\)\s*$/, '').trim();
}

const WeightPopoverPicker: React.FC<{
  value: string;
  options: Array<{ label: string; shortLabel: string; value: string }>;
  ariaLabel: string;
  onSelect: (next: string) => void;
}> = ({ value, options, ariaLabel, onSelect }) => {
  const [open, setOpen] = useState(false);
  const numVal = Number(value);
  const current =
    options.find((opt) => opt.value === value) ??
    (Number.isFinite(numVal)
      ? options.reduce((best, opt) =>
          Math.abs(Number(opt.value) - numVal) < Math.abs(Number(best.value) - numVal)
            ? opt
            : best,
        )
      : {
          label: value || '400',
          shortLabel: value || '400',
          value: value || '400',
        });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className="flex h-[31px] w-full min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-[8.5px] bg-[#f3f5f9] px-2.5 text-left text-[12.5px] text-[#181e29] transition-all hover:bg-[#eceff5] data-[state=open]:bg-white data-[state=open]:ring-[1.5px] data-[state=open]:ring-[#2864eb]"
        >
          <span className="truncate">{current.shortLabel}</span>
          <Icon icon="vibit-solid:chevron-down" className="h-3.5 w-3.5 shrink-0 text-[#858e9e]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-44 rounded-[11px] border-slate-900/[0.085] bg-white/98 p-1 shadow-[0_12px_30px_-8px_rgba(15,23,42,0.16),0_2px_6px_rgba(15,23,42,0.05)]"
      >
        <div className="space-y-0.5">
          {options.map((opt) => {
            const active = opt.value === current.value;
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
                <span className="truncate">{opt.shortLabel}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-[#2864eb]' : 'text-[#8d95a5]'
                  }`}
                >
                  {opt.value}
                </span>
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
    hasTweaks && (preferredTab === 'tweaks' || (!selection && preferredTab !== 'element'))
      ? 'tweaks'
      : 'element',
  );
  const lastSelectionKeyRef = useRef<string | null>(
    selection ? `${selection.frameId}::${selection.selector}` : null,
  );

  useEffect(() => {
    if (preferredTab === 'tweaks' && hasTweaks) {
      setActiveTab('tweaks');
    } else if (preferredTab === 'element') {
      setActiveTab('element');
    }
  }, [preferredTab, preferredTabSeq, hasTweaks]);

  useEffect(() => {
    const nextKey = selection ? `${selection.frameId}::${selection.selector}` : null;
    if (nextKey && nextKey !== lastSelectionKeyRef.current) {
      setActiveTab('element');
    } else if (!nextKey && hasTweaks && preferredTab !== 'element') {
      setActiveTab('tweaks');
    }
    lastSelectionKeyRef.current = nextKey;
  }, [selection, hasTweaks, preferredTab]);

  const fontWeights = [
    { label: t('properties.weightLight'), shortLabel: stripWeightCode(t('properties.weightLight')), value: '300' },
    { label: t('properties.weightRegular'), shortLabel: stripWeightCode(t('properties.weightRegular')), value: '400' },
    { label: t('properties.weightMedium'), shortLabel: stripWeightCode(t('properties.weightMedium')), value: '500' },
    { label: t('properties.weightSemibold'), shortLabel: stripWeightCode(t('properties.weightSemibold')), value: '600' },
    { label: t('properties.weightBold'), shortLabel: stripWeightCode(t('properties.weightBold')), value: '700' },
    { label: t('properties.weightExtraBold'), shortLabel: stripWeightCode(t('properties.weightExtraBold')), value: '800' },
  ];

  const resolvedTab: PropertiesDrawerTab =
    hasTweaks && activeTab === 'tweaks' ? 'tweaks' : 'element';

  const isElementLocked = Boolean(selection?.isLocked || artifactLocked);
  const lockLabel = isElementLocked ? t('properties.unlockElement') : t('properties.lockElement');

  const renderRightTools = () => {
    if (resolvedTab === 'tweaks') {
      return (
        <div className="flex items-center gap-0.5">
          {tweaks?.onReplay ? (
            <button
              type="button"
              onClick={tweaks.onReplay}
              title={t('tweaks.replayTooltip')}
              aria-label={t('canvas.replayAria')}
              className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821]"
            >
              <Icon icon="vibit-solid:refresh" className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('properties.closeAria')}
            className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821]"
          >
            <Icon icon="vibit-solid:close" className="h-4 w-4" />
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-0.5">
        {selection ? (
          <button
            type="button"
            disabled={isElementLocked || !selection.hasOverrides}
            onClick={onResetElement}
            title={t('properties.resetTitle')}
            aria-label={t('properties.resetTitle')}
            className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821] disabled:cursor-default disabled:opacity-40"
          >
            <Icon icon="vibit-solid:refresh" className="h-3.5 w-3.5" />
          </button>
        ) : null}
        {selection && (onToggleLock || isElementLocked) ? (
          <button
            type="button"
            disabled={!onToggleLock || artifactLocked}
            onClick={onToggleLock}
            title={lockLabel}
            aria-label={lockLabel}
            className={`inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] transition-colors disabled:cursor-default ${
              isElementLocked
                ? 'bg-[#eef3ff] text-[#2864eb]'
                : 'text-[#788192] hover:bg-[#f2f4f8] hover:text-[#151821]'
            }`}
          >
            <Icon
              icon={isElementLocked ? 'vibit-solid:lock' : 'vibit-solid:unlock'}
              className="h-3.5 w-3.5"
            />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('properties.closeAria')}
          className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821]"
        >
          <Icon icon="vibit-solid:close" className="h-4 w-4" />
        </button>
      </div>
    );
  };

  return (
    <aside
      aria-label={resolvedTab === 'tweaks' ? t('tweaks.asideAria') : t('properties.asideAria')}
      onPointerDown={(e) => e.stopPropagation()}
      className={DRAWER_CARD_CLASSES}
    >
      {/* Top Mode Bar: [元素 | 微调 N] compact #eff1f6 segmented pill on left + quiet icon tools on right */}
      {hasTweaks ? (
        <Tabs
          value={resolvedTab}
          onValueChange={(v) => setActiveTab(v === 'tweaks' ? 'tweaks' : 'element')}
          className="shrink-0"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#eef0f5] px-[18px] pt-[14px] pb-[11px]">
            <TabsList className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] border-0 bg-[#eff1f6] p-[2.5px]">
              <TabsTrigger
                value="element"
                className="h-[25px] flex-initial rounded-[6.5px] border-0 px-2.5 py-0 text-[12px] font-medium text-[#6c7586] hover:text-[#151923] data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#151923] data-[state=active]:shadow-[0_1px_3px_rgba(20,28,45,0.085)]"
              >
                <span>{t('tweaks.tabElement')}</span>
              </TabsTrigger>
              <TabsTrigger
                value="tweaks"
                className="h-[25px] flex-initial gap-1 rounded-[6.5px] border-0 px-2.5 py-0 text-[12px] font-medium text-[#6c7586] hover:text-[#151923] data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#151923] data-[state=active]:shadow-[0_1px_3px_rgba(20,28,45,0.085)]"
              >
                <span>{t('tweaks.tabTweaks')}</span>
                {overriddenCount > 0 ? (
                  <span className="rounded-full bg-[#eef3ff] px-1.5 py-0.2 text-[10.5px] font-semibold tabular-nums text-[#2864eb]">
                    {overriddenCount}
                  </span>
                ) : null}
              </TabsTrigger>
            </TabsList>
            {renderRightTools()}
          </div>
        </Tabs>
      ) : (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#eef0f5] px-[18px] pt-[15px] pb-[11px]">
          <span className="text-[15px] font-semibold tracking-[-0.012em] text-[#151821]">
            {t('properties.title')}
          </span>
          {renderRightTools()}
        </div>
      )}

      {resolvedTab === 'tweaks' && tweaks ? (
        <TweaksPanel {...tweaks} locked={tweaks.locked ?? artifactLocked} embedded />
      ) : !selection ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="mb-2.5 grid h-9 w-9 place-items-center rounded-[10px] bg-[#f3f5f9] text-[#7a8292]">
            <Icon icon="vibit-solid:cursor" className="h-4.5 w-4.5" />
          </div>
          <div className="text-[13px] font-semibold text-[#151923]">
            {t('properties.emptyTitle')}
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7c8494]">
            {t('properties.emptyDesc')}
          </p>
        </div>
      ) : (
        <>
          {(() => {
            const { styles, elementKind, tagName, text } = selection;
            const showTextFirst = elementKind === 'text' || elementKind === 'text-box';
            const isBold = Number(styles.fontWeight) >= 600 || styles.fontWeight === 'bold';
            const isItalic = styles.fontStyle === 'italic';
            const isUnderline = styles.textDecoration.includes('underline');
            const summaryTitle =
              text && showTextFirst ? text : selection.dcId ? selection.dcId : tagName;
            const idPart = selection.dcId
              ? `#${selection.dcId}`
              : selection.selector && selection.selector.startsWith('#')
                ? selection.selector
                : '';
            const summarySubtitle = `${tagName}${idPart} · ${selection.frameId}`;

            return (
              <>
                {/* Clean Element Title Block (no cartoon Tt square!) */}
                <div className="shrink-0 border-b border-[#eef0f5] px-[18px] py-[12px]">
                  <div className="truncate text-[15px] font-semibold tracking-[-0.012em] text-[#151821]">
                    {summaryTitle}
                  </div>
                  <div className="mt-0.5 truncate text-[12px] text-[#868e9e]">
                    {summarySubtitle}
                  </div>
                </div>

                {isElementLocked ? (
                  <div className="mx-[18px] mt-3 flex shrink-0 items-center justify-between gap-2 rounded-[9px] bg-[#f5f7fb] px-3 py-2 text-[12px] text-[#5d6677]">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Icon icon="vibit-solid:lock" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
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
                  {/* 1. 布局 (Layout) */}
                  <PropertiesLayoutSection styles={styles} onApplyStyle={onApplyStyle} />

                  {/* 2. 排版 (Typography) */}
                  {showTextFirst ? (
                    <section className="border-b border-[#eef0f5] py-[15px]">
                      <div className="mb-[11px] text-[12.5px] font-semibold tracking-[-0.005em] text-[#151923]">
                        {t('properties.sectionText')}
                      </div>

                      <div className="flex flex-col gap-2 pl-2.5">
                        {text ? (
                          <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
                            <span className="truncate text-[12px] text-[#7c8494]">
                              {t('properties.content')}
                            </span>
                            <div
                              title={text}
                              className="flex h-[31px] min-w-0 items-center rounded-[8.5px] bg-[#f3f5f9] px-2.5 text-[12.5px] text-[#181e29]"
                            >
                              <span className="truncate">{text}</span>
                            </div>
                          </div>
                        ) : null}

                        <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
                          <span className="truncate text-[12px] text-[#7c8494]">
                            {t('properties.font')}
                          </span>
                          <FontPicker
                            value={styles.fontFamily}
                            workspaceFonts={workspaceFonts}
                            pageFonts={pageFonts}
                            systemFonts={systemFonts}
                            loading={fontsLoading}
                            onSelectFont={(cssFontFamily) =>
                              onApplyStyle({ fontFamily: cssFontFamily })
                            }
                            onPreviewFont={(cssFontFamily) =>
                              onPreviewStyle?.(cssFontFamily ? { fontFamily: cssFontFamily } : null)
                            }
                            onExportWorkspaceFont={onExportWorkspaceFont}
                            onRemoveWorkspaceFont={onRemoveWorkspaceFont}
                          />
                        </div>

                        <div className="grid grid-cols-[42px_minmax(0,1.22fr)_minmax(0,0.78fr)] items-center gap-2">
                          <span className="truncate text-[12px] text-[#7c8494]">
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

                        <div className="grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                          <span className="truncate text-[12px] text-[#7c8494]">
                            {t('properties.spacing')}
                          </span>
                          <DraftInput
                            prefix={t('properties.lineHeightTag')}
                            value={styles.lineHeight}
                            onCommit={(v) => { if (v) onApplyStyle({ lineHeight: v }); }}
                          />
                          <DraftInput
                            prefix={t('properties.letterSpacingTag')}
                            value={styles.letterSpacing.replace(/(?:em|px)$/, '')}
                            onCommit={(v) => { if (v) onApplyStyle({ letterSpacing: /[a-z]/i.test(v) ? v : `${v}px` }); }}
                          />
                        </div>

                        <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
                          <span className="truncate text-[12px] text-[#7c8494]">
                            {t('properties.align')}
                          </span>
                          <div className="flex min-w-0 items-center gap-2">
                            <div className="flex h-[31px] flex-1 items-center gap-0.5 rounded-[8.5px] bg-[#f1f3f8] p-[3px]">
                              {(['left', 'center', 'right'] as const).map((al) => {
                                const active = styles.textAlign === al;
                                return (
                                  <button
                                    key={al}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => onApplyStyle({ textAlign: al })}
                                    className={`inline-flex h-[25px] flex-1 cursor-pointer items-center justify-center rounded-[6.5px] transition-all ${
                                      active
                                        ? 'bg-white text-[#181e29] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                                        : 'text-[#6c7586] hover:text-[#181e29]'
                                    }`}
                                    aria-label={t('properties.alignAria', {
                                      align: t(`align.${al}`),
                                    })}
                                  >
                                    <Icon icon={`lucide:align-${al}`} className="h-3.5 w-3.5" />
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex h-[31px] shrink-0 items-center gap-0.5 rounded-[8.5px] bg-[#f1f3f8] p-[3px]">
                              <button
                                type="button"
                                aria-pressed={isBold}
                                onClick={() => onApplyStyle({ fontWeight: isBold ? '400' : '700' })}
                                className={`inline-flex h-[25px] w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[12px] font-bold transition-all ${
                                  isBold
                                    ? 'bg-white text-[#181e29] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                                    : 'text-[#6c7586] hover:text-[#181e29]'
                                }`}
                              >
                                B
                              </button>
                              <button
                                type="button"
                                aria-pressed={isItalic}
                                onClick={() => onApplyStyle({ fontStyle: isItalic ? 'normal' : 'italic' })}
                                className={`inline-flex h-[25px] w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] font-serif text-[13px] italic transition-all ${
                                  isItalic
                                    ? 'bg-white text-[#181e29] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                                    : 'text-[#6c7586] hover:text-[#181e29]'
                                }`}
                              >
                                I
                              </button>
                              <button
                                type="button"
                                aria-pressed={isUnderline}
                                onClick={() => onApplyStyle({ textDecoration: isUnderline ? 'none' : 'underline' })}
                                className={`inline-flex h-[25px] w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[12px] underline transition-all ${
                                  isUnderline
                                    ? 'bg-white text-[#181e29] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                                    : 'text-[#6c7586] hover:text-[#181e29]'
                                }`}
                              >
                                U
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </section>
                  ) : null}

                  {/* 3. 外观 (Appearance) */}
                  <PropertiesAppearanceSections
                    styles={styles}
                    showTextColor={showTextFirst}
                    onApplyStyle={onApplyStyle}
                  />
                </div>

                {saveState !== 'idle' ? (
                  <div className="flex shrink-0 items-center justify-between border-t border-[#eef0f5] px-[18px] py-2.5 text-[11.5px]">
                    {saveState === 'saving' ? (
                      <span className="flex items-center gap-1.5 text-[#687285]">
                        <Icon
                          icon="vibit-solid:refresh"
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
                    ) : (
                      <span className="flex items-center gap-1.5 font-medium text-[#15803d]">
                        <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                        <span>{t('properties.savedToArtifact')}</span>
                      </span>
                    )}
                  </div>
                ) : null}
              </>
            );
          })()}
        </>
      )}
    </aside>
  );
};
