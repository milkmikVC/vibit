import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type { MotionClipOutline, MotionPatchOp } from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Switch } from '../../components/ui/switch';
import { useI18n } from '../../i18n';
import { percentStringToOpacity } from './motionModelHelpers';
import {
  MOTION_FONT_FAMILIES,
  MOTION_FONT_WEIGHTS,
  type MotionClipEditabilityUi,
} from './motionTypes';

const QUICK_SWATCHES = ['#ffffff', '#93c5fd', '#2864eb', '#151923', '#f8fafc', '#cbd5e1'] as const;

export const INSPECTOR_WELL_CLS =
  'flex h-[31px] min-w-0 items-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 transition-all hover:bg-[#e5e9f2] focus-within:bg-white focus-within:shadow-[inset_0_0_0_1.5px_#2864eb]';
export const INSPECTOR_PICK_CLS =
  'flex h-[31px] w-full min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12.5px] font-[480] text-[#181e29] transition-all hover:bg-[#e5e9f2] disabled:pointer-events-none disabled:opacity-50';

export interface MotionInspectorAppearanceSectionsProps {
  selectedClip: MotionClipOutline;
  clipUi: MotionClipEditabilityUi;
  busy: boolean;
  textDraft: string;
  fontFamilyDraft: string;
  fontWeightDraft: string;
  fontSizeDraft: string;
  colorDraft: string;
  opacityPctDraft: string;
  offsetXDraft: string;
  offsetYDraft: string;
  volumeDraft: number;
  audioMuted: boolean;
  onChangeTextDraft: (next: string) => void;
  onCommitText: () => void;
  onChangeFontFamily: (next: string) => void;
  onChangeFontWeight: (next: string) => void;
  onChangeFontSizeDraft: (next: string) => void;
  onChangeColorDraft: (next: string) => void;
  onChangeOpacityPctDraft: (next: string) => void;
  onChangeOffsetXDraft: (next: string) => void;
  onChangeOffsetYDraft: (next: string) => void;
  onCommitTranslate: () => void;
  onCommitStyle: (propKey: string, nextValue: string | null) => void;
  onChangeVolumeDraft: (next: number) => void;
  onChangeAudioMuted: (next: boolean) => void;
  onApplyPatch: (
    patch: MotionPatchOp,
    inversePatch?: MotionPatchOp,
    label?: string,
  ) => Promise<void>;
}

export const MotionInspectorAppearanceSections: React.FC<
  MotionInspectorAppearanceSectionsProps
> = ({
  selectedClip,
  clipUi,
  busy,
  textDraft,
  fontFamilyDraft,
  fontWeightDraft,
  fontSizeDraft,
  colorDraft,
  opacityPctDraft,
  offsetXDraft,
  offsetYDraft,
  volumeDraft,
  audioMuted,
  onChangeTextDraft,
  onCommitText,
  onChangeFontFamily,
  onChangeFontWeight,
  onChangeFontSizeDraft,
  onChangeColorDraft,
  onChangeOpacityPctDraft,
  onChangeOffsetXDraft,
  onChangeOffsetYDraft,
  onCommitTranslate,
  onCommitStyle,
  onChangeVolumeDraft,
  onChangeAudioMuted,
  onApplyPatch,
}) => {
  const { t } = useI18n();
  const [fontOpen, setFontOpen] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);
  const [swatchOpen, setSwatchOpen] = useState(false);

  const activeWeight =
    MOTION_FONT_WEIGHTS.find((w) => w.value === fontWeightDraft) ?? MOTION_FONT_WEIGHTS[0]!;
  const isMediaTag =
    (selectedClip.tagName ?? '').toLowerCase() === 'audio' ||
    (selectedClip.tagName ?? '').toLowerCase() === 'video';

  return (
    <>
      {/* Section 2: Content & Typography (`内容与排版`) */}
      <section className="shrink-0 border-b border-slate-900/[0.06] py-[15px]">
        <div className="mb-[11px] text-[13px] font-[620] tracking-[-0.005em] text-[#151923]">
          {t('motion.inspectorSecTypography')}
        </div>
        <div className="flex flex-col gap-2 pl-2.5">
          <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] font-[450] text-[#7c8494]">
              {t('motion.inspectorRowContent')}
            </span>
            <label className={INSPECTOR_WELL_CLS}>
              <input
                type="text"
                value={textDraft}
                disabled={clipUi.isLocked || busy}
                onChange={(e) => onChangeTextDraft(e.target.value)}
                onBlur={onCommitText}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onCommitText();
                }}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] font-[480] text-[#181e29] outline-none disabled:opacity-50"
              />
            </label>
          </div>

          <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] font-[450] text-[#7c8494]">
              {t('motion.inspectorRowFont')}
            </span>
            <Popover open={fontOpen} onOpenChange={setFontOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  disabled={clipUi.isLocked || busy}
                  className={INSPECTOR_PICK_CLS}
                >
                  <span className="truncate">{fontFamilyDraft}</span>
                  <Icon
                    icon="vibit-solid:chevron-down"
                    className="h-3.5 w-3.5 shrink-0 text-[#858e9e]"
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-52 rounded-[11px] p-1.5">
                {MOTION_FONT_FAMILIES.map((fam) => (
                  <button
                    key={fam}
                    type="button"
                    onClick={() => {
                      onChangeFontFamily(fam);
                      setFontOpen(false);
                      onCommitStyle('fontFamily', fam);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] ${
                      fam === fontFamilyDraft
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span className="truncate">{fam}</span>
                    {fam === fontFamilyDraft ? (
                      <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                    ) : null}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] font-[450] text-[#7c8494]">
              {t('motion.inspectorRowWeight')}
            </span>
            <Popover open={weightOpen} onOpenChange={setWeightOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  disabled={clipUi.isLocked || busy}
                  className={INSPECTOR_PICK_CLS}
                >
                  <span className="truncate">{activeWeight.label.split(' · ')[0]}</span>
                  <Icon
                    icon="vibit-solid:chevron-down"
                    className="h-3.5 w-3.5 shrink-0 text-[#858e9e]"
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-44 rounded-[11px] p-1.5">
                {MOTION_FONT_WEIGHTS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() => {
                      onChangeFontWeight(w.value);
                      setWeightOpen(false);
                      onCommitStyle('fontWeight', w.value);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] ${
                      w.value === fontWeightDraft
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span>{w.label}</span>
                    {w.value === fontWeightDraft ? (
                      <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                    ) : null}
                  </button>
                ))}
              </PopoverContent>
            </Popover>

            <label className={INSPECTOR_WELL_CLS}>
              <input
                type="number"
                placeholder="72"
                value={fontSizeDraft}
                disabled={clipUi.isLocked || busy}
                onChange={(e) => onChangeFontSizeDraft(e.target.value)}
                onBlur={() => {
                  const trimmed = fontSizeDraft.trim();
                  if (!trimmed) return;
                  onCommitStyle(
                    'fontSize',
                    /^\d+(\.\d+)?$/.test(trimmed) ? `${trimmed}px` : trimmed,
                  );
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && fontSizeDraft.trim()) {
                    const trimmed = fontSizeDraft.trim();
                    onCommitStyle(
                      'fontSize',
                      /^\d+(\.\d+)?$/.test(trimmed) ? `${trimmed}px` : trimmed,
                    );
                  }
                }}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] font-[480] text-[#181e29] tabular-nums outline-none disabled:opacity-50"
              />
              <span className="text-[11.5px] font-[480] text-[#939bab] select-none">px</span>
            </label>
          </div>

          {isMediaTag ? (
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-[12px] text-[#384152]">
                {t('motion.inspectorAudioVolume')} ({Math.round(volumeDraft * 100)}%)
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={volumeDraft}
                  disabled={clipUi.isLocked || busy}
                  onChange={(e) => onChangeVolumeDraft(Number(e.target.value))}
                  onPointerUp={() =>
                    void onApplyPatch({
                      op: 'set-audio',
                      compositionId: selectedClip.compositionId,
                      hfId: selectedClip.hfId,
                      volume: volumeDraft,
                      muted: audioMuted,
                    })
                  }
                  className="w-20 cursor-pointer accent-[#2864eb]"
                />
                <Switch
                  checked={!audioMuted}
                  disabled={clipUi.isLocked || busy}
                  onCheckedChange={(unmuted) => {
                    const nextMuted = !unmuted;
                    onChangeAudioMuted(nextMuted);
                    void onApplyPatch({
                      op: 'set-audio',
                      compositionId: selectedClip.compositionId,
                      hfId: selectedClip.hfId,
                      muted: nextMuted,
                      volume: volumeDraft,
                    });
                  }}
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Section 3: Appearance (`外观`) — Compound `#HEX | 100%` Color Bar */}
      <section className="shrink-0 border-b border-slate-900/[0.06] py-[15px]">
        <div className="mb-[11px] text-[13px] font-[620] tracking-[-0.005em] text-[#151923]">
          {t('motion.inspectorSecAppearance')}
        </div>
        <div className="flex flex-col gap-2 pl-2.5">
          <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] font-[450] text-[#7c8494]">
              {t('motion.inspectorRowColor')}
            </span>
            <div className="flex h-[31px] min-w-0 items-center gap-2 rounded-[8.5px] bg-[#eceff6] pr-[9px] pl-[7px] transition-all hover:bg-[#e5e9f2] focus-within:bg-white focus-within:shadow-[inset_0_0_0_1.5px_#2864eb]">
              <Popover open={swatchOpen} onOpenChange={setSwatchOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    disabled={clipUi.isLocked || busy}
                    style={{ backgroundColor: colorDraft }}
                    aria-label={t('motion.inspectorColor')}
                    className="h-[17px] w-[17px] shrink-0 cursor-pointer rounded-[4.5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]"
                  />
                </PopoverTrigger>
                <PopoverContent align="start" className="w-56 space-y-2 rounded-[11px] p-2.5">
                  <div className="flex items-center justify-between gap-1.5">
                    {QUICK_SWATCHES.map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        style={{ backgroundColor: sw }}
                        onClick={() => {
                          onChangeColorDraft(sw);
                          setSwatchOpen(false);
                          onCommitStyle('color', sw);
                        }}
                        className="h-5 w-5 cursor-pointer rounded-[5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]"
                      />
                    ))}
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(colorDraft) ? colorDraft : '#ffffff'}
                      onChange={(e) => {
                        onChangeColorDraft(e.target.value);
                        onCommitStyle('color', e.target.value);
                      }}
                      className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>
                </PopoverContent>
              </Popover>

              <input
                type="text"
                value={colorDraft}
                disabled={clipUi.isLocked || busy}
                onChange={(e) => onChangeColorDraft(e.target.value)}
                onBlur={() => {
                  if (colorDraft.trim()) onCommitStyle('color', colorDraft.trim());
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && colorDraft.trim()) {
                    onCommitStyle('color', colorDraft.trim());
                  }
                }}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] font-[480] text-[#181e29] tabular-nums outline-none disabled:opacity-50"
              />

              <span className="h-[13px] w-px shrink-0 bg-[#dfe3ec]" aria-hidden="true" />

              <label className="flex w-[46px] shrink-0 items-center justify-end gap-0.5">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={opacityPctDraft}
                  disabled={clipUi.isLocked || busy}
                  onChange={(e) => onChangeOpacityPctDraft(e.target.value)}
                  onBlur={() => onCommitStyle('opacity', percentStringToOpacity(opacityPctDraft))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onCommitStyle('opacity', percentStringToOpacity(opacityPctDraft));
                    }
                  }}
                  className="w-[30px] bg-transparent text-right text-[12.5px] text-[#181e29] tabular-nums outline-none disabled:opacity-50"
                />
                <span className="text-[11.5px] font-[480] text-[#939bab] select-none">%</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] font-[450] text-[#7c8494]">
              {t('motion.inspectorRowOffset')}
            </span>
            <label className={INSPECTOR_WELL_CLS}>
              <span className="w-3 text-[11.5px] font-[480] text-[#939bab] select-none">X</span>
              <input
                type="number"
                value={offsetXDraft}
                disabled={clipUi.isLocked || busy}
                onChange={(e) => onChangeOffsetXDraft(e.target.value)}
                onBlur={onCommitTranslate}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onCommitTranslate();
                }}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] font-[480] text-[#181e29] tabular-nums outline-none disabled:opacity-50"
              />
            </label>
            <label className={INSPECTOR_WELL_CLS}>
              <span className="w-3 text-[11.5px] font-[480] text-[#939bab] select-none">Y</span>
              <input
                type="number"
                value={offsetYDraft}
                disabled={clipUi.isLocked || busy}
                onChange={(e) => onChangeOffsetYDraft(e.target.value)}
                onBlur={onCommitTranslate}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onCommitTranslate();
                }}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] font-[480] text-[#181e29] tabular-nums outline-none disabled:opacity-50"
              />
              <span className="text-[11.5px] font-[480] text-[#939bab] select-none">px</span>
            </label>
          </div>
        </div>
      </section>
    </>
  );
};
