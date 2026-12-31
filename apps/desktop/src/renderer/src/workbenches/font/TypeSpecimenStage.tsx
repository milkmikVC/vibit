import React from 'react';
import { Icon } from '@iconify/react';
import { useWorkbenchText } from '../workbenchMessages';
import type { NormalizedFontStyle } from './fontHelpers';

export type SpecimenPaperMode = 'warm' | 'white' | 'dark';
export type SpecimenAlignMode = 'left' | 'center' | 'right';

interface TypeSpecimenStageProps {
  family: string;
  previewFontStack: string;
  activeStyle: NormalizedFontStyle | null;
  sampleText: string;
  waterfallSizes: number[];
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  paperMode: SpecimenPaperMode;
  textAlign: SpecimenAlignMode;
  onChangeSampleText: (next: string) => void;
  onChangePaperMode: (mode: SpecimenPaperMode) => void;
  onChangeTextAlign: (align: SpecimenAlignMode) => void;
  onResetSpecimen: () => void;
}

export const TypeSpecimenStage: React.FC<TypeSpecimenStageProps> = ({
  family,
  previewFontStack,
  activeStyle,
  sampleText,
  waterfallSizes,
  fontSize,
  lineHeight,
  letterSpacing,
  paperMode,
  textAlign,
  onChangeSampleText,
  onChangePaperMode,
  onChangeTextAlign,
  onResetSpecimen,
}) => {
  const { wt } = useWorkbenchText();
  const activeWeight = activeStyle?.weight ?? 400;
  const activeCssStyle = activeStyle?.cssStyle ?? 'normal';
  const waterfallLine = (sampleText.split('\n')[0] || family).trim() || family;

  const paperClass =
    paperMode === 'dark'
      ? 'bg-[#191b20] text-[#f5f7fb]'
      : paperMode === 'white'
        ? 'bg-white text-[#15171d] shadow-[inset_0_0_0_1px_#e9ebf0]'
        : 'bg-[#f7f6f2] text-[#1b1b19]';

  return (
    <section className="space-y-6">
      {/* Interactive Proof Card (.vx-proof) */}
      <div className={`rounded-[15px] px-6 py-5 transition-colors ${paperClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] opacity-65">
          <span className="font-medium">{family}</span>
          <span className="font-mono">
            {activeStyle?.styleName ?? 'Regular'} · {activeWeight}
          </span>
        </div>

        <textarea
          value={sampleText}
          onChange={(e) => onChangeSampleText(e.target.value)}
          rows={2}
          spellCheck={false}
          placeholder={wt('wb.font.specimenPlaceholder')}
          aria-label={wt('wb.font.specimenTitle')}
          className="my-6 block w-full resize-y border-0 bg-transparent px-1 py-1 outline-none placeholder:opacity-40"
          style={{
            fontFamily: previewFontStack,
            fontWeight: activeWeight,
            fontStyle: activeCssStyle,
            fontSize: `${fontSize}px`,
            lineHeight,
            letterSpacing: `${letterSpacing}em`,
            textAlign,
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1.5 opacity-60">
            <Icon icon="lucide:pencil" className="h-3.5 w-3.5" />
            {wt('wb.font.editHint')}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {/* Paper mode switch */}
            <div className="inline-flex h-[27px] items-center gap-0.5 rounded-[8px] bg-black/6 p-0.5 text-[11px]">
              {(
                [
                  { id: 'warm', label: wt('wb.font.paperWarm') },
                  { id: 'white', label: wt('wb.font.paperWhite') },
                  { id: 'dark', label: wt('wb.font.paperDark') },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangePaperMode(p.id)}
                  className={`h-[23px] cursor-pointer rounded-[6px] px-2 font-medium transition-all ${
                    paperMode === p.id
                      ? 'bg-white text-[#151923] shadow-2xs'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Alignment switch */}
            <div className="inline-flex h-[27px] items-center gap-0.5 rounded-[8px] bg-black/6 p-0.5">
              {(
                [
                  { id: 'left', icon: 'lucide:align-left' },
                  { id: 'center', icon: 'lucide:align-center' },
                  { id: 'right', icon: 'lucide:align-right' },
                ] as const
              ).map((al) => (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => onChangeTextAlign(al.id)}
                  aria-label={`${wt('wb.font.alignLabel')} ${al.id}`}
                  className={`inline-flex h-[23px] w-[25px] cursor-pointer items-center justify-center rounded-[6px] transition-all ${
                    textAlign === al.id
                      ? 'bg-white text-[#151923] shadow-2xs'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <Icon icon={al.icon} className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onResetSpecimen}
              title={wt('wb.font.resetSpecimen')}
              aria-label={wt('wb.font.resetSpecimen')}
              className="inline-flex h-[27px] w-[27px] cursor-pointer items-center justify-center rounded-[7.5px] opacity-65 transition-opacity hover:bg-black/6 hover:opacity-100"
            >
              <Icon icon="heroicons:arrow-path" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Optical Waterfall Scale (.vx-waterfall) */}
      <div>
        <div className="mb-2 flex items-center justify-between text-[12px] font-medium text-[#707784]">
          <span>{wt('wb.font.waterfallTitle')}</span>
          <span className="font-mono text-[11px] text-[#8a93a4]">
            {family} · {activeStyle?.styleName ?? 'Regular'}
          </span>
        </div>

        <div className="divide-y divide-[#e9ebf0]">
          {waterfallSizes.map((px) => (
            <div key={px} className="flex items-center gap-5 overflow-hidden py-3.5">
              <small className="w-14 shrink-0 font-mono text-[12px] text-[#7c8596] tabular-nums">
                {px} px
              </small>
              <span
                className="min-w-0 flex-1 truncate pb-0.5 text-[#15171d]"
                style={{
                  fontFamily: previewFontStack,
                  fontWeight: activeWeight,
                  fontStyle: activeCssStyle,
                  fontSize: `${px}px`,
                  lineHeight: Math.max(1.06, lineHeight),
                  letterSpacing: `${letterSpacing}em`,
                }}
              >
                {waterfallLine}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
