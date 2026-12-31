import React from 'react';
import type {
  ExportFormat,
  ExportProgressEvent,
  ProjectManifest,
} from '@antielement/shared';
import type {
  CanvasFrameInfo,
  CanvasToolMode,
  CanvasViewMode,
  SingleFitMode,
} from '../components/ArtifactViewport';
import {
  isHtmlCanvasKind,
  normalizeArtifactKind,
  type ArtifactRef,
  type OutdatedArtifactRef,
  type PolymorphicArtifactDetail,
  type PolymorphicArtifactMeta,
} from '../workbenches/types';
import { CanvasCapsuleToolbar } from './CanvasCapsuleToolbar';

export interface WorkbenchHeaderProps {
  projects: ProjectManifest[];
  currentProject: ProjectManifest | null;
  currentArtifactMeta: PolymorphicArtifactMeta | null;
  artifactDetail: PolymorphicArtifactDetail | null;
  outdatedRefs?: OutdatedArtifactRef[];
  syncingRefs?: boolean;
  busyAction: boolean;
  isArtifactLocked: boolean;
  dsSidebarOpen: boolean;
  onToggleDsSidebar: () => void;
  onOpenArtifactTab: (projectId: string, artifactId: string) => void;
  onCreateProject: (name: string) => Promise<void>;
  onUpdateArtifactRefs: (nextRefs: ArtifactRef[]) => Promise<void>;
  onSyncOutdatedRef: (outdated: OutdatedArtifactRef) => Promise<void>;
  onSyncAllOutdatedRefs: (outdatedList: OutdatedArtifactRef[]) => Promise<void>;
  onToggleArtifactLock: () => void;
  frames: CanvasFrameInfo[];
  focusedFrameId: string | null;
  activeFrameLabel: string;
  canvasViewMode: CanvasViewMode;
  singleFitMode: SingleFitMode;
  playingFrameId: string | null;
  toolMode: CanvasToolMode;
  onSelectToolMode: (mode: CanvasToolMode) => void;
  zoom: number;
  historyCounts: { undo: number; redo: number };
  onHistoryAction: (action: 'undo' | 'redo') => void;
  onSendCanvasCommand: (cmd: Record<string, unknown>) => void;
  exporting: boolean;
  exportProgress: ExportProgressEvent | null;
  onExportCanvas: (format: ExportFormat) => Promise<void>;
  onExportCustomWorkbench?: () => Promise<void>;
  propertiesOpen?: boolean;
  hasTweaks?: boolean;
  overriddenTweaksCount?: number;
  hasTweakConflicts?: boolean;
  onToggleTweaks?: () => void;
  notesOpen: boolean;
  openCommentsCount: number;
  showOpenComments: boolean;
  onToggleNotes: () => void;
}

/**
 * Lightweight contextual helper preserving WorkbenchHeaderProps compatibility.
 * Global topbar actions now live inside the unified 50px StudioTabBar + StudioTopbarActions,
 * while HTML canvases render CanvasCapsuleToolbar floating centered over .ae-layered-board.
 */
export const WorkbenchHeader: React.FC<WorkbenchHeaderProps> = ({
  currentArtifactMeta,
  artifactDetail,
  isArtifactLocked,
  frames,
  focusedFrameId,
  activeFrameLabel,
  canvasViewMode,
  singleFitMode,
  playingFrameId,
  toolMode,
  onSelectToolMode,
  zoom,
  historyCounts,
  onHistoryAction,
  onSendCanvasCommand,
}) => {
  const effectiveMeta = artifactDetail?.meta ?? currentArtifactMeta;
  const activeKind = normalizeArtifactKind(effectiveMeta?.kind);
  if (!isHtmlCanvasKind(activeKind) || !artifactDetail) {
    return null;
  }

  return (
    <CanvasCapsuleToolbar
      artifactDetail={artifactDetail}
      isDesignSystem={activeKind === 'design-system'}
      isArtifactLocked={isArtifactLocked}
      frames={frames}
      focusedFrameId={focusedFrameId}
      activeFrameLabel={activeFrameLabel}
      canvasViewMode={canvasViewMode}
      singleFitMode={singleFitMode}
      playingFrameId={playingFrameId}
      toolMode={toolMode}
      onSelectToolMode={onSelectToolMode}
      zoom={zoom}
      historyCounts={historyCounts}
      onHistoryAction={onHistoryAction}
      onSendCanvasCommand={onSendCanvasCommand}
    />
  );
};
