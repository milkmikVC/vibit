import React from 'react';
import { Icon } from '@iconify/react';
import { Input } from '../../components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Switch } from '../../components/ui/switch';
import { useWorkbenchText } from '../workbenchMessages';
import {
  ICON_PREVIEW_SIZES,
  type IconFilterTabItem,
  type IconPreviewSize,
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

interface IconStudioToolbarProps {
  title: string;
  projectName: string;
  search: string;
  activeTab: string;
  filterTabs: IconFilterTabItem[];
  totalCount: number;
  revision: number;
  pendingCandidatesCount: number;
  previewSize: IconPreviewSize;
  primaryColor: string;
  accentColor: string;
  surfaceMode: IconSurfaceMode;
  showWallKeylines: boolean;
  copiedPrompt: boolean;
  hasIcons: boolean;
  locked: boolean;
  busy: boolean;
  onChangeSearch: (next: string) => void;
  onChangeActiveTab: (next: string) => void;
  onChangePreviewSize: (next: IconPreviewSize) => void;
  onChangePrimaryColor: (next: string) => void;
  onChangeAccentColor: (next: string) => void;
  onChangeSurfaceMode: (next: IconSurfaceMode) => void;
  onChangeWallKeylines: (next: boolean) => void;
  onCopyPrompt: () => void;
  onClickUpload: () => void;
  onClickExport: () => void;
  onOpenCandidateModal: () => void;
}

export const IconStudioToolbar: React.FC<IconStudioToolbarProps> = ({
  title,
  projectName,
  search,
  activeTab,
  filterTabs,
  totalCount,
  revision,
  pendingCandidatesCount,
  previewSize,
  primaryColor,
  accentColor,
  surfaceMode,
  showWallKeylines,
  copiedPrompt,
  hasIcons,
  locked,
  busy,
  onChangeSearch,
  onChangeActiveTab,
  onChangePreviewSize,
  onChangePrimaryColor,
  onChangeAccentColor,
  onChangeSurfaceMode,
  onChangeWallKeylines,
  onCopyPrompt,
  onClickUpload,
  onClickExport,
  onOpenCandidateModal,
}) => {
  const { locale, wt } = useWorkbenchText();
  const isZh = locale === 'zh-CN';
  const compactSizes = ICON_PREVIEW_SIZES.filter((sz) => sz <= 48);

  return (
    <div>
      {/* Top Heading Row (.page-heading): "Vibit Solid ▾" on left, ONLY [🔍 搜索图标] + [🎚] on right */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 flex-1">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                title={title}
                className="group -ml-2 inline-flex cursor-pointer items-center gap-2.5 rounded-[12px] px-2 py-1 text-left transition-colors hover:bg-[#111827]/[0.04]"
              >
                <span className="whitespace-nowrap text-[32px] leading-[1.2] font-bold tracking-[-0.035em] text-[#15171d] dark:text-foreground">
                  {title}
                </span>
                <Icon
                  icon="heroicons:chevron-down"
                  className="h-[19px] w-[19px] shrink-0 text-[#9096a1] transition-all duration-150 group-hover:translate-y-0.5 group-hover:text-[#2864eb]"
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-60 rounded-[16px] border border-[rgba(20,31,53,0.08)] bg-white p-1.5 text-[#15171d] shadow-[0_12px_35px_rgba(17,28,52,0.13),0_1px_3px_rgba(24,34,57,0.05)]"
            >
              <div className="px-3 py-2">
                <div className="truncate text-[13px] font-semibold text-[#15171d]">{title}</div>
                <div className="mt-0.5 text-[11.5px] text-[#707784]">
                  {projectName} · {totalCount} {isZh ? '个图标' : 'icons'} ·{' '}
                  {wt('wb.common.revision', { rev: revision })}
                </div>
              </div>
              <hr className="my-1 border-t border-[#e9ebf0]" />
              {pendingCandidatesCount > 0 ? (
                <button
                  type="button"
                  onClick={onOpenCandidateModal}
                  className="flex h-[34px] w-full cursor-pointer items-center justify-between rounded-[10px] px-3 text-left text-[13px] font-medium text-[#2864eb] transition-colors hover:bg-[#2864eb]/[0.07]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon icon="lucide:sparkles" className="h-4 w-4" />
                    <span>{isZh ? '对比候选图标' : 'Compare Candidates'}</span>
                  </span>
                  <span className="rounded-full bg-[#2864eb] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white">
                    {pendingCandidatesCount}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                disabled={locked || busy}
                onClick={onClickUpload}
                className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4 text-[#555d6d]" />
                <span>{wt('wb.icon.uploadSvgs')}</span>
              </button>
              <button
                type="button"
                onClick={onCopyPrompt}
                className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb]"
              >
                <Icon
                  icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
                  className="h-4 w-4 text-[#555d6d]"
                />
                <span>{copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}</span>
              </button>
              <button
                type="button"
                disabled={busy || !hasIcons}
                onClick={onClickExport}
                className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4 text-[#555d6d]" />
                <span>{wt('wb.common.exportZip')}</span>
              </button>
            </PopoverContent>
          </Popover>
        </h1>

        <div className="flex shrink-0 items-center gap-2.5">
          <label className="inline-flex h-[37px] w-[220px] cursor-text items-center gap-2.5 rounded-[16px] bg-[#f5f6f8] px-3.5 text-[13.5px] text-[#777e8d] transition-all focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb] dark:bg-surface-elevated">
            <Icon icon="heroicons:magnifying-glass" className="h-[17px] w-[17px] shrink-0" />
            <input
              type="search"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={isZh ? '搜索图标' : 'Search icons'}
              aria-label={isZh ? '搜索图标' : 'Search icons'}
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[#15171d] placeholder:text-[#888f9c] focus:outline-none dark:text-foreground"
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

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                title={isZh ? '显示与工作台操作' : 'Display & Actions'}
                aria-label={isZh ? '显示与工作台操作' : 'Display & Actions'}
                className="inline-grid h-[34px] w-[34px] cursor-pointer place-items-center rounded-[11px] text-[#5d6471] transition-colors hover:bg-[#111827]/[0.05] hover:text-[#15171d] data-[state=open]:bg-[#2864eb]/[0.08] data-[state=open]:text-[#2864eb]"
              >
                <Icon icon="lucide:sliders-horizontal" className="h-[18px] w-[18px]" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-[272px] space-y-3 rounded-[16px] border border-[rgba(20,31,53,0.08)] bg-white p-3.5 text-[#15171d] shadow-[0_12px_35px_rgba(17,28,52,0.14),0_1px_3px_rgba(24,34,57,0.05)]"
            >
              <div>
                <div className="mb-1.5 text-[11.5px] font-medium text-[#707784]">
                  {isZh ? '图标尺寸' : 'Preview Size'}
                </div>
                <div className="grid grid-cols-6 gap-0.5 rounded-[10px] bg-[#eff1f6] p-[3px] font-mono text-[11.5px]">
                  {compactSizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onChangePreviewSize(sz)}
                      aria-pressed={previewSize === sz}
                      className={`h-[26px] cursor-pointer rounded-[7.5px] transition-all ${
                        previewSize === sz
                          ? 'bg-white font-semibold text-[#15171d] shadow-[0_1px_3px_rgba(15,26,48,0.1)]'
                          : 'text-[#687285] hover:text-[#15171d]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11.5px] font-medium text-[#707784]">
                  {wt('wb.icon.surfaceLabel')}
                </div>
                <div className="grid grid-cols-3 gap-0.5 rounded-[10px] bg-[#eff1f6] p-[3px] text-[12px]">
                  {(['light', 'dark', 'checkerboard'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeSurfaceMode(mode)}
                      aria-pressed={surfaceMode === mode}
                      className={`h-[26px] cursor-pointer rounded-[7.5px] font-medium transition-all ${
                        surfaceMode === mode
                          ? 'bg-white text-[#15171d] shadow-[0_1px_3px_rgba(15,26,48,0.1)]'
                          : 'text-[#687285] hover:text-[#15171d]'
                      }`}
                    >
                      {wt(
                        mode === 'light'
                          ? 'wb.icon.surfaceLight'
                          : mode === 'dark'
                            ? 'wb.icon.surfaceDark'
                            : 'wb.icon.surfaceChecker',
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-[#707784]">{wt('wb.icon.primaryColor')}</span>
                  <div className="flex items-center gap-1">
                    {PRESET_ICON_COLORS.slice(0, 5).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onChangePrimaryColor(preset)}
                        className={`h-5 w-5 cursor-pointer rounded-[5px] ${
                          primaryColor.toLowerCase() === preset.toLowerCase()
                            ? 'ring-2 ring-[#2864eb] ring-offset-1'
                            : 'shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]'
                        }`}
                        style={{ backgroundColor: preset }}
                        aria-label={preset}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-16 shrink-0 text-[11.5px] text-[#707784]">
                    {wt('wb.icon.accentColor')}
                  </span>
                  <input
                    type="color"
                    value={/^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : '#2864eb'}
                    onChange={(e) => onChangeAccentColor(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded-[6px] border border-[#dfe3ec] bg-white p-0.5"
                  />
                  <Input
                    value={accentColor}
                    onChange={(e) => onChangeAccentColor(e.target.value)}
                    className="h-7 font-mono text-[11.5px]"
                  />
                </div>
                <div className="flex items-center justify-between pt-0.5 text-[12px]">
                  <span className="text-[#707784]">{wt('wb.icon.keylineGrid')}</span>
                  <Switch
                    checked={showWallKeylines}
                    onCheckedChange={onChangeWallKeylines}
                    className="data-[state=checked]:bg-[#2864eb]"
                  />
                </div>
              </div>

              <hr className="border-t border-[#e9ebf0]" />

              <div className="space-y-0.5">
                <button
                  type="button"
                  disabled={locked || busy}
                  onClick={onClickUpload}
                  className="flex h-[33px] w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[12.5px] font-medium text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4" />
                  <span>{wt('wb.icon.uploadSvgs')}</span>
                </button>
                <button
                  type="button"
                  onClick={onCopyPrompt}
                  className="flex h-[33px] w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[12.5px] font-medium text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb]"
                >
                  <Icon
                    icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
                    className="h-4 w-4 text-[#2864eb]"
                  />
                  <span>
                    {copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy || !hasIcons}
                  onClick={onClickExport}
                  className="flex h-[33px] w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[12.5px] font-medium text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4" />
                  <span>{wt('wb.common.exportZip')}</span>
                </button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Second Row (.boardbar): Clean 48px Bottom-Bordered Underline Tabs */}
      <div className="mt-5 flex h-[48px] items-center justify-between gap-4 border-b border-[#e9ebf0] dark:border-border">
        <nav
          className="flex h-full items-center gap-7 overflow-x-auto scrollbar-none"
          aria-label={isZh ? '图标分类' : 'Icon Categories'}
        >
          {filterTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeActiveTab(tab.id)}
                aria-pressed={active}
                className={`relative inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 text-[14.5px] whitespace-nowrap transition-colors ${
                  active
                    ? 'font-semibold text-[#2864eb] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#2864eb]'
                    : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
                }`}
              >
                <span>{tab.label}</span>
                <small
                  className={`text-[12px] font-normal tabular-nums ${
                    active ? 'text-[#2864eb]' : 'text-[#929aa8]'
                  }`}
                >
                  {tab.count}
                </small>
              </button>
            );
          })}
        </nav>

        {pendingCandidatesCount > 0 ? (
          <button
            type="button"
            onClick={onOpenCandidateModal}
            className="inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#eef3ff] px-3 text-[12px] font-semibold text-[#2864eb] transition-colors hover:bg-[#e1ebff]"
          >
            <Icon icon="lucide:sparkles" className="h-3.5 w-3.5" />
            <span>
              {isZh
                ? `${pendingCandidatesCount} 项候选待对比`
                : `${pendingCandidatesCount} Candidates`}
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
};
