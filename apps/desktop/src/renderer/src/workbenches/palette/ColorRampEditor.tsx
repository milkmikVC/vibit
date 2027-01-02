import {
  isRampLocked as isRampItemLocked,
  itemLockKeys,
  type CommentItem,
} from '@antielement/shared';
import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { copyTextToClipboard, countOpenItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  formatOklchCss,
  normalizeHex,
  pickReadableTextOn,
  RAMP_STEPS,
} from './paletteColorMath';
import type { NormalizedPaletteRamp } from './paletteHelpers';

interface ColorRampEditorProps {
  ramps: NormalizedPaletteRamp[];
  colorFormat: 'hex' | 'oklch';
  selectedSwatchKey: string | null;
  lockedItems: Set<string>;
  comments: CommentItem[];
  locked: boolean;
  busy: boolean;
  onSelectSwatch: (itemKey: string, label: string, hex: string) => void;
  onRegenerateRamp: (rampId: string, seedHex: string) => Promise<void>;
  onToggleRampLock: (rampLockKey: string) => Promise<void>;
  onNotify?: (message: string) => void;
}

function formatRampSubtitle(ramp: NormalizedPaletteRamp, isZh: boolean): string {
  const key = `${ramp.id} ${ramp.name}`.toLowerCase();
  if (key.includes('azure')) return isZh ? '品牌蓝' : 'Brand Blue';
  if (key.includes('iris')) return isZh ? '鸢尾紫' : 'Iris Purple';
  if (key.includes('jade') || key.includes('emerald')) return isZh ? '青瓷绿' : 'Jade Green';
  if (key.includes('slate') || key.includes('gray')) return isZh ? '中性灰' : 'Neutral Gray';
  const zhRole: Record<NormalizedPaletteRamp['role'], string> = {
    primary: '品牌蓝',
    secondary: '辅助色',
    neutral: '中性灰',
    semantic: '语义色',
  };
  const enRole: Record<NormalizedPaletteRamp['role'], string> = {
    primary: 'Primary',
    secondary: 'Secondary',
    neutral: 'Neutral',
    semantic: 'Semantic',
  };
  return isZh ? zhRole[ramp.role] : enRole[ramp.role];
}

export const ColorRampEditor: React.FC<ColorRampEditorProps> = ({
  ramps,
  colorFormat,
  selectedSwatchKey,
  lockedItems,
  comments,
  locked,
  busy,
  onSelectSwatch,
  onRegenerateRamp,
  onToggleRampLock,
  onNotify,
}) => {
  const { locale, wt } = useWorkbenchText();
  const isZh = locale === 'zh-CN';
  const [seedDraftByRamp, setSeedDraftByRamp] = useState<Record<string, string>>({});
  const keys = itemLockKeys(lockedItems);

  return (
    <section className="space-y-8">
      {ramps.map((ramp) => {
        const rampLockKey = `ramp:${ramp.id}`;
        const isRampLocked = isRampItemLocked(keys, ramp.id);
        const seedDraft = seedDraftByRamp[ramp.id] ?? ramp.seed;

        return (
          <div key={ramp.id} className="group/ramp">
            {/* Ramp Title Row: "Azure  品牌蓝" on left + quiet hover controls on right */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-baseline gap-2.5 text-[17px] leading-[22px] font-semibold tracking-[-0.02em] text-[#15171d] dark:text-foreground">
                <span>{ramp.name}</span>
                <span className="text-[13px] font-normal tracking-normal text-[#838b98]">
                  {formatRampSubtitle(ramp, isZh)}
                </span>
              </h3>

              <div
                className={`flex items-center gap-1.5 transition-opacity duration-150 ${
                  isRampLocked
                    ? 'opacity-100'
                    : 'opacity-0 focus-within:opacity-100 group-hover/ramp:opacity-100'
                }`}
              >
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      disabled={locked || busy || isRampLocked}
                      className="inline-flex h-[27px] cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#f3f5f9] px-2.5 font-mono text-[11.5px] text-[#353e50] transition-colors hover:bg-[#e8ecf4] data-[state=open]:opacity-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span
                        className="h-3 w-3 rounded-[3.5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]"
                        style={{ backgroundColor: ramp.seed }}
                      />
                      <span>{ramp.seed.toUpperCase()}</span>
                      <Icon icon="vibit-solid:pipette" className="h-3 w-3 text-[#7c8596]" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    className="w-64 space-y-2.5 rounded-[15px] border border-[rgba(20,31,53,0.08)] bg-white p-3.5 shadow-[0_12px_35px_rgba(17,28,52,0.14)]"
                  >
                    <div className="text-[12.5px] font-semibold text-[#151923]">
                      {ramp.name} · {wt('wb.palette.seedLabel')}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={normalizeHex(seedDraft) ?? ramp.seed}
                        onChange={(e) =>
                          setSeedDraftByRamp((prev) => ({
                            ...prev,
                            [ramp.id]: e.target.value,
                          }))
                        }
                        className="h-8 w-10 cursor-pointer rounded-[7px] border border-[rgba(15,23,42,0.1)] bg-white p-0.5"
                      />
                      <input
                        type="text"
                        value={seedDraft}
                        onChange={(e) =>
                          setSeedDraftByRamp((prev) => ({
                            ...prev,
                            [ramp.id]: e.target.value,
                          }))
                        }
                        className="h-8 flex-1 rounded-[8.5px] bg-[#f3f5f9] px-2.5 font-mono text-[12px] text-[#151923] outline-none focus:bg-white focus:ring-[1.5px] focus:ring-[#2864eb]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!normalizeHex(seedDraft) || locked || busy || isRampLocked}
                      onClick={() => {
                        const clean = normalizeHex(seedDraft);
                        if (clean) {
                          void onRegenerateRamp(ramp.id, clean);
                        }
                      }}
                      className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#2864eb] text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Icon icon="vibit-solid:spark" className="h-3.5 w-3.5" />
                      <span>{wt('wb.palette.regenerateRamp')}</span>
                    </button>
                  </PopoverContent>
                </Popover>

                <button
                  type="button"
                  disabled={locked || busy}
                  onClick={() => void onToggleRampLock(rampLockKey)}
                  aria-label={isRampLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
                  className={`inline-flex h-[27px] w-[27px] cursor-pointer items-center justify-center rounded-[8px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    isRampLocked
                      ? 'bg-[#e8f0ff] text-[#2864eb]'
                      : 'text-[#7c8596] hover:bg-[#f3f5f9] hover:text-[#151923]'
                  }`}
                >
                  <Icon
                    icon={isRampLocked ? 'vibit-solid:lock' : 'vibit-solid:unlock'}
                    className="h-3.5 w-3.5"
                  />
                </button>
              </div>
            </div>

            {/* 11 Separated Rounded Square Swatches (50 to 950) in an 11-column grid */}
            <div className="mt-3.5 grid grid-cols-6 gap-2 sm:grid-cols-11 sm:gap-2.5">
              {RAMP_STEPS.map((step) => {
                const hex = ramp.swatches[String(step)] ?? ramp.seed;
                const itemKey = `${ramp.id}.${step}`;
                const label = `${ramp.name} ${step}`;
                const isSelected = selectedSwatchKey === itemKey;
                const textColor = pickReadableTextOn(hex);
                const displayVal =
                  colorFormat === 'oklch' ? formatOklchCss(hex) : hex.toUpperCase();
                const openComments = countOpenItemComments(comments, 'swatch', itemKey);
                const isSwatchLocked = isRampItemLocked(keys, ramp.id, step);

                return (
                  <button
                    key={step}
                    type="button"
                    aria-label={label}
                    aria-pressed={isSelected}
                    title={`${label} · ${displayVal}`}
                    onClick={() => {
                      onSelectSwatch(itemKey, label, hex);
                      void copyTextToClipboard(displayVal).then((ok) => {
                        if (ok) {
                          onNotify?.(
                            wt('wb.common.copied', { label: `${label} (${displayVal})` }),
                          );
                        }
                      });
                    }}
                    className="group/swatch flex min-w-0 cursor-pointer flex-col items-stretch gap-2 text-center transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <span
                      className={`relative grid h-[clamp(56px,5vw,84px)] w-full place-items-center rounded-[12px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.07)] transition-shadow ${
                        isSelected ? 'ring-2 ring-[#2864eb] ring-offset-2 ring-offset-white' : ''
                      }`}
                      style={{ backgroundColor: hex, color: textColor }}
                    >
                      {isSelected ? (
                        <Icon icon="vibit-solid:check" className="h-[19px] w-[19px]" />
                      ) : null}
                      {isSwatchLocked || openComments > 0 ? (
                        <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5">
                          {isSwatchLocked ? (
                            <Icon icon="vibit-solid:lock" className="h-2.5 w-2.5 opacity-90" />
                          ) : null}
                          {openComments > 0 ? (
                            <span className="inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-black/45 px-1 font-mono text-[9px] font-bold text-white">
                              {openComments}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>

                    <small
                      className={`text-[12px] tabular-nums ${
                        isSelected
                          ? 'font-semibold text-[#15171d] dark:text-foreground'
                          : 'font-normal text-[#818896]'
                      }`}
                    >
                      {step}
                    </small>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
};
