import { isRampLocked as isRampItemLocked, itemLockKeys, type CommentItem } from '@antielement/shared';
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
  const { wt } = useWorkbenchText();
  const [seedDraftByRamp, setSeedDraftByRamp] = useState<Record<string, string>>({});
  const keys = itemLockKeys(lockedItems);

  return (
    <section className="space-y-7">
      {ramps.map((ramp) => {
        const rampLockKey = `ramp:${ramp.id}`;
        const isRampLocked = isRampItemLocked(keys, ramp.id);
        const seedDraft = seedDraftByRamp[ramp.id] ?? ramp.seed;

        return (
          <div key={ramp.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h3 className="text-[16.5px] font-semibold tracking-[-0.015em] text-[#151923]">
                  {ramp.name}
                </h3>
                <span className="text-[12.5px] font-normal capitalize text-[#838b98]">
                  {ramp.role}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      disabled={locked || busy || isRampLocked}
                      className="inline-flex h-[28px] cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#f3f5f9] px-2.5 font-mono text-[11.5px] text-[#353e50] transition-colors hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-[4px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]"
                        style={{ backgroundColor: ramp.seed }}
                      />
                      <span>
                        {wt('wb.palette.seedLabel')} {ramp.seed.toUpperCase()}
                      </span>
                      <Icon icon="lucide:pipette" className="h-3 w-3 text-[#7c8596]" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-64 space-y-2.5 rounded-[14px] p-3.5">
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
                        className="h-8 flex-1 rounded-[8.5px] bg-[#eceff6] px-2.5 font-mono text-[12px] text-[#151923] outline-none focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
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
                      <Icon icon="lucide:sparkles" className="h-3.5 w-3.5" />
                      <span>{wt('wb.palette.regenerateRamp')}</span>
                    </button>
                  </PopoverContent>
                </Popover>

                <button
                  type="button"
                  disabled={locked || busy}
                  onClick={() => void onToggleRampLock(rampLockKey)}
                  aria-label={isRampLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
                  className={`inline-flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-[8px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    isRampLocked
                      ? 'bg-[#e8f0ff] text-[#2864eb]'
                      : 'text-[#7c8596] hover:bg-[#f3f5f9] hover:text-[#151923]'
                  }`}
                >
                  <Icon
                    icon={isRampLocked ? 'lucide:lock' : 'lucide:lock-open'}
                    className="h-3.5 w-3.5"
                  />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-11">
              {RAMP_STEPS.map((step) => {
                const hex = ramp.swatches[String(step)] ?? ramp.seed;
                const itemKey = `${ramp.id}.${step}`;
                const label = `${ramp.name} ${step}`;
                const isSelected = selectedSwatchKey === itemKey;
                const textColor = pickReadableTextOn(hex);
                const displayVal = colorFormat === 'oklch' ? formatOklchCss(hex) : hex.toUpperCase();
                const openComments = countOpenItemComments(comments, 'swatch', itemKey);
                const isSwatchLocked = isRampItemLocked(keys, ramp.id, step);

                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => {
                      onSelectSwatch(itemKey, label, hex);
                      void copyTextToClipboard(displayVal).then((ok) => {
                        if (ok) {
                          onNotify?.(wt('wb.common.copied', { label: `${label} (${displayVal})` }));
                        }
                      });
                    }}
                    className="group flex min-w-0 cursor-pointer flex-col items-stretch gap-1.5 text-center transition-transform hover:-translate-y-0.5"
                    title={`${label}: ${displayVal}`}
                  >
                    <span
                      className={`relative grid h-[64px] w-full place-items-center rounded-[10px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)] transition-shadow ${
                        isSelected ? 'ring-2 ring-[#2864eb] ring-offset-2 ring-offset-white' : ''
                      }`}
                      style={{ backgroundColor: hex, color: textColor }}
                    >
                      {isSelected ? (
                        <Icon icon="heroicons:check" className="h-4.5 w-4.5" />
                      ) : null}
                      {isSwatchLocked || openComments > 0 ? (
                        <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5">
                          {isSwatchLocked ? (
                            <Icon icon="lucide:lock" className="h-2.5 w-2.5 opacity-90" />
                          ) : null}
                          {openComments > 0 ? (
                            <span className="inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-black/45 px-1 font-mono text-[9px] font-bold text-white">
                              {openComments}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>

                    <div className="min-w-0">
                      <div
                        className={`font-mono text-[11.5px] tabular-nums ${
                          isSelected ? 'font-semibold text-[#151923]' : 'font-medium text-[#757e8f]'
                        }`}
                      >
                        {step}
                      </div>
                      <div className="truncate font-mono text-[10px] text-[#959eae]">
                        {colorFormat === 'oklch'
                          ? formatOklchCss(hex).replace('oklch(', '').replace(')', '')
                          : hex.toUpperCase()}
                      </div>
                    </div>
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
