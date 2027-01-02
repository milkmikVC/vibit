import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import {
  areTweakValuesEqual,
  computeEffectiveTweaks,
  type ArtifactTweakState,
  type TweakConflictItem,
  type TweakFieldOption,
  type TweakSchemaMap,
} from '@antielement/shared';
import { useI18n } from '../i18n';
import { cn } from '../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Slider } from './ui/slider';
import { Switch } from './ui/switch';
import {
  formatTweakDisplayValue,
  inferTweakFieldDescriptor,
  roundToStep,
  toHexColorInputValue,
  type TweakFieldDescriptor,
  type TweaksPanelSchemaMap,
} from './tweaksFieldInference';

export * from './tweaksFieldInference';

export type TweakSaveState = 'idle' | 'saving' | 'saved' | 'error';
export type TweakConflictChoice = 'keep-local' | 'accept-remote';

export interface TweaksPanelProps {
  tweakState: ArtifactTweakState | null;
  schema?: TweaksPanelSchemaMap | TweakSchemaMap | null;
  locked?: boolean;
  saveState?: TweakSaveState;
  saveError?: string | null;
  conflicts?: TweakConflictItem[];
  onSetTweaks: (edits: Record<string, unknown>) => void;
  onResetTweaks: (keys?: string[]) => void;
  onResolveConflict: (key: string, choice: TweakConflictChoice) => void;
  onDismissDeletedConflict: (key: string) => void;
  onDismissIncompatibleOverride?: (key: string) => void;
  onReplay?: () => void;
  onRetrySave?: () => void;
  onClose?: () => void;
  embedded?: boolean;
  className?: string;
}

const SLIDER_BLUE_CLASSES =
  '[&_[data-orientation=horizontal]]:h-[3.5px] [&_[data-orientation=horizontal]]:bg-[#dfe4ee] [&_[data-orientation=horizontal]>span]:bg-[#2864eb] [&_[role=slider]]:h-[13px] [&_[role=slider]]:w-[13px] [&_[role=slider]]:border-[1.5px] [&_[role=slider]]:border-[#2864eb]';

const SWITCH_BLUE_CLASSES =
  'h-[19px] w-[34px] bg-[#d6dce8] data-[state=checked]:bg-[#2864eb] focus-visible:ring-[#2864eb]/35 [&>span]:h-[15px] [&>span]:w-[15px] [&>span]:data-[state=checked]:translate-x-[15px]';

const STANDALONE_DRAWER_CLASSES =
  'ae-drawer-in flex h-full w-full flex-col overflow-hidden rounded-[18px] border border-slate-900/[0.075] bg-white text-[#181d27] shadow-[0_14px_36px_-12px_rgba(15,26,48,0.13),0_2px_6px_rgba(15,23,42,0.04)] [.ae-layered-inspector>&]:rounded-none [.ae-layered-inspector>&]:border-0 [.ae-layered-inspector>&]:bg-transparent [.ae-layered-inspector>&]:shadow-none';

const TweakDraftInput: React.FC<{
  value: string;
  unit?: string;
  numeric?: boolean;
  className?: string;
  disabled?: boolean;
  ariaLabel: string;
  onCommit: (raw: string) => boolean;
}> = ({ value, unit, numeric, className, disabled, ariaLabel, onCommit }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (!onCommit(draft.trim())) setDraft(value);
  };
  return (
    <div
      className={cn(
        'flex h-[31px] items-center rounded-[8.5px] bg-[#f3f5f9] px-2.5 transition-all hover:bg-[#eceff5] focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]',
        className,
      )}
    >
      <input
        type="text"
        inputMode={numeric ? 'decimal' : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            e.currentTarget.blur();
          }
        }}
        className={cn(
          'w-full min-w-0 bg-transparent font-mono text-[12px] text-[#181e29] outline-none disabled:cursor-not-allowed',
          numeric && 'text-right tabular-nums',
        )}
      />
      {unit ? <span className="ml-1 shrink-0 text-[11px] font-medium text-[#939bab]">{unit}</span> : null}
    </div>
  );
};

const TweakPopoverSelect: React.FC<{
  value: unknown;
  options: TweakFieldOption[];
  disabled?: boolean;
  placeholder: string;
  ariaLabel: string;
  onSelect: (next: string | number) => void;
}> = ({ value, options, disabled, placeholder, ariaLabel, onSelect }) => {
  const [open, setOpen] = useState(false);
  const current = options.find((opt) => areTweakValuesEqual(opt.value, value));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className="flex h-[31px] w-full cursor-pointer items-center justify-between gap-2 rounded-[8.5px] bg-[#f3f5f9] px-2.5 text-[12.5px] text-[#181e29] transition-all hover:bg-[#eceff5] data-[state=open]:bg-white data-[state=open]:ring-[1.5px] data-[state=open]:ring-[#2864eb] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="truncate">{current ? current.label : String(value ?? placeholder)}</span>
          <Icon icon="vibit-solid:chevron-down" className="h-3.5 w-3.5 shrink-0 text-[#858e9e]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        className="w-56 rounded-[11px] border-slate-900/[0.085] bg-white/98 p-1 shadow-[0_12px_30px_-8px_rgba(15,23,42,0.16),0_2px_6px_rgba(15,23,42,0.05)]"
      >
        <div className="ae-scroll-y max-h-56 space-y-0.5">
          {options.map((opt) => {
            const active = areTweakValuesEqual(opt.value, value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onSelect(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  'flex h-[29px] w-full cursor-pointer items-center justify-between gap-2 rounded-[7.5px] px-2.5 text-left text-[12px] transition-colors',
                  active ? 'bg-[#eef3ff] font-semibold text-[#2864eb]' : 'text-[#222937] hover:bg-[#f3f5f9]',
                )}
              >
                <span className="truncate">{opt.label}</span>
                {active ? <Icon icon="vibit-solid:check" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" /> : null}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export const TweaksPanel: React.FC<TweaksPanelProps> = ({
  tweakState,
  schema,
  locked = false,
  saveState = 'idle',
  saveError = null,
  conflicts = [],
  onSetTweaks,
  onResetTweaks,
  onResolveConflict,
  onDismissDeletedConflict,
  onDismissIncompatibleOverride,
  onReplay,
  onRetrySave,
  onClose,
  embedded = false,
  className,
}) => {
  const { t } = useI18n();
  const effectiveSchema = (schema ?? tweakState?.schema ?? null) as TweaksPanelSchemaMap | null;
  const designDefaults = tweakState?.designDefaults ?? {};
  const userOverrides = tweakState?.userOverrides ?? {};
  const incompatibleOverrides = tweakState?.incompatibleOverrides ?? {};
  const effectiveValues = useMemo(
    () => tweakState?.effectiveValues ?? computeEffectiveTweaks(designDefaults, userOverrides),
    [tweakState, designDefaults, userOverrides],
  );

  const overriddenKeys = useMemo(
    () =>
      Object.keys(userOverrides).filter(
        (k) =>
          userOverrides[k] !== undefined &&
          (!Object.prototype.hasOwnProperty.call(designDefaults, k) ||
            !areTweakValuesEqual(userOverrides[k], designDefaults[k])),
      ),
    [userOverrides, designDefaults],
  );
  const overriddenSet = useMemo(() => new Set(overriddenKeys), [overriddenKeys]);
  const deletedConflicts = useMemo(() => conflicts.filter((c) => c.deleted), [conflicts]);
  const activeConflictByKey = useMemo(() => {
    const map = new Map<string, TweakConflictItem>();
    for (const item of conflicts) if (!item.deleted) map.set(item.key, item);
    return map;
  }, [conflicts]);

  const orderedKeys = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const add = (k: string) => {
      if (!seen.has(k)) {
        seen.add(k);
        list.push(k);
      }
    };
    for (const k of Object.keys(designDefaults)) if (designDefaults[k] !== undefined) add(k);
    for (const k of Object.keys(effectiveValues)) if (effectiveValues[k] !== undefined) add(k);
    for (const k of activeConflictByKey.keys()) add(k);
    return list;
  }, [designDefaults, effectiveValues, activeConflictByKey]);

  const groupedDescriptors = useMemo(() => {
    const descriptors = orderedKeys.map((k) =>
      inferTweakFieldDescriptor(k, effectiveValues[k], designDefaults[k], effectiveSchema?.[k]),
    );
    if (!descriptors.some((d) => Boolean(d.group?.trim()))) return [{ group: null as string | null, items: descriptors }];
    const groups: Array<{ group: string | null; items: TweakFieldDescriptor[] }> = [];
    const indexByName = new Map<string, number>();
    for (const desc of descriptors) {
      const name = desc.group?.trim() || t('tweaks.defaultGroup');
      const idx = indexByName.get(name);
      if (idx === undefined) {
        indexByName.set(name, groups.length);
        groups.push({ group: name, items: [desc] });
      } else groups[idx]!.items.push(desc);
    }
    return groups;
  }, [orderedKeys, effectiveValues, designDefaults, effectiveSchema, t]);

  const ShellTag = embedded ? 'div' : 'aside';
  const shellClasses = embedded
    ? cn('flex min-h-0 flex-1 flex-col overflow-hidden', className)
    : cn(STANDALONE_DRAWER_CLASSES, className);

  return (
    <ShellTag
      aria-label={t('tweaks.asideAria')}
      onPointerDown={embedded ? undefined : (e) => e.stopPropagation()}
      className={shellClasses}
    >
      {/* Subheader: 参数微调 + blue 已调 N 项 pill + [全部重置] #f3f5f9 pill */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#eef0f5] px-[18px] py-[11px]">
        <div className="flex min-w-0 items-center gap-[7px]">
          <span className="text-[13.5px] font-semibold tracking-[-0.01em] text-[#151923]">{t('tweaks.title')}</span>
          {overriddenKeys.length > 0 ? (
            <span className="rounded-full bg-[#eef3ff] px-[7.5px] py-[2px] text-[11px] font-semibold tabular-nums text-[#2864eb]">
              {t('tweaks.modifiedCount', { count: overriddenKeys.length })}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!embedded && onReplay ? (
            <button
              type="button"
              onClick={onReplay}
              title={t('tweaks.replayTooltip')}
              aria-label={t('canvas.replayAria')}
              className="inline-flex h-[26px] cursor-pointer items-center gap-1 rounded-[7px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#384255] transition-colors hover:bg-[#eef3ff] hover:text-[#2864eb]"
            >
              <Icon icon="vibit-solid:refresh" className="h-3.5 w-3.5" />
              <span>{t('tweaks.replay')}</span>
            </button>
          ) : null}
          <button
            type="button"
            disabled={locked || overriddenKeys.length === 0}
            title={t('tweaks.resetAllTooltip')}
            onClick={() => onResetTweaks()}
            className="inline-flex h-[26px] cursor-pointer items-center rounded-[7px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#384255] transition-colors hover:bg-[#eef3ff] hover:text-[#2864eb] disabled:pointer-events-none disabled:opacity-42"
          >
            {t('tweaks.resetAll')}
          </button>
          {!embedded && onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('tweaks.closeAria')}
              className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821]"
            >
              <Icon icon="vibit-solid:close" className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      {locked ? (
        <div className="mx-[18px] mt-3 flex shrink-0 items-center gap-1.5 rounded-[9px] bg-[#f5f7fb] px-3 py-2 text-[12px] font-medium text-[#5d6677]">
          <Icon icon="vibit-solid:lock" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
          <span>{t('tweaks.lockedBanner')}</span>
        </div>
      ) : null}

      {orderedKeys.length === 0 && deletedConflicts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="mb-2.5 grid h-9 w-9 place-items-center rounded-[10px] bg-[#f3f5f9] text-[#7a8292]">
            <Icon icon="vibit-solid:sliders" className="h-4.5 w-4.5" />
          </div>
          <div className="text-[13px] font-semibold text-[#151923]">{t('tweaks.emptyTitle')}</div>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7c8494]">{t('tweaks.emptyDesc')}</p>
        </div>
      ) : (
        <div className="ae-scroll-y min-h-0 flex-1 px-[18px]">
          {deletedConflicts.length > 0 ? (
            <div className="space-y-2 pt-3">
              {deletedConflicts.map((c) => (
                <div
                  key={`deleted-${c.key}`}
                  data-conflict-key={c.key}
                  data-conflict-kind="deleted"
                  className="flex items-start justify-between gap-2 rounded-[10px] border border-amber-500/25 bg-amber-500/[0.08] p-2.5 text-[12px]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-[#151923]">{t('tweaks.conflictDeletedTitle', { key: c.key })}</div>
                    <div className="text-[11.5px] text-[#687285]">
                      {t('tweaks.conflictDeletedDesc', { value: formatTweakDisplayValue(c.localValue) })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDismissDeletedConflict(c.key)}
                    aria-label={t('tweaks.dismissConflictAria', { key: c.key })}
                    className="shrink-0 cursor-pointer rounded-md bg-white/80 px-2 py-1 text-[11px] font-semibold text-[#384255] hover:bg-white"
                  >
                    {t('tweaks.dismissConflict')}
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {groupedDescriptors.map(({ group, items }, groupIdx) => (
            <section key={group ?? '__default'} className={cn('py-[15px]', groupIdx > 0 && 'border-t border-[#eef0f5]')}>
              {group ? <div className="mb-[11px] text-[13px] font-semibold tracking-[-0.005em] text-[#151923]">{group}</div> : null}

              <div className="flex flex-col gap-3 pl-2.5">
                {items.map(({ key, label, control, range, options, unit }) => {
                  const rawVal = effectiveValues[key];
                  const isOverridden = overriddenSet.has(key);
                  const formattedDefault = formatTweakDisplayValue(designDefaults[key], unit);
                  const conflict = activeConflictByKey.get(key);
                  const hasIncompatible =
                    Object.prototype.hasOwnProperty.call(incompatibleOverrides, key) && incompatibleOverrides[key] !== undefined;
                  const numVal = typeof rawVal === 'number' && Number.isFinite(rawVal) ? rawVal : 0;
                  const strVal = typeof rawVal === 'string' ? rawVal : rawVal == null ? '' : formatTweakDisplayValue(rawVal);
                  const hexInputVal = toHexColorInputValue(typeof rawVal === 'string' ? rawVal : '');
                  const isHexString = /^#[0-9a-f]{3,8}$/i.test(strVal.trim());

                  return (
                    <div key={key} data-tweak-key={key} className="space-y-1.5">
                      <div className="flex min-h-[20px] items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-[5.5px]">
                          {isOverridden ? (
                            <span
                              data-testid={`tweak-override-dot-${key}`}
                              title={t('tweaks.overriddenBadge', { value: formattedDefault })}
                              className="h-[5.5px] w-[5.5px] shrink-0 rounded-full bg-[#2864eb]"
                            />
                          ) : null}
                          <span className="truncate text-[12px] font-medium text-[#525b6d]">{label}</span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {isOverridden ? (
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => onResetTweaks([key])}
                              title={t('tweaks.resetFieldTitle', { value: formattedDefault })}
                              aria-label={t('tweaks.resetFieldAria', { label, value: formattedDefault })}
                              className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-[5.5px] px-1.5 text-[11px] font-medium text-[#2864eb] transition-colors hover:bg-[#eef3ff] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Icon icon="vibit-solid:undo" className="h-3 w-3" />
                              <span>{t('common.reset')}</span>
                            </button>
                          ) : null}
                          {control === 'boolean' ? (
                            <Switch
                              className={SWITCH_BLUE_CLASSES}
                              checked={Boolean(rawVal)}
                              disabled={locked}
                              aria-label={label}
                              onCheckedChange={(checked) => onSetTweaks({ [key]: checked })}
                            />
                          ) : null}
                        </div>
                      </div>

                      {control === 'number' && range ? (
                        <div className="grid grid-cols-[minmax(0,1fr)_68px] items-center gap-[9px]">
                          <Slider
                            className={SLIDER_BLUE_CLASSES}
                            disabled={locked}
                            aria-label={label}
                            value={[Math.min(range.max, Math.max(range.min, numVal))]}
                            min={range.min}
                            max={range.max}
                            step={range.step}
                            onValueChange={(vals) => onSetTweaks({ [key]: roundToStep(vals[0] ?? range.min, range.step) })}
                          />
                          <TweakDraftInput
                            numeric
                            className="h-[29px] px-2"
                            value={String(numVal)}
                            unit={unit}
                            disabled={locked}
                            ariaLabel={label}
                            onCommit={(raw) => {
                              const parsed = Number(raw);
                              if (!Number.isFinite(parsed)) return false;
                              const next = roundToStep(parsed, range.step);
                              if (next !== numVal) onSetTweaks({ [key]: next });
                              return next !== numVal;
                            }}
                          />
                        </div>
                      ) : null}

                      {control === 'color' ? (
                        <div className="flex h-[31px] items-center gap-2 rounded-[8.5px] bg-[#f3f5f9] pr-2.5 pl-[7px] transition-all hover:bg-[#eceff5] focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]">
                          <label className="relative inline-flex h-[17px] w-[17px] shrink-0 cursor-pointer items-center justify-center">
                            <span className="h-[17px] w-[17px] rounded-[4.5px] ring-1 ring-inset ring-slate-900/15" style={{ backgroundColor: hexInputVal }} />
                            <input
                              type="color"
                              disabled={locked}
                              aria-label={label}
                              value={hexInputVal}
                              onChange={(e) => onSetTweaks({ [key]: e.target.value })}
                              className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                            />
                          </label>
                          <div className="min-w-0 flex-1">
                            <TweakDraftInput
                              className="h-[27px] bg-transparent px-0 hover:bg-transparent focus-within:bg-transparent focus-within:ring-0"
                              value={isHexString ? strVal.toUpperCase() : strVal}
                              disabled={locked}
                              ariaLabel={label}
                              onCommit={(next) => {
                                if (!next || next === strVal) return false;
                                onSetTweaks({ [key]: next });
                                return true;
                              }}
                            />
                          </div>
                          {isHexString ? <span className="shrink-0 text-[11px] font-medium text-[#939bab] select-none">HEX</span> : null}
                        </div>
                      ) : null}

                      {control === 'segmented' && options ? (
                        <div className="flex h-[31px] items-center gap-0.5 rounded-[8.5px] bg-[#f1f3f8] p-[3px]">
                          {options.map((opt) => {
                            const active = areTweakValuesEqual(opt.value, rawVal);
                            return (
                              <button
                                key={String(opt.value)}
                                type="button"
                                disabled={locked}
                                aria-pressed={active}
                                onClick={() => onSetTweaks({ [key]: opt.value })}
                                className={cn(
                                  'inline-flex h-[25px] flex-1 cursor-pointer items-center justify-center rounded-[6.5px] px-2 text-[11.5px] transition-all disabled:cursor-not-allowed',
                                  active ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]' : 'font-medium text-[#6c7586] hover:text-[#151923]',
                                )}
                              >
                                <span className="truncate">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}

                      {control === 'select' && options ? (
                        <TweakPopoverSelect value={rawVal} options={options} disabled={locked} placeholder={t('tweaks.selectPlaceholder')} ariaLabel={label} onSelect={(next) => onSetTweaks({ [key]: next })} />
                      ) : null}

                      {control === 'text' ? (
                        <TweakDraftInput
                          value={strVal}
                          unit={unit}
                          disabled={locked}
                          ariaLabel={label}
                          onCommit={(next) => {
                            if (next === strVal) return false;
                            onSetTweaks({ [key]: next });
                            return true;
                          }}
                        />
                      ) : null}

                      {hasIncompatible ? (
                        <div
                          data-incompatible-key={key}
                          data-testid={`tweak-incompatible-hint-${key}`}
                          className="mt-1.5 flex items-start justify-between gap-2 rounded-[10px] border border-amber-500/25 bg-amber-500/[0.08] p-2.5 text-[11.5px]"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold text-[#151923]">{t('tweaks.incompatibleTypeTitle')}</div>
                            <div className="text-[#687285]">
                              {t('tweaks.incompatibleTypeDesc', {
                                defaultValue: formattedDefault,
                                previousValue: formatTweakDisplayValue(incompatibleOverrides[key]),
                              })}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => (onDismissIncompatibleOverride ? onDismissIncompatibleOverride(key) : onResetTweaks([key]))}
                            aria-label={t('tweaks.dismissIncompatibleAria', { key })}
                            className="shrink-0 cursor-pointer rounded-md bg-white/80 px-2 py-1 text-[11px] font-semibold text-[#384255] hover:bg-white disabled:opacity-45"
                          >
                            {t('tweaks.dismissConflict')}
                          </button>
                        </div>
                      ) : null}

                      {conflict ? (
                        <div
                          data-conflict-key={conflict.key}
                          data-conflict-kind="concurrent"
                          className="mt-1.5 space-y-2 rounded-[10px] border border-red-500/30 bg-red-50 p-2.5 text-[11.5px]"
                        >
                          <div className="space-y-0.5">
                            <div className="font-semibold text-red-600">{t('tweaks.conflictTitle', { key: conflict.key })}</div>
                            <div className="text-[#687285]">{t('tweaks.conflictDesc')}</div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => onResolveConflict(conflict.key, 'keep-local')}
                              className="inline-flex h-6.5 cursor-pointer items-center rounded-[7px] bg-[#2864eb] px-2.5 text-[11px] font-semibold text-white hover:bg-[#1e54d4] disabled:opacity-45"
                            >
                              {t('tweaks.conflictKeepMine', { value: formatTweakDisplayValue(conflict.localValue, unit) })}
                            </button>
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => onResolveConflict(conflict.key, 'accept-remote')}
                              className="inline-flex h-6.5 cursor-pointer items-center rounded-[7px] bg-white px-2.5 text-[11px] font-semibold text-[#222b3c] ring-1 ring-inset ring-slate-900/10 hover:text-[#2864eb] disabled:opacity-45"
                            >
                              {t('tweaks.conflictUseLatest', { value: formatTweakDisplayValue(conflict.remoteEffectiveValue, unit) })}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Bottom Green Status Footer: ✓ 已同步保存至设计稿 · 保留默认值 */}
      <div className="mt-auto flex shrink-0 items-center justify-between border-t border-[#eef0f5] px-[18px] py-2.5 text-[11.5px]">
        {saveState === 'saving' ? (
          <span className="flex items-center gap-1.5 text-[#687285]">
            <span className="inline-grid animate-spin text-[#2864eb]" aria-hidden="true"><Icon icon="vibit-solid:refresh" className="h-3.5 w-3.5" /></span>
            <span>{t('tweaks.savingChanges')}</span>
          </span>
        ) : saveState === 'error' ? (
          <div className="flex w-full items-center justify-between gap-2 text-red-600">
            <span className="truncate">{saveError || t('tweaks.failedToSave')}</span>
            {onRetrySave ? (
              <button type="button" onClick={onRetrySave} className="cursor-pointer rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600 hover:bg-red-100">
                {t('common.retry')}
              </button>
            ) : null}
          </div>
        ) : (
          <span className="flex items-center gap-1.5 text-[#15803d]">
            <Icon icon="vibit-solid:check" className="h-3.5 w-3.5 shrink-0" />
            <b className="font-semibold">{t('tweaks.savedToArtifact')}</b>
            <span className="text-[#7a8394]">{t('tweaks.keepDefaultsSuffix')}</span>
          </span>
        )}
      </div>
    </ShellTag>
  );
};
