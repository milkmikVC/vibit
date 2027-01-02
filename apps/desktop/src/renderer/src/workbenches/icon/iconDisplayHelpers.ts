import { ICON_STYLES } from '@antielement/shared';
import type { IconStyleKind, NormalizedIconEntry } from './iconHelpers';

export type IconSemanticGroupKey = 'assets' | 'canvas' | 'files' | 'general';

export interface IconFilterTabItem {
  id: string;
  label: string;
  count: number;
  kind: 'all' | 'style' | 'group' | 'animated';
}

export function formatShortIconName(rawName: string): string {
  return rawName.replace(/^(?:@solid\/)?custom:/i, '').trim() || rawName;
}

export function formatDisplayIconTitle(rawName: string): string {
  const clean = formatShortIconName(rawName);
  return clean
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatIconStyleLabel(style: IconStyleKind, isZh: boolean): string {
  const zhMap: Record<IconStyleKind, string> = {
    solid: '实心剪影',
    outline: '线性图标',
    duotone: '双色线条',
    chunky: '厚重圆润',
    clay: '立体微质感',
  };
  const enMap: Record<IconStyleKind, string> = {
    solid: 'Solid',
    outline: 'Outline',
    duotone: 'Duotone',
    chunky: 'Chunky',
    clay: 'Clay',
  };
  return isZh ? zhMap[style] ?? style : enMap[style] ?? style;
}

const ASSET_VIEW_KEYWORDS = [
  'library', 'canvas', 'system', 'icon', 'type', 'font', 'palette', 'logo',
  'folder', 'grid', 'list', 'layer', 'sidebar', 'artboard', 'desktop', 'phone', 'eye', 'view',
];
const CANVAS_EDIT_KEYWORDS = [
  'cursor', 'hand', 'comment', 'play', 'stop', 'fit', 'expand', 'zoom', 'fill',
  'collapse', 'edit', 'copy', 'undo', 'redo', 'guide', 'pen', 'contrast', 'crop', 'move',
];
const FILE_DESIGN_KEYWORDS = [
  'link', 'unlink', 'import', 'export', 'code', 'share', 'archive', 'history',
  'pipette', 'color', 'swatch', 'file', 'download', 'upload', 'token',
];

export function classifyIconSemanticGroup(icon: NormalizedIconEntry): IconSemanticGroupKey {
  if (icon.group) {
    const g = icon.group.toLowerCase();
    if (g.includes('asset') || g.includes('view') || g.includes('资产')) return 'assets';
    if (g.includes('canvas') || g.includes('edit') || g.includes('画布')) return 'canvas';
    if (g.includes('file') || g.includes('design') || g.includes('文件')) return 'files';
  }
  const slug = formatShortIconName(icon.name).toLowerCase();
  if (ASSET_VIEW_KEYWORDS.some((kw) => slug.includes(kw))) return 'assets';
  if (CANVAS_EDIT_KEYWORDS.some((kw) => slug.includes(kw))) return 'canvas';
  if (FILE_DESIGN_KEYWORDS.some((kw) => slug.includes(kw))) return 'files';
  return 'general';
}

export function buildIconFilterTabs(
  icons: NormalizedIconEntry[],
  styleCounts: Record<string, number>,
  isZh: boolean,
): IconFilterTabItem[] {
  const allTab: IconFilterTabItem = {
    id: 'all',
    label: isZh ? '全部图标' : 'All Icons',
    count: icons.length,
    kind: 'all',
  };
  const populatedStyles = ICON_STYLES.filter((st) => (styleCounts[st] ?? 0) > 0);
  if (populatedStyles.length > 1) {
    return [
      allTab,
      ...populatedStyles.map((st) => ({
        id: `style:${st}`,
        label: formatIconStyleLabel(st, isZh),
        count: styleCounts[st] ?? 0,
        kind: 'style' as const,
      })),
    ];
  }
  if (icons.length >= 8) {
    const groupCounts: Record<IconSemanticGroupKey, number> = {
      assets: 0,
      canvas: 0,
      files: 0,
      general: 0,
    };
    for (const item of icons) {
      groupCounts[classifyIconSemanticGroup(item)] += 1;
    }
    const groupDefs: ReadonlyArray<{ key: IconSemanticGroupKey; zh: string; en: string }> = [
      { key: 'assets', zh: '资产与视图', en: 'Assets & Views' },
      { key: 'canvas', zh: '画布与编辑', en: 'Canvas & Edit' },
      { key: 'files', zh: '文件与设计', en: 'File & Design' },
      { key: 'general', zh: '通用操作', en: 'General' },
    ];
    const nonEmptyGroups = groupDefs.filter((g) => groupCounts[g.key] > 0);
    if (nonEmptyGroups.length > 1) {
      return [
        allTab,
        ...nonEmptyGroups.map((g) => ({
          id: `group:${g.key}`,
          label: isZh ? g.zh : g.en,
          count: groupCounts[g.key],
          kind: 'group' as const,
        })),
      ];
    }
  }
  return [
    allTab,
    ...ICON_STYLES.slice(0, 4).map((st) => ({
      id: `style:${st}`,
      label: formatIconStyleLabel(st, isZh),
      count: styleCounts[st] ?? 0,
      kind: 'style' as const,
    })),
  ];
}
