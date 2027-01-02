import React, { useMemo, useRef, useState } from 'react';
import type { MotionClipOutline, MotionCompositionOutline, MotionLocks } from '@antielement/shared';
import {
  MotionStageFloatingPopovers,
  MotionStageViewportOverlays,
  type InlineStageEditorState,
  type StageNoteComposerState,
} from './MotionStageOverlays';
import { MotionStageTransportBar } from './MotionStageTransportBar';
import {
  isStageTargetLocked,
  resolveStageTargetAcrossOutline,
  type MotionSelectedTarget,
} from './motionModelHelpers';
import type {
  MotionAspectPresetOption,
  MotionCaptionSegmentItem,
  MotionResolvedPinView,
  MotionStageHandle,
  MotionWorkbenchMode,
} from './motionTypes';
import { useMotionSealedStagePlayer } from './useMotionSealedStagePlayer';

export interface MotionStageProps {
  mode?: MotionWorkbenchMode;
  hideEmbeddedTransport?: boolean;
  stageHandleRef?: React.MutableRefObject<MotionStageHandle | null>;
  preparedPreviewHtml: string;
  runtimeUrl: string;
  compositionId: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  currentTimeSec: number;
  playbackRate?: number;
  showCaptions?: boolean;
  showSafeArea?: boolean;
  pins?: readonly MotionResolvedPinView[];
  activePinId?: string | null;
  captionSegments?: readonly MotionCaptionSegmentItem[];
  hasMountedCaptionsComp?: boolean;
  selectedClip: MotionClipOutline | null;
  selectedTarget?: MotionSelectedTarget | null;
  clips: readonly MotionClipOutline[];
  outline?: readonly MotionCompositionOutline[];
  motionLocks?: MotionLocks;
  locked: boolean;
  busy: boolean;
  addNoteMode: boolean;
  onToggleAddNoteMode: (next: boolean) => void;
  onTimeChange: (timeSec: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onSelectPin?: (pin: MotionResolvedPinView) => void;
  onSelectHfId: (hfId: string | null) => void;
  onSelectTarget?: (target: MotionSelectedTarget | null) => void;
  onCommitMoveElement: (
    hfId: string,
    dx: number,
    dy: number,
    compositionId?: string,
  ) => Promise<void>;
  onCommitInlineText: (hfId: string, nextText: string, compositionId?: string) => Promise<void>;
  onCreateStageNote: (params: {
    xRatio: number;
    yRatio: number;
    hfId?: string;
    compositionId?: string;
    timeSec: number;
    body: string;
  }) => Promise<void>;
  onSelectAspectPreset?: (preset: MotionAspectPresetOption) => Promise<void>;
}

export const MotionStage: React.FC<MotionStageProps> = (props) => {
  const {
    mode = 'pro',
    hideEmbeddedTransport = false,
    stageHandleRef,
    preparedPreviewHtml,
    runtimeUrl,
    compositionId,
    width,
    height,
    fps,
    durationSec,
    currentTimeSec,
    playbackRate: controlledRate,
    showCaptions = true,
    showSafeArea: controlledSafeArea,
    pins = [],
    activePinId = null,
    captionSegments = [],
    hasMountedCaptionsComp = false,
    selectedClip,
    selectedTarget,
    clips,
    outline,
    motionLocks,
    locked,
    busy,
    addNoteMode,
    onToggleAddNoteMode,
    onTimeChange,
    onPlayingChange,
    onSelectPin,
    onSelectHfId,
    onSelectTarget,
    onCommitMoveElement,
    onCommitInlineText,
    onCreateStageNote,
    onSelectAspectPreset,
  } = props;

  const stageMountRef = useRef<HTMLDivElement | null>(null);
  const frameBoxRef = useRef<HTMLDivElement | null>(null);

  const safeWidth = Math.max(160, width || 1920);
  const safeHeight = Math.max(160, height || 1080);
  const safeDuration = Math.max(0.5, durationSec || 6);

  const effectiveOutline = useMemo<readonly MotionCompositionOutline[]>(
    () =>
      outline && outline.length > 0
        ? outline
        : [
            {
              compositionId,
              filePath:
                compositionId === 'root' ? 'index.html' : `compositions/${compositionId}.html`,
              isRoot: compositionId === 'root',
              width: safeWidth,
              height: safeHeight,
              fps,
              durationSec: safeDuration,
              trackCount: 1,
              clips: [...clips],
            },
          ],
    [clips, compositionId, fps, outline, safeDuration, safeHeight, safeWidth],
  );

  const previewSelectId =
    mode === 'pro' ? (selectedTarget?.previewSelectId ?? selectedClip?.hfId ?? null) : null;

  const [localRate, setLocalRate] = useState<number>(1);
  const [localSafeArea, setLocalSafeArea] = useState(height > width);
  const [dragTarget, setDragTarget] = useState<{
    hfId: string;
    startCompX: number;
    startCompY: number;
    moved: boolean;
  } | null>(null);
  const [inlineEditor, setInlineEditor] = useState<InlineStageEditorState | null>(null);
  const [noteComposer, setNoteComposer] = useState<StageNoteComposerState | null>(null);

  const playbackRate = controlledRate ?? localRate;
  const showSafeArea = controlledSafeArea ?? localSafeArea;

  const {
    playerRef,
    adapterRef,
    liveRef,
    isPlaying,
    selectionBox,
    seekTo,
    pausePlayback,
    togglePlayPause,
  } = useMotionSealedStagePlayer({
    stageMountRef,
    stageHandleRef,
    mode,
    preparedPreviewHtml,
    runtimeUrl,
    compositionId,
    safeWidth,
    safeHeight,
    safeDuration,
    fps,
    currentTimeSec,
    playbackRate,
    previewSelectId,
    effectiveOutline,
    motionLocks,
    locked,
    onTimeChange,
    onPlayingChange,
    onCommitMoveElement,
  });

  const toCompositionPoint = (clientX: number, clientY: number) => {
    const rect = frameBoxRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { compX: 0, compY: 0, xRatio: 0.5, yRatio: 0.5 };
    }
    const xRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const yRatio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      compX: Math.round(xRatio * safeWidth),
      compY: Math.round(yRatio * safeHeight),
      xRatio,
      yRatio,
    };
  };

  const handleStagePointerDown = async (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (mode === 'simple') {
      togglePlayPause();
      return;
    }
    if (playerRef.current && !playerRef.current.paused) {
      pausePlayback();
    }

    const pt = toCompositionPoint(e.clientX, e.clientY);
    const hit = await adapterRef.current?.pickAt(pt.compX, pt.compY).catch(() => null);
    const curTime = liveRef.current.currentTimeSec;
    const resolved = hit?.id
      ? resolveStageTargetAcrossOutline({
          rawHitId: hit.id,
          activeCompositionId: compositionId,
          outline: effectiveOutline,
          currentTimeSec: curTime,
        })
      : null;

    if (addNoteMode) {
      if (resolved) {
        onSelectTarget?.({
          compositionId: resolved.owningCompositionId,
          hfId: resolved.clip.hfId,
          previewSelectId: resolved.previewSelectId,
        });
        onSelectHfId(resolved.clip.hfId);
      }
      setNoteComposer({
        xRatio: pt.xRatio,
        yRatio: pt.yRatio,
        ...(resolved
          ? { hfId: resolved.clip.hfId, compositionId: resolved.owningCompositionId }
          : {}),
        timeSec: curTime,
        body: '',
        clientX: e.clientX,
        clientY: e.clientY,
      });
      return;
    }

    if (!resolved) {
      onSelectTarget?.(null);
      onSelectHfId(null);
      return;
    }

    onSelectTarget?.({
      compositionId: resolved.owningCompositionId,
      hfId: resolved.clip.hfId,
      previewSelectId: resolved.previewSelectId,
    });
    onSelectHfId(resolved.clip.hfId);

    const targetLocked = isStageTargetLocked({
      clip: resolved.clip,
      owningCompositionId: resolved.owningCompositionId,
      owningFilePath: resolved.owningFilePath,
      outline: effectiveOutline,
      locks: motionLocks,
      artifactLocked: locked,
    });
    if (!targetLocked && !busy && hit) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic tests.
      }
      setDragTarget({
        hfId: resolved.previewSelectId,
        startCompX: pt.compX,
        startCompY: pt.compY,
        moved: false,
      });
    }
  };

  const maxWidthClass =
    safeHeight > safeWidth
      ? mode === 'simple'
        ? 'max-w-[276px]'
        : 'max-w-[236px]'
      : safeWidth === safeHeight
        ? mode === 'simple'
          ? 'max-w-[420px]'
          : 'max-w-[360px]'
        : mode === 'simple'
          ? 'max-w-[784px]'
          : 'max-w-[684px]';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        data-motion-stage-area="1"
        className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-[38px] pb-3.5 ${
          mode === 'simple' ? 'pt-6' : 'pt-5'
        }`}
      >
        <div
          ref={frameBoxRef}
          style={{ aspectRatio: `${safeWidth} / ${safeHeight}` }}
          className={`relative flex max-h-full w-full ${maxWidthClass} items-center justify-center overflow-hidden rounded-[16px] bg-[#0d1021] shadow-[0_22px_48px_-18px_rgba(13,18,36,0.38),0_0_0_1px_rgba(15,23,42,0.1)] select-none`}
        >
          <div ref={stageMountRef} className="h-full w-full" data-motion-sealed-stage="1">
            {React.createElement('hyperframes-player', {
              'sandbox-origin': 'opaque',
              'disable-click-to-play': '',
              'disable-fullscreen': '',
              className: 'block h-full w-full',
            })}
          </div>

          <MotionStageViewportOverlays
            mode={mode}
            showSafeArea={showSafeArea}
            showCaptions={showCaptions}
            currentTimeSec={currentTimeSec}
            selectionBox={selectionBox}
            pins={pins}
            activePinId={activePinId}
            captionSegments={captionSegments}
            hasMountedCaptionsComp={hasMountedCaptionsComp}
            onSelectPin={onSelectPin}
          />

          {mode === 'simple' || !isPlaying || addNoteMode ? (
            <div
              onPointerDown={(e) => void handleStagePointerDown(e)}
              onPointerMove={(e) => {
                if (mode !== 'pro' || !dragTarget || locked) return;
                const pt = toCompositionPoint(e.clientX, e.clientY);
                const dx = pt.compX - dragTarget.startCompX;
                const dy = pt.compY - dragTarget.startCompY;
                if (!dragTarget.moved && Math.hypot(dx, dy) < 3) return;
                if (!dragTarget.moved) setDragTarget({ ...dragTarget, moved: true });
                adapterRef.current?.applyDraft(dragTarget.hfId, { dx, dy });
              }}
              onPointerUp={(e) => {
                if (!dragTarget) return;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore.
                }
                const completed = dragTarget;
                setDragTarget(null);
                if (completed.moved) {
                  void adapterRef.current?.commitPreview().catch(() => {
                    adapterRef.current?.cancelPreview();
                  });
                }
              }}
              onDoubleClick={async (e) => {
                if (mode !== 'pro' || locked || busy || addNoteMode) return;
                const pt = toCompositionPoint(e.clientX, e.clientY);
                const hit = await adapterRef.current?.pickAt(pt.compX, pt.compY).catch(() => null);
                const fallbackId = selectedTarget
                  ? `${selectedTarget.compositionId}/${selectedTarget.hfId}`
                  : selectedClip
                    ? `${selectedClip.compositionId}/${selectedClip.hfId}`
                    : undefined;
                const rawHitId = hit?.id ?? fallbackId;
                const resolved = rawHitId
                  ? resolveStageTargetAcrossOutline({
                      rawHitId,
                      activeCompositionId: compositionId,
                      outline: effectiveOutline,
                      currentTimeSec: liveRef.current.currentTimeSec,
                    })
                  : null;
                if (!resolved || resolved.clip.subCompositionSrc) return;
                if (
                  isStageTargetLocked({
                    clip: resolved.clip,
                    owningCompositionId: resolved.owningCompositionId,
                    owningFilePath: resolved.owningFilePath,
                    outline: effectiveOutline,
                    locks: motionLocks,
                    artifactLocked: locked,
                  })
                ) {
                  return;
                }
                onSelectTarget?.({
                  compositionId: resolved.owningCompositionId,
                  hfId: resolved.clip.hfId,
                  previewSelectId: resolved.previewSelectId,
                });
                onSelectHfId(resolved.clip.hfId);
                setInlineEditor({
                  hfId: resolved.clip.hfId,
                  compositionId: resolved.owningCompositionId,
                  text: resolved.clip.textContent ?? resolved.clip.label ?? '',
                  clientX: e.clientX,
                  clientY: e.clientY,
                });
              }}
              className={`absolute inset-0 z-10 ${
                mode === 'pro' && addNoteMode
                  ? 'cursor-crosshair bg-[#2864eb]/[0.03]'
                  : 'cursor-default'
              }`}
            />
          ) : null}
        </div>
      </div>

      <MotionStageFloatingPopovers
        currentTimeSec={currentTimeSec}
        fps={fps}
        inlineEditor={inlineEditor}
        noteComposer={noteComposer}
        onChangeInlineEditor={setInlineEditor}
        onCommitInlineText={onCommitInlineText}
        onChangeNoteComposer={setNoteComposer}
        onSubmitStageNote={(draft) => {
          setNoteComposer(null);
          onToggleAddNoteMode(false);
          void onCreateStageNote({
            xRatio: draft.xRatio,
            yRatio: draft.yRatio,
            ...(draft.hfId ? { hfId: draft.hfId } : {}),
            ...(draft.compositionId ? { compositionId: draft.compositionId } : {}),
            timeSec: draft.timeSec,
            body: draft.body.trim(),
          });
        }}
      />

      {!hideEmbeddedTransport ? (
        <div className="px-5 pb-3">
          <MotionStageTransportBar
            isPlaying={isPlaying}
            currentTimeSec={currentTimeSec}
            safeDuration={safeDuration}
            fps={fps}
            safeWidth={safeWidth}
            safeHeight={safeHeight}
            playbackRate={playbackRate}
            showSafeArea={showSafeArea}
            addNoteMode={addNoteMode}
            locked={locked}
            busy={busy}
            onTogglePlayPause={togglePlayPause}
            onSeekTo={seekTo}
            onChangePlaybackRate={(rate) => {
              setLocalRate(rate);
              if (playerRef.current) playerRef.current.playbackRate = rate;
            }}
            onToggleSafeArea={() => setLocalSafeArea((v) => !v)}
            onToggleAddNoteMode={onToggleAddNoteMode}
            onSelectAspectPreset={onSelectAspectPreset}
          />
        </div>
      ) : null}
    </div>
  );
};
