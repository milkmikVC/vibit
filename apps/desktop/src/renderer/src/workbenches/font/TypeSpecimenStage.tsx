import React from 'react';
import { Icon } from '@iconify/react';
import { useWorkbenchText } from '../workbenchMessages';
import {
  DEFAULT_SPECIMEN_TEXT,
  SPECIMEN_WATERFALL_PRESETS,
  type NormalizedFontStyle,
} from './fontHelpers';

export type SpecimenPaperMode = 'warm' | 'white' | 'dark';
export type SpecimenAlignMode = 'left' | 'center' | 'right';

interface TypeSpecimenStageProps {
  family: string;
  previewFontStack: string;
  activeStyle: NormalizedFontStyle | null;
  effectiveStyleLabel: string;
  effectiveCssStyle: 'normal' | 'italic';
  sampleText: string;
  waterfallSizes: number[];
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  paperMode: SpecimenPaperMode;
  textAlign: SpecimenAlignMode;
  onChangeSampleText: (next: string) => void;
  onResetSpecimen: () => void;
}

export const TypeSpecimenStage: React.FC<TypeSpecimenStageProps> = ({
  family,
  previewFontStack,
  activeStyle,
  effectiveStyleLabel,
  effectiveCssStyle,
  sampleText,
  waterfallSizes,
  fontSize,
  lineHeight,
  letterSpacing,
  paperMode,
  textAlign,
  onChangeSampleText,
  onResetSpecimen,
}) => {
  const { wt } = useWorkbenchText();
  const activeWeight = activeStyle?.weight ?? 400;

  const isDefaultCopy =
    !sampleText.trim() || sampleText.trim() === DEFAULT_SPECIMEN_TEXT;
  const customLine = (sampleText.split('\n')[0] || family).trim() || family;

  const paperClass =
    paperMode === 'dark'
      ? 'bg-[#161922] text-[#f5f7fb]'
      : paperMode === 'white'
        ? 'bg-white text-[#15171d] shadow-[inset_0_0_0_1px_#e9ebf0]'
        : 'bg-[#f6f4ef] text-[#1b1b19]';

  const metaColorClass =
    paperMode === 'dark' ? 'text-white/55' : 'text-[#7c7a76]';

  return (
    <section className="space-y-4">
      {/* Warm Hero Proof Card (.vx-proof) matching 05_type.png 1:1 */}
      <div
        className={`flex min-h-[268px] flex-col justify-between rounded-[18px] p-6 transition-colors ${paperClass}`}
      >
        <div className={`flex items-center justify-between gap-3 text-[13px] ${metaColorClass}`}>
          <span>{family}</span>
          <span>{effectiveStyleLabel}</span>
        </div>

        <textarea
          value={sampleText}
          onChange={(e) => onChangeSampleText(e.target.value)}
          rows={1}
          spellCheck={false}
          placeholder={wt('wb.font.specimenPlaceholder')}
          aria-label={wt('wb.font.specimenTitle')}
          className="my-7 block max-h-[240px] w-full resize-none border-0 bg-transparent px-2 py-1 outline-none placeholder:opacity-40"
          style={{
            fontFamily: previewFontStack,
            fontWeight: activeWeight,
            fontStyle: effectiveCssStyle,
            fontSize: `${fontSize}px`,
            lineHeight,
            letterSpacing: `${letterSpacing}px`,
            textAlign,
          }}
        />

        <div className={`flex items-center justify-between gap-3 text-[12.5px] ${metaColorClass}`}>
          <span className="inline-flex items-center gap-1.5">
            <Icon icon="vibit-solid:edit" className="h-3.5 w-3.5" />
            <span>{wt('wb.font.editHint')}</span>
          </span>

          <button
            type="button"
            onClick={onResetSpecimen}
            title={wt('wb.font.resetSpecimen')}
            aria-label={wt('wb.font.resetSpecimen')}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] transition-colors hover:bg-black/6 hover:text-current"
          >
            <Icon icon="vibit-solid:refresh" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hairline-Divided Optical Waterfall Scale (.vx-waterfall) */}
      <div className="divide-y divide-[#e9ebf0]">
        {waterfallSizes.map((px, idx) => {
          const preset =
            SPECIMEN_WATERFALL_PRESETS.find((p) => p.size === px) ??
            SPECIMEN_WATERFALL_PRESETS[idx % SPECIMEN_WATERFALL_PRESETS.length];
          const lineCopy = isDefaultCopy && preset ? preset.phrase : customLine;

          return (
            <div key={px} className="flex items-center gap-6 overflow-hidden py-4">
              <small className="w-[58px] shrink-0 text-[13px] text-[#707784] tabular-nums">
                {px} px
              </small>
              <span
                className="min-w-0 flex-1 truncate pb-1 text-[#15171d]"
                style={{
                  fontFamily: previewFontStack,
                  fontWeight: activeWeight,
                  fontStyle: effectiveCssStyle,
                  fontSize: `${px}px`,
                  lineHeight: 1.08,
                  letterSpacing: '-0.02em',
                }}
              >
                {lineCopy}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
