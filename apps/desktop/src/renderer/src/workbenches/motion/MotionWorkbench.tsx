import React, { useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { MotionClipOutline } from '@antielement/shared';
import { Button } from '../../components/ui/button';
import { useI18n } from '../../i18n';
import { copyTextToClipboard, type CustomWorkbenchProps } from '../sharedWorkbenchTypes';
import { MotionHeaderBar } from './MotionHeaderBar';
import { MotionRightInspectorAside } from './MotionRightInspectorAside';
import { MotionSimplePlayer } from './MotionSimplePlayer';
import { MotionStage } from './MotionStage';
import { MotionTimeline } from './MotionTimeline';
import { getCaptionPreview } from './motionStudioAdapters';
import { ToolchainInstallDialog } from './ToolchainInstallDialog';
import {
  buildSpatiotemporalCommentAnchor,
  buildStageMovePatchPair,
  buildStageNoteCommentAnchor,
  buildStageTextPatchPair,
  resolveCompositionHtmlFromState,
  resolveCompositionSceneStartSec,
  syncOutlineWithMotionLocks,
} from './motionModelHelpers';
import type {
  MotionAspectPresetOption,
  MotionResolvedPinView,
  MotionStageHandle,
} from './motionTypes';
import {
  STARTER_MOTION_ROOT_HTML,
  useMotionWorkbenchController,
} from './useMotionWorkbenchController';

const DOT_GRID_STYLE: React.CSSProperties = {
  backgroundImage: 'radial-gradient(#dfe4ee 1px, transparent 1px)',
  backgroundSize: '18px 18px',
};

export const MotionWorkbench: React.FC<CustomWorkbenchProps> = (props) => {
  const { project, detail, onCreateItemComment, onDeleteComment, onNotify } = props;
  const { t } = useI18n();
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const stageHandleRef = useRef<MotionStageHandle | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const ctrl = useMotionWorkbenchController(props);

  const openPinCount = useMemo(
    () => ctrl.pins.filter((p) => p.commentStatus === 'open').length,
    [ctrl.pins],
  );

  const { preparedPreviewHtml, hasMountedCaptionsComp } = useMemo(
    () => getCaptionPreview(ctrl.motionState, ctrl.showCaptions),
    [ctrl.motionState, ctrl.showCaptions],
  );

  const handleCopyPrompt = async () => {
    const prompt = `/motion-video Refine Motion artifact "${detail.meta.title}" (projectId="${project.id}", artifactId="${detail.meta.id}").`;
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopiedPrompt(true);
      onNotify?.(t('motion.copiedPrompt'));
      if (typeof window !== 'undefined') {
        window.setTimeout(() => setCopiedPrompt(false), 1800);
      }
    }
  };

  const handleSeek = (targetSec: number) => {
    if (stageHandleRef.current) {
      stageHandleRef.current.seekTo(targetSec);
    } else {
      ctrl.setCurrentTimeSec(targetSec);
    }
  };

  const handleSelectPin = (pin: MotionResolvedPinView) => {
    stageHandleRef.current?.pause();
    ctrl.setActivePinId(pin.commentId);
    handleSeek(pin.pinTimeSec);
    if (ctrl.workbenchMode === 'pro') {
      if (pin.hfId) {
        ctrl.setSelectedTarget({
          compositionId: pin.compositionId,
          hfId: pin.hfId,
          previewSelectId: pin.hfId,
        });
      }
      ctrl.setDrawerTab('notes');
    }
  };

  const handleAddNoteAtPlayhead = async (body: string, clip?: MotionClipOutline | null) => {
    const compId = clip?.compositionId ?? ctrl.activeComposition?.compositionId ?? 'root';
    const targetComp = ctrl.compositions.find((c) => c.compositionId === compId);
    const sceneStartSec = resolveCompositionSceneStartSec(ctrl.compositions, compId);
    const anchor = buildSpatiotemporalCommentAnchor({
      xRatio: 0.5,
      yRatio: 0.5,
      compositionId: compId,
      ...(targetComp && !targetComp.isRoot ? { compositionSrc: targetComp.filePath } : {}),
      clip,
      currentTimeSec: ctrl.currentTimeSec,
      sceneStartSec,
    });
    await ctrl.runGuarded(() => onCreateItemComment(anchor, body));
  };

  const handleSelectAspectPreset = async (preset: MotionAspectPresetOption) => {
    if (!ctrl.motionState?.html) return;
    await ctrl.runGuarded(async () => {
      const next = await ctrl.apiClient.putMotionArtifact({
        width: preset.width,
        height: preset.height,
        aspectPreset: preset.id,
        files: { [ctrl.activeComposition?.filePath ?? 'index.html']: ctrl.motionState!.html! },
        expectedRevision: ctrl.motionState!.revision,
      });
      ctrl.setMotionState(next);
    });
  };

  const isEmptyProject =
    !ctrl.initialLoading &&
    ctrl.allClips.length === 0 &&
    ctrl.captionSegments.length === 0 &&
    !ctrl.forceOpenStudio;

  return (
    <div
      data-motion-workbench="1"
      data-motion-mode={ctrl.workbenchMode}
      data-motion-drawer-tab={ctrl.drawerTab}
      className="ae-layered-workspace relative flex h-full min-h-0 w-full flex-col bg-gradient-to-b from-[#f8f9fc] to-[#f7f8fb] text-[#151923]"
      onDragOver={(e) => {
        if (ctrl.effectiveLocked) return;
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDragActive(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void ctrl.handleImportedFile(file);
      }}
    >
      <input
        ref={mediaInputRef}
        type="file"
        accept=".mp4,.webm,.mov,.mp3,.wav,.m4a,.srt,.vtt,video/*,audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void ctrl.handleImportedFile(file);
          e.target.value = '';
        }}
      />

      {dragActive && !ctrl.effectiveLocked ? (
        <div className="pointer-events-none absolute inset-3 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#2864eb]/55 bg-[#2864eb]/[0.06] backdrop-blur-xs">
          <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-semibold text-[#151923] shadow-md">
            <Icon icon="vibit-solid:export" className="h-4 w-4 text-[#2864eb]" />
            <span>{t('motion.dropHint')}</span>
          </div>
        </div>
      ) : null}

      {ctrl.errorState ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-danger/30 bg-danger-soft px-4 py-2 text-[12px] text-danger">
          <div className="flex items-center gap-2">
            <Icon icon="vibit-solid:warning" className="h-4 w-4 shrink-0" />
            <span>{ctrl.errorState.message}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {ctrl.errorState.retry ? (
              <Button
                variant="danger"
                size="xs"
                disabled={ctrl.effectiveBusy}
                onClick={() => void ctrl.runGuarded(ctrl.errorState!.retry!)}
              >
                <Icon icon="vibit-solid:refresh" className="h-3.5 w-3.5" />
                {t('common.retry')}
              </Button>
            ) : null}
            <Button variant="ghost" size="xs" onClick={() => ctrl.setErrorState(null)}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      ) : null}

      {ctrl.initialLoading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-[#858ea0]">
          <div className="h-52 w-full max-w-2xl animate-pulse rounded-2xl bg-white/80 shadow-xs" />
          <span className="text-[12.5px]">{t('motion.loading')}</span>
        </div>
      ) : isEmptyProject ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="flex max-w-lg flex-col items-center rounded-2xl border border-slate-900/[0.08] bg-white p-8 text-center shadow-xs">
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e9f0ff] text-[#2864eb]">
              <Icon icon="vibit-solid:motion" className="h-6 w-6" />
            </div>
            <h3 className="text-[15px] font-semibold text-[#151923]">{t('motion.emptyTitle')}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#687285]">
              {t('motion.emptyDesc')}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={ctrl.effectiveLocked || ctrl.effectiveBusy}
                onClick={() =>
                  void ctrl.runGuarded(async () => {
                    const next = await ctrl.apiClient.putMotionArtifact({
                      title: detail.meta.title,
                      width: 1920,
                      height: 1080,
                      fps: 30,
                      files: { 'index.html': STARTER_MOTION_ROOT_HTML },
                    });
                    ctrl.setMotionState(next);
                    ctrl.setForceOpenStudio(true);
                  })
                }
              >
                <Icon icon="vibit-solid:spark" className="h-4 w-4" />
                {t('motion.initStarter')}
              </Button>
              <Button
                variant="default"
                size="sm"
                disabled={ctrl.effectiveLocked || ctrl.effectiveBusy}
                onClick={() => mediaInputRef.current?.click()}
              >
                <Icon icon="vibit-solid:export" className="h-4 w-4" />
                {t('motion.importMedia')}
              </Button>
              <Button variant="default" size="sm" onClick={() => ctrl.setForceOpenStudio(true)}>
                {t('motion.openWorkspace')}
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleCopyPrompt()}>
                {t('motion.copyPrompt')}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <div
            style={DOT_GRID_STYLE}
            className="ae-layered-board relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden rounded-r-[15px] border-r border-[rgba(15,26,48,0.07)] bg-white shadow-[6px_0_24px_-12px_rgba(15,26,48,0.09),1px_0_3px_rgba(15,23,42,0.03)]"
          >
            <MotionHeaderBar
              mode={ctrl.workbenchMode}
              artifactTitle={detail.meta.title}
              compositions={ctrl.compositions}
              activeComposition={ctrl.activeComposition}
              activeCompId={ctrl.activeCompId}
              widthVal={ctrl.widthVal}
              heightVal={ctrl.heightVal}
              fpsVal={ctrl.fpsVal}
              durationVal={ctrl.durationVal}
              copiedPrompt={copiedPrompt}
              effectiveLocked={ctrl.effectiveLocked}
              effectiveBusy={ctrl.effectiveBusy}
              onChangeMode={ctrl.setWorkbenchMode}
              onSelectComposition={(compId) => {
                ctrl.setActiveCompId(compId);
                void ctrl.runGuarded(() => ctrl.refreshState(compId));
              }}
              onTriggerMediaImport={() => mediaInputRef.current?.click()}
              onCopyPrompt={() => void handleCopyPrompt()}
              onOpenExport={() => {
                ctrl.setWorkbenchMode('pro');
                ctrl.setDrawerTab('render');
              }}
            />

            <MotionStage
              mode={ctrl.workbenchMode}
              hideEmbeddedTransport
              stageHandleRef={stageHandleRef}
              preparedPreviewHtml={preparedPreviewHtml}
              runtimeUrl={ctrl.apiClient.getRuntimeScriptUrl()}
              compositionId={ctrl.activeComposition?.compositionId ?? 'root'}
              width={ctrl.widthVal}
              height={ctrl.heightVal}
              fps={ctrl.fpsVal}
              durationSec={ctrl.durationVal}
              currentTimeSec={ctrl.currentTimeSec}
              playbackRate={ctrl.playbackRate}
              showCaptions={ctrl.showCaptions}
              showSafeArea={ctrl.showSafeArea}
              pins={ctrl.pins}
              activePinId={ctrl.activePinId}
              captionSegments={ctrl.captionSegments}
              hasMountedCaptionsComp={hasMountedCaptionsComp}
              selectedClip={ctrl.selectedClip}
              selectedTarget={ctrl.selectedTarget}
              clips={ctrl.allClips}
              outline={ctrl.compositions}
              motionLocks={ctrl.motionLocks}
              locked={ctrl.effectiveLocked}
              busy={ctrl.effectiveBusy}
              addNoteMode={ctrl.addNoteMode}
              onToggleAddNoteMode={ctrl.setAddNoteMode}
              onTimeChange={ctrl.setCurrentTimeSec}
              onPlayingChange={ctrl.setIsPlaying}
              onSelectPin={handleSelectPin}
              onSelectHfId={ctrl.setSelectedHfId}
              onSelectTarget={ctrl.setSelectedTarget}
              onCommitMoveElement={async (hfId, dx, dy, explicitCompId) => {
                const activeId = ctrl.activeComposition?.compositionId ?? 'root';
                const resolvedPreview = buildStageMovePatchPair({
                  rawTargetId: hfId,
                  explicitCompositionId: explicitCompId,
                  dx,
                  dy,
                  activeCompositionId: activeId,
                  outline: ctrl.compositions,
                  currentTimeSec: ctrl.currentTimeSec,
                });
                const previousHtml = resolveCompositionHtmlFromState(
                  ctrl.motionState,
                  resolvedPreview.owningCompositionId,
                  activeId,
                );
                const pair = buildStageMovePatchPair({
                  rawTargetId: hfId,
                  explicitCompositionId: resolvedPreview.owningCompositionId,
                  dx,
                  dy,
                  activeCompositionId: activeId,
                  outline: ctrl.compositions,
                  currentTimeSec: ctrl.currentTimeSec,
                  previousHtml,
                });
                await ctrl.applyPatchWithHistory(
                  pair.forwardPatch,
                  pair.inversePatch,
                  `Move ${pair.hfId}`,
                );
              }}
              onCommitInlineText={async (hfId, nextText, explicitCompId) => {
                const pair = buildStageTextPatchPair({
                  rawTargetId: hfId,
                  explicitCompositionId: explicitCompId,
                  nextText,
                  activeCompositionId: ctrl.activeComposition?.compositionId ?? 'root',
                  outline: ctrl.compositions,
                  currentTimeSec: ctrl.currentTimeSec,
                });
                await ctrl.applyPatchWithHistory(
                  pair.forwardPatch,
                  pair.inversePatch,
                  `Edit text ${pair.hfId}`,
                );
              }}
              onCreateStageNote={async ({ xRatio, yRatio, hfId, compositionId, timeSec, body }) => {
                const anchor = buildStageNoteCommentAnchor({
                  xRatio,
                  yRatio,
                  hfId,
                  explicitCompositionId: compositionId,
                  timeSec,
                  activeCompositionId: ctrl.activeComposition?.compositionId ?? 'root',
                  outline: ctrl.compositions,
                });
                await ctrl.runGuarded(() => onCreateItemComment(anchor, body));
              }}
              onSelectAspectPreset={handleSelectAspectPreset}
            />

            <div key={ctrl.workbenchMode} className="ae-pane-in shrink-0">
              {ctrl.workbenchMode === 'simple' ? (
                <MotionSimplePlayer
                  isPlaying={ctrl.isPlaying}
                  currentTimeSec={ctrl.currentTimeSec}
                  durationSec={ctrl.durationVal}
                  playbackRate={ctrl.playbackRate}
                  showCaptions={ctrl.showCaptions}
                  pins={ctrl.pins}
                  activePinId={ctrl.activePinId}
                  lanes={ctrl.lanes}
                  onTogglePlayPause={() => stageHandleRef.current?.togglePlayPause()}
                  onSeekTo={handleSeek}
                  onChangePlaybackRate={ctrl.setPlaybackRate}
                  onToggleCaptions={() => ctrl.setShowCaptions((v) => !v)}
                  onSelectPin={handleSelectPin}
                  onCommentAtCurrentFrame={() => {
                    stageHandleRef.current?.pause();
                    ctrl.focusNoteComposer();
                  }}
                />
              ) : (
                <MotionTimeline
                lanes={ctrl.lanes}
                captionSegments={ctrl.captionSegments}
                pins={ctrl.pins}
                activePinId={ctrl.activePinId}
                waveformsBySrc={ctrl.waveformsBySrc}
                durationSec={ctrl.durationVal}
                fps={ctrl.fpsVal}
                currentTimeSec={ctrl.currentTimeSec}
                selectedHfId={ctrl.selectedHfId}
                motionLocks={ctrl.motionLocks}
                artifactLocked={ctrl.effectiveLocked}
                busy={ctrl.effectiveBusy}
                transportProps={{
                  isPlaying: ctrl.isPlaying,
                  currentTimeSec: ctrl.currentTimeSec,
                  safeDuration: ctrl.durationVal,
                  fps: ctrl.fpsVal,
                  safeWidth: ctrl.widthVal,
                  safeHeight: ctrl.heightVal,
                  playbackRate: ctrl.playbackRate,
                  showSafeArea: ctrl.showSafeArea,
                  addNoteMode: ctrl.addNoteMode,
                  locked: ctrl.effectiveLocked,
                  busy: ctrl.effectiveBusy,
                  canUndo: ctrl.undoStack.past.length > 0,
                  canRedo: ctrl.undoStack.future.length > 0,
                  onTogglePlayPause: () => stageHandleRef.current?.togglePlayPause(),
                  onSeekTo: handleSeek,
                  onChangePlaybackRate: ctrl.setPlaybackRate,
                  onToggleSafeArea: () => ctrl.setShowSafeArea((v) => !v),
                  onToggleAddNoteMode: (next) => {
                    stageHandleRef.current?.pause();
                    ctrl.setAddNoteMode(next);
                    if (next) ctrl.setDrawerTab('notes');
                  },
                  onUndo: () => void ctrl.handleUndo(),
                  onRedo: () => void ctrl.handleRedo(),
                  onSelectAspectPreset: handleSelectAspectPreset,
                }}
                onSeek={handleSeek}
                onSelectPin={handleSelectPin}
                onSelectClip={(clip: MotionClipOutline) =>
                  ctrl.setSelectedTarget({
                    compositionId: clip.compositionId,
                    hfId: clip.hfId,
                    previewSelectId: clip.hfId,
                  })
                }
                onToggleTrackLock={async (trackIndex) => {
                  const nextTracks = ctrl.motionLocks.tracks.includes(trackIndex)
                    ? ctrl.motionLocks.tracks.filter((tr) => tr !== trackIndex)
                    : [...ctrl.motionLocks.tracks, trackIndex];
                  await ctrl.runGuarded(async () => {
                    const res = await ctrl.apiClient.putMotionLocks({
                      ...ctrl.motionLocks,
                      tracks: nextTracks,
                    });
                    ctrl.setMotionState((prev) =>
                      prev
                        ? {
                            ...prev,
                            motionLocks: res.motionLocks,
                            outline: syncOutlineWithMotionLocks(prev.outline, res.motionLocks),
                          }
                        : prev,
                    );
                  });
                }}
                onApplyTimingPatch={ctrl.applyPatchWithHistory}
                onSendTimingNoteToAgent={async (clip, noteBody) => {
                  const targetComp = ctrl.compositions.find(
                    (c) => c.compositionId === clip.compositionId,
                  );
                  const sceneStartSec = resolveCompositionSceneStartSec(
                    ctrl.compositions,
                    clip.compositionId,
                  );
                  const anchor = buildSpatiotemporalCommentAnchor({
                    xRatio: 0.5,
                    yRatio: 0.5,
                    compositionId: clip.compositionId,
                    ...(targetComp && !targetComp.isRoot
                      ? { compositionSrc: targetComp.filePath }
                      : {}),
                    clip,
                    currentTimeSec: sceneStartSec + clip.startSec,
                    sceneStartSec,
                  });
                  await ctrl.runGuarded(() => onCreateItemComment(anchor, noteBody));
                  ctrl.setDrawerTab('notes');
                }}
                onImportCaptionsFile={ctrl.handleImportedFile}
                onUpdateCaptionSegment={async (segmentId, nextText) => {
                  const updated = ctrl.captionSegments.map((s) =>
                    s.id === segmentId ? { ...s, text: nextText } : s,
                  );
                  ctrl.setCaptionSegments(updated);
                  await ctrl.runGuarded(async () => {
                    await ctrl.apiClient.manageMotionMedia({
                      action: 'import_captions',
                      format: 'json',
                      content: JSON.stringify(
                        updated.map((s) => ({
                          id: s.id,
                          text: s.text,
                          start: s.startSec,
                          end: s.endSec,
                        })),
                      ),
                    });
                    await ctrl.refreshState();
                  });
                }}
              />
              )}
            </div>
          </div>

          <MotionRightInspectorAside
            ctrl={ctrl}
            artifactTitle={detail.meta.title}
            projectId={project.id}
            artifactId={detail.meta.id}
            openPinCount={openPinCount}
            onSeek={handleSeek}
            onSelectPin={handleSelectPin}
            onAddNoteAtPlayhead={handleAddNoteAtPlayhead}
            onDeleteComment={onDeleteComment}
            onNotify={onNotify}
          />
        </div>
      )}

      <ToolchainInstallDialog
        open={ctrl.toolchainDialogOpen}
        status={ctrl.toolchainStatus}
        installing={ctrl.toolchainInstalling}
        error={ctrl.toolchainError}
        onClose={() => ctrl.setToolchainDialogOpen(false)}
        onInstall={ctrl.handleInstallToolchain}
      />
    </div>
  );
};
