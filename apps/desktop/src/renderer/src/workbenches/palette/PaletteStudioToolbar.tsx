import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useWorkbenchText } from '../workbenchMessages';
import { normalizeHex } from './paletteColorMath';
import type { NormalizedPalettePayload, PaletteRampRole } from './paletteHelpers';

export type PaletteBoardView = 'ramps' | 'semantic' | 'preview';

interface PaletteStudioToolbarProps {
  title: string;
  projectName: string;
  payload: NormalizedPalettePayload;
  boardView: PaletteBoardView;
  colorFormat: 'hex' | 'oklch';
  copiedPrompt: boolean;
  locked: boolean;
  busy: boolean;
  onChangeBoardView: (view: PaletteBoardView) => void;
  onChangeColorFormat: (fmt: 'hex' | 'oklch') => void;
  onCopyPrompt: () => void;
  onClickImport: () => void;
  onExportZip: () => void;
  onAddRamp: (name: string, role: PaletteRampRole, seedHex: string) => Promise<void>;
}

export const PaletteStudioToolbar: React.FC<PaletteStudioToolbarProps> = ({
  title,
  projectName,
  payload,
  boardView,
  colorFormat,
  copiedPrompt,
  locked,
  busy,
  onChangeBoardView,
  onChangeColorFormat,
  onCopyPrompt,
  onClickImport,
  onExportZip,
  onAddRamp,
}) => {
  const { locale, wt } = useWorkbenchText();
  const isZh = locale === 'zh-CN';
  const [newRampName, setNewRampName] = useState('Jade');
  const [newRampRole, setNewRampRole] = useState<PaletteRampRole>('secondary');
  const [newRampSeed, setNewRampSeed] = useState('#118d75');

  const navItems: ReadonlyArray<{ id: PaletteBoardView; label: string }> = [
    { id: 'ramps', label: isZh ? '色阶' : 'Color Ramps' },
    { id: 'semantic', label: isZh ? '语义色' : 'Semantic' },
    { id: 'preview', label: isZh ? '应用预览' : 'App Preview' },
  ];

  return (
    <header className="shrink-0">
      {/* Top Heading Row (.page-heading): "Vibit Colors ▾" on left, ONLY [+ 添加色阶] dark pill on right */}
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
                  icon="vibit-solid:chevron-down"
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
                  {projectName} · {payload.ramps.length} {isZh ? '组色阶' : 'ramps'}
                </div>
              </div>
              <hr className="my-1 border-t border-[#e9ebf0]" />
              <div className="flex items-center justify-between px-3 py-1.5 text-[12.5px]">
                <span className="text-[#707784]">{isZh ? '色值显示' : 'Color Space'}</span>
                <div className="inline-flex h-[26px] items-center gap-0.5 rounded-[8px] bg-[#eff1f6] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => onChangeColorFormat('hex')}
                    className={`h-[22px] cursor-pointer rounded-[6px] px-2 font-medium ${
                      colorFormat === 'hex'
                        ? 'bg-white text-[#15171d] shadow-2xs'
                        : 'text-[#687285]'
                    }`}
                  >
                    HEX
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
                disabled={!payload.hasExplicitContent || busy}
                onClick={onExportZip}
                className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="vibit-solid:download" className="h-4 w-4 text-[#555d6d]" />
                <span>{wt('wb.common.exportZip')}</span>
              </button>
            </PopoverContent>
          </Popover>
        </h1>

        <div className="flex shrink-0 items-center">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={locked || busy}
                className="inline-flex h-[37px] cursor-pointer items-center gap-1.5 rounded-[16px] bg-[#15171c] px-4 text-[13.5px] font-medium text-white transition-all hover:bg-[#2c303a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="vibit-solid:plus" className="h-4 w-4" />
                <span>{isZh ? '添加色阶' : 'Add Ramp'}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-72 space-y-3 rounded-[16px] border border-[rgba(20,31,53,0.08)] bg-white p-4 text-[#15171d] shadow-[0_12px_35px_rgba(17,28,52,0.14),0_1px_3px_rgba(24,34,57,0.05)]"
            >
              <div className="text-[13px] font-semibold text-[#151923]">
                {isZh ? '添加色阶' : 'Add Ramp'}
              </div>
              <input
                type="text"
                value={newRampName}
                onChange={(e) => setNewRampName(e.target.value)}
                placeholder={isZh ? '色阶名称（如 Jade）' : 'Ramp name (e.g. Jade)'}
                className="h-8.5 w-full rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] text-[#151923] outline-none focus:bg-white focus:ring-[1.5px] focus:ring-[#2864eb]"
              />
              <div className="grid grid-cols-4 gap-1 text-[11.5px]">
                {(['primary', 'secondary', 'neutral', 'semantic'] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setNewRampRole(role)}
                    className={`cursor-pointer rounded-[7.5px] px-1.5 py-1.5 font-medium capitalize transition-colors ${
                      newRampRole === role
                        ? 'bg-[#e9f0ff] text-[#2864eb]'
                        : 'bg-[#f3f5f9] text-[#687285] hover:text-[#151923]'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={normalizeHex(newRampSeed) ?? '#118d75'}
                  onChange={(e) => setNewRampSeed(e.target.value)}
                  className="h-8.5 w-10 cursor-pointer rounded-[8px] border border-[rgba(15,23,42,0.1)] bg-white p-0.5"
                />
                <input
                  type="text"
                  value={newRampSeed}
                  onChange={(e) => setNewRampSeed(e.target.value)}
                  className="h-8.5 flex-1 rounded-[9px] bg-[#f3f5f9] px-3 font-mono text-[12px] text-[#151923] outline-none focus:bg-white focus:ring-[1.5px] focus:ring-[#2864eb]"
                />
              </div>
              <button
                type="button"
                disabled={!newRampName.trim() || !normalizeHex(newRampSeed) || locked || busy}
                onClick={() => {
                  const clean = normalizeHex(newRampSeed);
                  if (clean && newRampName.trim()) {
                    void onAddRamp(newRampName.trim(), newRampRole, clean);
                  }
                }}
                className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#2864eb] text-[13px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="vibit-solid:spark" className="h-3.5 w-3.5" />
                <span>{wt('wb.palette.regenerateRamp')}</span>
              </button>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Second Row (.boardbar): Clean 48px Bottom-Bordered Underline Tabs (色阶 | 语义色 | 应用预览) */}
      <nav
        className="mt-5 flex h-[48px] items-center gap-8 overflow-x-auto border-b border-[#e9ebf0] scrollbar-none"
        aria-label={isZh ? '色板视图' : 'Palette Sections'}
      >
        {navItems.map((tab) => {
          const active = boardView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeBoardView(tab.id)}
              aria-pressed={active}
              className={`relative inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 text-[14.5px] whitespace-nowrap transition-colors ${
                active
                  ? 'font-semibold text-[#2864eb] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#2864eb]'
                  : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
};
