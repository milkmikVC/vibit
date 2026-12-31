import { isSemanticLocked, itemLockKeys } from '@antielement/shared';
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useWorkbenchText } from '../workbenchMessages';
import { normalizeHex, RAMP_STEPS } from './paletteColorMath';
import {
  evaluateSemanticContrastPairs,
  SEMANTIC_TOKEN_KEYS,
  type NormalizedPaletteRamp,
  type SemanticTokenKey,
  type SemanticTokenSet,
} from './paletteHelpers';

interface SemanticContrastAndPreviewProps {
  ramps: NormalizedPaletteRamp[];
  semanticTokens: SemanticTokenSet;
  selectedSwatchKey: string | null;
  lockedItems: Set<string>;
  locked: boolean;
  busy: boolean;
  sectionFilter?: 'all' | 'semantic' | 'preview';
  onSelectToken: (itemKey: string, label: string, hex: string) => void;
  onUpdateSemanticToken: (
    theme: 'light' | 'dark',
    tokenKey: SemanticTokenKey,
    hex: string,
  ) => Promise<void>;
}

const SemanticTokenCell: React.FC<{
  theme: 'light' | 'dark';
  tokenKey: SemanticTokenKey;
  hex: string;
  ramps: NormalizedPaletteRamp[];
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  onChange: (nextHex: string) => void;
}> = ({ theme, tokenKey, hex, ramps, selected, disabled, onSelect, onChange }) => {
  const [draft, setDraft] = useState(hex);

  return (
    <div
      onClick={onSelect}
      className={`flex cursor-pointer items-center justify-between gap-2 rounded-[9px] px-2.5 py-1.5 transition-all ${
        selected
          ? 'bg-[#eef3ff] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.32)]'
          : 'bg-[#f6f8fb] hover:bg-[#eef1f7]'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation();
                setDraft(hex);
              }}
              className="h-5 w-5 shrink-0 cursor-pointer rounded-[5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)] disabled:cursor-not-allowed"
              style={{ backgroundColor: hex }}
              aria-label={`${theme} ${tokenKey}`}
            />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-64 space-y-2.5 rounded-[14px] p-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-mono text-[11.5px] font-semibold text-[#151923]">
              {theme}.{tokenKey}
            </div>
            {ramps.length > 0 ? (
              <div className="max-h-36 space-y-1.5 overflow-y-auto">
                {ramps.map((r) => (
                  <div key={r.id}>
                    <div className="mb-0.5 text-[10px] text-[#7c8596]">{r.name}</div>
                    <div className="grid grid-cols-11 gap-0.5">
                      {RAMP_STEPS.map((st) => {
                        const c = r.swatches[String(st)] ?? r.seed;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setDraft(c);
                              onChange(c);
                            }}
                            className="h-4 w-full cursor-pointer rounded-[3px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.1)]"
                            style={{ backgroundColor: c }}
                            title={`${r.name} ${st}: ${c}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="color"
                value={normalizeHex(draft) ?? hex}
                onChange={(e) => {
                  setDraft(e.target.value);
                  onChange(e.target.value);
                }}
                className="h-8 w-9 cursor-pointer rounded-[7px] border border-[rgba(15,23,42,0.1)] bg-white p-0.5"
              />
              <input
                type="text"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  const clean = normalizeHex(e.target.value);
                  if (clean) onChange(clean);
                }}
                className="h-8 flex-1 rounded-[8.5px] bg-[#eceff6] px-2.5 font-mono text-[12px] text-[#151923] outline-none focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
              />
            </div>
          </PopoverContent>
        </Popover>

        <span className="truncate font-mono text-[11.5px] font-medium text-[#1c2434]">
          {tokenKey}
        </span>
      </div>

      <span className="font-mono text-[11px] text-[#737c8e]">{hex.toUpperCase()}</span>
    </div>
  );
};

const LiveMiniUiSpecimenCard: React.FC<{
  title: string;
  tokens: Record<SemanticTokenKey, string>;
}> = ({ title, tokens }) => (
  <div
    className="flex flex-col justify-between rounded-[15px] border p-5 transition-colors"
    style={{
      backgroundColor: tokens.background,
      borderColor: tokens.border,
      color: tokens.foreground,
    }}
  >
    <div className="mb-3 flex items-center justify-between">
      <span
        className="text-[11px] font-semibold tracking-wider uppercase"
        style={{ color: tokens.muted }}
      >
        {title}
      </span>
      <span
        className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
        style={{
          backgroundColor: `${tokens.success}20`,
          color: tokens.success,
        }}
      >
        ● Live Tokens
      </span>
    </div>

    <div
      className="space-y-3 rounded-[12px] border p-4 shadow-2xs"
      style={{
        backgroundColor: tokens.surface,
        borderColor: tokens.border,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[15px] font-semibold tracking-[-0.015em]" style={{ color: tokens.foreground }}>
            Design, <em className="font-serif italic">just vibe it.</em>
          </div>
          <div className="mt-0.5 text-[11.5px]" style={{ color: tokens.muted }}>
            Perceptual OKLCH contrast &amp; surface hierarchy
          </div>
        </div>
        <span className="font-mono text-[14px] font-bold" style={{ color: tokens.accent }}>
          +28.4%
        </span>
      </div>

      <div
        className="flex items-center justify-between rounded-[9px] border px-3 py-1.5 text-[11.5px]"
        style={{
          backgroundColor: tokens.background,
          borderColor: tokens.border,
          color: tokens.muted,
        }}
      >
        <span>design-tokens@vibit.studio</span>
        <span className="font-mono text-[10.5px] font-medium" style={{ color: tokens.foreground }}>
          Verified
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5 text-[10.5px] font-medium">
          <span
            className="rounded-[6px] px-1.5 py-0.5"
            style={{ backgroundColor: `${tokens.warning}22`, color: tokens.warning }}
          >
            Pending 2
          </span>
          <span
            className="rounded-[6px] px-1.5 py-0.5"
            style={{ backgroundColor: `${tokens.danger}20`, color: tokens.danger }}
          >
            Alert 1
          </span>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-[8.5px] px-3 py-1.5 text-[11.5px] font-semibold text-white"
          style={{ backgroundColor: tokens.accent }}
        >
          <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5" />
          Deploy Theme
        </span>
      </div>
    </div>
  </div>
);

export const SemanticContrastAndPreview: React.FC<SemanticContrastAndPreviewProps> = ({
  ramps,
  semanticTokens,
  selectedSwatchKey,
  lockedItems,
  locked,
  busy,
  sectionFilter = 'all',
  onSelectToken,
  onUpdateSemanticToken,
}) => {
  const { wt } = useWorkbenchText();
  const [auditTheme, setAuditTheme] = useState<'light' | 'dark'>('light');
  const keys = itemLockKeys(lockedItems);

  const lightPairs = useMemo(
    () => evaluateSemanticContrastPairs(semanticTokens.light),
    [semanticTokens.light],
  );
  const darkPairs = useMemo(
    () => evaluateSemanticContrastPairs(semanticTokens.dark),
    [semanticTokens.dark],
  );

  const activePairs = auditTheme === 'light' ? lightPairs : darkPairs;
  const lowCount =
    lightPairs.filter((p) => p.lowContrast).length +
    darkPairs.filter((p) => p.lowContrast).length;

  const showSemantic = sectionFilter === 'all' || sectionFilter === 'semantic';
  const showPreview = sectionFilter === 'all' || sectionFilter === 'preview';

  return (
    <div className="space-y-7">
      {showSemantic ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="rounded-[15px] border border-[#e9ebf0] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#151923]">
                <Icon icon="lucide:pipette" className="h-4 w-4 text-[#2864eb]" />
                {wt('wb.palette.semanticTitle')}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-semibold text-[#707784]">
                  {wt('wb.palette.themeLight')}
                </div>
                {SEMANTIC_TOKEN_KEYS.map((key) => {
                  const itemKey = `semantic.light.${key}`;
                  const hex = semanticTokens.light[key];
                  return (
                    <SemanticTokenCell
                      key={itemKey}
                      theme="light"
                      tokenKey={key}
                      hex={hex}
                      ramps={ramps}
                      selected={selectedSwatchKey === itemKey}
                      disabled={locked || busy || isSemanticLocked(keys, 'light', key)}
                      onSelect={() => onSelectToken(itemKey, `Light · ${key}`, hex)}
                      onChange={(nextHex) => void onUpdateSemanticToken('light', key, nextHex)}
                    />
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11.5px] font-semibold text-[#707784]">
                  {wt('wb.palette.themeDark')}
                </div>
                {SEMANTIC_TOKEN_KEYS.map((key) => {
                  const itemKey = `semantic.dark.${key}`;
                  const hex = semanticTokens.dark[key];
                  return (
                    <SemanticTokenCell
                      key={itemKey}
                      theme="dark"
                      tokenKey={key}
                      hex={hex}
                      ramps={ramps}
                      selected={selectedSwatchKey === itemKey}
                      disabled={locked || busy || isSemanticLocked(keys, 'dark', key)}
                      onSelect={() => onSelectToken(itemKey, `Dark · ${key}`, hex)}
                      onChange={(nextHex) => void onUpdateSemanticToken('dark', key, nextHex)}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-[15px] border border-[#e9ebf0] bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13.5px] font-semibold text-[#151923]">
                  {wt('wb.palette.contrastTitle')}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    lowCount > 0
                      ? 'bg-[#fcebee] text-[#ad405f]'
                      : 'bg-[#e6f6ee] text-[#197045]'
                  }`}
                >
                  {lowCount > 0
                    ? wt('wb.palette.lowContrastCount', { count: lowCount })
                    : wt('wb.palette.allContrastPass')}
                </span>
              </div>

              <div className="inline-flex h-[28px] items-center gap-0.5 rounded-[8.5px] bg-[#eff2f7] p-0.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setAuditTheme('light')}
                  className={`h-[23px] cursor-pointer rounded-[6.5px] px-2.5 font-medium transition-all ${
                    auditTheme === 'light'
                      ? 'bg-white text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                      : 'text-[#687285] hover:text-[#151923]'
                  }`}
                >
                  {wt('wb.palette.themeLight')}
                </button>
                <button
                  type="button"
                  onClick={() => setAuditTheme('dark')}
                  className={`h-[23px] cursor-pointer rounded-[6.5px] px-2.5 font-medium transition-all ${
                    auditTheme === 'dark'
                      ? 'bg-white text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                      : 'text-[#687285] hover:text-[#151923]'
                  }`}
                >
                  {wt('wb.palette.themeDark')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activePairs.map((pair) => (
                <div
                  key={pair.id}
                  className={`flex items-center justify-between gap-2.5 rounded-[11px] p-2.5 ${
                    pair.lowContrast
                      ? 'bg-[#fcebee]/60 shadow-[inset_0_0_0_1px_rgba(173,64,95,0.28)]'
                      : 'bg-[#f6f8fb]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-[7px] text-[12.5px] font-semibold shadow-[inset_0_0_0_1px_rgba(15,23,42,0.1)]"
                      style={{
                        backgroundColor: pair.bgHex,
                        color: pair.fgHex,
                      }}
                    >
                      Aa
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-mono text-[11.5px] font-medium text-[#151923]">
                        {pair.fgKey} / {pair.bgKey}
                      </div>
                      <div className="font-mono text-[10.5px] text-[#737c8e] tabular-nums">
                        {pair.wcag.ratio}:1 · Lc {pair.apca.lc > 0 ? `+${pair.apca.lc}` : pair.apca.lc}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-[6px] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold ${
                      pair.lowContrast
                        ? 'bg-[#fcebee] text-[#ad405f]'
                        : 'bg-[#e6f6ee] text-[#197045]'
                    }`}
                  >
                    {pair.lowContrast ? 'LOW' : pair.wcag.level}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {showPreview ? (
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[#151923]">
            <Icon icon="lucide:layout-grid" className="h-4 w-4 text-[#2864eb]" />
            <span>{wt('wb.palette.previewTitle')}</span>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <LiveMiniUiSpecimenCard
              title={wt('wb.palette.themeLight')}
              tokens={semanticTokens.light}
            />
            <LiveMiniUiSpecimenCard
              title={wt('wb.palette.themeDark')}
              tokens={semanticTokens.dark}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
};
