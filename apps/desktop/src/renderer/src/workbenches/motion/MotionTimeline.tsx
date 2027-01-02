import React, { useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { MotionClipOutline, MotionLocks, MotionPatchOp } from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useI18n } from '../../i18n';
import { MotionCaptionRail } from './MotionCaptionRail';
import { MotionSplitTweenPopover } from './MotionSplitTweenPopover';
import {
  MotionStageTransportBar,
  type MotionStageTransportBarProps,
} from './MotionStageTransportBar';
import {
  classifyClipEditabilityUi,
  clampMotionTime,
  formatMotionClockFrames,
  resolveTimingEditIntent,
} from './motionModelHelpers';
import type {
  MotionCaptionSegmentItem,
  MotionPendingSplitPrompt,
  MotionResolvedPinView,
  MotionTimelineLane,
} from './motionTypes';

export interface MotionTimelineProps {
  lanes: readonly MotionTimelineLane[];
  captionSegments: readonly MotionCaptionSegmentItem[];
  pins: readonly MotionResolvedPinView[];
  activePinId?: string | null;
  waveformsBySrc: Readonly<Record<string, readonly number[]>>;
  durationSec: number;
  fps: number;
  currentTimeSec: number;
  selectedHfId: string | null;
  motionLocks: MotionLocks;
  artifactLocked: boolean;
  busy: boolean;
  transportProps?: MotionStageTransportBarProps;
  onSeek: (timeSec: number) => void;
  onSelectPin?: (pin: MotionResolvedPinView) => void;
  onSelectClip: (clip: MotionClipOutline) => void;
  onToggleTrackLock: (trackIndex: number) => Promise<void>;
  onApplyTimingPatch: (
    patch: MotionPatchOp,
    inversePatch?: MotionPatchOp,
    label?: string,
  ) => Promise<void>;
  onSendTimingNoteToAgent: (clip: MotionClipOutline, noteBody: string) => Promise<void>;
  onImportCaptionsFile: (file: File) => Promise<void>;
  onUpdateCaptionSegment: (segmentId: string, nextText: string) => Promise<void>;
}

interface ActiveClipDrag {
  clip: MotionClipOutline;
  mode: 'move' | 'trim-start' | 'trim-end';
  startClientX: number;
  trackWidthPx: number;
  previewStartSec: number;
  previewDurationSec: number;
}

export const MotionTimeline: React.FC<MotionTimelineProps> = ({
  lanes,
  captionSegments,
  pins,
  activePinId = null,
  waveformsBySrc,
  durationSec,
  fps,
  currentTimeSec,
  selectedHfId,
  motionLocks,
  artifactLocked,
  busy,
  transportProps,
  onSeek,
  onSelectPin,
  onSelectClip,
  onToggleTrackLock,
  onApplyTimingPatch,
  onSendTimingNoteToAgent,
  onImportCaptionsFile,
  onUpdateCaptionSegment,
}) => {
  const { t } = useI18n();
  const rulerTrackRef = useRef<HTMLDivElement | null>(null);
  const [scrubbingRuler, setScrubbingRuler] = useState(false);
  const [activeDrag, setActiveDrag] = useState<ActiveClipDrag | null>(null);
  const [splitPrompt, setSplitPrompt] = useState<MotionPendingSplitPrompt | null>(null);
  const [openScriptClipId, setOpenScriptClipId] = useState<string | null>(null);

  const safeDuration = Math.max(0.5, durationSec || 6);
  const playheadPct = Math.max(0, Math.min(100, (currentTimeSec / safeDuration) * 100));

  const rulerTicks = useMemo(() => {
    const step = safeDuration <= 8 ? 1 : safeDuration <= 24 ? 2 : 5;
    const ticks: number[] = [];
    for (let sec = 0; sec <= safeDuration + 0.001; sec += step) {
      ticks.push(Math.round(sec * 100) / 100);
    }
    return ticks;
  }, [safeDuration]);

  const seekFromRulerClientX = (clientX: number) => {
    const rect = rulerTrackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(clampMotionTime(ratio * safeDuration, safeDuration));
  };

  const laneLabel = (kind: MotionTimelineLane['kind']): string => {
    switch (kind) {
      case 'scenes':
        return t('motion.laneScenes');
      case 'video':
        return t('motion.laneVideo');
      case 'overlays':
        return t('motion.laneOverlays');
      case 'audio':
        return t('motion.laneAudio');
    }
  };

  const openSplitPopoverForClip = (clip: MotionClipOutline, clientX: number, clientY: number) => {
    const outcome = resolveTimingEditIntent({
      clip,
      nextStartSec: clip.startSec,
      nextDurationSec: clip.durationSec,
      locks: motionLocks,
      artifactLocked,
      anchorX: clientX,
      anchorY: clientY,
    });
    if (outcome.kind === 'prompt-split') {
      setSplitPrompt(outcome.prompt);
    }
  };

  const handleClipPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    clip: MotionClipOutline,
    mode: ActiveClipDrag['mode'],
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelectClip(clip);

    const ui = classifyClipEditabilityUi(clip, motionLocks, artifactLocked);
    if (!ui.canDragTiming || busy) return;

    const laneEl = e.currentTarget.closest('[data-timeline-lane-track="1"]');
    const trackWidthPx = laneEl?.getBoundingClientRect().width ?? 600;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event environments without pointer capture.
    }
    setActiveDrag({
      clip,
      mode,
      startClientX: e.clientX,
      trackWidthPx: Math.max(80, trackWidthPx),
      previewStartSec: clip.startSec,
      previewDurationSec: clip.durationSec,
    });
  };

  const handleClipPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!activeDrag) return;
    const deltaSec =
      ((e.clientX - activeDrag.startClientX) / activeDrag.trackWidthPx) * safeDuration;

    let nextStart = activeDrag.clip.startSec;
    let nextDur = activeDrag.clip.durationSec;

    if (activeDrag.mode === 'move') {
      nextStart = Math.max(0, Math.min(safeDuration - 0.1, activeDrag.clip.startSec + deltaSec));
    } else if (activeDrag.mode === 'trim-start') {
      const endSec = activeDrag.clip.startSec + activeDrag.clip.durationSec;
      nextStart = Math.max(0, Math.min(endSec - 0.1, activeDrag.clip.startSec + deltaSec));
      nextDur = Math.max(0.1, endSec - nextStart);
    } else {
      nextDur = Math.max(0.1, activeDrag.clip.durationSec + deltaSec);
    }

    setActiveDrag({
      ...activeDrag,
      previewStartSec: Math.round(nextStart * 1000) / 1000,
      previewDurationSec: Math.round(nextDur * 1000) / 1000,
    });
  };

  const handleClipPointerUp = async (e: React.PointerEvent<HTMLElement>) => {
    if (!activeDrag) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured.
    }
    const finished = activeDrag;
    setActiveDrag(null);

    const changed =
      Math.abs(finished.previewStartSec - finished.clip.startSec) >= 0.015 ||
      Math.abs(finished.previewDurationSec - finished.clip.durationSec) >= 0.015;
    if (!changed) {
      const ui = classifyClipEditabilityUi(finished.clip, motionLocks, artifactLocked);
      if (ui.requiresSplitPrompt && !ui.isLocked) {
        openSplitPopoverForClip(finished.clip, e.clientX, e.clientY);
      }
      return;
    }

    const outcome = resolveTimingEditIntent({
      clip: finished.clip,
      nextStartSec: finished.previewStartSec,
      nextDurationSec: finished.previewDurationSec,
      locks: motionLocks,
      artifactLocked,
      anchorX: e.clientX,
      anchorY: e.clientY,
    });

    if (outcome.kind === 'apply-direct') {
      await onApplyTimingPatch(
        outcome.patch,
        outcome.inversePatch,
        `Retime ${finished.clip.label}`,
      );
    } else if (outcome.kind === 'prompt-split') {
      setSplitPrompt(outcome.prompt);
    }
  };

  return (
    <div
      data-motion-timeline-dock="1"
      className="relative mx-5 mb-4 flex shrink-0 flex-col rounded-[16px] border border-slate-900/[0.06] bg-[#f8f9fc] px-4 pt-[11px] pb-[13px] shadow-[0_4px_18px_-10px_rgba(15,26,48,0.08)] select-none"
    >
      {transportProps ? <MotionStageTransportBar {...transportProps} /> : null}

      <div className="mb-[7px] grid h-6 grid-cols-[96px_minmax(0,1fr)] items-center gap-2.5">
        <div aria-hidden="true" />

        <div
          ref={rulerTrackRef}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore in tests.
            }
            setScrubbingRuler(true);
            seekFromRulerClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (scrubbingRuler) seekFromRulerClientX(e.clientX);
          }}
          onPointerUp={(e) => {
            if (!scrubbingRuler) return;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // Ignore in tests.
            }
            setScrubbingRuler(false);
          }}
          className="relative h-6 cursor-pointer"
        >
          {rulerTicks.map((tickSec, idx) => {
            const pct = Math.min(100, (tickSec / safeDuration) * 100);
            const isFirst = idx === 0;
            const isEnd = idx === rulerTicks.length - 1;
            return (
              <span
                key={tickSec}
                style={{ left: `${pct}%` }}
                className={`pointer-events-none absolute bottom-[3px] font-mono text-[10px] text-[#98a1b3] tabular-nums ${
                  isFirst ? '' : isEnd ? '-translate-x-full' : '-translate-x-1/2'
                }`}
              >
                {String(Math.round(tickSec)).padStart(2, '0')}s
              </span>
            );
          })}

          {pins.map((pin, idx) => {
            const leftPct = Math.max(0.8, Math.min(99.2, (pin.pinTimeSec / safeDuration) * 100));
            const isNearTime = Math.abs(currentTimeSec - pin.pinTimeSec) < 0.25;
            const isActive = activePinId === pin.commentId || (!activePinId && isNearTime);
            const titleText =
              pin.resolutionStatus === 'resolved-live'
                ? `${t('motion.pinLive', { time: formatMotionClockFrames(pin.pinTimeSec, fps) })} — ${pin.body}`
                : pin.resolutionStatus === 'element-missing'
                  ? `${t('motion.pinMissingElement', { label: pin.displayLabel })} — ${pin.body}`
                  : `${t('motion.pinSceneOrphaned', { time: formatMotionClockFrames(pin.pinTimeSec, fps) })} — ${pin.body}`;

            return (
              <button
                key={pin.commentId}
                type="button"
                data-motion-pin-status={pin.resolutionStatus}
                style={{ left: `${leftPct}%` }}
                title={titleText}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onSelectPin) onSelectPin(pin);
                  else onSeek(pin.pinTimeSec);
                }}
                className={`absolute top-[2px] z-20 inline-flex h-[17px] min-w-[17px] -translate-x-1/2 cursor-pointer items-center justify-center rounded-full px-[5px] text-[9.8px] font-[660] tabular-nums shadow-[0_0_0_2px_#f8f9fc] transition-colors ${
                  isActive
                    ? 'bg-[#2864eb] text-white'
                    : pin.resolutionStatus === 'scene-orphaned'
                      ? 'border border-dashed border-[#98a1b3] bg-white text-[#6e778a]'
                      : 'bg-[#e1e7f3] text-[#41506b] hover:bg-[#d5deef]'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      <div className="ae-scroll-y relative flex max-h-52 flex-col gap-[6px] overflow-y-auto">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-0.5 right-0 bottom-0 left-[106px] z-30"
        >
          <div
            style={{ left: `${playheadPct}%` }}
            className="absolute inset-y-0 w-[1.5px] -translate-x-[0.75px] bg-[#2864eb]"
          >
            <i className="absolute -top-[3px] left-1/2 block h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-[#2864eb] ring-[1.5px] ring-[#f8f9fc]" />
          </div>
        </div>

        {lanes.map((lane) => (
          <div
            key={lane.id}
            data-lane={lane.kind}
            className="group/lane grid h-[33px] shrink-0 grid-cols-[96px_minmax(0,1fr)] items-center gap-2.5"
          >
            <div className="flex items-center justify-between pr-0.5 text-[11.5px] font-[530] whitespace-nowrap text-[#6e778a]">
              <span>{laneLabel(lane.kind)}</span>
              <button
                type="button"
                disabled={artifactLocked || busy}
                aria-pressed={lane.locked}
                onClick={() => void onToggleTrackLock(lane.trackIndex)}
                title={t('motion.lockTrack', { track: lane.trackIndex })}
                className={`inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[5.5px] transition-all disabled:pointer-events-none ${
                  lane.locked
                    ? 'text-[#647087] opacity-100 hover:bg-[#e9edf5]'
                    : 'text-[#959fb2] opacity-0 group-hover/lane:opacity-100 hover:bg-[#e9edf5] hover:text-[#252f42]'
                }`}
              >
                <Icon
                  icon={lane.locked ? 'vibit-solid:lock' : 'vibit-solid:unlock'}
                  className="h-3 w-3"
                />
              </button>
            </div>

            <div
              data-timeline-lane-track="1"
              className="relative h-[33px] overflow-hidden rounded-[9.5px] bg-[#eef1f7]"
            >
              {lane.clips.map((clip) => {
                const isDragging = activeDrag?.clip.clipId === clip.clipId;
                const startSec = isDragging ? activeDrag.previewStartSec : clip.startSec;
                const durSec = isDragging ? activeDrag.previewDurationSec : clip.durationSec;
                const leftPct = Math.max(0, Math.min(99, (startSec / safeDuration) * 100));
                const widthPct = Math.max(
                  3,
                  Math.min(100 - leftPct, (durSec / safeDuration) * 100),
                );
                const ui = classifyClipEditabilityUi(clip, motionLocks, artifactLocked);
                const isSelected = selectedHfId === clip.hfId;
                const peaks = clip.mediaSrc ? waveformsBySrc[clip.mediaSrc] : undefined;

                const capsuleStyle = isSelected
                  ? 'z-10 bg-white font-semibold text-[#13254c] shadow-[inset_0_0_0_1.5px_#2864eb,0_3px_10px_-3px_rgba(40,100,235,0.22)]'
                  : lane.kind === 'scenes'
                    ? 'bg-[#f6f8fc] font-[510] text-[#4f596e] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.05)] hover:bg-white'
                    : lane.kind === 'audio'
                      ? 'bg-[#f5f7fb] font-mono text-[10.5px] text-[#5b6579] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.045)]'
                      : 'bg-white font-[540] text-[#1f2737] shadow-[0_1px_2px_rgba(15,26,48,0.05),inset_0_0_0_1px_rgba(15,23,42,0.055)] hover:shadow-[0_1px_3px_rgba(15,26,48,0.08),inset_0_0_0_1px_rgba(15,23,42,0.13)]';

                return (
                  <div
                    key={clip.clipId}
                    data-clip-hf-id={clip.hfId}
                    data-clip-editability={ui.tier}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    onPointerDown={(e) => handleClipPointerDown(e, clip, 'move')}
                    onPointerMove={handleClipPointerMove}
                    onPointerUp={(e) => void handleClipPointerUp(e)}
                    className={`group/clip absolute top-[3px] flex h-[27px] items-center justify-between gap-1.5 overflow-hidden rounded-[7px] px-2.5 text-[11.3px] transition-all ${capsuleStyle} ${
                      ui.canDragTiming ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                    }`}
                  >
                    {ui.canDragTiming ? (
                      <span
                        onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-start')}
                        className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize bg-slate-900/[0.06] opacity-0 transition-opacity group-hover/clip:opacity-100"
                      />
                    ) : null}

                    <span className="relative z-10 truncate">{clip.label}</span>

                    {peaks && peaks.length > 0 ? (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1.5 right-2.5 bottom-1 left-28 flex items-end gap-[3px]"
                      >
                        {peaks.slice(0, 48).map((p, idx) => (
                          <i
                            key={idx}
                            style={{ height: `${Math.max(16, Math.round(p * 100))}%` }}
                            className="flex-1 rounded-[1.5px] bg-[#c7d1e3]"
                          />
                        ))}
                      </div>
                    ) : null}

                    <div className="relative z-10 flex shrink-0 items-center gap-1">
                      {ui.isLocked ? (
                        <Icon icon="vibit-solid:lock" className="h-3 w-3 text-[#8a93a6]" />
                      ) : null}
                      {ui.tier === 'splittable' ? (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip);
                            openSplitPopoverForClip(clip, e.clientX, e.clientY);
                          }}
                          className="cursor-pointer text-[10px] font-[520] text-[#8a93a6] hover:text-[#2864eb]"
                        >
                          {t('motion.tierSplittable')}
                        </button>
                      ) : null}
                      {ui.tier === 'script-bound' ? (
                        <Popover
                          open={openScriptClipId === clip.clipId}
                          onOpenChange={(open) => setOpenScriptClipId(open ? clip.clipId : null)}
                        >
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                              className="cursor-pointer text-[10px] font-[520] text-[#8a93a6] hover:text-[#2864eb]"
                            >
                              {t('motion.tierScript')}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent align="end" className="w-72 space-y-2.5 rounded-[12px] p-3">
                            <p className="text-[11.5px] leading-relaxed text-[#687285]">
                              {clip.editabilityReason || t('motion.scriptBoundDesc')}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenScriptClipId(null);
                                void onSendTimingNoteToAgent(
                                  clip,
                                  `Please adjust the script-driven timing for "${clip.label}" (${clip.hfId}) starting around ${clip.startSec.toFixed(2)}s.`,
                                );
                              }}
                              className="inline-flex h-[29px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8px] bg-[#2864eb] px-2.5 text-[11.5px] font-[570] text-white hover:bg-[#2257cf]"
                            >
                              <Icon icon="vibit-solid:spark" className="h-3.5 w-3.5" />
                              <span>{t('motion.askAgentTiming')}</span>
                            </button>
                          </PopoverContent>
                        </Popover>
                      ) : null}
                    </div>

                    {ui.canDragTiming ? (
                      <span
                        onPointerDown={(e) => handleClipPointerDown(e, clip, 'trim-end')}
                        className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize bg-slate-900/[0.06] opacity-0 transition-opacity group-hover/clip:opacity-100"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        <MotionCaptionRail
          segments={captionSegments}
          durationSec={safeDuration}
          fps={fps}
          currentTimeSec={currentTimeSec}
          locked={artifactLocked}
          busy={busy}
          onSeek={onSeek}
          onImportCaptionsFile={onImportCaptionsFile}
          onUpdateSegmentText={onUpdateCaptionSegment}
        />
      </div>

      {splitPrompt ? (
        <MotionSplitTweenPopover
          splitPrompt={splitPrompt}
          busy={busy}
          onClose={() => setSplitPrompt(null)}
          onApplyTimingPatch={onApplyTimingPatch}
          onSendTimingNoteToAgent={onSendTimingNoteToAgent}
        />
      ) : null}
    </div>
  );
};
