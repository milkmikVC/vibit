import React, { useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useI18n } from '../../i18n';
import { clampMotionTime, formatMotionClockShort } from './motionModelHelpers';
import {
  MOTION_SPEED_OPTIONS,
  type MotionResolvedPinView,
  type MotionTimelineLane,
} from './motionTypes';

export interface MotionSimplePlayerProps {
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  playbackRate: number;
  showCaptions: boolean;
  pins: readonly MotionResolvedPinView[];
  activePinId: string | null;
  lanes: readonly MotionTimelineLane[];
  onTogglePlayPause: () => void;
  onSeekTo: (timeSec: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onToggleCaptions: () => void;
  onSelectPin: (pin: MotionResolvedPinView) => void;
  onCommentAtCurrentFrame: () => void;
}

export const MotionSimplePlayer: React.FC<MotionSimplePlayerProps> = ({
  isPlaying,
  currentTimeSec,
  durationSec,
  playbackRate,
  showCaptions,
  pins,
  activePinId,
  lanes,
  onTogglePlayPause,
  onSeekTo,
  onChangePlaybackRate,
  onToggleCaptions,
  onSelectPin,
  onCommentAtCurrentFrame,
}) => {
  const { t } = useI18n();
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);

  const safeDuration = Math.max(0.5, durationSec || 6);
  const progressPct = Math.max(0, Math.min(100, (currentTimeSec / safeDuration) * 100));

  const chapterMarkers = useMemo(() => {
    const sceneLane = lanes.find((l) => l.kind === 'scenes');
    if (!sceneLane || sceneLane.clips.length <= 1) return [];
    const sorted = [...sceneLane.clips].sort((a, b) => a.startSec - b.startSec);
    return sorted
      .slice(1)
      .filter((clip) => clip.startSec > 0.05 && clip.startSec < safeDuration - 0.05)
      .map((clip, idx) => ({
        id: clip.clipId,
        pct: (clip.startSec / safeDuration) * 100,
        title: `${sorted[idx]?.label ?? ''} / ${clip.label}`,
      }));
  }, [lanes, safeDuration]);

  const visiblePins = useMemo(() => {
    const openPins = pins.filter((p) => p.commentStatus === 'open');
    return openPins.length > 0 ? openPins : pins;
  }, [pins]);

  const seekFromClientX = (clientX: number) => {
    const rect = scrubRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeekTo(clampMotionTime(ratio * safeDuration, safeDuration));
  };

  return (
    <div
      data-motion-simple-player="1"
      className="mx-auto mb-[22px] flex w-[min(784px,calc(100%-76px))] shrink-0 flex-col gap-2.5 rounded-[16px] border border-slate-900/[0.075] bg-white px-4 py-3 shadow-[0_10px_28px_-12px_rgba(15,26,48,0.11),0_2px_6px_rgba(15,23,42,0.03)] select-none"
    >
      {/* Clean Scrub Bar with Floating Numbered Comment Pins */}
      <div
        ref={scrubRef}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore in synthetic test environments.
          }
          setScrubbing(true);
          seekFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (scrubbing) seekFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          if (!scrubbing) return;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // Ignore in synthetic test environments.
          }
          setScrubbing(false);
        }}
        className="relative flex h-[35px] cursor-pointer items-end pb-1"
      >
        {/* Floating Clickable Numbered Comment Pins */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-4">
          {visiblePins.map((pin, idx) => {
            const leftPct = Math.max(1.5, Math.min(98.5, (pin.pinTimeSec / safeDuration) * 100));
            const isNearTime = Math.abs(currentTimeSec - pin.pinTimeSec) < 0.25;
            const isActive =
              activePinId === pin.commentId || (!activePinId && isNearTime);
            return (
              <button
                key={pin.commentId}
                type="button"
                data-simple-pin-number={idx + 1}
                style={{ left: `${leftPct}%` }}
                title={`${formatMotionClockShort(pin.pinTimeSec)} · ${pin.body}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPin(pin);
                }}
                className={`pointer-events-auto absolute top-0 inline-flex h-[17px] min-w-[17px] -translate-x-1/2 cursor-pointer items-center justify-center rounded-full px-[5px] text-[10px] font-[660] tabular-nums transition-all hover:-translate-y-px ${
                  isActive
                    ? 'z-10 bg-[#2864eb] text-white shadow-[0_0_0_2px_#fff,0_3px_8px_rgba(40,100,235,0.32)]'
                    : 'bg-[#e4eaf6] text-[#384661] shadow-[0_0_0_1.5px_#fff,0_1px_3px_rgba(15,23,42,0.12)]'
                }`}
              >
                <span>{idx + 1}</span>
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-[3px] left-1/2 h-[5px] w-[5px] -translate-x-1/2 rotate-45 rounded-[1px] ${
                    isActive ? 'bg-[#2864eb]' : 'bg-[#e4eaf6]'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* 6px Pill Track */}
        <div className="relative h-[6px] w-full rounded-full bg-[#e9edf5]">
          <i
            style={{ width: `${progressPct}%` }}
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-[#2864eb]"
          />
          {chapterMarkers.map((chap) => (
            <i
              key={chap.id}
              style={{ left: `${chap.pct}%` }}
              title={chap.title}
              className="pointer-events-none absolute top-[1px] h-1 w-0.5 -translate-x-1/2 rounded-[1px] bg-white/85 shadow-[0_0_0_0.5px_rgba(15,23,42,0.14)]"
            />
          ))}
          <i
            style={{ left: `${progressPct}%` }}
            className="pointer-events-none absolute top-1/2 z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-[#2864eb] bg-white shadow-[0_1px_5px_rgba(15,26,48,0.24)]"
          />
        </div>
      </div>

      {/* Bottom Controls Row */}
      <div className="flex items-center justify-between gap-3">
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

          <button
            type="button"
            title={t('motion.replayFromStart')}
            onClick={() => onSeekTo(0)}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] text-[#5b6476] transition-colors hover:bg-[#f2f4f9] hover:text-[#151923]"
          >
            <Icon icon="vibit-solid:undo" className="h-3.5 w-3.5" />
          </button>

          <span className="ml-1 inline-flex items-baseline gap-[5px] font-mono text-[12px] tabular-nums">
            <b className="font-[620] text-[#151923]">{formatMotionClockShort(currentTimeSec)}</b>
            <span className="text-[#8e97a8]">/ {formatMotionClockShort(safeDuration)}</span>
          </span>
        </div>

        <div className="flex items-center gap-[7px]">
          <button
            type="button"
            aria-pressed={showCaptions}
            onClick={onToggleCaptions}
            className={`inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] px-[9.5px] text-[11.5px] font-[540] transition-colors ${
              showCaptions
                ? 'bg-[#e8f0ff] text-[#2864eb]'
                : 'bg-[#eef1f7] text-[#4b5568] hover:bg-[#e4e9f2] hover:text-[#151923]'
            }`}
          >
            {t('motion.captionsToggle')}
          </button>

          <Popover open={speedOpen} onOpenChange={setSpeedOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] bg-[#eef1f7] px-[9.5px] text-[11.5px] font-[540] text-[#4b5568] tabular-nums transition-colors hover:bg-[#e4e9f2] hover:text-[#151923]"
              >
                {playbackRate.toFixed(1).replace(/\.0$/, '.0')}x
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

          <button
            type="button"
            onClick={onCommentAtCurrentFrame}
            className="inline-flex h-7 cursor-pointer items-center gap-[5px] rounded-[8px] bg-[#e9f0ff] px-[11px] text-[11.8px] font-[590] text-[#2864eb] transition-colors hover:bg-[#dce7ff]"
          >
            <Icon icon="vibit-solid:pin" className="h-3 w-3" />
            <span>{t('motion.pinAtCurrentFrame')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
