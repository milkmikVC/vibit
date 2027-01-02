import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  MotionInspectResult,
  MotionLocks,
  MotionPatchOp,
  MotionToolchainStatus,
} from '@antielement/shared';
import { useI18n } from '../../i18n';
import {
  findHighlightedComment,
  formatWorkbenchError,
  type CustomWorkbenchProps,
} from '../sharedWorkbenchTypes';
import {
  MotionApiError,
  createMotionApiClient,
  generateMotionMutationId,
  subscribeMotionDaemonWs,
} from './motionApiClient';
import {
  STARTER_MOTION_ROOT_HTML,
  deriveInverseMotionPatch,
  executeMotionFileImport,
  fetchMotionStateWithAssets,
  getSavedMotionWorkbenchMode,
  resetSavedMotionWorkbenchModes,
  setSavedMotionWorkbenchMode,
} from './motionControllerActions';
import {
  buildMotionTimelineLanes,
  deriveThreeVersionRenderModel,
  findClipAcrossOutline,
  popMotionRedo,
  popMotionUndo,
  pushMotionUndoEntry,
  resolveMotionCommentPins,
  resolveStageTargetAcrossOutline,
  type MotionSelectedTarget,
} from './motionModelHelpers';
import type {
  MotionArtifactStateResponse,
  MotionBrandOutdatedDiffItem,
  MotionCaptionSegmentItem,
  MotionUndoStackState,
  MotionWorkbenchMode,
} from './motionTypes';

export {
  STARTER_MOTION_ROOT_HTML,
  getSavedMotionWorkbenchMode,
  resetSavedMotionWorkbenchModes,
};

export function useMotionWorkbenchController(props: CustomWorkbenchProps) {
  const {
    project,
    detail,
    daemonBaseUrl = 'http://127.0.0.1:29315',
    daemonSessionToken,
    locked,
    busy = false,
    highlightedCommentId,
    onNotify,
    onRegisterSelfMutation,
  } = props;
  const { t } = useI18n();

  const inFlightRef = useRef(false);
  const selfMutationIdsRef = useRef<Set<string>>(new Set());
  const onRegisterSelfMutationRef = useRef(onRegisterSelfMutation);
  onRegisterSelfMutationRef.current = onRegisterSelfMutation;

  const trackSelfMutationId = useCallback((mutId: string) => {
    selfMutationIdsRef.current.add(mutId);
    onRegisterSelfMutationRef.current?.(mutId);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        selfMutationIdsRef.current.delete(mutId);
      }, 30_000);
    }
  }, []);

  const apiClient = useMemo(
    () =>
      createMotionApiClient({
        baseUrl: daemonBaseUrl,
        sessionToken: daemonSessionToken,
        projectId: project.id,
        artifactId: detail.meta.id,
        onMutationId: trackSelfMutationId,
      }),
    [daemonBaseUrl, daemonSessionToken, project.id, detail.meta.id, trackSelfMutationId],
  );

  const [workbenchMode, setWorkbenchModeState] = useState<MotionWorkbenchMode>(() =>
    getSavedMotionWorkbenchMode(project.id, detail.meta.id),
  );
  useEffect(() => {
    setWorkbenchModeState(getSavedMotionWorkbenchMode(project.id, detail.meta.id));
  }, [detail.meta.id, project.id]);

  const [motionState, setMotionState] = useState<MotionArtifactStateResponse | null>(null);
  const [initialLoading, setInitialLoading] = useState(false);
  const [localBusy, setLocalBusy] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retry?: () => Promise<void>;
  } | null>(null);

  const [activeCompId, setActiveCompId] = useState<string>('root');
  const [selectedTarget, setSelectedTarget] = useState<MotionSelectedTarget | null>(null);
  const selectedHfId = selectedTarget?.hfId ?? null;
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showCaptions, setShowCaptions] = useState(true);
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [addNoteMode, setAddNoteMode] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'inspector' | 'notes' | 'render'>('inspector');
  const [forceOpenStudio, setForceOpenStudio] = useState(false);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [composerFocusTick, setComposerFocusTick] = useState(0);
  const [commentStatusOverrides, setCommentStatusOverrides] = useState<
    Record<string, 'open' | 'resolved'>
  >({});

  const [undoStack, setUndoStack] = useState<MotionUndoStackState>({ past: [], future: [] });
  const [captionSegments, setCaptionSegments] = useState<MotionCaptionSegmentItem[]>([]);
  const [waveformsBySrc, setWaveformsBySrc] = useState<Record<string, number[]>>({});
  const [inspectResult, setInspectResult] = useState<MotionInspectResult | null>(null);
  const [brandDiffPreview, setBrandDiffPreview] = useState<MotionBrandOutdatedDiffItem[] | null>(
    null,
  );

  const [toolchainStatus, setToolchainStatus] = useState<MotionToolchainStatus | null>(null);
  const [toolchainDialogOpen, setToolchainDialogOpen] = useState(false);
  const [toolchainInstalling, setToolchainInstalling] = useState(false);
  const [toolchainError, setToolchainError] = useState<string | null>(null);

  const setWorkbenchMode = useCallback(
    (nextMode: MotionWorkbenchMode) => {
      setSavedMotionWorkbenchMode(project.id, detail.meta.id, nextMode);
      setWorkbenchModeState(nextMode);
      if (nextMode === 'simple') setAddNoteMode(false);
    },
    [detail.meta.id, project.id],
  );

  const focusNoteComposer = useCallback(() => setComposerFocusTick((n) => n + 1), []);
  const effectiveBusy = busy || localBusy;

  const refreshState = useCallback(
    async (compId?: string) => {
      const next = await fetchMotionStateWithAssets({
        apiClient,
        compositionId: compId ?? activeCompId,
        onCaptions: setCaptionSegments,
        onWaveform: (entries) => setWaveformsBySrc((prev) => ({ ...prev, ...entries })),
      });
      setMotionState(next);
    },
    [activeCompId, apiClient],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    setInitialLoading(true);
    void Promise.all([
      refreshState('root'),
      apiClient
        .getDoctor()
        .then((doc) => {
          if (!cancelled) setToolchainStatus(doc);
        })
        .catch(() => {}),
    ])
      .catch((err) => {
        if (!cancelled) {
          setErrorState({ message: formatWorkbenchError(err), retry: () => refreshState('root') });
        }
      })
      .finally(() => {
        if (!cancelled) setInitialLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiClient]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return subscribeMotionDaemonWs(daemonBaseUrl, (evt) => {
      if (evt.type === 'motion.toolchain.updated') {
        setToolchainStatus(evt.status);
        return;
      }
      if (
        evt.type === 'motion.render.updated' &&
        evt.projectId === project.id &&
        evt.artifactId === detail.meta.id
      ) {
        setMotionState((prev) =>
          prev
            ? {
                ...prev,
                activeRenderJob:
                  evt.job.status === 'completed' ||
                  evt.job.status === 'failed' ||
                  evt.job.status === 'cancelled'
                    ? null
                    : evt.job,
                lastSucceededRender:
                  evt.job.status === 'completed' ? evt.job : prev.lastSucceededRender,
              }
            : prev,
        );
        if (evt.job.status === 'completed') void refreshState();
        return;
      }
      if (
        evt.type === 'motion.updated' &&
        evt.projectId === project.id &&
        evt.artifactId === detail.meta.id
      ) {
        if (evt.mutationId && selfMutationIdsRef.current.has(evt.mutationId)) return;
        void refreshState();
      }
    });
  }, [daemonBaseUrl, detail.meta.id, project.id, refreshState]);

  const runGuarded = async (action: () => Promise<void>) => {
    if (inFlightRef.current || effectiveBusy) return;
    inFlightRef.current = true;
    setLocalBusy(true);
    setErrorState(null);
    try {
      await action();
    } catch (err) {
      if (err instanceof MotionApiError && err.isRuntimeNotInstalled) {
        if (err.toolchainStatus) setToolchainStatus(err.toolchainStatus);
        setToolchainDialogOpen(true);
      } else {
        setErrorState({ message: formatWorkbenchError(err), retry: action });
      }
    } finally {
      inFlightRef.current = false;
      setLocalBusy(false);
    }
  };

  const compositions = motionState?.outline ?? [];
  const activeComposition = useMemo(
    () =>
      compositions.find((c) => c.compositionId === activeCompId) ??
      compositions.find((c) => c.isRoot) ??
      compositions[0] ??
      null,
    [activeCompId, compositions],
  );

  const motionLocks: MotionLocks =
    motionState?.motionLocks ??
    detail.locks?.motion ?? { compositions: [], elements: [], tracks: [] };
  const effectiveLocked = Boolean(locked || motionLocks.artifact);

  const lanes = useMemo(
    () =>
      buildMotionTimelineLanes({
        composition: activeComposition,
        locks: motionLocks,
        html: motionState?.html,
      }),
    [activeComposition, motionLocks, motionState?.html],
  );
  const allClips = useMemo(() => lanes.flatMap((l) => l.clips), [lanes]);

  const setSelectedHfId = useCallback(
    (hfId: string | null) => {
      if (!hfId) {
        setSelectedTarget(null);
        return;
      }
      const resolved = resolveStageTargetAcrossOutline({
        rawHitId: hfId,
        activeCompositionId: activeComposition?.compositionId ?? activeCompId,
        outline: compositions,
        currentTimeSec,
      });
      if (resolved) {
        setSelectedTarget({
          compositionId: resolved.owningCompositionId,
          hfId: resolved.clip.hfId,
          previewSelectId: resolved.previewSelectId,
        });
      } else {
        setSelectedTarget({
          compositionId: activeComposition?.compositionId ?? activeCompId,
          hfId,
          previewSelectId: hfId,
        });
      }
    },
    [activeCompId, activeComposition?.compositionId, compositions, currentTimeSec],
  );

  const selectedClip = useMemo(() => {
    if (!selectedTarget) return null;
    const inActive = allClips.find(
      (c) =>
        c.compositionId === selectedTarget.compositionId &&
        (c.hfId === selectedTarget.hfId || c.clipId === selectedTarget.hfId),
    );
    if (inActive) return inActive;
    const exact = findClipAcrossOutline({
      outline: compositions,
      compositionId: selectedTarget.compositionId,
      hfId: selectedTarget.hfId,
      activeCompositionId: activeComposition?.compositionId ?? activeCompId,
      currentTimeSec,
    });
    if (exact) return exact.clip;
    return (
      findClipAcrossOutline({
        outline: compositions,
        hfId: selectedTarget.hfId,
        activeCompositionId: activeComposition?.compositionId ?? activeCompId,
        currentTimeSec,
      })?.clip ?? null
    );
  }, [
    activeCompId,
    activeComposition?.compositionId,
    allClips,
    compositions,
    currentTimeSec,
    selectedTarget,
  ]);

  const pins = useMemo(() => {
    const resolved = resolveMotionCommentPins({
      comments: detail.comments,
      resolvedComments: motionState?.resolvedComments ?? [],
      outline: compositions,
    });
    return resolved.map((pin) => {
      const override = commentStatusOverrides[pin.commentId];
      return override && override !== pin.commentStatus ? { ...pin, commentStatus: override } : pin;
    });
  }, [commentStatusOverrides, compositions, detail.comments, motionState?.resolvedComments]);

  const toggleCommentResolved = useCallback(
    async (commentId: string, currentStatus: 'open' | 'resolved') => {
      const nextStatus: 'open' | 'resolved' = currentStatus === 'resolved' ? 'open' : 'resolved';
      setCommentStatusOverrides((prev) => ({ ...prev, [commentId]: nextStatus }));
      try {
        await apiClient.updateCommentStatus(commentId, nextStatus);
      } catch {
        setCommentStatusOverrides((prev) => ({ ...prev, [commentId]: currentStatus }));
      }
    },
    [apiClient],
  );

  useEffect(() => {
    const highlighted = findHighlightedComment(detail.comments, highlightedCommentId);
    if (!highlighted) return;
    const pin = pins.find((p) => p.commentId === highlighted.id);
    if (pin) {
      setActivePinId(pin.commentId);
      setCurrentTimeSec(pin.pinTimeSec);
      if (pin.hfId) {
        setSelectedTarget({
          compositionId: pin.compositionId,
          hfId: pin.hfId,
          previewSelectId: pin.hfId,
        });
      }
      setDrawerTab('notes');
    }
  }, [detail.comments, highlightedCommentId, pins]);

  const renderModel = useMemo(
    () =>
      deriveThreeVersionRenderModel({
        revision: motionState?.revision ?? 1,
        activeRenderJob: motionState?.activeRenderJob ?? null,
        lastSucceededRender: motionState?.lastSucceededRender ?? null,
        renders: motionState?.motionMeta.renders ?? [],
        releases: motionState?.releases ?? [],
      }),
    [motionState],
  );

  const widthVal = activeComposition?.width ?? motionState?.motionMeta.width ?? 1920;
  const heightVal = activeComposition?.height ?? motionState?.motionMeta.height ?? 1080;
  const fpsVal = activeComposition?.fps ?? motionState?.motionMeta.fps ?? 30;
  const durationVal = activeComposition?.durationSec ?? motionState?.motionMeta.durationSec ?? 6;

  const applyPatchWithHistory = async (
    patch: MotionPatchOp,
    inversePatch?: MotionPatchOp,
    label = 'Edit composition',
  ) => {
    if (effectiveLocked) return;
    const derivedInverse = deriveInverseMotionPatch({
      patch,
      explicitInverse: inversePatch,
      motionState,
      activeCompositionId: activeComposition?.compositionId,
      compositions,
    });
    await runGuarded(async () => {
      const mutId = generateMotionMutationId();
      trackSelfMutationId(mutId);
      await apiClient.patchMotionComposition(
        { patches: [patch], expectedRevision: motionState?.revision, author: 'user' },
        mutId,
      );
      if (derivedInverse) {
        setUndoStack((prev) =>
          pushMotionUndoEntry(prev, {
            label,
            forwardPatches: [patch],
            inversePatches: [derivedInverse],
          }),
        );
      }
      await refreshState();
    });
  };

  const handleUndo = async () => {
    const { entry, nextStack } = popMotionUndo(undoStack);
    if (!entry || effectiveLocked) return;
    await runGuarded(async () => {
      const mutId = generateMotionMutationId();
      trackSelfMutationId(mutId);
      await apiClient.patchMotionComposition(
        { patches: entry.inversePatches, expectedRevision: motionState?.revision, author: 'user' },
        mutId,
      );
      setUndoStack(nextStack);
      await refreshState();
    });
  };

  const handleRedo = async () => {
    const { entry, nextStack } = popMotionRedo(undoStack);
    if (!entry || effectiveLocked) return;
    await runGuarded(async () => {
      const mutId = generateMotionMutationId();
      trackSelfMutationId(mutId);
      await apiClient.patchMotionComposition(
        { patches: entry.forwardPatches, expectedRevision: motionState?.revision, author: 'user' },
        mutId,
      );
      setUndoStack(nextStack);
      await refreshState();
    });
  };

  const handleImportedFile = async (file: File) => {
    if (effectiveLocked) return;
    await runGuarded(() =>
      executeMotionFileImport({
        file,
        apiClient,
        widthVal,
        heightVal,
        durationVal,
        onCaptions: setCaptionSegments,
        onWaveform: (rel, peaks) => setWaveformsBySrc((prev) => ({ ...prev, [rel]: peaks })),
        onOpenStudio: () => setForceOpenStudio(true),
        onRefresh: () => refreshState(),
        onNeedsTierB: (name) => {
          onNotify?.(t('motion.probeNeedsTierBToast', { name }));
          setToolchainDialogOpen(true);
        },
        onSuccess: (name, dur) =>
          onNotify?.(t('motion.probeSuccessToast', { name, duration: dur.toFixed(1) })),
      }),
    );
  };

  const handleInstallToolchain = async () => {
    setToolchainInstalling(true);
    setToolchainError(null);
    try {
      const nextStatus = await apiClient.installToolchain();
      setToolchainStatus(nextStatus);
      if (nextStatus.tierBReady) {
        onNotify?.(t('motion.toolchainInstalledToast'));
        setToolchainDialogOpen(false);
      }
    } catch (err) {
      setToolchainError(formatWorkbenchError(err));
    } finally {
      setToolchainInstalling(false);
    }
  };

  return {
    workbenchMode, setWorkbenchMode, apiClient, motionState, setMotionState, initialLoading,
    effectiveBusy, effectiveLocked, errorState, setErrorState, activeCompId, setActiveCompId,
    compositions, activeComposition, motionLocks, lanes, allClips, selectedTarget,
    setSelectedTarget, selectedHfId, setSelectedHfId, selectedClip, pins, activePinId,
    setActivePinId, composerFocusTick, focusNoteComposer, toggleCommentResolved, renderModel,
    widthVal, heightVal, fpsVal, durationVal, currentTimeSec, setCurrentTimeSec, isPlaying,
    setIsPlaying, playbackRate, setPlaybackRate, showCaptions, setShowCaptions, showSafeArea,
    setShowSafeArea, addNoteMode, setAddNoteMode, drawerTab, setDrawerTab, forceOpenStudio,
    setForceOpenStudio, undoStack, captionSegments, setCaptionSegments, waveformsBySrc,
    inspectResult, setInspectResult, brandDiffPreview, setBrandDiffPreview, toolchainStatus,
    toolchainDialogOpen, setToolchainDialogOpen, toolchainInstalling, toolchainError,
    refreshState, runGuarded, applyPatchWithHistory, handleUndo, handleRedo,
    handleImportedFile, handleInstallToolchain,
  };
}
