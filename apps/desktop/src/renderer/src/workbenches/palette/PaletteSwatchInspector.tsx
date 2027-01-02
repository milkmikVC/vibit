import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import {
  copyTextToClipboard,
  triggerBrowserDownload,
  type ExtendedCommentItem,
} from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  computeApcaContrast,
  computeWcagContrast,
  formatHslCss,
  formatOklchCss,
  formatRgbCss,
  normalizeHex,
  pickReadableTextOn,
} from './paletteColorMath';
import {
  exportPaletteAsCssVariables,
  SEMANTIC_TOKEN_KEYS,
  serializePalettePayload,
  type NormalizedPalettePayload,
  type SemanticTokenKey,
} from './paletteHelpers';

interface PaletteSwatchInspectorProps {
  artifactId: string;
  payload: NormalizedPalettePayload;
  swatch: { itemKey: string; label: string; hex: string } | null;
  colorFormat: 'hex' | 'oklch';
  copiedPrompt: boolean;
  isLocked: boolean;
  comments: ExtendedCommentItem[];
  highlightedCommentId?: string | null;
  locked: boolean;
  busy: boolean;
  onChangeColorFormat: (fmt: 'hex' | 'oklch') => void;
  onToggleLock: () => Promise<void>;
  onAddComment: (text: string) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
  onClickImport: () => void;
  onCopyPrompt: () => void;
  onCopyCssVars: () => void;
  onCopyTailwindTheme: () => void;
  onExportZip: () => void;
  onSelectSemanticRef?: (itemKey: string, label: string, hex: string) => void;
  onNotify?: (message: string) => void;
}

function formatSemanticTokenLabel(key: SemanticTokenKey, isZh: boolean): string {
  const zh: Record<SemanticTokenKey, string> = {
    accent: '强调色',
    foreground: '主要文字',
    muted: '辅助文字',
    background: '页面背景',
    surface: '容器表面',
    border: '分隔边框',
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

export const PaletteSwatchInspector: React.FC<PaletteSwatchInspectorProps> = ({
  artifactId,
  payload,
  swatch,
  colorFormat,
  copiedPrompt,
  isLocked,
  comments,
  highlightedCommentId,
  locked,
  busy,
  onChangeColorFormat,
  onToggleLock,
  onAddComment,
  onOpenCommentsDrawer,
  onClickImport,
  onCopyPrompt,
  onCopyCssVars,
  onCopyTailwindTheme,
  onExportZip,
  onSelectSemanticRef,
  onNotify,
}) => {
  const { locale, wt } = useWorkbenchText();
  const isZh = locale === 'zh-CN';
  const [commentDraft, setCommentDraft] = useState('');
  const [showCommentsSection, setShowCommentsSection] = useState(false);

  useEffect(() => {
    if (highlightedCommentId && comments.some((c) => c.id === highlightedCommentId)) {
      setShowCommentsSection(true);
    }
  }, [highlightedCommentId, comments]);

  const semanticRefs = useMemo(() => {
    if (!swatch) return [];
    const targetHex = normalizeHex(swatch.hex) ?? swatch.hex.toLowerCase();
    const found: Array<{
      itemKey: string;
      tokenKey: SemanticTokenKey;
      theme: 'light' | 'dark';
      label: string;
      hex: string;
    }> = [];
    const seenKeys = new Set<SemanticTokenKey>();
    for (const key of SEMANTIC_TOKEN_KEYS) {
      const lightHex = payload.semanticTokens.light[key];
      if ((normalizeHex(lightHex) ?? lightHex.toLowerCase()) === targetHex) {
        seenKeys.add(key);
        found.push({
          itemKey: `semantic.light.${key}`,
          tokenKey: key,
          theme: 'light',
          label: formatSemanticTokenLabel(key, isZh),
          hex: lightHex,
        });
      }
    }
    for (const key of SEMANTIC_TOKEN_KEYS) {
      if (seenKeys.has(key)) continue;
      const darkHex = payload.semanticTokens.dark[key];
      if ((normalizeHex(darkHex) ?? darkHex.toLowerCase()) === targetHex) {
        found.push({
          itemKey: `semantic.dark.${key}`,
          tokenKey: key,
          theme: 'dark',
          label: `${formatSemanticTokenLabel(key, isZh)} (${isZh ? '暗色' : 'Dark'})`,
          hex: darkHex,
        });
      }
    }
    return found;
  }, [swatch, payload.semanticTokens, isZh]);

  if (!swatch) {
    return (
      <aside className="ae-layered-inspector flex w-full shrink-0 flex-col bg-transparent px-6 pt-8 pb-7 lg:w-[320px] lg:overflow-y-auto">
        <div className="my-auto py-12 text-center text-[13px] text-[#7c8596]">
          {wt('wb.common.noSelection')}
        </div>
      </aside>
    );
  }

  const inkOnSwatch = pickReadableTextOn(swatch.hex);
  const hexValue = swatch.hex.toUpperCase();
  const rgbValue = formatRgbCss(swatch.hex);
  const hslValue = formatHslCss(swatch.hex);
  const oklchValue = formatOklchCss(swatch.hex);

  const whiteContrast = computeWcagContrast('#ffffff', swatch.hex);
  const whiteApca = computeApcaContrast('#ffffff', swatch.hex);
  const blackContrast = computeWcagContrast('#000000', swatch.hex);
  const blackApca = computeApcaContrast('#000000', swatch.hex);

  const copyFormat = (label: string, val: string) => {
    void copyTextToClipboard(val).then((ok) => {
      if (ok) {
        onNotify?.(wt('wb.common.copied', { label: `${label} (${val})` }));
      }
    });
  };

  return (
    <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col bg-transparent px-6 pt-8 pb-7 lg:w-[320px]">
      {/* Header: "Azure 600" on left + ··· Popover button on right */}
      <div className="mb-5 flex h-[40px] items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-[19px] font-semibold tracking-[-0.02em] text-[#151821] dark:text-foreground">
            {swatch.label}
          </h2>
          {isLocked ? (
            <span
              title={wt('wb.common.lockedBadge')}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8f0ff] text-[#2864eb]"
            >
              <Icon icon="vibit-solid:lock" className="h-3 w-3" />
            </span>
          ) : null}
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={isZh ? '更多色板操作' : 'More palette actions'}
              className="-mr-1.5 inline-grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-[10px] text-[#5d6471] transition-colors hover:bg-[#111827]/[0.05] hover:text-[#15171d] data-[state=open]:bg-[#2864eb]/[0.08] data-[state=open]:text-[#2864eb]"
            >
              <Icon icon="vibit-solid:more" className="h-5 w-5" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-60 rounded-[16px] border border-[rgba(20,31,53,0.08)] bg-white p-1.5 text-[#15171d] shadow-[0_12px_35px_rgba(17,28,52,0.14),0_1px_3px_rgba(24,34,57,0.05)]"
          >
            <div className="flex items-center justify-between px-3 py-1.5 text-[12.5px]">
              <span className="text-[#707784]">{isZh ? '第三行色值' : 'Color Space'}</span>
              <div className="inline-flex h-[26px] items-center gap-0.5 rounded-[8px] bg-[#eff1f6] p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeColorFormat('hex')}
                  className={`h-[22px] cursor-pointer rounded-[6px] px-2 font-medium ${
                    colorFormat === 'hex' ? 'bg-white text-[#15171d] shadow-2xs' : 'text-[#687285]'
                  }`}
                >
                  HSL
                </button>
                <button
                  type="button"
                  onClick={() => onChangeColorFormat('oklch')}
                  className={`h-[22px] cursor-pointer rounded-[6px] px-2 font-medium ${
                    colorFormat === 'oklch'
                      ? 'bg-white text-[#15171d] shadow-2xs'
                      : 'text-[#687285]'
                  }`}
                >
                  OKLCH
                </button>
              </div>
            </div>

            <hr className="my-1 border-t border-[#e9ebf0]" />

            <button
              type="button"
              disabled={locked || busy}
              onClick={() => void onToggleLock()}
              className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon
                icon={isLocked ? 'vibit-solid:unlock' : 'vibit-solid:lock'}
                className="h-4 w-4 text-[#555d6d]"
              />
              <span>{isLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCommentsSection((prev) => !prev)}
              className="flex h-[34px] w-full cursor-pointer items-center justify-between rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon icon="vibit-solid:comment" className="h-4 w-4 text-[#555d6d]" />
                <span>{wt('wb.common.addComment')}</span>
              </span>
              {comments.length > 0 ? (
                <span className="font-mono text-[11px] text-[#2864eb]">{comments.length}</span>
              ) : null}
            </button>

            <hr className="my-1 border-t border-[#e9ebf0]" />

            <button
              type="button"
              disabled={locked || busy}
              onClick={onClickImport}
              className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="vibit-solid:export" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.palette.importTokens')}</span>
            </button>

            <button
              type="button"
              onClick={onCopyPrompt}
              className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb]"
            >
              <Icon
                icon={copiedPrompt ? 'vibit-solid:check' : 'vibit-solid:spark'}
                className="h-4 w-4 text-[#2864eb]"
              />
              <span>{copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}</span>
            </button>

            <button
              type="button"
              disabled={!payload.hasExplicitContent}
              onClick={onCopyTailwindTheme}
              className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:opacity-45"
            >
              <Icon icon="vibit-solid:code" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.palette.copyTailwind')}</span>
            </button>

            <hr className="my-1 border-t border-[#e9ebf0]" />

            <button
              type="button"
              disabled={!payload.hasExplicitContent}
              onClick={() =>
                triggerBrowserDownload(
                  `${artifactId}-tokens.css`,
                  exportPaletteAsCssVariables(payload),
                  'text/css;charset=utf-8',
                )
              }
              className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:opacity-45"
            >
              <Icon icon="vibit-solid:download" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.palette.downloadCss')}</span>
            </button>
            <button
              type="button"
              disabled={!payload.hasExplicitContent}
              onClick={() =>
                triggerBrowserDownload(
                  `${artifactId}-tokens.json`,
                  JSON.stringify(serializePalettePayload(payload), null, 2),
                  'application/json;charset=utf-8',
                )
              }
              className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:opacity-45"
            >
              <Icon icon="vibit-solid:braces" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.palette.downloadJson')}</span>
            </button>
            <button
              type="button"
              disabled={!payload.hasExplicitContent || busy}
              onClick={onExportZip}
              className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:opacity-45"
            >
              <Icon icon="vibit-solid:archive" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.common.exportZip')}</span>
            </button>
          </PopoverContent>
        </Popover>
      </div>

      {/* Large Rounded Color Hero Card (.bigcolor) */}
      <div
        className="relative flex h-[156px] w-full shrink-0 items-end justify-between overflow-hidden rounded-[16px] p-5 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06),0_10px_24px_-10px_rgba(15,23,42,0.2)]"
        style={{ backgroundColor: swatch.hex, color: inkOnSwatch }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage: 'radial-gradient(circle, currentColor 1.2px, transparent 1.4px)',
            backgroundSize: '7px 7px',
            WebkitMaskImage:
              'radial-gradient(78% 120% at 105% -23%, black 23%, transparent 92%)',
            maskImage: 'radial-gradient(78% 120% at 105% -23%, black 23%, transparent 92%)',
          }}
        />
        <span className="relative font-serif text-[66px] leading-[0.76] font-normal tracking-[-0.03em]">
          Aa
        </span>
        <span className="relative font-mono text-[14px] font-medium tracking-[0.01em]">
          {hexValue}
        </span>
      </div>

      {/* Clean Hairline Copyable Format Rows (HEX / RGB / HSL or OKLCH) */}
      <div className="border-b border-[#e8ebf2] py-3.5 dark:border-border">
        {[
          { label: 'HEX', value: hexValue },
          { label: 'RGB', value: rgbValue },
          colorFormat === 'oklch'
            ? { label: 'OKLCH', value: oklchValue }
            : { label: 'HSL', value: hslValue },
        ].map((fmt) => (
          <button
            key={fmt.label}
            type="button"
            onClick={() => copyFormat(fmt.label, fmt.value)}
            className="-mx-2 flex h-[37px] w-[calc(100%+16px)] cursor-pointer items-center gap-2 rounded-[10px] px-2 text-left transition-colors hover:bg-white dark:hover:bg-surface"
          >
            <span className="w-12 shrink-0 text-[12px] font-medium text-[#737b88]">
              {fmt.label}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[13.5px] font-medium tracking-[0.01em] text-[#15171d] dark:text-foreground">
              {fmt.value}
            </span>
            <Icon icon="vibit-solid:copy" className="h-3.5 w-3.5 shrink-0 text-[#8e98a7]" />
          </button>
        ))}
      </div>

      {/* 文字对比度 Section (WCAG & APCA real contrast math) */}
      <section
        aria-label="WCAG Contrast"
        className="border-b border-[#e8ebf2] py-4 dark:border-border"
      >
        <h3 className="mb-2.5 text-[13.5px] font-semibold text-[#15171d] dark:text-foreground">
          {isZh ? '文字对比度' : 'Text Contrast'}
        </h3>
        <div className="space-y-1">
          {[
            {
              key: 'white',
              label: isZh ? '白色文字' : 'White Text',
              fg: '#ffffff',
              wcag: whiteContrast,
              apca: whiteApca,
            },
            {
              key: 'black',
              label: isZh ? '黑色文字' : 'Black Text',
              fg: '#000000',
              wcag: blackContrast,
              apca: blackApca,
            },
          ].map((row) => {
            const isAaa = row.wcag.ratio >= 7.0;
            const isAa = row.wcag.ratio >= 4.5;
            const isLarge = !isAa && row.wcag.ratio >= 3.0;
            const badgeLabel = isAaa
              ? 'AAA'
              : isAa
                ? 'AA'
                : isLarge
                  ? isZh
                    ? '大字'
                    : 'Large'
                  : isZh
                    ? '不足'
                    : 'Low';

            return (
              <div key={row.key} className="flex h-[40px] items-center gap-2.5 text-[13px]">
                <span
                  className="inline-flex h-[28px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-[12.5px] font-semibold shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]"
                  style={{ backgroundColor: swatch.hex, color: row.fg }}
                >
                  Aa
                </span>
                <span className="text-[#616a7b]">{row.label}</span>
                <span className="ml-auto font-mono text-[13px] font-medium tabular-nums text-[#15171d] dark:text-foreground">
                  {row.wcag.ratio.toFixed(2)} : 1
                </span>
                <small
                  title={`WCAG ${row.wcag.ratio.toFixed(2)}:1 (${row.wcag.level}) · APCA Lc ${Math.round(row.apca.absLc)}`}
                  className={`min-w-[39px] rounded-[6px] px-1.5 py-0.5 text-center text-[11px] leading-[18px] font-semibold ${
                    isAa
                      ? 'bg-[#e6f6ee] text-[#197045]'
                      : isLarge
                        ? 'bg-[#eef1f5] text-[#596578]'
                        : 'bg-[#fcebee] text-[#ad405f]'
                  }`}
                >
                  {badgeLabel}
                </small>
              </div>
            );
          })}
        </div>
      </section>

      {/* 语义色引用 Section */}
      <section className="py-4">
        <h3 className="mb-2.5 text-[13.5px] font-semibold text-[#15171d] dark:text-foreground">
          {isZh ? '语义色引用' : 'Semantic References'}
        </h3>
        {semanticRefs.length > 0 ? (
          <div className="space-y-1.5">
            {semanticRefs.map((ref) => (
              <button
                key={ref.itemKey}
                type="button"
                onClick={() => {
                  onSelectSemanticRef?.(ref.itemKey, ref.label, ref.hex);
                  copyFormat(ref.label, `var(--color-${ref.tokenKey})`);
                }}
                className="-mx-1.5 flex w-[calc(100%+12px)] cursor-pointer items-center gap-2.5 rounded-[9px] px-1.5 py-1 text-left text-[13px] text-[#525b6d] transition-colors hover:bg-white hover:text-[#15171d]"
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-[5px] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
                  style={{ backgroundColor: ref.hex }}
                />
                <span className="truncate font-medium">{ref.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="text-[12.5px] text-[#8a909b]">
            {isZh ? '暂未关联语义色变量' : 'No semantic token references'}
          </div>
        )}
      </section>

      {/* Full-Width #2864eb Rounded Pill CTA: [📋 复制 CSS 变量] */}
      <button
        type="button"
        disabled={!payload.hasExplicitContent}
        onClick={onCopyCssVars}
        className="mt-1 inline-flex h-[39px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[13px] bg-[#2864eb] px-4 text-[13.5px] font-semibold text-white shadow-[0_1px_2px_rgba(20,56,145,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#1e54d4] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Icon icon="vibit-solid:copy" className="h-4 w-4" />
        <span>{isZh ? '复制 CSS 变量' : 'Copy CSS Variables'}</span>
      </button>

      {/* Collapsible Pinpoint Comments Section (shown when swatch has comments or opened from ···) */}
      {showCommentsSection || comments.length > 0 ? (
        <section className="mt-4 border-t border-[#e8ebf2] pt-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-[12.5px] font-semibold text-[#151923]">
              {wt('wb.common.comments')} ({comments.length})
            </h3>
            {onOpenCommentsDrawer && comments.length > 0 ? (
              <button
                type="button"
                onClick={onOpenCommentsDrawer}
                className="cursor-pointer text-[11.5px] font-medium text-[#2864eb] hover:underline"
              >
                {wt('wb.common.openDrawer')}
              </button>
            ) : null}
          </div>

          {comments.length > 0 ? (
            <div className="mb-2 space-y-1.5">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-[9px] px-2.5 py-2 text-[12px] leading-relaxed ${
                    c.id === highlightedCommentId
                      ? 'bg-[#e9f0ff] text-[#151923] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.35)]'
                      : 'bg-white text-[#2b3445] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.06)]'
                  }`}
                >
                  {c.body}
                </div>
              ))}
            </div>
          ) : null}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const text = commentDraft.trim();
              if (!text || busy) return;
              await onAddComment(text);
              setCommentDraft('');
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder={wt('wb.common.commentPlaceholder')}
              className="h-8 min-w-0 flex-1 rounded-[9px] bg-white px-2.5 text-[12px] text-[#151923] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.08)] outline-none placeholder:text-[#8891a2] focus:ring-[1.5px] focus:ring-[#2864eb]"
            />
            <button
              type="submit"
              disabled={!commentDraft.trim() || busy}
              aria-label={wt('wb.common.addComment')}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-[#2864eb] px-2.5 text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon icon="lucide:send-horizontal" className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      ) : null}
    </aside>
  );
};
