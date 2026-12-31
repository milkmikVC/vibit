import { isSemanticLocked, itemLockKeys } from '@antielement/shared';
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useWorkbenchText } from '../workbenchMessages';
import { normalizeHex, pickReadableTextOn, RAMP_STEPS } from './paletteColorMath';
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

function getSemanticRoleName(key: SemanticTokenKey, isZh: boolean): string {
  const zh: Record<SemanticTokenKey, string> = {
    accent: '强调色',
    foreground: '主要文字',
    muted: '辅助文字',
    background: '页面背景',
    surface: '次级表面',
    border: '分隔线',
    success: '成功状态',
    warning: '警示状态',
    danger: '危险状态',
  };
  const en: Record<SemanticTokenKey, string> = {
    accent: 'Accent',
    foreground: 'Foreground',
    muted: 'Muted',
    background: 'Background',
    surface: 'Surface',
    border: 'Border',
    success: 'Success',
    warning: 'Warning',
    danger: 'Danger',
  };
  return isZh ? zh[key] : en[key];
}

const SemanticSwatchButton: React.FC<{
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

  // Check if hex matches a known ramp swatch for a clean "Azure 600" style reference label
  const matchedRampName = useMemo(() => {
    const clean = normalizeHex(hex) ?? hex.toLowerCase();
    for (const r of ramps) {
      for (const st of RAMP_STEPS) {
        const sw = r.swatches[String(st)];
        if (sw && (normalizeHex(sw) ?? sw.toLowerCase()) === clean) {
          return `${r.name} ${st}`;
        }
      }
    }
    return null;
  }, [hex, ramps]);

  return (
    <div
      onClick={onSelect}
      className={`inline-flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 transition-colors ${
        selected
          ? 'bg-[#f2f6ff] text-[#2864eb] shadow-[inset_0_0_0_1.2px_#2864eb]'
          : 'hover:bg-[#f5f6fa]'
      }`}
    >
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              setDraft(hex);
            }}
            className="h-[22px] w-[22px] shrink-0 cursor-pointer rounded-[6px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)] disabled:cursor-not-allowed"
            style={{ backgroundColor: hex }}
            aria-label={`${theme} ${tokenKey}`}
          />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-64 space-y-2.5 rounded-[15px] border border-[rgba(20,31,53,0.08)] bg-white p-3.5 shadow-[0_12px_35px_rgba(17,28,52,0.14)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="font-mono text-[11.5px] font-semibold text-[#151923]">
            {theme}.{tokenKey}
          </div>
          {ramps.length > 0 ? (
            <div className="max-h-40 space-y-1.5 overflow-y-auto">
              {ramps.map((r) => (
                <div key={r.id}>
                  <div className="mb-0.5 text-[10.5px] text-[#7c8596]">{r.name}</div>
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
              className="h-8 flex-1 rounded-[8.5px] bg-[#f3f5f9] px-2.5 font-mono text-[12px] text-[#151923] outline-none focus:bg-white focus:ring-[1.5px] focus:ring-[#2864eb]"
            />
          </div>
        </PopoverContent>
      </Popover>

      <div className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] font-medium text-[#15171d]">
          {matchedRampName ?? hex.toUpperCase()}
        </span>
        {matchedRampName ? (
          <span className="font-mono text-[11px] text-[#838b98]">{hex.toUpperCase()}</span>
        ) : null}
      </div>
    </div>
  );
};

const ApplicationSpecimenCard: React.FC<{
  title: string;
  isDark: boolean;
  tokens: Record<SemanticTokenKey, string>;
}> = ({ title, isDark, tokens }) => {
  const accentText = pickReadableTextOn(tokens.accent);
  return (
    <div
      className="flex flex-col justify-between rounded-[16px] border p-7 transition-colors"
      style={{
        backgroundColor: isDark ? '#141721' : tokens.surface,
        borderColor: tokens.border,
        color: tokens.foreground,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[19px] font-bold tracking-[-0.04em]">
          <span
            className="inline-block h-3.5 w-3.5 rounded-[4px]"
            style={{ backgroundColor: tokens.accent }}
          />
          <span>vibit</span>
        </div>
        <span
          className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: `${tokens.accent}18`,
            color: tokens.accent,
          }}
        >
          {title}
        </span>
      </div>

      <div className="my-12">
        <div
          className="text-[clamp(32px,3.6vw,52px)] leading-[1.04] font-semibold tracking-[-0.045em]"
          style={{ color: tokens.foreground }}
        >
          Design, <em className="font-serif font-normal italic">just vibe it.</em>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed" style={{ color: tokens.muted }}>
          Perceptual OKLCH ramps, semantic surface elevation, and accessible contrast pairs.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-2 rounded-[10px] px-4 py-2.5 text-[13px] font-semibold"
          style={{ backgroundColor: tokens.accent, color: accentText }}
        >
          <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4" />
          <span>Download vibit</span>
        </span>

        <div className="flex items-center gap-1.5 text-[11px] font-medium">
          <span
            className="rounded-[6px] px-2 py-1"
            style={{ backgroundColor: `${tokens.success}20`, color: tokens.success }}
          >
            AA Ready
          </span>
          <span
            className="rounded-[6px] px-2 py-1"
            style={{ backgroundColor: `${tokens.warning}20`, color: tokens.warning }}
          >
            Synced
          </span>
        </div>
      </div>
    </div>
  );
};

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
  const { locale, wt } = useWorkbenchText();
  const isZh = locale === 'zh-CN';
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
    <div className="space-y-8">
      {showSemantic ? (
        <div className="space-y-8">
          {/* Clean 3-Column Semantic Token Table (.semrow) */}
          <div>
            <div className="grid h-[42px] grid-cols-[1.25fr_1fr_1fr] items-center border-b border-[#e9ebf0] text-[13px] text-[#707784]">
              <span>{isZh ? '语义变量' : 'Semantic Token'}</span>
              <span>{wt('wb.palette.themeLight')}</span>
              <span>{wt('wb.palette.themeDark')}</span>
            </div>
            <div>
              {SEMANTIC_TOKEN_KEYS.map((key) => {
                const lightKey = `semantic.light.${key}`;
                const darkKey = `semantic.dark.${key}`;
                const lightHex = semanticTokens.light[key];
                const darkHex = semanticTokens.dark[key];
                const roleLabel = getSemanticRoleName(key, isZh);

                return (
                  <div
                    key={key}
                    className="grid min-h-[64px] grid-cols-[1.25fr_1fr_1fr] items-center gap-3 border-b border-[#e9ebf0] py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-semibold text-[#15171d]">
                        {roleLabel}
                      </div>
                      <code className="font-mono text-[11.5px] text-[#838b98]">
                        --color-{key}
                      </code>
                    </div>

                    <div>
                      <SemanticSwatchButton
                        theme="light"
                        tokenKey={key}
                        hex={lightHex}
                        ramps={ramps}
                        selected={selectedSwatchKey === lightKey}
                        disabled={locked || busy || isSemanticLocked(keys, 'light', key)}
                        onSelect={() =>
                          onSelectToken(lightKey, `${roleLabel} · ${isZh ? '浅色' : 'Light'}`, lightHex)
                        }
                        onChange={(nextHex) => void onUpdateSemanticToken('light', key, nextHex)}
                      />
                    </div>

                    <div>
                      <SemanticSwatchButton
                        theme="dark"
                        tokenKey={key}
                        hex={darkHex}
                        ramps={ramps}
                        selected={selectedSwatchKey === darkKey}
                        disabled={locked || busy || isSemanticLocked(keys, 'dark', key)}
                        onSelect={() =>
                          onSelectToken(darkKey, `${roleLabel} · ${isZh ? '暗色' : 'Dark'}`, darkHex)
                        }
                        onChange={(nextHex) => void onUpdateSemanticToken('dark', key, nextHex)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* WCAG AA/AAA & APCA Contrast Audit Matrix */}
          <section className="rounded-[16px] border border-[#e9ebf0] bg-[#fafbfd] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[14px] font-semibold text-[#151923]">
                  {wt('wb.palette.contrastTitle')}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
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

              <div className="inline-flex h-[30px] items-center gap-0.5 rounded-[9px] bg-[#eef0f4] p-[3px] text-[12px]">
                <button
                  type="button"
                  onClick={() => setAuditTheme('light')}
                  className={`h-[24px] cursor-pointer rounded-[7px] px-2.5 font-medium transition-all ${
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
                  className={`h-[24px] cursor-pointer rounded-[7px] px-2.5 font-medium transition-all ${
                    auditTheme === 'dark'
                      ? 'bg-white text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                      : 'text-[#687285] hover:text-[#151923]'
                  }`}
                >
                  {wt('wb.palette.themeDark')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {activePairs.map((pair) => (
                <div
                  key={pair.id}
                  className={`flex items-center justify-between gap-2.5 rounded-[12px] bg-white p-3 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)] ${
                    pair.lowContrast ? 'ring-1 ring-[#ad405f]/30' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex h-8 w-9 shrink-0 items-center justify-center rounded-[7px] text-[12.5px] font-semibold shadow-[inset_0_0_0_1px_rgba(15,23,42,0.1)]"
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <ApplicationSpecimenCard
            title={wt('wb.palette.themeLight')}
            isDark={false}
            tokens={semanticTokens.light}
          />
          <ApplicationSpecimenCard
            title={wt('wb.palette.themeDark')}
            isDark={true}
            tokens={semanticTokens.dark}
          />
        </div>
      ) : null}
    </div>
  );
};
