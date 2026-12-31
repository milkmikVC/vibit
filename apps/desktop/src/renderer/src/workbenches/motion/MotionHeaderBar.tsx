import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type { MotionCompositionOutline } from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useI18n } from '../../i18n';
import { formatMotionClockShort } from './motionModelHelpers';
import type { MotionWorkbenchMode } from './motionTypes';

export interface MotionHeaderBarProps {
  mode: MotionWorkbenchMode;
  artifactTitle: string;
  compositions: readonly MotionCompositionOutline[];
  activeComposition: MotionCompositionOutline | null;
  activeCompId: string;
  widthVal: number;
  heightVal: number;
  fpsVal: number;
  durationVal: number;
  copiedPrompt: boolean;
  effectiveLocked: boolean;
  effectiveBusy: boolean;
  onChangeMode: (mode: MotionWorkbenchMode) => void;
  onSelectComposition: (compId: string) => void;
  onTriggerMediaImport: () => void;
  onCopyPrompt: () => void;
  onOpenExport: () => void;
}

export const MotionHeaderBar: React.FC<MotionHeaderBarProps> = ({
  mode,
  artifactTitle,
  compositions,
  activeComposition,
  activeCompId,
  widthVal,
  heightVal,
  fpsVal,
  durationVal,
  copiedPrompt,
  effectiveLocked,
  effectiveBusy,
  onChangeMode,
  onSelectComposition,
  onTriggerMediaImport,
  onCopyPrompt,
  onOpenExport,
}) => {
  const { t } = useI18n();
  const [compMenuOpen, setCompMenuOpen] = useState(false);

  const compOptions =
    compositions.length > 0
      ? compositions
      : [
          {
            compositionId: 'root',
            isRoot: true,
            title: t('motion.rootComposition'),
            durationSec: durationVal,
          },
        ];

  const activeCompLabel = activeComposition?.isRoot
    ? t('motion.rootComposition')
    : activeComposition?.title || activeCompId;

  return (
    <div
      data-motion-subhead="1"
      className="relative z-20 flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-[#eff1f6] bg-white/94 px-[22px] backdrop-blur-md"
    >
      {/* Left slot: Simple Title+Meta OR Pro Composition Popover + Spec */}
      {mode === 'simple' ? (
        <div key="left-simple" className="ae-pane-in flex min-w-0 items-center gap-2.5">
          <b className="truncate text-[15px] font-[650] tracking-[-0.015em] text-[#151923]">
            {artifactTitle}
          </b>
          <span className="shrink-0 whitespace-nowrap text-[12px] text-[#8992a4] tabular-nums">
            {heightVal}p · {formatMotionClockShort(durationVal)}
          </span>
        </div>
      ) : (
        <div key="left-pro" className="ae-pane-in flex min-w-0 items-center gap-2.5">
          <Popover open={compMenuOpen} onOpenChange={setCompMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={compMenuOpen}
                className="-ml-2 inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8.5px] px-2.5 whitespace-nowrap text-[#151923] transition-all duration-140 hover:bg-[#f3f5fa] active:scale-[0.98]"
              >
                <b
                  className={`text-[15px] font-[650] tracking-[-0.015em] ${
                    activeComposition?.isRoot ? 'whitespace-nowrap' : 'max-w-56 truncate'
                  }`}
                >
                  {activeCompLabel}
                </b>
                <Icon icon="heroicons:chevron-down" className="h-3.5 w-3.5 shrink-0 text-[#6d7688]" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-52 rounded-[11px] p-1.5">
              {compOptions.map((comp) => {
                const selected = comp.compositionId === activeCompId;
                const label = comp.isRoot
                  ? t('motion.rootComposition')
                  : comp.title || comp.compositionId;
                const dur =
                  'durationSec' in comp && typeof comp.durationSec === 'number'
                    ? `${comp.durationSec.toFixed(1)}s`
                    : '';
                return (
                  <button
                    key={comp.compositionId}
                    type="button"
                    aria-selected={selected}
                    onClick={() => {
                      setCompMenuOpen(false);
                      onSelectComposition(comp.compositionId);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between gap-2 rounded-[7.5px] px-2.5 text-[12.5px] transition-colors ${
                      selected
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    {dur ? (
                      <small className="shrink-0 text-[11px] font-[450] text-[#8d95a5] tabular-nums">
                        {dur}
                      </small>
                    ) : null}
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          <span className="shrink-0 whitespace-nowrap text-[12px] text-[#8992a4] tabular-nums">
            {widthVal} × {heightVal} · {fpsVal} fps
          </span>
        </div>
      )}

      {/* Centered `[简易 | 高级]` Mode Switcher — fixed at exact (50%, 50%) in both modes */}
      <div
        role="tablist"
        aria-label={t('motion.modeAria')}
        data-motion-mode-switcher="1"
        className="absolute top-1/2 left-1/2 z-10 inline-flex h-[30px] -translate-x-1/2 -translate-y-1/2 items-center gap-0.5 rounded-[9px] bg-[#eff2f7] p-[2.5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.045)]"
      >
        <button
          type="button"
          data-motion-mode="simple"
          aria-pressed={mode === 'simple'}
          onClick={() => onChangeMode('simple')}
          className={`h-[25px] shrink-0 cursor-pointer rounded-[7px] px-[13px] text-[12px] whitespace-nowrap transition-all duration-160 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
            mode === 'simple'
              ? 'bg-white font-[610] text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.09),0_0_0_0.5px_rgba(15,23,42,0.05)]'
              : 'font-[530] text-[#687285] hover:text-[#151923]'
          }`}
        >
          {t('motion.modeSimple')}
        </button>
        <button
          type="button"
          data-motion-mode="pro"
          aria-pressed={mode === 'pro'}
          onClick={() => onChangeMode('pro')}
          className={`h-[25px] shrink-0 cursor-pointer rounded-[7px] px-[13px] text-[12px] whitespace-nowrap transition-all duration-160 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
            mode === 'pro'
              ? 'bg-white font-[610] text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.09),0_0_0_0.5px_rgba(15,23,42,0.05)]'
              : 'font-[530] text-[#687285] hover:text-[#151923]'
          }`}
        >
          {t('motion.modePro')}
        </button>
      </div>

      {/* Right slot: Simple `导出视频` OR Pro `导入素材` + `复制提示词` */}
      {mode === 'simple' ? (
        <div key="right-simple" className="ae-pane-in flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#171b24] px-[12.5px] text-[12px] font-[570] whitespace-nowrap text-white shadow-[0_2px_6px_rgba(15,23,42,0.11)] transition-all duration-140 hover:bg-[#272d3b] active:scale-[0.98]"
          >
            <Icon icon="heroicons:arrow-up-tray" className="h-3.5 w-3.5 shrink-0" />
            <span>{t('motion.exportVideoBtn')}</span>
          </button>
        </div>
      ) : (
        <div key="right-pro" className="ae-pane-in flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={effectiveLocked || effectiveBusy}
            onClick={onTriggerMediaImport}
            className="inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#f2f4f9] px-[11.5px] text-[12px] font-[550] whitespace-nowrap text-[#273042] transition-all duration-140 hover:bg-[#e8ecf4] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45"
          >
            <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5 shrink-0" />
            <span>{t('motion.importMedia')}</span>
          </button>

          <button
            type="button"
            onClick={onCopyPrompt}
            className="inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#171b24] px-[12.5px] text-[12px] font-[570] whitespace-nowrap text-white shadow-[0_2px_6px_rgba(15,23,42,0.11)] transition-all duration-140 hover:bg-[#272d3b] active:scale-[0.98]"
          >
            <Icon
              icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
              className="h-3.5 w-3.5 shrink-0"
            />
            <span>{copiedPrompt ? t('motion.copiedPrompt') : t('motion.copyPrompt')}</span>
          </button>
        </div>
      )}
    </div>
  );
};
