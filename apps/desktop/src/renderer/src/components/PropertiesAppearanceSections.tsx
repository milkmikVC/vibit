import React, { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { useI18n } from '../i18n';
import type { ComputedElementStyles } from '../lib/styleOverrides';
import { cn } from '../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

export interface LinkedColorTokenEntry {
  name: string;
  hex: string;
  label?: string;
}

export type ExtendedComputedElementStyles = ComputedElementStyles & {
  colorTokens?: LinkedColorTokenEntry[];
  colorVar?: string;
  backgroundColorVar?: string;
  borderColorVar?: string;
  hasRawColorOverride?: {
    color?: boolean;
    backgroundColor?: boolean;
    borderColor?: boolean;
  };
};

export interface ResolvedLinkedColorDisplay {
  isLinked: boolean;
  tokenName: string | null;
  tokenDisplayLabel: string | null;
  swatchHex: string;
  hexDisplay: string;
  isTransparent: boolean;
}

function normalizeHexDisplay(raw: string, fallback = '#151923'): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === 'transparent') return fallback;
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(trimmed)) return trimmed.slice(0, 7).toUpperCase();
  return trimmed.toUpperCase();
}

function extractCssVarName(raw?: string): string | null {
  return raw?.match(/var\(\s*(--[A-Za-z0-9_-]+)/)?.[1] ?? null;
}

function extractCssVarFallbackHex(raw?: string): string | null {
  const hit = raw?.match(/var\(\s*--[A-Za-z0-9_-]+\s*,\s*(#[0-9a-f]{3,8})\s*\)/i)?.[1];
  return hit ? normalizeHexDisplay(hit) : null;
}

export function resolveLinkedColorDisplay(options: {
  value: string;
  tokenVar?: string;
  colorTokens?: LinkedColorTokenEntry[];
  hasRawHexOverride?: boolean;
  manualCustomHexMode?: boolean;
}): ResolvedLinkedColorDisplay {
  const { value, tokenVar, colorTokens = [], hasRawHexOverride = false, manualCustomHexMode = false } = options;
  const raw = (value || '').trim();
  const isTransparent = !raw || raw.toLowerCase() === 'transparent';

  // 1. Explicit CSS variable reference (`var(--...)`) on value or tokenVar (unless overridden to raw HEX)
  const directVarName = extractCssVarName(raw);
  const metaVarName = !manualCustomHexMode && !hasRawHexOverride ? extractCssVarName(tokenVar) : null;
  const activeVarName = directVarName ?? metaVarName;

  if (activeVarName) {
    const matched = colorTokens.find((t) => t.name.toLowerCase() === activeVarName.toLowerCase());
    const fallbackHex =
      (matched ? normalizeHexDisplay(matched.hex) : null) ??
      extractCssVarFallbackHex(raw) ??
      (!directVarName && !isTransparent ? normalizeHexDisplay(raw) : '#2864EB');
    return {
      isLinked: true,
      tokenName: activeVarName,
      tokenDisplayLabel: matched?.label || activeVarName,
      swatchHex: fallbackHex,
      hexDisplay: fallbackHex,
      isTransparent: false,
    };
  }

  if (isTransparent) {
    return {
      isLinked: false,
      tokenName: null,
      tokenDisplayLabel: null,
      swatchHex: '#FFFFFF',
      hexDisplay: 'transparent',
      isTransparent: true,
    };
  }

  const normalizedHex = normalizeHexDisplay(raw);

  // 2. Matches a linked palette swatch (ONLY when user has NOT manually entered/picked standalone #HEX)
  if (!manualCustomHexMode && !hasRawHexOverride && /^#[0-9A-F]{6}$/.test(normalizedHex)) {
    const matchedByHex = colorTokens.find((t) => normalizeHexDisplay(t.hex) === normalizedHex);
    if (matchedByHex) {
      return {
        isLinked: true,
        tokenName: matchedByHex.name,
        tokenDisplayLabel: matchedByHex.label || matchedByHex.name,
        swatchHex: normalizedHex,
        hexDisplay: normalizedHex,
        isTransparent: false,
      };
    }
  }

  // 3. Standalone custom #HEX: display ONLY #HEX and hide any linked-palette reference label
  return {
    isLinked: false,
    tokenName: null,
    tokenDisplayLabel: null,
    swatchHex: /^#[0-9A-F]{6}$/.test(normalizedHex) ? normalizedHex : '#151923',
    hexDisplay: normalizedHex,
    isTransparent: false,
  };
}

export const DraftInput: React.FC<{
  value: string;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  onCommit: (next: string) => void;
}> = ({ value, prefix, suffix, placeholder, ariaLabel, className, onCommit }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed !== value) onCommit(trimmed);
  };

  return (
    <label
      className={cn(
        'flex h-[31px] min-w-0 items-center gap-1.5 rounded-[8.5px] bg-[#f3f5f9] px-2.5 transition-all hover:bg-[#eceff5] focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]',
        className,
      )}
    >
      {prefix ? <span className="w-[13px] shrink-0 text-[11.5px] font-medium text-[#939bab] select-none">{prefix}</span> : null}
      <input
        type="text"
        value={draft}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { commit(); e.currentTarget.blur(); } }}
        className="w-full min-w-0 flex-1 bg-transparent text-[12.5px] font-normal tabular-nums text-[#181e29] outline-none placeholder:text-[#939bab]"
      />
      {suffix ? <span className="shrink-0 text-[11.5px] font-medium text-[#939bab] select-none">{suffix}</span> : null}
    </label>
  );
};

export const InspectorColorControl: React.FC<{
  value: string;
  tokenVar?: string;
  colorTokens?: LinkedColorTokenEntry[];
  hasRawHexOverride?: boolean;
  allowTransparent?: boolean;
  opacityPct?: number;
  onOpacityCommit?: (nextOpacity: string) => void;
  ariaLabel?: string;
  onCommit: (nextColor: string) => void;
}> = ({
  value,
  tokenVar,
  colorTokens = [],
  hasRawHexOverride = false,
  allowTransparent = false,
  opacityPct,
  onOpacityCommit,
  ariaLabel,
  onCommit,
}) => {
  const { t } = useI18n();
  const [manualCustomHexMode, setManualCustomHexMode] = useState(false);
  const [opDraft, setOpDraft] = useState(opacityPct !== undefined ? String(opacityPct) : '100');

  useEffect(() => {
    if (extractCssVarName(value)) setManualCustomHexMode(false);
  }, [value]);

  useEffect(() => {
    if (opacityPct !== undefined) setOpDraft(String(opacityPct));
  }, [opacityPct]);

  const resolved = resolveLinkedColorDisplay({ value, tokenVar, colorTokens, hasRawHexOverride, manualCustomHexMode });
  const [hexDraft, setHexDraft] = useState(resolved.isTransparent ? '' : resolved.hexDisplay);
  useEffect(() => {
    setHexDraft(resolved.isTransparent ? '' : resolved.hexDisplay);
  }, [resolved.hexDisplay, resolved.isTransparent]);

  const commitStandaloneHex = (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      if (allowTransparent) {
        setManualCustomHexMode(true);
        onCommit('transparent');
      } else setHexDraft(resolved.hexDisplay);
      return;
    }
    if (extractCssVarName(trimmed)) {
      setManualCustomHexMode(false);
      onCommit(trimmed);
      return;
    }
    const normalized = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    setManualCustomHexMode(true);
    onCommit(normalized.toLowerCase());
  };

  const commitOpacity = () => {
    if (!onOpacityCommit) return;
    const n = parseFloat(opDraft);
    if (!Number.isFinite(n)) {
      if (opacityPct !== undefined) setOpDraft(String(opacityPct));
      return;
    }
    const clamped = Math.min(100, Math.max(0, Math.round(n)));
    setOpDraft(String(clamped));
    if (clamped !== opacityPct) onOpacityCommit(String((clamped / 100).toFixed(2)));
  };

  const opacitySuffixNode =
    opacityPct !== undefined && onOpacityCommit ? (
      <>
        <span className="h-[13px] w-px shrink-0 bg-[#dfe3ec]" />
        <label className="flex w-[44px] shrink-0 items-center justify-end gap-0.5" title={t('properties.opacity')}>
          <input
            type="text"
            inputMode="numeric"
            value={opDraft}
            aria-label={t('properties.opacity')}
            onChange={(e) => setOpDraft(e.target.value)}
            onBlur={commitOpacity}
            onKeyDown={(e) => { if (e.key === 'Enter') { commitOpacity(); e.currentTarget.blur(); } }}
            className="w-[28px] bg-transparent text-right text-[12.5px] tabular-nums text-[#181e29] outline-none"
          />
          <span className="text-[11.5px] font-medium text-[#939bab] select-none">%</span>
        </label>
      </>
    ) : null;

  const swatchNode = resolved.isTransparent ? (
    <span className="relative h-[17px] w-[17px] shrink-0 overflow-hidden rounded-[4.5px] bg-white ring-1 ring-inset ring-slate-900/12" aria-hidden="true">
      <span
        className="absolute inset-0"
        style={{ background: 'linear-gradient(135deg, transparent 46%, #cbd2df 47%, #cbd2df 53%, transparent 54%)' }}
      />
    </span>
  ) : (
    <span className="h-[17px] w-[17px] shrink-0 rounded-[4.5px] ring-1 ring-inset ring-slate-900/15" style={{ backgroundColor: resolved.swatchHex }} aria-hidden="true" />
  );

  const hexInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitStandaloneHex(hexDraft);
      e.currentTarget.blur();
    }
  };

  const popoverBody = (
    <PopoverContent
      align="end"
      side="left"
      sideOffset={10}
      className="w-[244px] rounded-[13px] border-slate-900/[0.085] bg-white/98 p-3 shadow-[0_16px_38px_-10px_rgba(15,26,48,0.18),0_2px_6px_rgba(15,23,42,0.05)]"
    >
      <div className="flex items-center gap-2">
        <label className="relative inline-flex h-[31px] w-[31px] shrink-0 cursor-pointer items-center justify-center rounded-[8.5px] bg-[#f3f5f9] hover:bg-[#eceff5]">
          {swatchNode}
          <input
            type="color"
            value={resolved.swatchHex.slice(0, 7).toLowerCase()}
            onChange={(e) => commitStandaloneHex(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={ariaLabel ?? t('properties.color')}
          />
        </label>
        <div className="flex h-[31px] min-w-0 flex-1 items-center rounded-[8.5px] bg-[#f3f5f9] px-2.5 focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]">
          <input
            type="text"
            value={hexDraft}
            placeholder={allowTransparent ? t('common.none') : '#151923'}
            onChange={(e) => setHexDraft(e.target.value)}
            onBlur={() => commitStandaloneHex(hexDraft)}
            onKeyDown={hexInputKeyDown}
            className="w-full min-w-0 bg-transparent font-mono text-[12px] font-medium text-[#181e29] outline-none"
          />
        </div>
        {allowTransparent ? (
          <button
            type="button"
            onClick={() => { setManualCustomHexMode(true); onCommit('transparent'); }}
            title={t('properties.transparentFillTitle')}
            className="inline-flex h-[31px] shrink-0 cursor-pointer items-center rounded-[8.5px] bg-[#f3f5f9] px-2 text-[11px] font-medium text-[#6c7586] hover:bg-[#eceff5] hover:text-[#151923]"
          >
            {t('common.none')}
          </button>
        ) : null}
      </div>

      {colorTokens.length > 0 ? (
        <div className="mt-2.5 border-t border-[#eef0f5] pt-2.5">
          <div className="mb-1.5 text-[11px] font-medium text-[#868e9e]">{t('properties.linkedTokensHeading')}</div>
          <div className="grid max-h-36 grid-cols-1 gap-1 overflow-y-auto">
            {colorTokens.map((tok) => {
              const isSelected = resolved.isLinked && resolved.tokenName?.toLowerCase() === tok.name.toLowerCase();
              return (
                <button
                  key={tok.name}
                  type="button"
                  onClick={() => { setManualCustomHexMode(false); onCommit(`var(${tok.name})`); }}
                  className={cn(
                    'flex h-7 w-full cursor-pointer items-center justify-between gap-2 rounded-[7px] px-2 text-left text-[11.5px] transition-colors',
                    isSelected ? 'bg-[#eef3ff] font-semibold text-[#2864eb]' : 'text-[#222937] hover:bg-[#f3f5f9]',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] ring-1 ring-inset ring-slate-900/15" style={{ backgroundColor: tok.hex }} />
                    <span className="truncate">{tok.label || tok.name}</span>
                  </span>
                  <code className="shrink-0 font-mono text-[10.5px] text-[#868e9e]">{normalizeHexDisplay(tok.hex)}</code>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </PopoverContent>
  );

  if (resolved.isLinked && resolved.tokenDisplayLabel) {
    return (
      <Popover>
        <div
          data-color-mode="linked-token"
          data-linked-token={resolved.tokenName ?? undefined}
          className="flex h-[31px] min-w-0 flex-1 items-center gap-1.5 rounded-[8.5px] bg-[#eef3ff] pr-2 pl-2 ring-1 ring-inset ring-[#2864eb]/20 transition-all hover:bg-[#e6eeff]"
        >
          <PopoverTrigger asChild>
            <button type="button" aria-label={ariaLabel} className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left">
              {swatchNode}
              <Icon icon="vibit-solid:link" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
              <span className="truncate text-[12px] font-semibold text-[#172133]">{resolved.tokenDisplayLabel}</span>
            </button>
          </PopoverTrigger>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setManualCustomHexMode(true); onCommit(resolved.swatchHex.toLowerCase()); }}
            title={t('properties.unlinkToken')}
            aria-label={t('properties.unlinkToken')}
            className="inline-grid h-[22px] w-[22px] shrink-0 cursor-pointer place-items-center rounded-[6px] text-[#6f7b91] transition-colors hover:bg-white hover:text-[#151923]"
          >
            <Icon icon="vibit-solid:unlink" className="h-3 w-3" />
          </button>
          {opacitySuffixNode}
        </div>
        {popoverBody}
      </Popover>
    );
  }

  return (
    <Popover>
      <div
        data-color-mode="custom-hex"
        className="flex h-[31px] min-w-0 flex-1 items-center gap-2 rounded-[8.5px] bg-[#f3f5f9] pr-2.5 pl-[7px] transition-all hover:bg-[#eceff5] focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]"
      >
        <PopoverTrigger asChild>
          <button type="button" aria-label={ariaLabel} className="inline-flex shrink-0 cursor-pointer items-center">
            {swatchNode}
          </button>
        </PopoverTrigger>
        <input
          type="text"
          value={hexDraft}
          aria-label={ariaLabel}
          placeholder={allowTransparent ? t('common.none') : '#151923'}
          onChange={(e) => setHexDraft(e.target.value)}
          onBlur={() => commitStandaloneHex(hexDraft)}
          onKeyDown={hexInputKeyDown}
          className="w-full min-w-0 flex-1 bg-transparent text-[12.5px] font-normal tabular-nums text-[#181e29] outline-none placeholder:text-[#868e9e]"
        />
        {allowTransparent ? (
          resolved.isTransparent ? (
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={ariaLabel}
                className="inline-grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded text-[#858e9e] hover:bg-black/[0.05] hover:text-[#151923]"
              >
                <Icon icon="vibit-solid:plus" className="h-3.5 w-3.5" />
              </button>
            </PopoverTrigger>
          ) : (
            <button
              type="button"
              onClick={() => { setManualCustomHexMode(true); onCommit('transparent'); }}
              title={t('properties.transparentFillTitle')}
              className="inline-grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded text-[#858e9e] hover:bg-black/[0.05] hover:text-[#151923]"
            >
              <Icon icon="vibit-solid:minus" className="h-3 w-3" />
            </button>
          )
        ) : null}
        {opacitySuffixNode}
      </div>
      {popoverBody}
    </Popover>
  );
};

export interface PropertiesAppearanceSectionsProps {
  styles: ComputedElementStyles;
  showTextColor?: boolean;
  onApplyStyle: (patch: Record<string, string | null>) => void;
}

const InspectorRow: React.FC<{
  label: string;
  cols?: string;
  children: React.ReactNode;
}> = ({ label, cols = 'grid-cols-[42px_minmax(0,1fr)]', children }) => (
  <div className={cn('grid items-center gap-2', cols)}>
    <span className="truncate text-[12px] font-normal text-[#7c8494]">{label}</span>
    {children}
  </div>
);

export const PropertiesLayoutSection: React.FC<{
  styles: ComputedElementStyles;
  onApplyStyle: (patch: Record<string, string | null>) => void;
}> = ({ styles, onApplyStyle }) => {
  const { t } = useI18n();
  const toCssLen = (v: string) => (/[a-z%\s]/i.test(v) ? v : `${v}px`);
  const widthDisplay = !styles.width || styles.width === 'auto' ? t('properties.autoWidth') : styles.width.replace(/px$/, '');
  const heightDisplay = !styles.height || styles.height === 'auto' ? t('properties.autoWidth') : styles.height.replace(/px$/, '');
  const padDisplay = (styles.padding || '0px').replace(/^0px$/, '0');
  const marginDisplay = (styles.margin || '0px').replace(/^0px$/, '0');
  const hasFlexOrGridGap =
    (styles.display?.includes('flex') || styles.display?.includes('grid')) && (parseFloat(styles.gap) || 0) > 0;

  return (
    <section className="border-b border-[#eef0f5] py-[15px]">
      <div className="mb-[11px] text-[12.5px] font-semibold tracking-[-0.005em] text-[#151923]">{t('properties.sectionLayout')}</div>
      <div className="flex flex-col gap-2 pl-2.5">
        <InspectorRow label={t('properties.sizeRow')} cols="grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)]">
          <DraftInput
            prefix="W"
            value={widthDisplay}
            onCommit={(v) => onApplyStyle({ width: !v || v === 'auto' || v === t('properties.autoWidth') ? 'auto' : toCssLen(v) })}
          />
          <DraftInput
            prefix="H"
            value={heightDisplay}
            onCommit={(v) => onApplyStyle({ height: !v || v === 'auto' || v === t('properties.autoWidth') ? 'auto' : toCssLen(v) })}
          />
        </InspectorRow>

        <InspectorRow label={t('properties.spacingBox')} cols="grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)]">
          <DraftInput prefix={t('properties.padInTag')} value={padDisplay} ariaLabel={t('properties.padding')} onCommit={(v) => v && onApplyStyle({ padding: toCssLen(v) })} />
          <DraftInput prefix={t('properties.marginOutTag')} value={marginDisplay} ariaLabel={t('properties.margin')} onCommit={(v) => v && onApplyStyle({ margin: toCssLen(v) })} />
        </InspectorRow>

        {hasFlexOrGridGap ? (
          <InspectorRow label={t('properties.gap')}>
            <DraftInput value={(styles.gap || '0px').replace(/px$/, '')} suffix="px" onCommit={(v) => v && onApplyStyle({ gap: toCssLen(v) })} />
          </InspectorRow>
        ) : null}
      </div>
    </section>
  );
};

export const PropertiesAppearanceSections: React.FC<PropertiesAppearanceSectionsProps> = ({
  styles,
  showTextColor = false,
  onApplyStyle,
}) => {
  const { t } = useI18n();
  const extStyles = styles as ExtendedComputedElementStyles;
  const opacityPct = Math.round(Math.min(1, Math.max(0, Number(styles.opacity ?? 1))) * 100);
  const radiusNum = Math.round(parseFloat(styles.borderRadius) || 0);
  const borderWidthNum = Math.round(parseFloat(styles.borderWidth) || 0);
  const showBorderRow = !showTextColor || borderWidthNum > 0;

  return (
    <section className="py-[15px] pb-2">
      <div className="mb-[11px] text-[12.5px] font-semibold tracking-[-0.005em] text-[#151923]">{t('properties.sectionAppearance')}</div>
      <div className="flex flex-col gap-2 pl-2.5">
        {showTextColor ? (
          <InspectorRow label={t('properties.color')}>
            <InspectorColorControl
              value={styles.color}
              tokenVar={extStyles.colorVar}
              colorTokens={extStyles.colorTokens}
              hasRawHexOverride={extStyles.hasRawColorOverride?.color}
              opacityPct={opacityPct}
              onOpacityCommit={(nextOp) => onApplyStyle({ opacity: nextOp })}
              ariaLabel={t('properties.color')}
              onCommit={(nextColor) => onApplyStyle({ color: nextColor })}
            />
          </InspectorRow>
        ) : null}

        <InspectorRow label={t('properties.background')}>
          <InspectorColorControl
            value={styles.backgroundColor}
            tokenVar={extStyles.backgroundColorVar}
            colorTokens={extStyles.colorTokens}
            hasRawHexOverride={extStyles.hasRawColorOverride?.backgroundColor}
            allowTransparent
            ariaLabel={t('properties.background')}
            onCommit={(nextBg) => onApplyStyle({ backgroundColor: nextBg })}
          />
        </InspectorRow>

        {showBorderRow ? (
          <InspectorRow label={t('properties.border')} cols="grid-cols-[42px_minmax(0,1fr)_64px]">
            <InspectorColorControl
              value={styles.borderColor}
              tokenVar={extStyles.borderColorVar}
              colorTokens={extStyles.colorTokens}
              hasRawHexOverride={extStyles.hasRawColorOverride?.borderColor}
              allowTransparent
              ariaLabel={t('properties.border')}
              onCommit={(nextBorderColor) =>
                onApplyStyle({
                  borderColor: nextBorderColor,
                  borderStyle: nextBorderColor === 'transparent' ? 'none' : 'solid',
                  borderWidth: nextBorderColor === 'transparent' ? '0px' : borderWidthNum > 0 ? `${borderWidthNum}px` : '1px',
                })
              }
            />
            <DraftInput
              value={String(borderWidthNum)}
              suffix="px"
              onCommit={(v) => {
                const n = parseFloat(v);
                if (Number.isFinite(n) && n >= 0) onApplyStyle({ borderWidth: `${n}px`, borderStyle: n > 0 ? 'solid' : 'none' });
              }}
            />
          </InspectorRow>
        ) : null}

        <InspectorRow label={t('properties.radius')}>
          <DraftInput
            value={String(radiusNum)}
            suffix="px"
            ariaLabel={t('properties.radius')}
            onCommit={(v) => {
              const n = parseFloat(v);
              if (Number.isFinite(n) && n >= 0) onApplyStyle({ borderRadius: `${n}px` });
            }}
          />
        </InspectorRow>

        {!showTextColor ? (
          <InspectorRow label={t('properties.opacity')}>
            <DraftInput
              value={String(opacityPct)}
              suffix="%"
              ariaLabel={t('properties.opacity')}
              onCommit={(v) => {
                const n = parseFloat(v);
                if (Number.isFinite(n)) onApplyStyle({ opacity: String((Math.min(100, Math.max(0, n)) / 100).toFixed(2)) });
              }}
            />
          </InspectorRow>
        ) : null}
      </div>
    </section>
  );
};
