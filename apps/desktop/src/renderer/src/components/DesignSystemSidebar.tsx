import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  ArtifactDesignSystemResponse, DaemonInfo, DesignSystemDocEntry, DesignSystemFileEntry, DesignSystemPackage,
} from '@antielement/shared';
import { createDaemonClient } from '../api/daemonClient';
import { useI18n } from '../i18n';
import { normalizePalettePayload } from '../workbenches/palette/paletteHelpers';
import type { CanvasFrameInfo } from './ArtifactViewport';
import { setActiveDesignSystemLinkedPalette, type LinkedPaletteSwatch } from './DesignSystemTokenEditorPopover';

interface DesignSystemSidebarProps {
  projectId: string; artifactId: string; artifactTitle: string; locked?: boolean;
  dsState: ArtifactDesignSystemResponse | null; loading: boolean;
  frames: CanvasFrameInfo[]; focusedFrameId: string | null; activeDocId: string | null;
  onSelectCanvasFrame: (frameId: string) => void; onOpenOverview: () => void;
  onOpenDoc: (doc: DesignSystemDocEntry) => void; onOpenProjectDesignMd: () => void;
  onOpenFile: (file: DesignSystemFileEntry) => void;
}

interface LinkedFoundationItem { artifactId: string; kind: string; title: string; }

const NAV_ICON_MAP: Record<string, string> = {
  'heroicons:book-open': 'vibit-solid:library',
  'heroicons:swatch': 'vibit-solid:palette',
  'lucide:type': 'vibit-solid:type',
  'lucide:move-horizontal': 'lucide:move-horizontal',
  'lucide:square-round-corner': 'lucide:square-round-corner',
  'heroicons:square-2-stack': 'vibit-solid:layers',
  'lucide:circle-dot': 'vibit-solid:target',
  'lucide:layout-panel-left': 'vibit-solid:canvas',
  'lucide:sparkles': 'vibit-solid:spark',
  'heroicons:cube': 'vibit-solid:system',
  'heroicons:photo': 'vibit-solid:capture',
};
const resolveNavIcon = (raw: string) =>
  raw.startsWith('vibit-solid:') ? raw : (NAV_ICON_MAP[raw] ?? 'vibit-solid:layers');

function getFoundationKindMeta(kind: string, isZh: boolean): { icon: string; label: string } {
  if (kind === 'palette') return { icon: 'vibit-solid:palette', label: isZh ? '色板' : 'Palette' };
  if (kind === 'font') return { icon: 'vibit-solid:type', label: isZh ? '字体' : 'Font' };
  if (kind === 'logo') return { icon: 'vibit-solid:logo', label: isZh ? '标志' : 'Logo' };
  if (kind === 'icon') return { icon: 'vibit-solid:icons', label: isZh ? '图标集' : 'Icons' };
  return { icon: 'vibit-solid:layers', label: kind };
}

function parsePaletteCssToSwatches(css: string): LinkedPaletteSwatch[] {
  const swatches: LinkedPaletteSwatch[] = [];
  const re = /(--[a-zA-Z0-9_-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(css)) !== null) {
    const cssVar = match[1]!;
    const hex = match[2]!.toLowerCase();
    const label = cssVar
      .replace(/^--(?:color-)?/, '')
      .split('-')
      .map((p) => (p ? p[0]!.toUpperCase() + p.slice(1) : p))
      .join(' ');
    swatches.push({ label, hex, cssVar });
  }
  return swatches;
}

function extractSwatchesFromPalettePayload(rawPayload: Record<string, unknown>): LinkedPaletteSwatch[] {
  const norm = normalizePalettePayload(rawPayload);
  const swatches: LinkedPaletteSwatch[] = [];
  const preferredSteps = ['600', '500', '400', '700', '950', '200', '50'];
  for (const step of preferredSteps) {
    for (const ramp of norm.ramps) {
      const hex = ramp.swatches[step];
      if (hex) swatches.push({ label: `${ramp.name} ${step}`, hex: hex.toLowerCase() });
    }
  }
  for (const ramp of norm.ramps) {
    for (const [step, hex] of Object.entries(ramp.swatches)) {
      if (!preferredSteps.includes(step)) swatches.push({ label: `${ramp.name} ${step}`, hex: hex.toLowerCase() });
    }
  }
  return swatches;
}

function buildDesignSystemCssVariables(pkg: DesignSystemPackage | null, extraCss = ''): string {
  const cssDoc = pkg?.docs.find(
    (d) => d.category === 'code' && d.path.toLowerCase().endsWith('.css') && d.content.trim(),
  );
  if (cssDoc) return cssDoc.content;
  const lines: string[] = [':root {'];
  const tokens = pkg?.tokens;
  for (const ct of tokens?.color?.tokens ?? []) {
    lines.push(`  ${ct.name.startsWith('--') ? ct.name : `--${ct.name}`}: ${ct.value};`);
  }
  for (const [key, fam] of Object.entries(tokens?.type?.families ?? {})) {
    lines.push(`  --font-${key}: ${fam};`);
  }
  for (const cat of ['spacing', 'radius', 'shadow'] as const) {
    for (const item of tokens?.[cat]?.tokens ?? []) {
      lines.push(`  ${item.name.startsWith('--') ? item.name : `--${cat}-${item.name}`}: ${item.value};`);
    }
  }
  lines.push('}');
  if (lines.length === 2 && extraCss.trim()) return extraCss.trim();
  return extraCss.trim() ? `${lines.join('\n')}\n\n${extraCss.trim()}` : lines.join('\n');
}

const CollapsibleSpecGroup: React.FC<{
  label: string;
  docs: DesignSystemDocEntry[];
  open: boolean;
  forceExpand: boolean;
  activeDocId: string | null;
  activeClass: string;
  idleClass: string;
  onToggle: () => void;
  onOpenDoc: (doc: DesignSystemDocEntry) => void;
}> = ({ label, docs, open, forceExpand, activeDocId, activeClass, idleClass, onToggle, onOpenDoc }) => {
  if (docs.length === 0) return null;
  const expanded = open || forceExpand;
  return (
    <div className="pt-0.5">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between rounded-[8.5px] px-2.5 py-1.5 text-left text-[12px] font-medium text-[#5c6577] hover:bg-[#eceff6]/75 hover:text-[#151923]"
      >
        <span className="flex items-center gap-2">
          <Icon icon={expanded ? 'heroicons:chevron-down' : 'vibit-solid:chevron-right'} className="h-3.5 w-3.5" />
          <span>{label}</span>
        </span>
        <span className="font-mono text-[10.5px] tabular-nums">{docs.length}</span>
      </button>
      {expanded ? (
        <div className="mt-0.5 ml-4 space-y-0.5 border-l border-[#dfe4ee] pl-2">
          {docs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => onOpenDoc(doc)}
              className={`flex w-full cursor-pointer items-center justify-between rounded-[7px] px-2 py-1 text-left text-[12px] transition-all ${
                activeDocId === doc.id ? activeClass : idleClass
              }`}
            >
              <span className="truncate">{doc.title}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export const DesignSystemSidebar: React.FC<DesignSystemSidebarProps> = ({
  projectId, artifactId, artifactTitle, locked = false, dsState, loading, frames, focusedFrameId,
  activeDocId, onSelectCanvasFrame, onOpenOverview, onOpenDoc, onOpenProjectDesignMd, onOpenFile,
}) => {
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const [search, setSearch] = useState('');
  const [componentsOpen, setComponentsOpen] = useState(false);
  const [specsComponentsOpen, setSpecsComponentsOpen] = useState(false);
  const [specsAssetsOpen, setSpecsAssetsOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [copiedUpgrade, setCopiedUpgrade] = useState(false);
  const [copiedCssVars, setCopiedCssVars] = useState(false);
  const [linkedFoundations, setLinkedFoundations] = useState<LinkedFoundationItem[]>([]);
  const [linkedPaletteCss, setLinkedPaletteCss] = useState('');

  const pkg = dsState?.package ?? null;
  const isLegacy = Boolean(dsState?.isLegacy && !pkg);
  const query = search.trim().toLowerCase();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const bridge = (
      window as unknown as { antielement?: { getStatus?: () => Promise<{ daemonInfo?: DaemonInfo | null }> } }
    ).antielement;
    if (!bridge?.getStatus) {
      setActiveDesignSystemLinkedPalette(null);
      return;
    }
    let cancelled = false;
    const hydrate = async () => {
      try {
        const snap = await bridge.getStatus!();
        if (cancelled || !snap?.daemonInfo) return;
        const client = createDaemonClient(snap.daemonInfo);
        const [bundle, projectSnap] = await Promise.all([
          client.getLinkedAssets(projectId, artifactId),
          client.getProjectSnapshot(projectId),
        ]);
        if (cancelled) return;
        const metaById = new Map((projectSnap.project.artifacts ?? []).map((m) => [m.id, m]));
        setLinkedFoundations(
          bundle.resolvedRefs.map((ref) => ({
            artifactId: ref.artifactId,
            kind: ref.kind,
            title: metaById.get(ref.artifactId)?.title || ref.alias || ref.artifactId,
          })),
        );
        setLinkedPaletteCss(bundle.paletteCss || '');
        const paletteRef = bundle.resolvedRefs.find((r) => r.kind === 'palette');
        if (!paletteRef) {
          setActiveDesignSystemLinkedPalette(null);
          return;
        }
        const paletteTitle = metaById.get(paletteRef.artifactId)?.title || paletteRef.alias || 'Palette';
        let swatches: LinkedPaletteSwatch[] = [];
        try {
          const palDetail = await client.getArtifact(projectId, paletteRef.artifactId);
          const rawPayload = (palDetail as { payload?: Record<string, unknown> | null }).payload;
          if (rawPayload) swatches = extractSwatchesFromPalettePayload(rawPayload);
        } catch {
          // Fall back to paletteCss below.
        }
        if (swatches.length === 0 && bundle.paletteCss) swatches = parsePaletteCssToSwatches(bundle.paletteCss);
        if (!cancelled) setActiveDesignSystemLinkedPalette(swatches.length > 0 ? { paletteTitle, swatches } : null);
      } catch {
        if (!cancelled) {
          setLinkedFoundations([]);
          setActiveDesignSystemLinkedPalette(null);
        }
      }
    };
    void hydrate();
    return () => {
      cancelled = true;
      setActiveDesignSystemLinkedPalette(null);
    };
  }, [artifactId, projectId]);

  const filteredNav = useMemo(() => {
    if (!pkg) return [];
    if (!query) return pkg.nav;
    return pkg.nav
      .map((item) => {
        if (item.label.toLowerCase().includes(query)) return item;
        const matchedChildren = (item.children ?? []).filter((c) => c.label.toLowerCase().includes(query));
        return matchedChildren.length > 0 ? { ...item, children: matchedChildren } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [pkg, query]);

  const filteredLegacyFrames = useMemo(
    () => (!query ? frames : frames.filter((f) => f.title.toLowerCase().includes(query) || f.id.toLowerCase().includes(query))),
    [frames, query],
  );

  const { overviewDocs, componentDocs, assetDocs, codeDocs } = useMemo(() => {
    const all = pkg?.docs ?? [];
    const match = (d: DesignSystemDocEntry) =>
      !query || [d.title, d.path, d.group ?? ''].some((s) => s.toLowerCase().includes(query));
    return {
      overviewDocs: all.filter((d) => d.category === 'overview' && match(d)),
      componentDocs: all.filter((d) => d.category === 'component' && match(d)),
      assetDocs: all.filter((d) => d.category === 'asset' && match(d)),
      codeDocs: all.filter((d) => d.category === 'code' && match(d)),
    };
  }, [pkg, query]);

  const filteredFiles = useMemo(() => {
    const list = pkg?.files ?? [];
    return !query ? list : list.filter((f) => f.path.toLowerCase().includes(query));
  }, [pkg, query]);

  const handleCopyUpgradePrompt = async () => {
    try {
      await navigator.clipboard.writeText(t('dsSidebar.upgradePrompt', { projectId, artifactId, artifactTitle }));
      setCopiedUpgrade(true);
      window.setTimeout(() => setCopiedUpgrade(false), 2200);
    } catch {
      // Ignore clipboard error.
    }
  };

  const handleCopyCssVars = async () => {
    try {
      await navigator.clipboard.writeText(buildDesignSystemCssVariables(pkg, linkedPaletteCss));
      setCopiedCssVars(true);
      window.setTimeout(() => setCopiedCssVars(false), 2000);
    } catch {
      // Ignore clipboard error.
    }
  };

  const versionLabel = `${pkg?.tokens?.version ?? pkg?.schemaVersion ?? 1}.0`;
  const rawTimestamp = pkg?.lastChange?.at ?? pkg?.syncedAt ?? null;
  const formattedTime = useMemo(() => {
    if (!rawTimestamp) return isZh ? '实时同步' : 'Live Synced';
    const dt = new Date(rawTimestamp);
    return Number.isNaN(dt.getTime()) ? rawTimestamp : dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [isZh, rawTimestamp]);

  const activeItemClass =
    'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.08),inset_0_0_0_1px_rgba(15,26,48,0.05)]';
  const idleItemClass = 'text-[#444d5e] hover:bg-[#eceff6]/75 hover:text-[#151923]';

  return (
    <aside className="flex h-full w-[238px] shrink-0 flex-col bg-[#f8f9fc] px-3 py-2.5 select-none">
      <div className="pb-2.5">
        <div className="relative">
          <Icon
            icon="vibit-solid:search"
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#868e9e]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('dsSidebar.searchPlaceholder')}
            className="h-8 w-full rounded-[9px] bg-[#eceff6] pr-7 pl-8 text-[12px] text-[#151923] placeholder:text-[#868e9e] transition-all hover:bg-[#e5e9f2] focus:bg-white focus:ring-2 focus:ring-[#2864eb] focus:outline-none"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t('dsSidebar.clearSearchAria')}
              className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[#868e9e] hover:text-[#151923]"
            >
              <Icon icon="vibit-solid:close" className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="ae-scroll-y min-h-0 flex-1 space-y-3.5 pb-3">
        {loading ? <div className="px-2 py-3 text-[12px] text-[#707784]">{t('dsSidebar.loadingIndex')}</div> : null}

        {isLegacy ? (
          <div className="rounded-[12px] bg-[#eef3ff] p-2.5 text-[11.5px] leading-relaxed shadow-[inset_0_0_0_1px_rgba(40,100,235,0.18)]">
            <div className="flex items-center gap-1.5 font-semibold text-[#151923]">
              <Icon icon="vibit-solid:spark" className="h-3.5 w-3.5 text-[#2864eb]" />
              <span>{t('dsSidebar.legacyTitle')}</span>
            </div>
            <p className="mt-1 text-[11px] text-[#5c6577]">{t('dsSidebar.legacyDesc')}</p>
            <button
              type="button"
              onClick={() => void handleCopyUpgradePrompt()}
              className="mt-2 inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8px] bg-[#2864eb] px-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#1f55d1]"
            >
              <Icon icon={copiedUpgrade ? 'heroicons:check' : 'vibit-solid:copy'} className="h-3.5 w-3.5" />
              <span>{copiedUpgrade ? t('dsSidebar.promptCopied') : t('dsSidebar.copyUpgradePrompt')}</span>
            </button>
          </div>
        ) : null}

        <div>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold tracking-wider text-[#7c8596] uppercase">
              {t('dsSidebar.canvasHeading')}
            </span>
            <button
              type="button"
              onClick={onOpenOverview}
              className="cursor-pointer text-[11px] font-medium text-[#2864eb] hover:underline"
            >
              {t('dsSidebar.fitAll')}
            </button>
          </div>

          <div className="space-y-0.5">
            {pkg
              ? filteredNav.map((item) => {
                  const hasChildren = Boolean(item.children?.length);
                  const hasActiveChild = Boolean(item.children?.some((c) => !activeDocId && focusedFrameId === c.frameId));
                  const isActive = !activeDocId && focusedFrameId === item.frameId;
                  const expanded = componentsOpen || hasActiveChild || Boolean(query);
                  return (
                    <div key={item.id}>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => onSelectCanvasFrame(item.frameId)}
                          className={`flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-[8.5px] px-2.5 py-1.5 text-left text-[12.5px] transition-all ${
                            isActive ? activeItemClass : idleItemClass
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon
                              icon={resolveNavIcon(item.icon)}
                              className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#2864eb]' : 'text-[#7c8596]'}`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge !== undefined ? (
                            <span className={`font-mono text-[10.5px] tabular-nums ${isActive ? 'text-[#2864eb]' : 'text-[#8e97a8]'}`}>
                              {item.badge}
                            </span>
                          ) : null}
                        </button>
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => setComponentsOpen((v) => !v)}
                            aria-label={t('dsSidebar.toggleGroupsAria')}
                            className="ml-0.5 inline-grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-[6px] text-[#7c8596] hover:bg-[#eceff6] hover:text-[#151923]"
                          >
                            <Icon icon={expanded ? 'heroicons:chevron-down' : 'vibit-solid:chevron-right'} className="h-3 w-3" />
                          </button>
                        ) : null}
                      </div>

                      {hasChildren && expanded ? (
                        <div className="mt-0.5 ml-4 space-y-0.5 border-l border-[#dfe4ee] pl-2">
                          {item.children!.map((child) => {
                            const childActive = !activeDocId && focusedFrameId === child.frameId;
                            return (
                              <button
                                key={child.id}
                                type="button"
                                onClick={() => onSelectCanvasFrame(child.frameId)}
                                className={`flex w-full cursor-pointer items-center justify-between rounded-[7px] px-2 py-1 text-left text-[12px] transition-all ${
                                  childActive ? activeItemClass : idleItemClass
                                }`}
                              >
                                <span className="truncate">{child.label}</span>
                                {child.subtitle ? (
                                  <span className={`font-mono text-[10.5px] tabular-nums ${childActive ? 'text-[#2864eb]' : 'text-[#8e97a8]'}`}>
                                    {child.subtitle}
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              : filteredLegacyFrames.map((frame) => {
                  const isActive = !activeDocId && focusedFrameId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => onSelectCanvasFrame(frame.id)}
                      className={`flex w-full cursor-pointer items-center gap-2 rounded-[8.5px] px-2.5 py-1.5 text-left text-[12.5px] transition-all ${
                        isActive ? activeItemClass : idleItemClass
                      }`}
                    >
                      <Icon
                        icon="vibit-solid:layers"
                        className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#2864eb]' : 'text-[#7c8596]'}`}
                      />
                      <span className="truncate">{frame.title}</span>
                    </button>
                  );
                })}
          </div>
        </div>

        {linkedFoundations.length > 0 ? (
          <div className="border-t border-[rgba(15,23,42,0.06)] pt-3">
            <div className="mb-1.5 px-2 text-[11px] font-semibold tracking-wider text-[#7c8596] uppercase">
              {isZh ? '关联基础资产' : 'Linked Foundations'}
            </div>
            <div className="space-y-1">
              {linkedFoundations.map((item) => {
                const meta = getFoundationKindMeta(item.kind, isZh);
                return (
                  <div
                    key={`${item.kind}:${item.artifactId}`}
                    className="flex items-center gap-2.5 rounded-[10px] bg-white/85 px-2.5 py-1.5 shadow-[inset_0_0_0_1px_rgba(15,26,48,0.05)]"
                  >
                    <span className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-[#edf2ff] text-[#2864eb]">
                      <Icon icon={meta.icon} className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold text-[#151923]">{item.title}</div>
                      <div className="text-[10.5px] text-[#7c8596]">{meta.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="border-t border-[rgba(15,23,42,0.06)] pt-3">
          <div className="mb-1.5 px-2 text-[11px] font-semibold tracking-wider text-[#7c8596] uppercase">
            {t('dsSidebar.specsHeading')}
          </div>
          <div className="space-y-0.5">
            {overviewDocs.map((doc) => {
              const isDocActive = activeDocId === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onOpenDoc(doc)}
                  className={`flex w-full cursor-pointer items-center gap-2 rounded-[8.5px] px-2.5 py-1.5 text-left text-[12.5px] transition-all ${
                    isDocActive ? activeItemClass : idleItemClass
                  }`}
                >
                  <Icon icon="heroicons:document-text" className={`h-3.5 w-3.5 shrink-0 ${isDocActive ? 'text-[#2864eb]' : 'text-[#7c8596]'}`} />
                  <span className="truncate">{doc.title}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onOpenProjectDesignMd}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8.5px] px-2.5 py-1.5 text-left text-[12.5px] transition-all ${
                activeDocId === 'project-design-md' ? activeItemClass : idleItemClass
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon
                  icon="vibit-solid:edit"
                  className={`h-3.5 w-3.5 shrink-0 ${activeDocId === 'project-design-md' ? 'text-[#2864eb]' : 'text-[#7c8596]'}`}
                />
                <span className="truncate">DESIGN.md</span>
              </span>
              {locked ? (
                <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e8f0ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#2864eb]">
                  <Icon icon="vibit-solid:lock" className="h-2.5 w-2.5" />
                  <span>{t('common.locked')}</span>
                </span>
              ) : (
                <span className="rounded-[5px] bg-[#eceff6] px-1.5 py-0.5 text-[10px] font-medium text-[#5c6577]">
                  {t('dsSidebar.editTag')}
                </span>
              )}
            </button>

            <CollapsibleSpecGroup
              label={t('dsSidebar.componentSpecs')} docs={componentDocs} open={specsComponentsOpen}
              forceExpand={Boolean(query)} activeDocId={activeDocId} activeClass={activeItemClass}
              idleClass={idleItemClass} onToggle={() => setSpecsComponentsOpen((v) => !v)} onOpenDoc={onOpenDoc}
            />
            <CollapsibleSpecGroup
              label={t('dsSidebar.assetGuides')} docs={assetDocs} open={specsAssetsOpen}
              forceExpand={Boolean(query)} activeDocId={activeDocId} activeClass={activeItemClass}
              idleClass={idleItemClass} onToggle={() => setSpecsAssetsOpen((v) => !v)} onOpenDoc={onOpenDoc}
            />
            {codeDocs.map((doc) => (
              <button
                key={doc.id} type="button" onClick={() => onOpenDoc(doc)}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-[8.5px] px-2.5 py-1.5 text-left text-[12px] transition-all ${activeDocId === doc.id ? activeItemClass : idleItemClass}`}
              >
                <Icon icon="vibit-solid:code" className={`h-3.5 w-3.5 shrink-0 ${activeDocId === doc.id ? 'text-[#2864eb]' : 'text-[#7c8596]'}`} />
                <span className="truncate font-mono">{doc.title}</span>
              </button>
            ))}
          </div>
        </div>

        {pkg && filteredFiles.length > 0 ? (
          <div className="border-t border-[rgba(15,23,42,0.06)] pt-3">
            <button
              type="button" onClick={() => setFilesOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between rounded-[8.5px] px-2 py-1 text-left text-[12px] font-medium text-[#5c6577] hover:bg-[#eceff6]/75 hover:text-[#151923]"
            >
              <span className="flex items-center gap-2"><Icon icon="vibit-solid:folder" className="h-3.5 w-3.5" /><span>{t('dsSidebar.files')}</span></span>
              <span className="font-mono text-[10.5px] tabular-nums">{filteredFiles.length}</span>
            </button>
            {filesOpen || Boolean(query) ? (
              <div className="mt-1 space-y-0.5">
                {filteredFiles.map((file) => (
                  <button
                    key={file.path} type="button" onClick={() => onOpenFile(file)} title={file.path}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[7px] px-2.5 py-1 text-left font-mono text-[11px] transition-all ${activeDocId === `file:${file.path}` ? activeItemClass : idleItemClass}`}
                  >
                    <span className="truncate">{file.path}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-auto space-y-2 border-t border-[rgba(15,23,42,0.06)] pt-2.5">
        <div className="flex items-center justify-between px-1 text-[11px] text-[#7c8596]">
          <span>
            {isZh ? '版本' : 'Version'} <b className="font-mono font-semibold text-[#151923]">{versionLabel}</b>
          </span>
          <span className="truncate font-mono">{formattedTime}</span>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyCssVars()}
          className="inline-flex h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9.5px] bg-[#2864eb] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1f55d1]"
        >
          <Icon icon={copiedCssVars ? 'heroicons:check' : 'vibit-solid:copy'} className="h-3.5 w-3.5" />
          <span>
            {copiedCssVars
              ? isZh ? '已复制 CSS 变量' : 'Copied CSS Variables'
              : isZh ? '复制 CSS 变量' : 'Copy CSS Variables'}
          </span>
        </button>
      </div>
    </aside>
  );
};
