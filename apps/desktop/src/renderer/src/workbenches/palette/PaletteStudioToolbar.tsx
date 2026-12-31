import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useWorkbenchText } from '../workbenchMessages';
import { normalizeHex } from './paletteColorMath';
import type { NormalizedPalettePayload, PaletteRampRole } from './paletteHelpers';

export type PaletteBoardView = 'all' | 'ramps' | 'semantic' | 'preview';

interface PaletteStudioToolbarProps {
  title: string;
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
  onAddRamp: (name: string, role: PaletteRampRole, seedHex: string) => Promise<void>;
}

export const PaletteStudioToolbar: React.FC<PaletteStudioToolbarProps> = ({
  title,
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
  onAddRamp,
}) => {
  const { wt } = useWorkbenchText();
  const [newRampName, setNewRampName] = useState('Jade');
  const [newRampRole, setNewRampRole] = useState<PaletteRampRole>('secondary');
  const [newRampSeed, setNewRampSeed] = useState('#118d75');

  const navItems: ReadonlyArray<{ id: PaletteBoardView; label: string; count?: number }> = [
    { id: 'all', label: wt('wb.common.viewAll') },
    { id: 'ramps', label: wt('wb.palette.navRamps'), count: payload.ramps.length },
    { id: 'semantic', label: wt('wb.palette.navSemantic') },
    { id: 'preview', label: wt('wb.palette.navPreview') },
  ];

  return (
    <header className="shrink-0 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-[26px] font-semibold tracking-[-0.03em] text-[#15171d]">
            {title}
          </h1>
          <div className="inline-flex h-[30px] items-center gap-0.5 rounded-[9px] bg-[#eff2f7] p-0.5 font-mono text-[11.5px]">
            <button
              type="button"
              onClick={() => onChangeColorFormat('hex')}
              className={`h-[25px] cursor-pointer rounded-[7px] px-2.5 font-medium transition-all ${
                colorFormat === 'hex'
                  ? 'bg-white text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.09)]'
                  : 'text-[#687285] hover:text-[#151923]'
              }`}
            >
              HEX
            </button>
            <button
              type="button"
              onClick={() => onChangeColorFormat('oklch')}
              className={`h-[25px] cursor-pointer rounded-[7px] px-2.5 font-medium transition-all ${
                colorFormat === 'oklch'
                  ? 'bg-white text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.09)]'
                  : 'text-[#687285] hover:text-[#151923]'
              }`}
            >
              OKLCH
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyPrompt}
            className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#2b3445] transition-colors hover:bg-[#e9edf5] hover:text-[#2864eb]"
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
            onClick={onClickImport}
            className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#2b3445] transition-colors hover:bg-[#e9edf5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="heroicons:arrow-up-tray" className="h-3.5 w-3.5" />
            <span>{wt('wb.palette.importTokens')}</span>
          </button>

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={locked || busy}
                className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[13px] bg-[#15171c] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#272b35] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="heroicons:plus" className="h-4 w-4" />
                <span>{wt('wb.palette.addRamp')}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-2.5 rounded-[14px] p-3.5">
              <div className="text-[12.5px] font-semibold text-[#151923]">
                {wt('wb.palette.addRamp')}
              </div>
              <input
                type="text"
                value={newRampName}
                onChange={(e) => setNewRampName(e.target.value)}
                className="h-8 w-full rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12.5px] text-[#151923] outline-none focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
              />
              <div className="grid grid-cols-4 gap-1 text-[11px]">
                {(['primary', 'secondary', 'neutral', 'semantic'] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setNewRampRole(role)}
                    className={`cursor-pointer rounded-[7px] px-1.5 py-1 font-medium capitalize transition-colors ${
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
                  className="h-8 w-10 cursor-pointer rounded-[7px] border border-[rgba(15,23,42,0.1)] bg-white p-0.5"
                />
                <input
                  type="text"
                  value={newRampSeed}
                  onChange={(e) => setNewRampSeed(e.target.value)}
                  className="h-8 flex-1 rounded-[8.5px] bg-[#eceff6] px-2.5 font-mono text-[12px] text-[#151923] outline-none focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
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
                className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#2864eb] text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon icon="lucide:sparkles" className="h-3.5 w-3.5" />
                <span>{wt('wb.palette.regenerateRamp')}</span>
              </button>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <nav className="mt-4 flex h-[40px] items-center gap-6 overflow-x-auto border-b border-[#e9ebf0]">
        {navItems.map((tab) => {
          const active = boardView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeBoardView(tab.id)}
              className={`relative inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 text-[14px] transition-colors ${
                active
                  ? 'font-semibold text-[#2864eb]'
                  : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' ? (
                <span
                  className={`font-mono text-[11.5px] tabular-nums ${
                    active ? 'text-[#2864eb]' : 'text-[#929aa8]'
                  }`}
                >
                  {tab.count}
                </span>
              ) : null}
              {active ? (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#2864eb]" />
              ) : null}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
