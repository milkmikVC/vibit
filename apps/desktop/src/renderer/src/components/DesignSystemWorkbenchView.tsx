import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { ArtifactDetail, ArtifactMeta, ProjectManifest } from '@antielement/shared';
import { useI18n } from '../i18n';
import { renderMarkdownToSafeHtml } from '../lib/markdownRenderer';
import { deriveShortBrandWord } from '../workbenches/logo/logoHelpers';
import { VibitVectorMark } from '../workbenches/logo/LogoMatrixAndInspector';
import { copyTextToClipboard } from '../workbenches/sharedWorkbenchTypes';
import {
  buildExportCssVariablesBlock, collectGuideMarkdownDocs, deriveOverviewPaletteSwatches,
  extractColorTokenRows, extractTypeScaleRows, formatDsUpdatedTime,
  hydrateLinkedPaletteForDesignSystem, parseLinkedPaletteFromBundle,
  resolveDesignSystemUsageArtifacts, resolveLinkedFoundations,
  type DesignSystemBoardTab, type DesignSystemPackageResponse, type LinkedAssetsResponse,
  type ResolvedDsColorTokenRow,
} from './designSystemWorkbenchHelpers';
import {
  DesignSystemTokenEditorPopover, resolveLinkedPaletteSwatch,
  useActiveDesignSystemLinkedPalette, type DsEditorColorState,
} from './DesignSystemTokenEditorPopover';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

export type { DesignSystemPackageResponse, LinkedAssetsResponse };

export interface DesignSystemWorkbenchViewProps {
  project: ProjectManifest; artifact: ArtifactDetail; dsState: DesignSystemPackageResponse | null;
  loading: boolean; locked: boolean; linkedAssets?: LinkedAssetsResponse | null;
  usageArtifacts?: ArtifactMeta[]; onOpenArtifactTab: (projectId: string, artifactId: string) => void;
  onOpenManageLinks?: () => void; onCommitColorToken?: (cssVar: string, nextValue: string) => Promise<void> | void;
  onViewSourceCanvas: () => void; onNotify?: (message: string) => void;
}

const BENTO_CARD_CLASS =
  'group flex cursor-pointer flex-col gap-3 rounded-[16px] border border-[#e6e9f0] bg-white p-2.5 pb-3.5 text-left transition-all duration-180 hover:-translate-y-0.5 hover:border-[#b8cbf2] hover:shadow-[0_8px_20px_-8px_rgba(22,42,92,0.09),0_1px_3px_rgba(15,26,48,0.04)]';

export const DesignSystemWorkbenchView: React.FC<DesignSystemWorkbenchViewProps> = ({
  project, artifact, dsState, loading, locked, linkedAssets, usageArtifacts,
  onOpenArtifactTab, onOpenManageLinks, onCommitColorToken, onViewSourceCanvas, onNotify,
}) => {
  const { locale } = useI18n();
  const isZh = locale === 'zh-CN';
  const boardRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<DesignSystemBoardTab>('overview');
  const [liveTokenOverrides, setLiveTokenOverrides] = useState<Record<string, string>>({});
  const [activeColorEditor, setActiveColorEditor] = useState<DsEditorColorState | null>(null);
  const [boardSize, setBoardSize] = useState({ width: 960, height: 760 });
  const [copiedCss, setCopiedCss] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [demoSwitchOn, setDemoSwitchOn] = useState(true);
  const [demoSegIdx, setDemoSegIdx] = useState(0);

  useEffect(() => { setLiveTokenOverrides({}); setActiveColorEditor(null); }, [artifact.meta.id, artifact.meta.updatedAt]);
  useEffect(() => { void hydrateLinkedPaletteForDesignSystem(project, artifact, linkedAssets); }, [artifact, linkedAssets, project]);

  const storeLinkedPalette = useActiveDesignSystemLinkedPalette();
  const linkedFoundations = useMemo(() => resolveLinkedFoundations(project, artifact, linkedAssets, isZh), [artifact, isZh, linkedAssets, project]);
  const linkedPaletteEntry = useMemo(() => linkedFoundations.find((f) => f.kind === 'palette') ?? null, [linkedFoundations]);
  const activeLinkedPalette = useMemo(() => {
    if (storeLinkedPalette && storeLinkedPalette.swatches.length > 0) return storeLinkedPalette;
    return linkedPaletteEntry ? parseLinkedPaletteFromBundle(linkedAssets, linkedPaletteEntry.title) : null;
  }, [linkedAssets, linkedPaletteEntry, storeLinkedPalette]);

  const colorRows = useMemo(() => extractColorTokenRows(dsState, artifact.html, isZh, liveTokenOverrides), [artifact.html, dsState, isZh, liveTokenOverrides]);
  const typeRows = useMemo(() => extractTypeScaleRows(dsState, isZh), [dsState, isZh]);
  const overviewSwatches = useMemo(() => deriveOverviewPaletteSwatches(activeLinkedPalette, colorRows), [activeLinkedPalette, colorRows]);
  const resolvedUsages = useMemo(() => resolveDesignSystemUsageArtifacts(project, artifact, usageArtifacts), [artifact, project, usageArtifacts]);
  const guideDocs = useMemo(() => collectGuideMarkdownDocs(dsState, artifact.meta.title), [artifact.meta.title, dsState]);
  const currentGuide = guideDocs.find((d) => d.id === activeGuideId) ?? guideDocs[0]!;
  const renderedGuideHtml = useMemo(() => renderMarkdownToSafeHtml(currentGuide.content).html, [currentGuide.content]);

  const pkg = dsState?.package ?? null;
  const versionLabel = `${pkg?.tokens?.version ?? pkg?.schemaVersion ?? 1}.0`;
  const tagline = pkg?.tagline?.trim() || 'Foundations & Components';
  const updatedTimeLabel = formatDsUpdatedTime(pkg?.lastChange?.at ?? pkg?.syncedAt ?? artifact.meta.updatedAt, isZh);
  const shortBrand = deriveShortBrandWord(artifact.meta.title.replace(/design\s*system|设计系统/gi, '').trim() || project.name || 'vibit');
  const accentHex = colorRows.find((r) => r.cssVar === '--accent' || r.cssVar === '--primary')?.hex ?? '#2864EB';

  const handleOpenColorRowEditor = (row: ResolvedDsColorTokenRow, e: React.MouseEvent<HTMLElement>) => {
    if (locked) return;
    if (activeColorEditor?.tokenName === row.cssVar) {
      setActiveColorEditor(null);
      return;
    }
    const boardEl = boardRef.current;
    const rowEl = e.currentTarget.closest('[data-ds-token-row]') as HTMLElement | null;
    if (boardEl && rowEl) {
      const bRect = boardEl.getBoundingClientRect();
      const rRect = rowEl.getBoundingClientRect();
      setBoardSize({ width: Math.max(420, boardEl.clientWidth), height: Math.max(460, boardEl.clientHeight) });
      const anchorLeft = Math.max(24, rRect.right - bRect.left - 420);
      const anchorTop = rRect.top - bRect.top + boardEl.scrollTop;
      setActiveColorEditor({
        editorKind: 'color',
        tokenName: row.cssVar,
        tokenLabel: row.label,
        value: row.rawValue,
        rect: {
          left: anchorLeft, top: Math.max(64, anchorTop - 24),
          right: anchorLeft + 120, bottom: Math.max(80, anchorTop - 8),
          width: 120, height: 32,
        },
      });
      return;
    }
    setActiveColorEditor({
      editorKind: 'color', tokenName: row.cssVar, tokenLabel: row.label, value: row.rawValue,
      rect: { left: 260, top: 140, right: 380, bottom: 170, width: 120, height: 30 },
    });
  };

  const handleCopyAllCssVars = async () => {
    const ok = await copyTextToClipboard(buildExportCssVariablesBlock(colorRows, dsState));
    if (ok) {
      setCopiedCss(true);
      onNotify?.(isZh ? '已复制 CSS 变量' : 'Copied CSS variables');
      window.setTimeout(() => setCopiedCss(false), 2000);
    }
  };

  const handleFoundationCardClick = (kind: 'palette' | 'font' | 'logo' | 'icon') => {
    const linked = linkedFoundations.find((f) => f.kind === kind);
    if (linked) {
      onOpenArtifactTab(project.id, linked.artifactId);
      return;
    }
    setActiveTab(kind === 'palette' || kind === 'font' ? 'tokens' : 'components');
  };

  const navTabs: ReadonlyArray<{ id: DesignSystemBoardTab; label: string }> = [
    { id: 'overview', label: isZh ? '概览' : 'Overview' },
    { id: 'tokens', label: isZh ? '设计变量' : 'Tokens' },
    { id: 'components', label: isZh ? '组件' : 'Components' },
    { id: 'guide', label: isZh ? '使用指南' : 'Guidelines' },
  ];
  const firstUsage = resolvedUsages[0] ?? null;

  return (
    <div className="ae-layered-workspace flex h-full min-h-0 w-full flex-col bg-[linear-gradient(180deg,#f8f9fc_0%,#f7f8fb_100%)] text-[#15171d] lg:flex-row">
      {/* Left Foreground White Board */}
      <div ref={boardRef} className="ae-layered-board is-split ae-scroll-y relative z-10 flex min-h-0 min-w-0 flex-1 flex-col bg-white px-6 pb-10 lg:rounded-r-[15px] lg:border-r lg:border-[rgba(15,26,48,0.07)] lg:px-10 lg:shadow-[8px_0_22px_-8px_rgba(15,26,48,0.065),2px_0_6px_-1px_rgba(15,26,48,0.035)]">
        <header className="shrink-0 pt-7">
          <div className="flex items-center justify-between gap-4">
            <h1 className="min-w-0 flex-1">
              <Popover>
                <PopoverTrigger asChild>
                  <button type="button" className="group -ml-2 inline-flex max-w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2 py-1 text-left transition-colors hover:bg-[#111827]/4">
                    <span className="whitespace-nowrap text-[28px] leading-[1.22] font-semibold tracking-[-0.035em] text-[#15171d] sm:text-[32px]">
                      {artifact.meta.title}
                    </span>
                    <Icon icon="vibit-solid:chevron-down" className="h-[18px] w-[18px] shrink-0 text-[#9096a1] transition-all group-hover:translate-y-[1px] group-hover:text-[#2864eb]" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-60 space-y-1 rounded-[15px] p-1.5 text-[13px]">
                  <button type="button" onClick={onViewSourceCanvas} className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[#1c2434] hover:bg-[#f3f5f9]">
                    <Icon icon="vibit-solid:code" className="h-4 w-4 text-[#5c6577]" />
                    <span>{isZh ? '查看源码画板' : 'View Source Canvas'}</span>
                  </button>
                  {onOpenManageLinks ? (
                    <button type="button" onClick={onOpenManageLinks} className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[#1c2434] hover:bg-[#f3f5f9]">
                      <Icon icon="vibit-solid:link" className="h-4 w-4 text-[#2864eb]" />
                      <span>{isZh ? '管理关联资产' : 'Manage Linked Assets'}</span>
                    </button>
                  ) : null}
                  <button type="button" onClick={() => void handleCopyAllCssVars()} className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[#1c2434] hover:bg-[#f3f5f9]">
                    <Icon icon="vibit-solid:copy" className="h-4 w-4 text-[#5c6577]" />
                    <span>{isZh ? '复制 CSS 变量' : 'Copy CSS Variables'}</span>
                  </button>
                </PopoverContent>
              </Popover>
            </h1>

            <button type="button" onClick={onViewSourceCanvas} className="inline-flex h-[37px] shrink-0 cursor-pointer items-center gap-2 rounded-[16px] bg-[#15171c] px-4 text-[13.5px] font-medium whitespace-nowrap text-white transition-all hover:bg-[#2c303a] active:scale-[0.98]">
              <Icon icon="vibit-solid:code" className="h-4 w-4" />
              <span>{isZh ? '查看源码' : 'View Source'}</span>
            </button>
          </div>

          <nav className="mt-4 flex h-[48px] items-center gap-8 overflow-x-auto border-b border-[#e9ebf0]">
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button key={tab.id} type="button" aria-pressed={active}
                  onClick={() => { setActiveTab(tab.id); setActiveColorEditor(null); }}
                  className={`relative inline-flex h-full shrink-0 cursor-pointer items-center text-[14.5px] whitespace-nowrap transition-colors ${active ? 'font-semibold text-[#2864eb]' : 'font-medium text-[#6a717e] hover:text-[#2864eb]'}`}>
                  <span>{tab.label}</span>
                  {active ? <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#2864eb]" /> : null}
                </button>
              );
            })}
          </nav>
        </header>

        {loading ? (
          <div className="py-4 text-[12.5px] text-[#707784]">
            {isZh ? '正在同步设计系统索引…' : 'Syncing design system package…'}
          </div>
        ) : null}

        {/* Tab 1: Overview (07_system.png) */}
        {activeTab === 'overview' ? (
          <div className="ae-fade-in mt-5 space-y-7">
            <div className="relative isolate flex min-h-[224px] flex-col justify-between overflow-hidden rounded-[18px] bg-gradient-to-br from-[#0c142c] via-[#13389e] to-[#2864eb] p-8 text-white"
              style={{ backgroundImage: 'radial-gradient(ellipse at 82% 134%, #639eff 0%, #2862e7 34%, transparent 64%), linear-gradient(116deg, #0c142c 6%, #13389e 59%, #2864eb 100%)' }}>
              <svg aria-hidden="true" viewBox="0 0 800 320" fill="none" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-35">
                {[0, 14, 28, 42, 56, 70, 84, 98, 112].map((offset) => (
                  <path key={offset} d={`M ${260 + offset * 0.8} 340 C ${380 + offset} 180, ${470 - offset * 0.6} 24, 820 ${36 + offset * 1.3}`} stroke="rgba(182, 212, 255, 0.55)" strokeWidth="1.15" />
                ))}
              </svg>
              <div className="inline-flex items-center gap-1.5 text-[23px] leading-none font-bold tracking-[-0.055em]">
                <VibitVectorMark colorway="mono-light" className="h-[22px] w-[22px]" />
                <span>{shortBrand}</span>
              </div>
              <div className="mt-8">
                <div className="text-[40px] leading-[1.04] font-semibold tracking-[-0.045em] sm:text-[48px]">Design System</div>
                <div className="mt-2.5 flex items-center gap-2.5 text-[13.5px] text-[#d6e2ff]">
                  <span>{tagline}</span><span className="opacity-65">/</span><span className="font-mono">{versionLabel}</span>
                </div>
              </div>
            </div>

            <div>
              <h2 className="mb-4 text-[16px] font-semibold text-[#151923]">{isZh ? '设计基础' : 'Foundations'}</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      kind: 'palette' as const,
                      title: isZh ? '品牌色' : 'Brand Colors',
                      preview: (
                        <div className="flex items-center justify-center gap-1.5">
                          {overviewSwatches.map((hex, i) => (
                            <i key={`${hex}-${i}`} className="block h-[42px] w-[30px] rounded-[8px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)] sm:w-[34px]" style={{ backgroundColor: hex }} />
                          ))}
                        </div>
                      ),
                    },
                    {
                      kind: 'font' as const,
                      title: isZh ? '字体' : 'Typography',
                      preview: (
                        <span className="inline-flex items-baseline text-[46px] leading-none font-semibold tracking-[-0.045em] text-[#15171d]">
                          Aa<em className="ml-2.5 font-serif text-[50px] font-normal text-[#858d9b] italic">Aa</em>
                        </span>
                      ),
                    },
                    {
                      kind: 'logo' as const,
                      title: isZh ? '标志' : 'Logo',
                      preview: (
                        <span className="inline-flex items-center gap-1.5 text-[36px] leading-none font-bold tracking-[-0.055em] text-[#15171d]">
                          <VibitVectorMark colorway="full" className="h-[34px] w-[34px]" />
                          <span>{shortBrand}</span>
                        </span>
                      ),
                    },
                    {
                      kind: 'icon' as const,
                      title: isZh ? '图标' : 'Icons',
                      preview: (
                        <div className="flex items-center gap-5 text-[#2864eb]">
                          {['vibit-solid:library', 'vibit-solid:system', 'vibit-solid:logo', 'vibit-solid:edit', 'vibit-solid:spark'].map((ic) => (
                            <Icon key={ic} icon={ic} className="h-6 w-6" />
                          ))}
                        </div>
                      ),
                    },
                  ]
                ).map((card) => (
                  <button key={card.kind} type="button" onClick={() => handleFoundationCardClick(card.kind)} className={BENTO_CARD_CLASS}>
                    <div className="grid h-[112px] w-full place-items-center rounded-[11px] bg-[#f8f9fc] px-4 shadow-[inset_0_0_0_1px_rgba(15,26,48,0.04)]">
                      {card.preview}
                    </div>
                    <span className="flex w-full items-center justify-between px-2 text-[13.5px] font-medium text-[#242b38]">
                      <span>{card.title}</span>
                      <Icon icon="vibit-solid:external" className="h-3.5 w-3.5 text-[#828999] transition-colors group-hover:text-[#2864eb]" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* Tab 2: Design Tokens (14_token.png) */}
        {activeTab === 'tokens' ? (
          <div className="ae-fade-in mt-5 space-y-8">
            <section>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="text-[18px] font-semibold text-[#151923]">{isZh ? '色彩变量' : 'Color Variables'}</h2>
                {linkedPaletteEntry || onOpenManageLinks ? (
                  <button type="button"
                    onClick={() => (linkedPaletteEntry ? onOpenArtifactTab(project.id, linkedPaletteEntry.artifactId) : onOpenManageLinks?.())}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[#2864eb] transition-opacity hover:opacity-75">
                    <span>{isZh ? '打开色板' : 'Open Palette'}</span>
                    <Icon icon="vibit-solid:external" className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              <div className="divide-y divide-[#e9ebf0] border-b border-[#e9ebf0]">
                {colorRows.map((row) => {
                  const isEditing = activeColorEditor?.tokenName === row.cssVar;
                  const matched = resolveLinkedPaletteSwatch(row.hex, row.alpha, activeLinkedPalette);
                  return (
                    <div key={row.cssVar} data-ds-token-row={row.cssVar} onClick={(e) => handleOpenColorRowEditor(row, e)}
                      className={`flex h-[60px] items-center gap-4 transition-colors ${!locked ? 'cursor-pointer' : ''} ${isEditing ? '-mx-2.5 rounded-[10px] bg-[linear-gradient(90deg,rgba(40,100,235,0.035),rgba(40,100,235,0.065))] px-2.5' : ''}`}>
                      <i className="block h-[28px] w-[28px] shrink-0 rounded-[8px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]" style={{ backgroundColor: row.hex }} />
                      <b className="w-[120px] shrink-0 truncate text-[14px] font-medium text-[#15171d] sm:w-[164px]">{row.label}</b>
                      <code className="mr-auto truncate font-mono text-[13px] text-[#707784]">{row.cssVar}</code>
                      {matched ? (
                        <button type="button" disabled={locked} onClick={(e) => { e.stopPropagation(); handleOpenColorRowEditor(row, e); }}
                          className="inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#f2f6ff] px-2.5 text-[12.5px] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.15)] transition-colors hover:bg-[#eaf0ff] disabled:cursor-default">
                          <Icon icon="vibit-solid:link" className="h-3.5 w-3.5 text-[#2864eb]" />
                          <span className="text-[12px] text-[#758095]">{matched.paletteTitle} /</span>
                          <span className="font-semibold text-[#182132]">{matched.label}</span>
                          {!locked ? <Icon icon="vibit-solid:edit" className="ml-0.5 h-3 w-3 text-[#8b94a6]" /> : null}
                        </button>
                      ) : (
                        <button type="button" disabled={locked} onClick={(e) => { e.stopPropagation(); handleOpenColorRowEditor(row, e); }}
                          className="inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] px-2 font-mono text-[12.5px] font-medium text-[#252e3f] transition-colors hover:bg-[#f3f5f9] disabled:cursor-default">
                          <span>{row.hex}</span>
                          {!locked ? <Icon icon="vibit-solid:edit" className="h-3 w-3 text-[#8b94a6]" /> : null}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section>
              <h2 className="mb-2 text-[16px] font-semibold text-[#151923]">{isZh ? '文字样式' : 'Text Styles'}</h2>
              <div className="divide-y divide-[#e9ebf0] border-b border-[#e9ebf0]">
                {typeRows.map((tr) => (
                  <div key={tr.id} className="flex min-h-[60px] items-center justify-between gap-4 py-3">
                    <span className="truncate text-[#15171d]" style={{ fontSize: `${tr.previewPx}px`, fontWeight: tr.fontWeight, lineHeight: 1.2 }}>
                      {tr.label}
                    </span>
                    <code className="shrink-0 font-mono text-[13px] text-[#707784] tabular-nums">{tr.sizeText}</code>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {/* Tab 3: Components */}
        {activeTab === 'components' ? (
          <div className="ae-fade-in mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                {
                  key: 'primary', label: isZh ? '主要按钮' : 'Primary Button',
                  node: (
                    <button type="button" className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[14px] px-4 text-[13.5px] font-medium text-white shadow-xs transition-transform active:scale-[0.98]" style={{ backgroundColor: accentHex }}>
                      <Icon icon="vibit-solid:plus" className="h-4 w-4" /><span>{isZh ? '新建资产' : 'Create Asset'}</span>
                    </button>
                  ),
                },
                {
                  key: 'secondary', label: isZh ? '次要按钮' : 'Secondary Button',
                  node: (
                    <button type="button" className="inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[14px] bg-white px-4 text-[13px] font-medium text-[#151923] shadow-[inset_0_0_0_1px_#e2e6ef,0_1px_2px_rgba(15,26,48,0.04)] hover:bg-[#f3f5f9]">
                      <Icon icon="vibit-solid:copy" className="h-3.5 w-3.5 text-[#5c6577]" /><span>{isZh ? '复制变量' : 'Copy Token'}</span>
                    </button>
                  ),
                },
                {
                  key: 'switch', label: isZh ? '选择开关' : 'Toggle Switch',
                  node: (
                    <div className="flex items-center gap-4 rounded-[12px] bg-white px-4 py-2.5 shadow-[inset_0_0_0_1px_#e9ebf0]">
                      <span className="text-[13px] font-medium text-[#151923]">{isZh ? '显示名称' : 'Show Labels'}</span>
                      <button type="button" role="switch" aria-checked={demoSwitchOn} onClick={() => setDemoSwitchOn((v) => !v)} className="relative inline-flex h-[19px] w-[32px] cursor-pointer items-center rounded-full p-[2.5px] transition-colors" style={{ backgroundColor: demoSwitchOn ? accentHex : '#c6cbd4' }}>
                        <span className={`h-[14px] w-[14px] rounded-full bg-white shadow-xs transition-transform ${demoSwitchOn ? 'translate-x-[13px]' : 'translate-x-0'}`} />
                      </button>
                    </div>
                  ),
                },
                {
                  key: 'seg', label: isZh ? '分段选择' : 'Segmented Control',
                  node: (
                    <div className="inline-flex items-center gap-1 rounded-[12px] bg-[#eef0f4] p-1">
                      {(isZh ? ['全部', '基础', '组件'] : ['All', 'Tokens', 'UI']).map((lbl, idx) => (
                        <button key={lbl} type="button" aria-pressed={demoSegIdx === idx} onClick={() => setDemoSegIdx(idx)} className={`h-[27px] cursor-pointer rounded-[9px] px-3 text-[12.5px] transition-all ${demoSegIdx === idx ? 'bg-white font-semibold text-[#15171d] shadow-xs' : 'font-medium text-[#636b7b] hover:text-[#15171d]'}`}>{lbl}</button>
                      ))}
                    </div>
                  ),
                },
              ].map((pat) => (
                <div key={pat.key} className="flex h-[186px] flex-col items-center justify-center gap-4 rounded-[16px] border border-[#e9ebf0] bg-[#fafbfd] p-5">
                  {pat.node}
                  <span className="text-[12.5px] text-[#707784]">{pat.label}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-[14px] bg-[#f7f8fb] px-4 py-3 text-[13px] shadow-[inset_0_0_0_1px_#e9ebf0]">
              <span className="text-[#5c6577]">{isZh ? '在源码画板中查看全部组件状态与交互画板帧' : 'Inspect all live component states and artboard frames on the source canvas'}</span>
              <button type="button" onClick={onViewSourceCanvas} className="inline-flex h-[32px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-white px-3 text-[12.5px] font-semibold text-[#2864eb] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.2)] hover:bg-[#eef3ff]">
                <Icon icon="vibit-solid:code" className="h-3.5 w-3.5" /><span>{isZh ? '打开源码画板' : 'Open Source Canvas'}</span>
              </button>
            </div>
          </div>
        ) : null}

        {/* Tab 4: Usage Guidelines (DESIGN.md) */}
        {activeTab === 'guide' ? (
          <div className="ae-fade-in mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {guideDocs.length > 1 ? (
                <div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] bg-[#eef0f4] p-1">
                  {guideDocs.map((doc) => (
                    <button key={doc.id} type="button" onClick={() => setActiveGuideId(doc.id)}
                      className={`h-[27px] cursor-pointer rounded-[9px] px-3 text-[12px] transition-all ${doc.id === currentGuide.id ? 'bg-white font-semibold text-[#15171d] shadow-xs' : 'font-medium text-[#636b7b] hover:text-[#15171d]'}`}>
                      {doc.title}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="rounded-[8px] bg-[#f3f5f9] px-2.5 py-1 font-mono text-[12px] font-medium text-[#5c6577]">{currentGuide.title}</span>
              )}

              <button type="button"
                onClick={() => void copyTextToClipboard(currentGuide.content).then((ok) => {
                  if (ok) { setCopiedGuide(true); window.setTimeout(() => setCopiedGuide(false), 1800); }
                })}
                className="inline-flex h-[31px] cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#f3f5f9] px-3 text-[12px] font-medium text-[#273042] hover:bg-[#e8ecf4]">
                <Icon icon={copiedGuide ? 'vibit-solid:check' : 'vibit-solid:copy'} className="h-3.5 w-3.5" />
                <span>{copiedGuide ? (isZh ? '已复制' : 'Copied') : 'Markdown'}</span>
              </button>
            </div>
            <article className="ds-markdown-body rounded-[16px] border border-[#e9ebf0] bg-white p-6" dangerouslySetInnerHTML={{ __html: renderedGuideHtml }} />
          </div>
        ) : null}

        {activeColorEditor && !locked ? (
          <DesignSystemTokenEditorPopover
            editor={activeColorEditor}
            stageWidth={boardSize.width}
            stageHeight={boardSize.height}
            linkedPalette={activeLinkedPalette}
            onLiveUpdate={(patch) => {
              if (patch.kind === 'color') setLiveTokenOverrides((prev) => ({ ...prev, [patch.name]: patch.value }));
            }}
            onCommit={(patch) => {
              if (patch.kind === 'color') {
                setLiveTokenOverrides((prev) => ({ ...prev, [patch.name]: patch.value }));
                void onCommitColorToken?.(patch.name, patch.value);
              }
            }}
            onClose={() => setActiveColorEditor(null)}
          />
        ) : null}
      </div>

      {/* Right Recessed Inspector (07_system.png) */}
      <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col border-t border-[rgba(15,23,42,0.06)] bg-transparent px-6 pt-7 pb-6 lg:w-[320px] lg:border-t-0">
        <div className="flex items-center justify-between gap-2 pb-4">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#151923]">{isZh ? '关联资产' : 'Linked Assets'}</h2>
          {onOpenManageLinks ? (
            <button type="button" onClick={onOpenManageLinks} title={isZh ? '管理关联' : 'Manage Links'} aria-label={isZh ? '管理关联' : 'Manage Links'}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] text-[#5d6471] transition-colors hover:bg-white hover:text-[#151923]">
              <Icon icon="vibit-solid:link" className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {linkedFoundations.length > 0 ? (
          <div className="-mx-2 flex flex-col gap-1">
            {linkedFoundations.map((item) => (
              <button key={`${item.kind}:${item.artifactId}`} type="button" onClick={() => onOpenArtifactTab(project.id, item.artifactId)}
                className="group flex w-full cursor-pointer items-center gap-3 rounded-[11px] p-2 text-left transition-all hover:bg-white hover:shadow-[0_2px_8px_-2px_rgba(15,26,48,0.05),inset_0_0_0_1px_rgba(15,26,48,0.045)]">
                <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[10px] bg-white text-[#2864eb] shadow-[0_1px_3px_rgba(15,26,48,0.045),inset_0_0_0_1px_rgba(15,26,48,0.06)] transition-colors group-hover:bg-[#eef3ff]">
                  <Icon icon={item.icon} className="h-4.5 w-4.5" />
                </span>
                <strong className="min-w-0 flex-1 font-semibold text-[#151923]">
                  <span className="block truncate text-[13.5px] leading-snug">{item.title}</span>
                  <small className="block text-[11.5px] font-normal text-[#707784]">{item.kindLabel}</small>
                </strong>
                <Icon icon="vibit-solid:chevron-right" className="h-3.5 w-3.5 shrink-0 text-[#828999] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2864eb]" />
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-[12px] bg-white/80 p-3.5 text-center shadow-[inset_0_0_0_1px_rgba(15,26,48,0.055)]">
            <p className="text-[12px] text-[#707784]">{isZh ? '尚未关联色板、字体、标志或图标集' : 'No foundation assets linked yet'}</p>
            {onOpenManageLinks ? (
              <button type="button" onClick={onOpenManageLinks} className="mt-2 inline-flex h-[29px] cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#eef3ff] px-3 text-[12px] font-medium text-[#2864eb] hover:bg-[#e2ecff]">
                <Icon icon="vibit-solid:link" className="h-3.5 w-3.5" /><span>{isZh ? '关联基础资产' : 'Link Assets'}</span>
              </button>
            ) : null}
          </div>
        )}

        <div className="mt-5 space-y-1.5 border-t border-[rgba(15,26,48,0.065)] pt-4 text-[13px]">
          <div className="flex h-[36px] items-center justify-between gap-3">
            <span className="text-[#6c7585]">{isZh ? '版本' : 'Version'}</span>
            <b className="font-mono font-semibold text-[#151923]">{versionLabel}</b>
          </div>

          <div className="flex h-[36px] items-center justify-between gap-3">
            <span className="text-[#6c7585]">{isZh ? '使用位置' : 'Used In'}</span>
            {firstUsage ? (
              <button type="button" onClick={() => onOpenArtifactTab(project.id, firstUsage.id)}
                className="inline-flex max-w-[175px] cursor-pointer items-center gap-1 font-medium text-[#2864eb] transition-opacity hover:opacity-75">
                <span className="truncate">{firstUsage.title}</span>
                {resolvedUsages.length > 1 ? <span className="shrink-0 font-mono text-[11.5px]">+{resolvedUsages.length - 1}</span> : null}
                <Icon icon="vibit-solid:chevron-right" className="h-3.5 w-3.5 shrink-0" />
              </button>
            ) : (
              <span className="text-[#868e9e]">{isZh ? '暂无引用' : 'None yet'}</span>
            )}
          </div>

          <div className="flex h-[36px] items-center justify-between gap-3">
            <span className="text-[#6c7585]">{isZh ? '更新时间' : 'Updated'}</span>
            <b className="font-medium text-[#151923] tabular-nums">{updatedTimeLabel}</b>
          </div>
        </div>

        <button type="button" onClick={() => void handleCopyAllCssVars()}
          className="mt-5 inline-flex h-[37px] w-full cursor-pointer items-center justify-center gap-2 rounded-[9.5px] bg-[#2864eb] px-3 text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(20,56,145,0.15),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#1f55d1] active:scale-[0.985]">
          <Icon icon={copiedCss ? 'vibit-solid:check' : 'vibit-solid:copy'} className="h-3.5 w-3.5" />
          <span>{copiedCss ? (isZh ? '已复制 CSS 变量' : 'Copied CSS Variables') : (isZh ? '复制 CSS 变量' : 'Copy CSS Variables')}</span>
        </button>

        <div className="mt-4">
          <button type="button" onClick={() => setHistoryOpen((v) => !v)}
            className="flex h-[42px] w-full cursor-pointer items-center justify-between border-t border-[rgba(15,26,48,0.065)] text-left text-[13px] font-medium text-[#454e5e] transition-colors hover:text-[#151923]">
            <span>{isZh ? '版本记录' : 'Version History'}</span>
            <Icon icon="vibit-solid:chevron-right" className={`h-3.5 w-3.5 text-[#838b99] transition-transform ${historyOpen ? 'rotate-90' : ''}`} />
          </button>
          <div hidden={!historyOpen} className={historyOpen ? 'space-y-1.5 rounded-[10px] border border-[rgba(15,26,48,0.06)] bg-white p-3 text-[12px] text-[#5c6577]' : 'hidden'}>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#151923]">v{versionLabel}</span>
              <span className="tabular-nums">{updatedTimeLabel}</span>
            </div>
            {pkg?.lastChange?.note ? <p>{pkg.lastChange.note}</p> : null}
            <div className="text-[11.5px] text-[#868e9e]">
              {isZh ? `${colorRows.length} 个色彩变量 · ${pkg?.files.length ?? 1} 个文件` : `${colorRows.length} color tokens · ${pkg?.files.length ?? 1} files`}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
