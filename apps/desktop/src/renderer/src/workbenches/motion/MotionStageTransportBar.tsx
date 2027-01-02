import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useI18n } from '../../i18n';
import {
  MotionStageFloatingPopovers,
  type InlineStageEditorState,
  type StageNoteComposerState,
} from './MotionStageOverlays';
import {
  formatMotionClockFrames,
  resolveAspectShortLabel,
  stepFrameTime,
} from './motionModelHelpers';
import {
  MOTION_ASPECT_PRESETS,
  MOTION_SPEED_OPTIONS,
  type MotionAspectPresetOption,
} from './motionTypes';

export type { InlineStageEditorState, StageNoteComposerState };

export interface MotionStageTransportBarProps {
  isPlaying: boolean;
  currentTimeSec: number;
  safeDuration: number;
  fps: number;
  safeWidth: number;
  safeHeight: number;
  playbackRate: number;
  showSafeArea: boolean;
  addNoteMode: boolean;
  locked: boolean;
  busy: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  muted?: boolean;
  volume?: number;
  checkerboard?: boolean;
  inlineEditor?: InlineStageEditorState | null;
  noteComposer?: StageNoteComposerState | null;
  onTogglePlayPause: () => void;
  onSeekTo: (timeSec: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onToggleSafeArea: () => void;
  onToggleAddNoteMode: (next: boolean) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onToggleMute?: () => void;
  onChangeVolume?: (vol: number) => void;
  onToggleCheckerboard?: () => void;
  onSelectAspectPreset?: (preset: MotionAspectPresetOption) => Promise<void>;
  onChangeInlineEditor?: (next: InlineStageEditorState | null) => void;
  onCommitInlineText?: (hfId: string, text: string, compositionId?: string) => Promise<void>;
  onChangeNoteComposer?: (next: StageNoteComposerState | null) => void;
  onSubmitStageNote?: (draft: StageNoteComposerState) => void;
}

export const MotionStageTransportBar: React.FC<MotionStageTransportBarProps> = ({
  isPlaying,
  currentTimeSec,
  safeDuration,
  fps,
  safeWidth,
  safeHeight,
  playbackRate,
  showSafeArea,
  addNoteMode,
  locked,
  busy,
  canUndo = false,
  canRedo = false,
  inlineEditor = null,
  noteComposer = null,
  onTogglePlayPause,
  onSeekTo,
  onChangePlaybackRate,
  onToggleSafeArea,
  onToggleAddNoteMode,
  onUndo,
  onRedo,
  onSelectAspectPreset,
  onChangeInlineEditor,
  onCommitInlineText,
  onChangeNoteComposer,
  onSubmitStageNote,
}) => {
  const { t } = useI18n();
  const [speedOpen, setSpeedOpen] = useState(false);
  const [aspectOpen, setAspectOpen] = useState(false);

  const aspectShort = resolveAspectShortLabel(safeWidth, safeHeight);

  return (
    <>
      {(inlineEditor || noteComposer) &&
      onChangeInlineEditor &&
      onCommitInlineText &&
      onChangeNoteComposer &&
      onSubmitStageNote ? (
        <MotionStageFloatingPopovers
          currentTimeSec={currentTimeSec}
          fps={fps}
          inlineEditor={inlineEditor}
          noteComposer={noteComposer}
          onChangeInlineEditor={onChangeInlineEditor}
          onCommitInlineText={onCommitInlineText}
          onChangeNoteComposer={onChangeNoteComposer}
          onSubmitStageNote={onSubmitStageNote}
        />
      ) : null}

      <div
        data-motion-transport-bar="1"
        className="mb-2 flex h-8 items-center justify-between gap-3 text-[12px]"
      >
        {/* Left: Circular Play + Grouped [Replay | -1f | +1f] + Two-Tone Timecode */}
        <div className="flex items-center gap-[7px]">
          <button
            type="button"
            aria-pressed={isPlaying}
            title={isPlaying ? t('motion.stagePause') : t('motion.stagePlay')}
            onClick={onTogglePlayPause}
            className="inline-flex h-[31px] w-[31px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#2864eb] text-white shadow-[0_3px_9px_-2px_rgba(40,100,235,0.42)] transition-colors hover:bg-[#2257cf]"
          >
            {isPlaying ? (
              <svg viewBox="0 0 16 16" className="h-3 w-3 fill-current" aria-hidden="true">
                <rect x="3" y="2.5" width="3.5" height="11" rx="0.9" />
                <rect x="9.5" y="2.5" width="3.5" height="11" rx="0.9" />
              </svg>
            ) : (
              <Icon icon="vibit-solid:play" className="h-3.5 w-3.5 fill-current" />
            )}
          </button>

          <div className="inline-flex items-center gap-px rounded-[8.5px] bg-[#eef1f7] p-0.5">
            <button
              type="button"
              title={t('motion.stageToStart')}
              onClick={() => onSeekTo(0)}
              className="inline-flex h-6 w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[#596377] transition-all hover:bg-white hover:text-[#151923] hover:shadow-[0_1px_2px_rgba(15,26,48,0.06)]"
            >
              <Icon icon="vibit-solid:undo" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('motion.stageStepBack1')}
              onClick={() => onSeekTo(stepFrameTime(currentTimeSec, -1, fps, safeDuration))}
              className="inline-flex h-6 w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[#596377] transition-all hover:bg-white hover:text-[#151923] hover:shadow-[0_1px_2px_rgba(15,26,48,0.06)]"
            >
              <Icon icon="vibit-solid:chevron-left" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('motion.stageStepFwd1')}
              onClick={() => onSeekTo(stepFrameTime(currentTimeSec, 1, fps, safeDuration))}
              className="inline-flex h-6 w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[#596377] transition-all hover:bg-white hover:text-[#151923] hover:shadow-[0_1px_2px_rgba(15,26,48,0.06)]"
            >
              <Icon icon="vibit-solid:chevron-right" className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="ml-1 inline-flex items-baseline gap-[5px] font-mono text-[12px] tabular-nums">
            <b className="font-[620] text-[#151923]">
              {formatMotionClockFrames(currentTimeSec, fps)}
            </b>
            <span className="text-[#8e97a8]">
              / {formatMotionClockFrames(safeDuration, fps)}
            </span>
          </span>
        </div>

        {/* Right: Grouped [Undo | Redo] + Separator + Speed + Aspect + Safe Zone + Pin Note */}
        <div className="flex items-center gap-[7px]">
          <div className="inline-flex items-center gap-px rounded-[8.5px] bg-[#eef1f7] p-0.5">
            <button
              type="button"
              disabled={locked || busy || !canUndo || !onUndo}
              title={t('motion.undo')}
              onClick={() => onUndo?.()}
              className="inline-flex h-6 w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[#596377] transition-all hover:bg-white hover:text-[#151923] hover:shadow-[0_1px_2px_rgba(15,26,48,0.06)] disabled:pointer-events-none disabled:opacity-40"
            >
              <Icon icon="vibit-solid:undo" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={locked || busy || !canRedo || !onRedo}
              title={t('motion.redo')}
              onClick={() => onRedo?.()}
              className="inline-flex h-6 w-[25px] cursor-pointer items-center justify-center rounded-[6.5px] text-[#596377] transition-all hover:bg-white hover:text-[#151923] hover:shadow-[0_1px_2px_rgba(15,26,48,0.06)] disabled:pointer-events-none disabled:opacity-40"
            >
              <Icon icon="vibit-solid:redo" className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="mx-0.5 h-[15px] w-px bg-slate-900/[0.08]" aria-hidden="true" />

          <Popover open={speedOpen} onOpenChange={setSpeedOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] bg-[#eef1f7] px-[9.5px] text-[11.5px] font-[540] text-[#4b5568] tabular-nums transition-colors hover:bg-[#e4e9f2] hover:text-[#151923]"
              >
                {playbackRate.toFixed(1)}x
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-32 rounded-[11px] p-1.5">
              {MOTION_SPEED_OPTIONS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    onChangePlaybackRate(rate);
                    setSpeedOpen(false);
                  }}
                  className={`flex h-7 w-full cursor-pointer items-center justify-between rounded-[7px] px-2.5 text-[12px] tabular-nums ${
                    playbackRate === rate
                      ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                      : 'text-[#222937] hover:bg-[#f3f5f9]'
                  }`}
                >
                  <span>{rate}x</span>
                  {playbackRate === rate ? (
                    <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                  ) : null}
                </button>
              ))}
            </PopoverContent>
          </Popover>

          <Popover open={aspectOpen} onOpenChange={setAspectOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] bg-[#eef1f7] px-[9.5px] text-[11.5px] font-[540] text-[#4b5568] tabular-nums transition-colors hover:bg-[#e4e9f2] hover:text-[#151923]"
              >
                {aspectShort}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-48 rounded-[11px] p-1.5">
              {MOTION_ASPECT_PRESETS.map((preset) => {
                const active = preset.width === safeWidth && preset.height === safeHeight;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={locked || busy || !onSelectAspectPreset}
                    onClick={() => {
                      setAspectOpen(false);
                      void onSelectAspectPreset?.(preset);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] disabled:opacity-50 ${
                      active
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span>{preset.label}</span>
                    {active ? <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" /> : null}
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          <button
            type="button"
            aria-pressed={showSafeArea}
            title={t('motion.stageSafeArea')}
            onClick={onToggleSafeArea}
            className={`inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] px-[9.5px] text-[11.5px] font-[540] transition-colors ${
              showSafeArea
                ? 'bg-[#e8f0ff] text-[#2864eb]'
                : 'bg-[#eef1f7] text-[#4b5568] hover:bg-[#e4e9f2] hover:text-[#151923]'
            }`}
          >
            {t('motion.safeAreaChip')}
          </button>

          <button
            type="button"
            aria-pressed={addNoteMode}
            onClick={() => onToggleAddNoteMode(!addNoteMode)}
            className={`inline-flex h-7 cursor-pointer items-center gap-[5px] rounded-[8px] px-[11px] text-[11.8px] font-[590] transition-colors ${
              addNoteMode
                ? 'bg-[#2864eb] text-white shadow-[0_2px_6px_rgba(40,100,235,0.3)]'
                : 'bg-[#e9f0ff] text-[#2864eb] hover:bg-[#dce7ff]'
            }`}
          >
            <Icon icon="vibit-solid:pin" className="h-3 w-3" />
            <span>{t('motion.proPinNoteBtn')}</span>
          </button>
        </div>
      </div>
    </>
  );
};
