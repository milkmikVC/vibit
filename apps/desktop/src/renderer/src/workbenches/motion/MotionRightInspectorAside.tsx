import React from 'react';
import type { MotionClipOutline } from '@antielement/shared';
import { useI18n } from '../../i18n';
import { MotionInspectorPanel } from './MotionInspectorPanel';
import { MotionRenderPanel } from './MotionRenderPanel';
import { MotionSimpleNotesSidebar } from './MotionSimpleNotesSidebar';
import {
  resolveCompositionHtmlFromState,
  syncOutlineWithMotionLocks,
} from './motionModelHelpers';
import type { MotionResolvedPinView } from './motionTypes';
import type { useMotionWorkbenchController } from './useMotionWorkbenchController';

export interface MotionRightInspectorAsideProps {
  ctrl: ReturnType<typeof useMotionWorkbenchController>;
  artifactTitle: string;
  projectId: string;
  artifactId: string;
  openPinCount: number;
  onSeek: (targetSec: number) => void;
  onSelectPin: (pin: MotionResolvedPinView) => void;
  onAddNoteAtPlayhead: (body: string, clip?: MotionClipOutline | null) => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
  onNotify?: (message: string) => void;
}

export const MotionRightInspectorAside: React.FC<MotionRightInspectorAsideProps> = ({
  ctrl,
  artifactTitle,
  projectId,
  artifactId,
  openPinCount,
  onSeek,
  onSelectPin,
  onAddNoteAtPlayhead,
  onDeleteComment,
  onNotify,
}) => {
  const { t } = useI18n();

  return (
    <aside className="ae-layered-inspector flex w-[320px] shrink-0 flex-col overflow-hidden px-[18px] pt-[15px] pb-4">
      {ctrl.workbenchMode === 'simple' ? (
        <MotionSimpleNotesSidebar
          artifactTitle={artifactTitle}
          projectId={projectId}
          artifactId={artifactId}
          pins={ctrl.pins}
          activePinId={ctrl.activePinId}
          selectedClip={ctrl.selectedClip}
          currentTimeSec={ctrl.currentTimeSec}
          fps={ctrl.fpsVal}
          busy={ctrl.effectiveBusy}
          composerFocusTick={ctrl.composerFocusTick}
          onSelectPin={onSelectPin}
          onToggleResolve={ctrl.toggleCommentResolved}
          onDeleteComment={onDeleteComment}
          onAddNoteAtPlayhead={onAddNoteAtPlayhead}
          onNotify={onNotify}
        />
      ) : (
        <>
          <div className="mb-0.5 shrink-0 border-b border-slate-900/[0.06] pb-[13px]">
            <div
              role="tablist"
              className="grid h-[31px] w-full grid-cols-3 gap-0.5 rounded-[9px] bg-[#eceff5] p-[2.5px]"
            >
              {(['inspector', 'notes', 'render'] as const).map((tab) => {
                const active = ctrl.drawerTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={active}
                    onClick={() => ctrl.setDrawerTab(tab)}
                    className={`inline-flex h-[26px] cursor-pointer items-center justify-center gap-[5px] rounded-[7px] text-[12px] transition-all ${
                      active
                        ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.08)]'
                        : 'font-[530] text-[#687285] hover:text-[#151923]'
                    }`}
                  >
                    <span>
                      {tab === 'inspector'
                        ? t('motion.tabInspector')
                        : tab === 'notes'
                          ? t('motion.tabNotes')
                          : t('motion.tabRender')}
                    </span>
                    {tab === 'notes' && openPinCount > 0 ? (
                      <b className="inline-flex h-[15px] items-center rounded-full bg-[#e5ecfc] px-[5px] text-[10px] font-[660] text-[#2864eb] tabular-nums">
                        {openPinCount}
                      </b>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {ctrl.drawerTab === 'render' ? (
            <MotionRenderPanel
              renderModel={ctrl.renderModel}
              compositions={ctrl.compositions}
              activeCompositionId={ctrl.activeComposition?.compositionId ?? 'root'}
              width={ctrl.widthVal}
              height={ctrl.heightVal}
              defaultFps={ctrl.fpsVal}
              durationSec={ctrl.durationVal}
              inspectResult={ctrl.inspectResult}
              locked={ctrl.effectiveLocked}
              busy={ctrl.effectiveBusy}
              getPreviewAssetUrl={(rel) => ctrl.apiClient.getPreviewAssetUrl(rel)}
              onOpenToolchainDialog={() => ctrl.setToolchainDialogOpen(true)}
              onInspect={async (visualSweep) => {
                await ctrl.runGuarded(async () => {
                  ctrl.setInspectResult(
                    await ctrl.apiClient.inspectMotionArtifact({ visualSweep }),
                  );
                });
              }}
              onStartRender={async (params) => {
                await ctrl.runGuarded(async () => {
                  const res = await ctrl.apiClient.manageMotionRenders({
                    action: 'start',
                    ...params,
                  });
                  if (res.job) {
                    ctrl.setMotionState((prev) =>
                      prev ? { ...prev, activeRenderJob: res.job ?? null } : prev,
                    );
                  }
                });
              }}
              onCancelRender={async (jobId) => {
                await ctrl.runGuarded(async () => {
                  await ctrl.apiClient.manageMotionRenders({ action: 'cancel', jobId });
                  await ctrl.refreshState();
                });
              }}
              onPinRelease={async (jobId, label) => {
                await ctrl.runGuarded(async () => {
                  await ctrl.apiClient.manageMotionMedia({
                    action: 'pin_release',
                    ...(jobId ? { jobId } : {}),
                    label,
                  });
                  onNotify?.(t('motion.renderPinnedToast', { label }));
                  await ctrl.refreshState();
                });
              }}
              onRestoreRelease={async (releaseId, label) => {
                await ctrl.runGuarded(async () => {
                  await ctrl.apiClient.manageMotionMedia({
                    action: 'restore_release',
                    releaseId,
                  });
                  onNotify?.(t('motion.renderRestoredToast', { label }));
                  await ctrl.refreshState();
                });
              }}
            />
          ) : (
            <MotionInspectorPanel
              activeTab={ctrl.drawerTab}
              artifactTitle={artifactTitle}
              projectId={projectId}
              artifactId={artifactId}
              composition={ctrl.activeComposition}
              outline={ctrl.compositions}
              selectedClip={ctrl.selectedClip}
              selectedClipHtml={
                ctrl.selectedClip
                  ? resolveCompositionHtmlFromState(
                      ctrl.motionState,
                      ctrl.selectedClip.compositionId,
                      ctrl.activeComposition?.compositionId,
                    )
                  : undefined
              }
              motionLocks={ctrl.motionLocks}
              artifactLocked={ctrl.effectiveLocked}
              brandOutdated={ctrl.motionState?.brandOutdated}
              brandDiffPreview={ctrl.brandDiffPreview}
              pins={ctrl.pins}
              activePinId={ctrl.activePinId}
              currentTimeSec={ctrl.currentTimeSec}
              fps={ctrl.fpsVal}
              busy={ctrl.effectiveBusy}
              composerFocusTick={ctrl.composerFocusTick}
              onApplyPatch={ctrl.applyPatchWithHistory}
              onUpdateMotionLocks={async (nextLocks) => {
                await ctrl.runGuarded(async () => {
                  const res = await ctrl.apiClient.putMotionLocks(nextLocks);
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
              onPreviewBrandSync={async () => {
                await ctrl.runGuarded(async () => {
                  const res = await ctrl.apiClient.manageMotionMedia({
                    action: 'sync_brand_assets',
                    previewOnly: true,
                  });
                  ctrl.setBrandDiffPreview(
                    Array.isArray(res.previewDiff) ? res.previewDiff : [],
                  );
                });
              }}
              onApplyBrandSync={async () => {
                await ctrl.runGuarded(async () => {
                  await ctrl.apiClient.manageMotionMedia({
                    action: 'sync_brand_assets',
                    previewOnly: false,
                  });
                  ctrl.setBrandDiffPreview(null);
                  onNotify?.(t('motion.brandSyncedToast'));
                  await ctrl.refreshState();
                });
              }}
              onSeek={onSeek}
              onSelectPin={onSelectPin}
              onToggleResolveComment={ctrl.toggleCommentResolved}
              onAddNoteAtPlayhead={onAddNoteAtPlayhead}
              onDeleteComment={onDeleteComment}
              onNotify={onNotify}
            />
          )}
        </>
      )}
    </aside>
  );
};
