import React from 'react';
import { Icon } from '@iconify/react';
import { Input } from '../../components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useWorkbenchText } from '../workbenchMessages';
import {
  ICON_PREVIEW_SIZES,
  ICON_STYLES,
  type IconPreviewSize,
  type IconStyleKind,
  type IconSurfaceMode,
} from './iconHelpers';

const PRESET_ICON_COLORS = [
  '#15171d',
  '#2864eb',
  '#765bed',
  '#118d75',
  '#545f73',
  '#e11d48',
  '#d97706',
  '#f8fafc',
];

const ColorPickerPopover: React.FC<{
  label: string;
  color: string;
  onChange: (next: string) => void;
}> = ({ label, color, onChange }) => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        type="button"
        className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#f2f4f9] px-2.5 text-[12px] font-medium text-[#242b38] transition-colors hover:bg-[#e8ecf4] dark:bg-surface-elevated dark:text-foreground"
      >
        <span
          className="h-3.5 w-3.5 rounded-[4px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]"
          style={{ backgroundColor: color }}
        />
        <span>{label}</span>
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-60 space-y-2.5 rounded-[14px]">
      <div className="text-[12px] font-semibold text-foreground">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {PRESET_ICON_COLORS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            className={`h-6 w-6 cursor-pointer rounded-[6px] transition-transform hover:scale-110 ${
              color.toLowerCase() === preset.toLowerCase()
                ? 'ring-2 ring-[#2864eb] ring-offset-1'
                : 'shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]'
            }`}
            style={{ backgroundColor: preset }}
            aria-label={preset}
          />
        ))}
      </div>
      <div className="flex items-center gap-2 pt-1">
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#15171d'}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-9 cursor-pointer rounded-[7px] border border-border bg-transparent p-0.5"
        />
        <Input
          value={color}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 font-mono text-[12px]"
        />
      </div>
    </PopoverContent>
  </Popover>
);

interface IconStudioToolbarProps {
  title: string;
  search: string;
  styleFilter: IconStyleKind | 'all';
  styleCounts: Record<string, number>;
  totalCount: number;
  revision: number;
  previewSize: IconPreviewSize;
  primaryColor: string;
  accentColor: string;
  surfaceMode: IconSurfaceMode;
  showKeylineGrid: boolean;
  copiedPrompt: boolean;
  hasIcons: boolean;
  locked: boolean;
  busy: boolean;
  onChangeSearch: (next: string) => void;
  onChangeStyleFilter: (next: IconStyleKind | 'all') => void;
  onChangePreviewSize: (next: IconPreviewSize) => void;
  onChangePrimaryColor: (next: string) => void;
  onChangeAccentColor: (next: string) => void;
  onChangeSurfaceMode: (next: IconSurfaceMode) => void;
  onChangeKeylineGrid: (next: boolean) => void;
  onCopyPrompt: () => void;
  onClickUpload: () => void;
  onClickExport: () => void;
}

export const IconStudioToolbar: React.FC<IconStudioToolbarProps> = ({
  title,
  search,
  styleFilter,
  styleCounts,
  totalCount,
  revision,
  previewSize,
  primaryColor,
  accentColor,
  surfaceMode,
  showKeylineGrid,
  copiedPrompt,
  hasIcons,
  locked,
  busy,
  onChangeSearch,
  onChangeStyleFilter,
  onChangePreviewSize,
  onChangePrimaryColor,
  onChangeAccentColor,
  onChangeSurfaceMode,
  onChangeKeylineGrid,
  onCopyPrompt,
  onClickUpload,
  onClickExport,
}) => {
  const { wt } = useWorkbenchText();
  const compactSizes = ICON_PREVIEW_SIZES.filter((sz) => sz <= 48);

  return (
    <div className="space-y-4">
      {/* Page Heading Row inside Foreground White Board */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h1 className="truncate text-[24px] font-semibold tracking-[-0.03em] text-[#15171d] dark:text-foreground">
            {title}
          </h1>
          <span className="shrink-0 font-mono text-[12px] tabular-nums text-[#8a909b]">
            {totalCount} · {wt('wb.common.revision', { rev: revision })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-[36px] w-52 items-center gap-2 rounded-[14px] bg-[#f5f6f8] px-3 text-[13px] text-[#777e8d] transition-shadow focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb] dark:bg-surface-elevated">
            <Icon icon="heroicons:magnifying-glass" className="h-4 w-4 shrink-0" />
            <input
              type="search"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={wt('wb.icon.searchPlaceholder')}
              aria-label={wt('wb.icon.searchPlaceholder')}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-[#15171d] placeholder:text-[#888f9c] focus:outline-none dark:text-foreground"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                className="cursor-pointer text-[#888f9c] hover:text-[#15171d]"
              >
                <Icon icon="heroicons:x-mark" className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </label>

          <button
            type="button"
            onClick={onCopyPrompt}
            className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#f2f4f9] px-3 text-[12.5px] font-medium text-[#273042] transition-colors hover:bg-[#e8ecf4] dark:bg-surface-elevated dark:text-foreground"
          >
            <Icon
              icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
              className="h-3.5 w-3.5 text-[#2864eb]"
            />
            <span>{copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}</span>
          </button>

          <button
            type="button"
            disabled={locked || busy}
            onClick={onClickUpload}
            className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#f2f4f9] px-3 text-[12.5px] font-medium text-[#273042] transition-colors hover:bg-[#e8ecf4] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-surface-elevated dark:text-foreground"
          >
            <Icon icon="heroicons:arrow-up-tray" className="h-3.5 w-3.5" />
            <span>{wt('wb.icon.uploadSvgs')}</span>
          </button>

          <button
            type="button"
            disabled={busy || !hasIcons}
            onClick={onClickExport}
            className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#15171c] px-3.5 text-[12.5px] font-medium text-white shadow-xs transition-colors hover:bg-[#272c36] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5" />
            <span>{wt('wb.common.exportZip')}</span>
          </button>
        </div>
      </div>

      {/* Underline Style Filter Nav + Display Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ebf0] dark:border-border">
        <nav className="flex items-center gap-6 overflow-x-auto" aria-label={wt('wb.icon.allStyles')}>
          <button
            type="button"
            onClick={() => onChangeStyleFilter('all')}
            aria-pressed={styleFilter === 'all'}
            className={`relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 text-[13.5px] transition-colors ${
              styleFilter === 'all'
                ? 'font-semibold text-[#2864eb] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:rounded-full after:bg-[#2864eb]'
                : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
            }`}
          >
            <span>{wt('wb.icon.allStyles')}</span>
            <small className="font-mono text-[11.5px] tabular-nums opacity-75">{totalCount}</small>
          </button>

          {ICON_STYLES.map((st) => {
            const active = styleFilter === st;
            const count = styleCounts[st] ?? 0;
            return (
              <button
                key={st}
                type="button"
                onClick={() => onChangeStyleFilter(st)}
                aria-pressed={active}
                className={`relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 text-[13.5px] capitalize transition-colors ${
                  active
                    ? 'font-semibold text-[#2864eb] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:rounded-full after:bg-[#2864eb]'
                    : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
                }`}
              >
                <span>{st}</span>
                <small className="font-mono text-[11.5px] tabular-nums opacity-75">{count}</small>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-1.5 pb-1.5">
          <div className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] bg-[#eff2f7] p-[2.5px] font-mono text-[11px] dark:bg-surface-elevated">
            {compactSizes.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onChangePreviewSize(sz)}
                aria-pressed={previewSize === sz}
                className={`h-[25px] cursor-pointer rounded-[6.5px] px-2 transition-all ${
                  previewSize === sz
                    ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)] dark:bg-surface dark:text-foreground'
                    : 'text-[#687285] hover:text-[#151923]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <ColorPickerPopover
            label={wt('wb.icon.primaryColor')}
            color={primaryColor}
            onChange={onChangePrimaryColor}
          />
          <ColorPickerPopover
            label={wt('wb.icon.accentColor')}
            color={accentColor}
            onChange={onChangeAccentColor}
          />

          <div className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] bg-[#eff2f7] p-[2.5px] text-[11.5px] dark:bg-surface-elevated">
            {(['light', 'dark', 'checkerboard'] as const).map((mode) => {
              const labelKey =
                mode === 'light'
                  ? 'wb.icon.surfaceLight'
                  : mode === 'dark'
                    ? 'wb.icon.surfaceDark'
                    : 'wb.icon.surfaceChecker';
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeSurfaceMode(mode)}
                  aria-pressed={surfaceMode === mode}
                  className={`h-[25px] cursor-pointer rounded-[6.5px] px-2 font-medium transition-all ${
                    surfaceMode === mode
                      ? 'bg-white text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)] dark:bg-surface dark:text-foreground'
                      : 'text-[#687285] hover:text-[#151923]'
                  }`}
                >
                  {wt(labelKey)}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onChangeKeylineGrid(!showKeylineGrid)}
            aria-pressed={showKeylineGrid}
            className={`inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[8.5px] px-2.5 text-[11.5px] font-medium transition-colors ${
              showKeylineGrid
                ? 'bg-[#e8f0ff] text-[#2864eb]'
                : 'bg-[#f2f4f9] text-[#5c6577] hover:bg-[#e8ecf4] dark:bg-surface-elevated'
            }`}
          >
            <Icon icon="lucide:scan" className="h-3.5 w-3.5" />
            <span>{wt('wb.icon.keylineShort')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
