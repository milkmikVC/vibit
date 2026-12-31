import type {
  ArtifactMeta,
  ArtifactRef,
  MotionAnchorResolutionStatus,
  MotionClipOutline,
  MotionCompositionOutline,
  MotionEditabilityLevel,
  MotionInspectResult,
  MotionLocks,
  MotionPatchOp,
  MotionReleaseSnapshot,
  MotionRenderFormat,
  MotionRenderJob,
  MotionRenderQuality,
  MotionToolchainStatus,
  MotionVibitMeta,
  ResolvedMotionCommentAnchor,
} from '@antielement/shared';

export type MotionWorkbenchMode = 'simple' | 'pro';
export type MotionNotesFilter = 'open' | 'resolved';

export interface MotionStageHandle {
  togglePlayPause: () => void;
  seekTo: (targetSec: number) => void;
  pause: () => void;
}

export interface MotionStageSelectionBox {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface MotionBrandOutdatedDiffItem {
  artifactId?: string;
  alias?: string;
  kind?: string;
  previousRevision?: number;
  currentRevision?: number;
  summary?: string;
}

export interface MotionBrandOutdatedState {
  outdated: boolean;
  currentDigest?: string;
  snapshotDigest?: string;
  changedRefs?: MotionBrandOutdatedDiffItem[];
}

/**
 * Exact GET `/api/projects/:pid/artifacts/:aid/video-motion` payload contract
 * shared 1:1 with `worker-daemon` and `worker-plugin`.
 */
export interface MotionArtifactStateResponse {
  meta: ArtifactMeta;
  motionMeta: MotionVibitMeta;
  revision: number;
  outline: MotionCompositionOutline[];
  files: string[];
  html?: string;
  preparedPreviewHtml: string;
  brandOutdated?: boolean | MotionBrandOutdatedState;
  resolvedComments: ResolvedMotionCommentAnchor[];
  motionLocks: MotionLocks;
  activeRenderJob: MotionRenderJob | null;
  lastSucceededRender: MotionRenderJob | null;
  releases: MotionReleaseSnapshot[];
  previewToken?: string;
  previewBaseUrl?: string;
}

export interface PutMotionArtifactInput {
  title?: string;
  description?: string;
  width?: number;
  height?: number;
  fps?: number;
  aspectPreset?: string;
  files: Record<string, string>;
  refs?: ArtifactRef[];
  expectedRevision?: number;
}

export interface PatchMotionCompositionInput {
  patches: MotionPatchOp[];
  expectedRevision?: number;
  author?: 'user' | 'agent';
}

export interface MotionPatchResponse {
  revision: number;
  motionMeta?: MotionVibitMeta;
  outline?: MotionCompositionOutline[];
  preparedPreviewHtml?: string;
  resolvedComments?: ResolvedMotionCommentAnchor[];
  motionLocks?: MotionLocks;
  previewToken?: string;
  previewBaseUrl?: string;
}

export interface UploadMotionMediaStreamInput {
  file: Blob | File;
  fileName: string;
  mediaKind: 'video' | 'audio' | 'image';
  insertTrack?: boolean;
  compositionId?: string;
  expectedRevision?: number;
}

export type MotionMediaActionInput =
  | {
      action: 'import';
      sourcePath?: string;
      fileName?: string;
      contentBase64?: string;
      mediaKind?: 'video' | 'audio' | 'image';
      insertTrack?: boolean;
    }
  | {
      action: 'save_client_probe';
      assetRelPath: string;
      durationSec: number;
      width?: number;
      height?: number;
      peaks?: number[];
      insertToComposition?: boolean;
    }
  | {
      action: 'import_captions';
      format: 'srt' | 'vtt' | 'json';
      content: string;
    }
  | {
      action: 'sync_brand_assets';
      previewOnly?: boolean;
    }
  | {
      action: 'pin_release';
      jobId?: string;
      label: string;
      note?: string;
    }
  | {
      action: 'restore_release';
      releaseId: string;
    };

export interface MotionMediaActionResponse {
  ok?: boolean;
  revision?: number;
  assetRelPath?: string;
  mediaKind?: 'video' | 'audio' | 'image';
  sizeBytes?: number;
  sha256Short?: string;
  insertedHfIds?: string[];
  durationSec?: number;
  width?: number;
  height?: number;
  peaks?: number[];
  waveformRelPath?: string;
  captionCount?: number;
  previewDiff?: MotionBrandOutdatedDiffItem[] | Record<string, unknown>;
  syncedFiles?: string[];
  release?: MotionReleaseSnapshot;
  releases?: MotionReleaseSnapshot[];
}

export type MotionRenderActionInput =
  | {
      action: 'start';
      compositionId?: string;
      format: MotionRenderFormat;
      quality: MotionRenderQuality;
      fps: number;
      audioCodec?: 'aac' | 'pcm_s24le' | 'none';
      pinReleaseOnComplete?: boolean;
      releaseLabel?: string;
    }
  | {
      action: 'cancel';
      jobId: string;
    }
  | {
      action: 'list';
    }
  | {
      action: 'status';
      jobId: string;
    };

export interface MotionRenderActionResponse {
  job?: MotionRenderJob;
  jobs?: MotionRenderJob[];
  activeRenderJob?: MotionRenderJob | null;
  lastSucceededRender?: MotionRenderJob | null;
  releases?: MotionReleaseSnapshot[];
}

export type MotionTimelineLaneKind = 'scenes' | 'video' | 'overlays' | 'audio';

export interface MotionTimelineLane {
  id: string;
  kind: MotionTimelineLaneKind;
  trackIndex: number;
  locked: boolean;
  clips: MotionClipOutline[];
}

export interface MotionCaptionSegmentItem {
  id: string;
  groupId: string;
  text: string;
  startSec: number;
  endSec: number;
}

export interface MotionResolvedPinView {
  commentId: string;
  body: string;
  commentStatus: 'open' | 'resolved';
  resolutionStatus: MotionAnchorResolutionStatus;
  pinTimeSec: number;
  createdGlobalTimeSec: number;
  effectiveGlobalTimeSec: number;
  driftSec: number;
  compositionId: string;
  clipId?: string;
  hfId?: string;
  displayLabel: string;
  badgeTone: 'live' | 'warning' | 'orphan';
  xRatio?: number;
  yRatio?: number;
  authorName?: string;
  createdAt?: string;
}

export interface MotionClipEditabilityUi {
  tier: MotionEditabilityLevel;
  canDragTiming: boolean;
  requiresSplitPrompt: boolean;
  canEditText: boolean;
  isLocked: boolean;
  reason?: string;
  animationsLeftBehind: string[];
}

export interface MotionPendingSplitPrompt {
  clip: MotionClipOutline;
  nextStartSec: number;
  nextDurationSec: number;
  animationsLeftBehind: string[];
  splitPatch: MotionPatchOp;
  agentNoteDraft: string;
  anchorX: number;
  anchorY: number;
}

export interface MotionUndoEntry {
  label: string;
  forwardPatches: MotionPatchOp[];
  inversePatches: MotionPatchOp[];
}

export interface MotionUndoStackState {
  past: MotionUndoEntry[];
  future: MotionUndoEntry[];
}

export interface MotionThreeVersionRenderModel {
  workingSource: {
    revision: number;
    hasUnrenderedChanges: boolean;
  };
  activeSnapshot: {
    job: MotionRenderJob;
    canCancel: boolean;
    sourceDivergedSinceStart: boolean;
  } | null;
  lastSucceeded: {
    job: MotionRenderJob;
    isPinnedAsRelease: boolean;
    matchingRelease?: MotionReleaseSnapshot;
  } | null;
  releases: MotionReleaseSnapshot[];
}

export interface MotionAspectPresetOption {
  id: string;
  shortLabel: string;
  label: string;
  width: number;
  height: number;
}

export const MOTION_ASPECT_PRESETS: readonly MotionAspectPresetOption[] = [
  { id: '16:9', shortLabel: '16:9', label: '1920 × 1080 (16:9)', width: 1920, height: 1080 },
  { id: '9:16', shortLabel: '9:16', label: '1080 × 1920 (9:16)', width: 1080, height: 1920 },
  { id: '1:1', shortLabel: '1:1', label: '1080 × 1080 (1:1)', width: 1080, height: 1080 },
] as const;

export const MOTION_SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export const MOTION_FPS_OPTIONS = [24, 30, 60] as const;
export const MOTION_RENDER_FORMATS: readonly {
  id: MotionRenderFormat;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'mp4', label: 'MP4 · H.264', shortLabel: 'MP4 · H.264' },
  { id: 'webm-alpha', label: 'WebM · VP9 Alpha', shortLabel: 'WebM Alpha' },
  { id: 'mov-prores4444', label: 'MOV · ProRes 4444', shortLabel: 'ProRes 4444' },
  { id: 'gif', label: 'Animated GIF', shortLabel: 'GIF' },
  { id: 'png-sequence', label: 'PNG Sequence', shortLabel: 'PNG' },
] as const;
export const MOTION_RENDER_QUALITIES: readonly MotionRenderQuality[] = [
  'high',
  'standard',
  'draft',
] as const;

export const MOTION_EASE_PRESETS: readonly { id: string; label: string; cssValue: string }[] = [
  { id: 'ease-out', label: 'Ease Out · Soft Enter', cssValue: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { id: 'ease-in-out', label: 'Ease In Out · Smooth', cssValue: 'cubic-bezier(0.65, 0, 0.35, 1)' },
  { id: 'spring', label: 'Spring · Crisp Reveal', cssValue: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  { id: 'linear', label: 'Linear · Steady', cssValue: 'linear' },
] as const;

export const MOTION_FONT_FAMILIES = [
  'Inter',
  'Instrument Serif',
  'JetBrains Mono',
  'system-ui',
] as const;

export const MOTION_FONT_WEIGHTS: readonly { value: string; label: string }[] = [
  { value: '400', label: 'Regular · 400' },
  { value: '500', label: 'Medium · 500' },
  { value: '600', label: 'Semibold · 600' },
  { value: '700', label: 'Bold · 700' },
] as const;

export type { MotionInspectResult, MotionToolchainStatus };
