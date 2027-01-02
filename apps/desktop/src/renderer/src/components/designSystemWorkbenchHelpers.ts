import type {
  ArtifactDesignSystemResponse, ArtifactDetail, ArtifactMeta, DaemonInfo,
  DesignSystemDocEntry, LinkedAssetsBundle, ProjectManifest,
} from '@antielement/shared';
import { createDaemonClient } from '../api/daemonClient';
import { normalizePalettePayload } from '../workbenches/palette/paletteHelpers';
import {
  setActiveDesignSystemLinkedPalette,
  type LinkedPaletteSnapshot,
  type LinkedPaletteSwatch,
} from './DesignSystemTokenEditorPopover';

export type DesignSystemPackageResponse = ArtifactDesignSystemResponse;
export type LinkedAssetsResponse = LinkedAssetsBundle;
export type DesignSystemBoardTab = 'overview' | 'tokens' | 'components' | 'guide';

export interface ResolvedDsColorTokenRow {
  cssVar: string; label: string; rawValue: string; hex: string; alpha: number;
}

export interface ResolvedDsTypeScaleRow {
  id: string; label: string; sizeText: string; previewPx: number; fontWeight: number | string;
}

export interface LinkedFoundationEntry {
  artifactId: string; kind: 'palette' | 'font' | 'logo' | 'icon'; title: string; kindLabel: string; icon: string;
}

export const DEFAULT_OVERVIEW_BLUE_SWATCHES: readonly string[] = [
  '#E8F0FF', '#B9D1FF', '#78A6FF', '#4780F7', '#2864EB', '#164CC1', '#103175',
];

const KNOWN_TOKEN_LABELS: Record<string, { zh: string; en: string }> = {
  '--accent': { zh: '强调色', en: 'Accent' },
  '--color-accent': { zh: '强调色', en: 'Accent' },
  '--primary': { zh: '品牌主色', en: 'Primary' },
  '--color-primary': { zh: '品牌主色', en: 'Primary' },
  '--foreground': { zh: '主要文字', en: 'Foreground' },
  '--color-foreground': { zh: '主要文字', en: 'Foreground' },
  '--ink': { zh: '主要文字', en: 'Ink' },
  '--muted': { zh: '辅助文字', en: 'Muted Text' },
  '--muted-foreground': { zh: '辅助文字', en: 'Muted Text' },
  '--surface': { zh: '次级背景', en: 'Surface' },
  '--surface-elevated': { zh: '浮层背景', en: 'Elevated Surface' },
  '--subtle': { zh: '次级背景', en: 'Subtle Surface' },
  '--background': { zh: '页面背景', en: 'Background' },
  '--bg': { zh: '页面背景', en: 'Background' },
  '--divider': { zh: '分隔线', en: 'Divider' },
  '--border': { zh: '边框与分隔', en: 'Border' },
  '--edge': { zh: '分隔线', en: 'Divider' },
  '--success': { zh: '成功状态', en: 'Success' },
  '--warning': { zh: '警示状态', en: 'Warning' },
  '--danger': { zh: '危险状态', en: 'Danger' },
};

const toCleanCssVar = (name: string) => (name.trim().startsWith('--') ? name.trim() : `--${name.trim()}`);

export function parseHexAndAlpha(raw: string): { hex: string; alpha: number } | null {
  const trimmed = (raw || '').trim();
  const hex3 = /^#([0-9a-f]{3})$/i.exec(trimmed);
  if (hex3?.[1]) {
    const [r, g, b] = hex3[1].split('');
    return { hex: `#${r}${r}${g}${g}${b}${b}`.toUpperCase(), alpha: 1 };
  }
  const hex6 = /^#([0-9a-f]{6})$/i.exec(trimmed);
  if (hex6?.[1]) return { hex: `#${hex6[1].toUpperCase()}`, alpha: 1 };
  const hex8 = /^#([0-9a-f]{8})$/i.exec(trimmed);
  if (hex8?.[1]) {
    const a = parseInt(hex8[1].slice(6, 8), 16) / 255;
    return { hex: `#${hex8[1].slice(0, 6).toUpperCase()}`, alpha: Number(a.toFixed(2)) };
  }
  const rgba = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(trimmed);
  if (rgba) {
    const to2 = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0').toUpperCase();
    const rawA = rgba[4];
    const alpha = rawA
      ? Math.max(0, Math.min(1, rawA.endsWith('%') ? parseFloat(rawA) / 100 : parseFloat(rawA)))
      : 1;
    return { hex: `#${to2(rgba[1]!)}${to2(rgba[2]!)}${to2(rgba[3]!)}`, alpha };
  }
  return null;
}

function humanizeTokenName(cssVar: string, usage: string | undefined, isZh: boolean): string {
  const known = KNOWN_TOKEN_LABELS[cssVar.toLowerCase()];
  if (known) return isZh ? known.zh : known.en;
  if (usage && usage.trim() && usage.trim().length <= 24) return usage.trim();
  return cssVar
    .replace(/^--(?:color-)?/, '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function extractColorTokenRows(
  dsState: ArtifactDesignSystemResponse | null,
  artifactHtml: string,
  isZh: boolean,
  liveOverrides: Record<string, string> = {},
): ResolvedDsColorTokenRow[] {
  const rows: ResolvedDsColorTokenRow[] = [];
  const seen = new Set<string>();

  const pushCandidate = (name: string, rawVal: string, usage?: string) => {
    const cssVar = toCleanCssVar(name);
    if (seen.has(cssVar)) return;
    const effectiveVal = liveOverrides[cssVar] ?? rawVal;
    const parsed = parseHexAndAlpha(effectiveVal);
    if (!parsed) return;
    seen.add(cssVar);
    rows.push({
      cssVar,
      label: humanizeTokenName(cssVar, usage, isZh),
      rawValue: effectiveVal,
      hex: parsed.hex,
      alpha: parsed.alpha,
    });
  };

  for (const tok of dsState?.package?.tokens?.color?.tokens ?? []) {
    pushCandidate(tok.name, tok.value, tok.usage);
  }

  if (rows.length === 0) {
    const cssSources = [
      ...(dsState?.package?.docs
        .filter((d) => d.category === 'code' && d.path.toLowerCase().endsWith('.css'))
        .map((d) => d.content) ?? []),
      artifactHtml || '',
    ];
    const varRe = /(--[a-zA-Z0-9_-]+)\s*:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/g;
    for (const src of cssSources) {
      let match: RegExpExecArray | null;
      while ((match = varRe.exec(src)) !== null && rows.length < 18) pushCandidate(match[1]!, match[2]!);
      if (rows.length > 0) break;
    }
  }

  if (rows.length === 0) {
    for (const [cssVar, hex] of [
      ['--accent', '#2864EB'],
      ['--foreground', '#111622'],
      ['--muted', '#545F73'],
      ['--surface', '#F5F6F8'],
      ['--divider', '#DFE4EB'],
    ] as const) {
      pushCandidate(cssVar, hex);
    }
  }

  return rows;
}

export function extractTypeScaleRows(
  dsState: ArtifactDesignSystemResponse | null,
  isZh: boolean,
): ResolvedDsTypeScaleRow[] {
  const rows: ResolvedDsTypeScaleRow[] = [];
  for (const grp of dsState?.package?.tokens?.type?.groups ?? []) {
    for (const st of grp.styles ?? []) {
      const rawSize = String(st.fontSize ?? '14px').trim();
      const numMatch = /^(\d+(?:\.\d+)?)/.exec(rawSize);
      const px = numMatch?.[1]
        ? Math.round(parseFloat(numMatch[1]) * (rawSize.endsWith('rem') ? 16 : 1))
        : 16;
      rows.push({
        id: `${grp.name}-${st.name}`,
        label: st.name,
        sizeText: `${px} px`,
        previewPx: Math.max(13, Math.min(36, px)),
        fontWeight: st.fontWeight ?? (px >= 22 ? 600 : 450),
      });
    }
  }
  if (rows.length > 0) return rows.slice(0, 8);
  return [
    { id: 'page-title', label: isZh ? '页面标题' : 'Page Title', sizeText: '32 px', previewPx: 32, fontWeight: 600 },
    { id: 'section-title', label: isZh ? '区块标题' : 'Section Heading', sizeText: '24 px', previewPx: 24, fontWeight: 600 },
    { id: 'subheading', label: isZh ? '小标题' : 'Subheading', sizeText: '18 px', previewPx: 18, fontWeight: 550 },
    { id: 'body', label: isZh ? '正文' : 'Body Copy', sizeText: '14 px', previewPx: 14, fontWeight: 450 },
  ];
}

export function getFoundationSlotMeta(
  kind: 'palette' | 'font' | 'logo' | 'icon',
  isZh: boolean,
): { kindLabel: string; icon: string } {
  if (kind === 'palette') return { kindLabel: isZh ? '色板' : 'Palette', icon: 'vibit-solid:palette' };
  if (kind === 'font') return { kindLabel: isZh ? '字体' : 'Font', icon: 'vibit-solid:type' };
  if (kind === 'logo') return { kindLabel: isZh ? '标志' : 'Logo', icon: 'vibit-solid:logo' };
  return { kindLabel: isZh ? '图标集' : 'Icon Set', icon: 'vibit-solid:icons' };
}

export function resolveLinkedFoundations(
  project: ProjectManifest,
  artifact: ArtifactDetail,
  linkedAssets: LinkedAssetsBundle | null | undefined,
  isZh: boolean,
): LinkedFoundationEntry[] {
  const byId = new Map((project.artifacts ?? []).map((a) => [a.id, a]));
  const rawRefs = linkedAssets?.resolvedRefs?.length ? linkedAssets.resolvedRefs : (artifact.meta.refs ?? []);
  const entries: LinkedFoundationEntry[] = [];
  const seenIds = new Set<string>();

  for (const targetKind of ['palette', 'font', 'logo', 'icon'] as const) {
    for (const ref of rawRefs) {
      if (ref.kind !== targetKind || seenIds.has(ref.artifactId)) continue;
      seenIds.add(ref.artifactId);
      const slot = getFoundationSlotMeta(targetKind, isZh);
      entries.push({
        artifactId: ref.artifactId,
        kind: targetKind,
        title: byId.get(ref.artifactId)?.title || ref.alias || ref.artifactId,
        kindLabel: slot.kindLabel,
        icon: slot.icon,
      });
    }
  }
  return entries;
}

export function parseLinkedPaletteFromBundle(
  linkedAssets: LinkedAssetsBundle | null | undefined,
  paletteTitle: string,
): LinkedPaletteSnapshot | null {
  const css = linkedAssets?.paletteCss ?? '';
  if (!css.trim()) return null;
  const swatches: LinkedPaletteSwatch[] = [];
  const seen = new Set<string>();
  const re = /(--[a-zA-Z0-9_-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(css)) !== null) {
    const cssVar = match[1]!;
    const hex = match[2]!.toLowerCase();
    const label = cssVar
      .replace(/^--(?:color-)?/, '')
      .split('-')
      .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : p))
      .join(' ');
    const key = `${label}:${hex}`;
    if (!seen.has(key)) {
      seen.add(key);
      swatches.push({ label, hex, cssVar });
    }
  }
  return swatches.length > 0 ? { paletteTitle, swatches } : null;
}

function extractPalettePayloadSwatches(rawPayload: Record<string, unknown>): LinkedPaletteSwatch[] {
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

export async function hydrateLinkedPaletteForDesignSystem(
  project: ProjectManifest,
  artifact: ArtifactDetail,
  linkedAssets?: LinkedAssetsBundle | null,
): Promise<LinkedPaletteSnapshot | null> {
  if (typeof window === 'undefined') return null;
  const bridge = (
    window as unknown as { antielement?: { getStatus?: () => Promise<{ daemonInfo?: DaemonInfo | null }> } }
  ).antielement;
  if (!bridge?.getStatus) return null;
  try {
    const snap = await bridge.getStatus();
    if (!snap?.daemonInfo) return null;
    const client = createDaemonClient(snap.daemonInfo);
    const bundle = linkedAssets ?? (await client.getLinkedAssets(project.id, artifact.meta.id));
    const paletteRef =
      bundle.resolvedRefs.find((r) => r.kind === 'palette') ??
      (artifact.meta.refs ?? []).find((r) => r.kind === 'palette');
    if (!paletteRef) {
      setActiveDesignSystemLinkedPalette(null);
      return null;
    }
    const paletteTitle =
      (project.artifacts ?? []).find((a) => a.id === paletteRef.artifactId)?.title ||
      paletteRef.alias ||
      'Palette';
    let swatches: LinkedPaletteSwatch[] = [];
    try {
      const palDetail = await client.getArtifact(project.id, paletteRef.artifactId);
      const rawPayload = (palDetail as { payload?: Record<string, unknown> | null }).payload;
      if (rawPayload) swatches = extractPalettePayloadSwatches(rawPayload);
    } catch {
      // Fall back to bundle.paletteCss below.
    }
    if (swatches.length === 0 && bundle.paletteCss) {
      const parsed = parseLinkedPaletteFromBundle(bundle, paletteTitle);
      swatches = parsed?.swatches ?? [];
    }
    const snapshot = swatches.length > 0 ? { paletteTitle, swatches } : null;
    setActiveDesignSystemLinkedPalette(snapshot);
    return snapshot;
  } catch {
    return null;
  }
}

export function deriveOverviewPaletteSwatches(
  linkedPalette: LinkedPaletteSnapshot | null,
  colorRows: ResolvedDsColorTokenRow[],
): string[] {
  if (linkedPalette && linkedPalette.swatches.length > 0) {
    const firstLabel = linkedPalette.swatches[0]?.label ?? '';
    const rampPrefixMatch = /^(.+?)\s+\d+$/.exec(firstLabel);
    if (rampPrefixMatch?.[1]) {
      const prefix = `${rampPrefixMatch[1]} `;
      const rampEntries = linkedPalette.swatches
        .filter((s) => s.label.startsWith(prefix))
        .map((s) => ({
          step: Number(s.label.slice(prefix.length)),
          hex: s.hex.toUpperCase(),
        }))
        .filter((e) => Number.isFinite(e.step))
        .sort((a, b) => a.step - b.step);
      if (rampEntries.length >= 7) {
        const preferred = [100, 200, 300, 500, 600, 700, 900];
        const byStep = new Map(rampEntries.map((e) => [e.step, e.hex]));
        const matched = preferred.map((st) => byStep.get(st)).filter((v): v is string => Boolean(v));
        if (matched.length === 7) return matched;
        const indices = [1, 2, 3, 5, 6, 7, 9].filter((i) => i < rampEntries.length);
        if (indices.length >= 5) return indices.map((i) => rampEntries[i]!.hex);
      }
    }
    if (linkedPalette.swatches.length >= 5) {
      return linkedPalette.swatches.slice(0, 7).map((s) => s.hex.toUpperCase());
    }
  }
  const uniqueRows = [...new Set(colorRows.map((r) => r.hex.toUpperCase()))];
  if (uniqueRows.length >= 7) return uniqueRows.slice(0, 7);
  return [...DEFAULT_OVERVIEW_BLUE_SWATCHES];
}

export function resolveDesignSystemUsageArtifacts(
  project: ProjectManifest,
  artifact: ArtifactDetail,
  usageArtifacts?: ArtifactMeta[],
): ArtifactMeta[] {
  if (usageArtifacts && usageArtifacts.length > 0) return usageArtifacts;
  const dsId = artifact.meta.id;
  const isPrimary = project.primaryDesignSystemId === dsId;
  return (project.artifacts ?? []).filter((a) => {
    if (a.id === dsId || a.archivedAt) return false;
    if (a.designSystemId === dsId) return true;
    if ((a.refs ?? []).some((r) => r.artifactId === dsId)) return true;
    return Boolean(isPrimary && (!a.kind || a.kind === 'design') && a.designSystemId !== null);
  });
}

export function formatDsUpdatedTime(isoTimestamp: string | undefined | null, isZh: boolean): string {
  if (!isoTimestamp) return isZh ? '实时同步' : 'Live Synced';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth() && dt.getDate() === now.getDate();
  const hhmm = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  if (sameDay) return isZh ? `今天 ${hhmm}` : `Today ${hhmm}`;
  return `${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${hhmm}`;
}

export function buildExportCssVariablesBlock(
  colorRows: ResolvedDsColorTokenRow[],
  dsState: ArtifactDesignSystemResponse | null,
): string {
  const pkg = dsState?.package ?? null;
  const lines: string[] = [':root {'];
  for (const row of colorRows) lines.push(`  ${row.cssVar}: ${row.rawValue};`);
  for (const [key, fam] of Object.entries(pkg?.tokens?.type?.families ?? {})) lines.push(`  --font-${key}: ${fam};`);
  for (const cat of ['spacing', 'radius', 'shadow'] as const) {
    for (const item of pkg?.tokens?.[cat]?.tokens ?? []) {
      lines.push(`  ${item.name.startsWith('--') ? item.name : `--${cat}-${item.name}`}: ${item.value};`);
    }
  }
  lines.push('}');
  return lines.join('\n');
}

export function collectGuideMarkdownDocs(
  dsState: ArtifactDesignSystemResponse | null,
  artifactTitle: string,
): Array<{ id: string; title: string; content: string }> {
  const list: Array<{ id: string; title: string; content: string }> = [];
  if (dsState?.projectDesignMd?.trim()) {
    list.push({ id: 'project-design-md', title: 'DESIGN.md', content: dsState.projectDesignMd });
  }
  for (const doc of (dsState?.package?.docs ?? []).filter((d: DesignSystemDocEntry) => d.format === 'markdown' && d.content.trim())) {
    list.push({ id: doc.id, title: doc.title, content: doc.content });
  }
  if (list.length === 0) {
    list.push({
      id: 'fallback-guide',
      title: 'DESIGN.md',
      content: `# ${artifactTitle}\n\nFoundations, color variables, typography scale, and reusable UI components.`,
    });
  }
  return list;
}
