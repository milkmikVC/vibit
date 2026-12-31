import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { HyperframesPlayer } from '@hyperframes/player';
import {
  createSealedIframePreviewAdapter,
  type EditOp,
  type SealedPreviewAdapter,
} from '@hyperframes/sdk';
import type { MotionCompositionOutline, MotionLocks } from '@antielement/shared';
import {
  clampMotionTime,
  isStageTargetLocked,
  resolveStageTargetAcrossOutline,
  stepFrameTime,
} from './motionModelHelpers';
import type {
  MotionStageHandle,
  MotionStageSelectionBox,
  MotionWorkbenchMode,
} from './motionTypes';

let hyperframesPlayerImportPromise: Promise<void> | null = null;

async function ensureHyperframesPlayerRegistered(): Promise<void> {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return;
  if (customElements.get('hyperframes-player')) return;
  if (!hyperframesPlayerImportPromise) {
    hyperframesPlayerImportPromise = import('@hyperframes/player').then(() => undefined);
  }
  await hyperframesPlayerImportPromise;
}

function waitForPlayerReadyAndPainted(player: HyperframesPlayer, timeoutMs = 8000): Promise<void> {
  return new Promise((resolve) => {
    let readySeen = Boolean(player.ready);
    let paintedSeen = Boolean(player.painted);
    if (readySeen && paintedSeen) return resolve();
    const finish = () => {
      clearTimeout(timer);
      player.removeEventListener('ready', onReady);
      player.removeEventListener('painted', onPainted);
      resolve();
    };
    const onReady = () => {
      readySeen = true;
      if (readySeen && paintedSeen) finish();
    };
    const onPainted = () => {
      paintedSeen = true;
      if (readySeen && paintedSeen) finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    player.addEventListener('ready', onReady);
    player.addEventListener('painted', onPainted);
  });
}

interface InternalPortClient {
  request(kind: string, params: Record<string, unknown>): Promise<Record<string, unknown>>;
}

async function querySelectionBoxFromAdapter(
  adapter: SealedPreviewAdapter | null,
  selectId: string | null,
  fallbackW: number,
  fallbackH: number,
): Promise<MotionStageSelectionBox | null> {
  if (!adapter || !selectId) return null;
  const client = (adapter as unknown as { client?: InternalPortClient | null }).client;
  if (!client) return null;
  try {
    const leafId = selectId.includes('/') ? selectId.slice(selectId.lastIndexOf('/') + 1) : selectId;
    const escaped = leafId.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const q = (await client.request('query', {
      selector: `[data-hf-id="${escaped}"]`,
    })) as { matches?: Array<{ handle?: string }> };
    const handle = q.matches?.[0]?.handle;
    if (!handle) return null;
    const g = (await client.request('geometry', { handles: [handle] })) as {
      elements?: Array<{
        visible?: boolean;
        rect?: { x: number; y: number; width: number; height: number };
        source?: { width?: number; height?: number } | null;
      } | null>;
    };
    const el = g.elements?.[0];
    if (!el || !el.rect || el.visible === false || el.rect.width <= 0 || el.rect.height <= 0) {
      return null;
    }
    const refW = el.source?.width && el.source.width > 0 ? el.source.width : fallbackW;
    const refH = el.source?.height && el.source.height > 0 ? el.source.height : fallbackH;
    return {
      leftPct: Math.max(0, Math.min(99, (el.rect.x / refW) * 100)),
      topPct: Math.max(0, Math.min(99, (el.rect.y / refH) * 100)),
      widthPct: Math.max(1, Math.min(100, (el.rect.width / refW) * 100)),
      heightPct: Math.max(1, Math.min(100, (el.rect.height / refH) * 100)),
    };
  } catch {
    return null;
  }
}

export interface UseMotionSealedStagePlayerParams {
  stageMountRef: MutableRefObject<HTMLDivElement | null>;
  stageHandleRef?: MutableRefObject<MotionStageHandle | null>;
  mode: MotionWorkbenchMode;
  preparedPreviewHtml: string;
  runtimeUrl: string;
  compositionId: string;
  safeWidth: number;
  safeHeight: number;
  safeDuration: number;
  fps: number;
  currentTimeSec: number;
  playbackRate: number;
  previewSelectId: string | null;
  effectiveOutline: readonly MotionCompositionOutline[];
  motionLocks?: MotionLocks;
  locked: boolean;
  onTimeChange: (timeSec: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onCommitMoveElement: (
    hfId: string,
    dx: number,
    dy: number,
    compositionId?: string,
  ) => Promise<void>;
}

export function useMotionSealedStagePlayer(params: UseMotionSealedStagePlayerParams) {
  const {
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
  } = params;

  const playerRef = useRef<HyperframesPlayer | null>(null);
  const adapterRef = useRef<SealedPreviewAdapter | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectionBox, setSelectionBox] = useState<MotionStageSelectionBox | null>(null);

  const liveRef = useRef({
    currentTimeSec,
    previewSelectId,
    compositionId,
    effectiveOutline,
    motionLocks,
    locked,
    onCommitMoveElement,
  });
  liveRef.current = {
    currentTimeSec,
    previewSelectId,
    compositionId,
    effectiveOutline,
    motionLocks,
    locked,
    onCommitMoveElement,
  };

  const seekTo = useCallback(
    (targetSec: number) => {
      const clamped = clampMotionTime(targetSec, safeDuration);
      try {
        playerRef.current?.seek(clamped);
      } catch {
        // Player still initializing.
      }
      onTimeChange(clamped);
    },
    [onTimeChange, safeDuration],
  );

  const pausePlayback = useCallback(() => {
    playerRef.current?.pause();
    setIsPlaying(false);
    onPlayingChange?.(false);
  }, [onPlayingChange]);

  const togglePlayPause = useCallback(() => {
    const player = playerRef.current;
    if (!player) {
      setIsPlaying((prev) => {
        const next = !prev;
        onPlayingChange?.(next);
        return next;
      });
      return;
    }
    if (player.paused) {
      player.play();
      setIsPlaying(true);
      onPlayingChange?.(true);
    } else {
      player.pause();
      setIsPlaying(false);
      onPlayingChange?.(false);
    }
  }, [onPlayingChange]);

  useEffect(() => {
    if (!stageHandleRef) return;
    stageHandleRef.current = { togglePlayPause, seekTo, pause: pausePlayback };
    return () => {
      stageHandleRef.current = null;
    };
  }, [pausePlayback, seekTo, stageHandleRef, togglePlayPause]);

  useEffect(() => {
    if (playerRef.current) {
      playerRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    const host = stageMountRef.current;
    if (!host || typeof window === 'undefined' || !runtimeUrl) return;
    let cancelled = false;

    void (async () => {
      await ensureHyperframesPlayerRegistered();
      if (cancelled || !stageMountRef.current) return;

      host.innerHTML = '';
      const player = document.createElement('hyperframes-player') as HyperframesPlayer;
      player.setAttribute('sandbox-origin', 'opaque');
      player.setAttribute('disable-click-to-play', '');
      player.setAttribute('disable-fullscreen', '');
      player.style.width = '100%';
      player.style.height = '100%';
      player.style.display = 'block';
      // CRITICAL: Never set `src` on <hyperframes-player> — SealedIframePreviewAdapter owns navigation!
      host.appendChild(player);

      const adapter = createSealedIframePreviewAdapter(player.iframeElement, {
        runtimeUrl,
        dispatch: (op: EditOp) => {
          if (op.type !== 'moveElement') return;
          const targetId = Array.isArray(op.target) ? op.target[0] : op.target;
          if (!targetId || (op.x === 0 && op.y === 0)) return;
          const cur = liveRef.current;
          const resolved = resolveStageTargetAcrossOutline({
            rawHitId: targetId,
            activeCompositionId: cur.compositionId,
            outline: cur.effectiveOutline,
            currentTimeSec: cur.currentTimeSec,
          });
          if (!resolved) {
            void cur.onCommitMoveElement(targetId, op.x, op.y);
            return;
          }
          if (
            isStageTargetLocked({
              clip: resolved.clip,
              owningCompositionId: resolved.owningCompositionId,
              owningFilePath: resolved.owningFilePath,
              outline: cur.effectiveOutline,
              locks: cur.motionLocks,
              artifactLocked: cur.locked,
            })
          ) {
            return;
          }
          void cur.onCommitMoveElement(
            resolved.clip.hfId,
            op.x,
            op.y,
            resolved.owningCompositionId,
          );
        },
      });

      player.addEventListener('timeupdate', () => {
        if (!cancelled) onTimeChange(player.currentTime);
      });
      player.addEventListener('play', () => {
        if (!cancelled) {
          setIsPlaying(true);
          onPlayingChange?.(true);
        }
      });
      const onStop = () => {
        if (!cancelled) {
          setIsPlaying(false);
          onPlayingChange?.(false);
        }
      };
      player.addEventListener('pause', onStop);
      player.addEventListener('ended', onStop);

      playerRef.current = player;
      adapterRef.current = adapter;

      if (preparedPreviewHtml) {
        const savedTime = liveRef.current.currentTimeSec;
        const settled = waitForPlayerReadyAndPainted(player);
        await adapter.load(preparedPreviewHtml).catch(() => {});
        await settled;
        if (!cancelled) {
          player.pause();
          player.seek(savedTime);
          adapter.select(liveRef.current.previewSelectId ? [liveRef.current.previewSelectId] : []);
        }
      }
    })();

    return () => {
      cancelled = true;
      adapterRef.current?.dispose();
      adapterRef.current = null;
      playerRef.current = null;
    };
  }, [runtimeUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const player = playerRef.current;
    const adapter = adapterRef.current;
    if (!player || !adapter || !preparedPreviewHtml) return;
    let cancelled = false;

    void (async () => {
      const savedTime = Number.isFinite(player.currentTime)
        ? player.currentTime
        : liveRef.current.currentTimeSec;
      const wasPlaying = !player.paused;
      const settled = waitForPlayerReadyAndPainted(player);
      await adapter.load(preparedPreviewHtml).catch(() => {});
      await settled;
      if (cancelled) return;
      player.seek(clampMotionTime(savedTime, player.duration || safeDuration));
      adapter.select(liveRef.current.previewSelectId ? [liveRef.current.previewSelectId] : []);
      if (wasPlaying) player.play();
      else player.pause();
    })();

    return () => {
      cancelled = true;
    };
  }, [preparedPreviewHtml, safeDuration]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !player.paused) return;
    if (Math.abs(player.currentTime - currentTimeSec) > 0.015) {
      try {
        player.seek(currentTimeSec);
      } catch {
        // Ignore pre-ready seek.
      }
    }
  }, [currentTimeSec]);

  useEffect(() => {
    adapterRef.current?.select(previewSelectId ? [previewSelectId] : []);
    if (mode !== 'pro' || !previewSelectId) {
      setSelectionBox(null);
      return;
    }
    let cancelled = false;
    void querySelectionBoxFromAdapter(adapterRef.current, previewSelectId, safeWidth, safeHeight)
      .then((box) => {
        if (!cancelled) setSelectionBox(box);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentTimeSec, mode, preparedPreviewHtml, previewSelectId, safeHeight, safeWidth]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        playerRef.current?.pause();
        seekTo(
          stepFrameTime(liveRef.current.currentTimeSec, e.shiftKey ? -10 : -1, fps, safeDuration),
        );
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        playerRef.current?.pause();
        seekTo(
          stepFrameTime(liveRef.current.currentTimeSec, e.shiftKey ? 10 : 1, fps, safeDuration),
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fps, safeDuration, seekTo, togglePlayPause]);

  return {
    playerRef,
    adapterRef,
    liveRef,
    isPlaying,
    selectionBox,
    seekTo,
    pausePlayback,
    togglePlayPause,
  };
}
