import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  MotionClipOutline,
  MotionCompositionOutline,
  MotionLocks,
  MotionPatchOp,
} from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Switch } from '../../components/ui/switch';
import { useI18n } from '../../i18n';
import {
  INSPECTOR_PICK_CLS,
  INSPECTOR_WELL_CLS,
  MotionInspectorAppearanceSections,
} from './MotionInspectorAppearanceSections';
import { MotionNotesPanel } from './MotionNotesPanel';
import {
  classifyClipEditabilityUi,
  resolveTimingEditIntent,
} from './motionModelHelpers';
import {
  MOTION_EASE_PRESETS,
  type MotionBrandOutdatedDiffItem,
  type MotionBrandOutdatedState,
  type MotionResolvedPinView,
} from './motionTypes';
import { useMotionInspectorDrafts } from './useMotionInspectorDrafts';

export interface MotionInspectorPanelProps {
  activeTab: 'inspector' | 'notes';
  artifactTitle?: string;
  projectId?: string;
  artifactId?: string;
  composition: MotionCompositionOutline | null;
  outline?: readonly MotionCompositionOutline[];
  selectedClip: MotionClipOutline | null;
  selectedClipHtml?: string;
  motionLocks: MotionLocks;
  artifactLocked: boolean;
  brandOutdated?: boolean | MotionBrandOutdatedState;
  brandDiffPreview: readonly MotionBrandOutdatedDiffItem[] | null;
  pins: readonly MotionResolvedPinView[];
  activePinId?: string | null;
  currentTimeSec: number;
  fps: number;
  busy: boolean;
  composerFocusTick?: number;
  onApplyPatch: (
    patch: MotionPatchOp,
    inversePatch?: MotionPatchOp,
    label?: string,
  ) => Promise<void>;
  onUpdateMotionLocks: (nextLocks: MotionLocks) => Promise<void>;
  onPreviewBrandSync: () => Promise<void>;
  onApplyBrandSync: () => Promise<void>;
  onSeek: (timeSec: number) => void;
  onSelectPin?: (pin: MotionResolvedPinView) => void;
  onToggleResolveComment?: (
    commentId: string,
    currentStatus: 'open' | 'resolved',
  ) => Promise<void>;
  onAddNoteAtPlayhead: (body: string, clip?: MotionClipOutline | null) => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
  onNotify?: (message: string) => void;
}

export const MotionInspectorPanel: React.FC<MotionInspectorPanelProps> = ({
  activeTab,
  artifactTitle,
  projectId,
  artifactId,
  composition,
  outline,
  selectedClip,
  selectedClipHtml,
  motionLocks,
  artifactLocked,
  brandOutdated,
  brandDiffPreview,
  pins,
  activePinId,
  currentTimeSec,
  fps,
  busy,
  composerFocusTick,
  onApplyPatch,
  onUpdateMotionLocks,
  onApplyBrandSync,
  onSeek,
  onSelectPin,
  onToggleResolveComment,
  onAddNoteAtPlayhead,
  onDeleteComment,
  onNotify,
}) => {
  const { t } = useI18n();
  const drafts = useMotionInspectorDrafts(selectedClip, selectedClipHtml);
  const [easeOpen, setEaseOpen] = useState(false);

  if (activeTab === 'notes') {
    return (
      <MotionNotesPanel
        artifactTitle={artifactTitle}
        projectId={projectId}
        artifactId={artifactId}
        selectedClip={selectedClip}
        pins={pins}
        activePinId={activePinId}
        currentTimeSec={currentTimeSec}
        fps={fps}
        busy={busy}
        composerFocusTick={composerFocusTick}
        onSeek={onSeek}
        onSelectPin={onSelectPin}
        onToggleResolve={onToggleResolveComment}
        onAddNoteAtPlayhead={onAddNoteAtPlayhead}
        onDeleteComment={onDeleteComment}
        onNotify={onNotify}
      />
    );
  }

  const isBrandOutdated =
    typeof brandOutdated === 'boolean'
      ? brandOutdated
      : Boolean(brandOutdated?.outdated || (brandDiffPreview && brandDiffPreview.length > 0));
  const changedBrandName =
    (typeof brandOutdated === 'object' && brandOutdated?.changedRefs?.[0]?.alias) ||
    brandDiffPreview?.[0]?.alias ||
    t('motion.brandFooterDefaultName');

  const compId = composition?.compositionId ?? 'root';
  const compLocked =
    motionLocks.compositions.includes(compId) ||
    Boolean(composition?.filePath && motionLocks.compositions.includes(composition.filePath));
  const owningComposition = selectedClip
    ? outline?.find((c) => c.compositionId === selectedClip.compositionId)
    : undefined;
  const elementLockKey = selectedClip ? `${selectedClip.compositionId}:${selectedClip.hfId}` : '';
  const clipDirectlyLocked = selectedClip
    ? motionLocks.elements.includes(elementLockKey) ||
      motionLocks.elements.includes(selectedClip.hfId)
    : false;
  const trackLocked = selectedClip ? motionLocks.tracks.includes(selectedClip.trackIndex) : false;

  const clipUi = selectedClip
    ? classifyClipEditabilityUi(
        owningComposition?.locked ? { ...selectedClip, locked: true } : selectedClip,
        motionLocks,
        artifactLocked,
        owningComposition?.filePath,
      )
    : null;

  const toggleArrayItem = <T,>(arr: readonly T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const toggleElementLock = (): string[] => {
    if (!selectedClip) return [...motionLocks.elements];
    if (clipDirectlyLocked) {
      return motionLocks.elements.filter(
        (key) => key !== elementLockKey && key !== selectedClip.hfId,
      );
    }
    return [...motionLocks.elements, elementLockKey];
  };

  const commitStyle = (propKey: string, nextValue: string | null) => {
    if (!selectedClip || !clipUi || clipUi.isLocked || busy) return;
    void onApplyPatch(
      {
        op: 'set-style',
        compositionId: selectedClip.compositionId,
        hfId: selectedClip.hfId,
        styles: { [propKey]: nextValue },
      },
      undefined,
      `Style ${propKey} ${selectedClip.hfId}`,
    );
  };

  const commitTiming = () => {
    if (!selectedClip || !clipUi || !clipUi.canDragTiming || busy) return;
    const nextStart = Number(drafts.startDraft);
    const nextDur = Number(drafts.durationDraft);
    if (!Number.isFinite(nextStart) || !Number.isFinite(nextDur)) return;
    if (
      Math.abs(nextStart - selectedClip.startSec) < 0.005 &&
      Math.abs(nextDur - selectedClip.durationSec) < 0.005
    ) {
      return;
    }
    const intent = resolveTimingEditIntent({
      clip: selectedClip,
      nextStartSec: nextStart,
      nextDurationSec: nextDur,
      locks: motionLocks,
      artifactLocked,
    });
    if (intent.kind === 'apply-direct') {
      void onApplyPatch(intent.patch, intent.inversePatch, 'Update timing');
    } else if (intent.kind === 'prompt-split') {
      void onApplyPatch(intent.prompt.splitPatch, undefined, 'Split & update timing');
    }
  };

  const commitText = () => {
    if (!selectedClip || !clipUi || clipUi.isLocked || busy) return;
    const prev = selectedClip.textContent ?? selectedClip.label ?? '';
    if (drafts.textDraft === prev) return;
    void onApplyPatch(
      {
        op: 'set-text',
        compositionId: selectedClip.compositionId,
        hfId: selectedClip.hfId,
        text: drafts.textDraft,
      },
      {
        op: 'set-text',
        compositionId: selectedClip.compositionId,
        hfId: selectedClip.hfId,
        text: prev,
      },
      `Edit text ${selectedClip.hfId}`,
    );
  };

  const commitTranslate = () => {
    const x = Math.round(Number(drafts.offsetXDraft) || 0);
    const y = Math.round(Number(drafts.offsetYDraft) || 0);
    commitStyle('translate', x === 0 && y === 0 ? null : `${x}px ${y}px`);
  };

  const activeEase =
    MOTION_EASE_PRESETS.find((e) => e.id === drafts.easeId) ?? MOTION_EASE_PRESETS[0]!;

  return (
    <div className="ae-scroll-y flex min-h-0 flex-1 flex-col overflow-y-auto pt-3 text-[12px]">
      {!selectedClip || !clipUi ? (
        <div className="py-6 text-center text-[12px] leading-relaxed text-[#858ea0]">
          {t('motion.inspectorNoSelection')}
        </div>
      ) : (
        <>
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-slate-900/[0.06] pb-3.5">
            <div className="min-w-0">
              <b className="block truncate text-[14.5px] font-[650] tracking-[-0.01em] text-[#151923]">
                {selectedClip.label}
              </b>
              <small className="mt-0.5 block truncate font-mono text-[11.5px] text-[#858ea0]">
                {selectedClip.compositionId} · #{selectedClip.hfId}
              </small>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                disabled={clipUi.isLocked || busy}
                title={t('motion.inspectorResetClip')}
                onClick={() =>
                  void onApplyPatch(
                    {
                      op: 'set-style',
                      compositionId: selectedClip.compositionId,
                      hfId: selectedClip.hfId,
                      styles: {
                        color: null,
                        fontSize: null,
                        fontFamily: null,
                        fontWeight: null,
                        opacity: null,
                        translate: null,
                        transitionTimingFunction: null,
                      },
                    },
                    undefined,
                    `Reset styles ${selectedClip.hfId}`,
                  )
                }
                className="inline-flex h-[27px] w-[27px] cursor-pointer items-center justify-center rounded-[7px] text-[#6c7587] transition-colors hover:bg-[#eceff6] hover:text-[#151923] disabled:pointer-events-none disabled:opacity-45"
              >
                <Icon icon="vibit-solid:undo" className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                disabled={artifactLocked || busy}
                aria-pressed={clipDirectlyLocked}
                title={t('motion.inspectorLockClipBtn')}
                onClick={() =>
                  void onUpdateMotionLocks({ ...motionLocks, elements: toggleElementLock() })
                }
                className={`inline-flex h-[27px] w-[27px] cursor-pointer items-center justify-center rounded-[7px] transition-colors disabled:pointer-events-none disabled:opacity-45 ${
                  clipDirectlyLocked
                    ? 'bg-[#e8f0ff] text-[#2864eb]'
                    : 'text-[#6c7587] hover:bg-[#eceff6] hover:text-[#151923]'
                }`}
              >
                <Icon
                  icon={clipDirectlyLocked ? 'vibit-solid:lock' : 'vibit-solid:unlock'}
                  className="h-3.5 w-3.5"
                />
              </button>
            </div>
          </div>

          <section className="shrink-0 border-b border-slate-900/[0.06] py-[15px]">
            <div className="mb-[11px] text-[13px] font-[620] tracking-[-0.005em] text-[#151923]">
              {t('motion.inspectorSecTiming')}
            </div>
            <div className="flex flex-col gap-2 pl-2.5">
              <div className="grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                <span className="text-[12px] font-[450] text-[#7c8494]">
                  {t('motion.inspectorRowRange')}
                </span>
                <label className={INSPECTOR_WELL_CLS}>
                  <span className="text-[11.5px] font-[480] text-[#939bab] select-none">
                    {t('motion.inspectorTagIn')}
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={drafts.startDraft}
                    disabled={!clipUi.canDragTiming || busy}
                    onChange={(e) => drafts.setStartDraft(e.target.value)}
                    onBlur={commitTiming}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitTiming();
                    }}
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] font-[480] text-[#181e29] tabular-nums outline-none disabled:opacity-50"
                  />
                  <span className="text-[11.5px] font-[480] text-[#939bab] select-none">s</span>
                </label>
                <label className={INSPECTOR_WELL_CLS}>
                  <span className="text-[11.5px] font-[480] text-[#939bab] select-none">
                    {t('motion.inspectorTagDur')}
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    value={drafts.durationDraft}
                    disabled={!clipUi.canDragTiming || busy}
                    onChange={(e) => drafts.setDurationDraft(e.target.value)}
                    onBlur={commitTiming}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitTiming();
                    }}
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] font-[480] text-[#181e29] tabular-nums outline-none disabled:opacity-50"
                  />
                  <span className="text-[11.5px] font-[480] text-[#939bab] select-none">s</span>
                </label>
              </div>

              {clipUi.tier === 'script-bound' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void onAddNoteAtPlayhead(
                      `Please adjust the script-bound timing of "${selectedClip.label}" (${selectedClip.hfId}).`,
                      selectedClip,
                    )
                  }
                  className="inline-flex h-[30px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#e9f0ff] px-2.5 text-[11.8px] font-[580] text-[#2864eb] hover:bg-[#dce7ff]"
                >
                  <Icon icon="vibit-solid:spark" className="h-3.5 w-3.5" />
                  <span>{t('motion.askAgentTiming')}</span>
                </button>
              ) : (
                <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
                  <span className="text-[12px] font-[450] text-[#7c8494]">
                    {t('motion.inspectorRowEase')}
                  </span>
                  <Popover open={easeOpen} onOpenChange={setEaseOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        disabled={clipUi.isLocked || busy}
                        className={INSPECTOR_PICK_CLS}
                      >
                        <span className="truncate">{activeEase.label}</span>
                        <Icon
                          icon="vibit-solid:chevron-down"
                          className="h-3.5 w-3.5 shrink-0 text-[#858e9e]"
                        />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-56 rounded-[11px] p-1.5">
                      {MOTION_EASE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            drafts.setEaseId(preset.id);
                            setEaseOpen(false);
                            commitStyle('transitionTimingFunction', preset.cssValue);
                          }}
                          className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] ${
                            preset.id === drafts.easeId
                              ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                              : 'text-[#222937] hover:bg-[#f3f5f9]'
                          }`}
                        >
                          <span className="truncate">{preset.label}</span>
                          {preset.id === drafts.easeId ? (
                            <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                          ) : null}
                        </button>
                      ))}
                    </PopoverContent>
                  </Popover>
                </div>
              )}
            </div>
          </section>

          <MotionInspectorAppearanceSections
            selectedClip={selectedClip}
            clipUi={clipUi}
            busy={busy}
            textDraft={drafts.textDraft}
            fontFamilyDraft={drafts.fontFamilyDraft}
            fontWeightDraft={drafts.fontWeightDraft}
            fontSizeDraft={drafts.fontSizeDraft}
            colorDraft={drafts.colorDraft}
            opacityPctDraft={drafts.opacityPctDraft}
            offsetXDraft={drafts.offsetXDraft}
            offsetYDraft={drafts.offsetYDraft}
            volumeDraft={drafts.volumeDraft}
            audioMuted={drafts.audioMuted}
            onChangeTextDraft={drafts.setTextDraft}
            onCommitText={commitText}
            onChangeFontFamily={drafts.setFontFamilyDraft}
            onChangeFontWeight={drafts.setFontWeightDraft}
            onChangeFontSizeDraft={drafts.setFontSizeDraft}
            onChangeColorDraft={drafts.setColorDraft}
            onChangeOpacityPctDraft={drafts.setOpacityPctDraft}
            onChangeOffsetXDraft={drafts.setOffsetXDraft}
            onChangeOffsetYDraft={drafts.setOffsetYDraft}
            onCommitTranslate={commitTranslate}
            onCommitStyle={commitStyle}
            onChangeVolumeDraft={drafts.setVolumeDraft}
            onChangeAudioMuted={drafts.setAudioMuted}
            onApplyPatch={onApplyPatch}
          />
        </>
      )}

      <section className="shrink-0 py-[15px]">
        <div className="mb-[11px] text-[13px] font-[620] tracking-[-0.005em] text-[#151923]">
          {t('motion.inspectorSecLocks')}
        </div>
        <div className="flex flex-col gap-1.5 pl-2.5">
          <label className="flex min-h-[28px] items-center justify-between gap-2 text-[12px] text-[#384152]">
            <span className="truncate">{t('motion.lockComposition')}</span>
            <Switch
              checked={compLocked}
              disabled={artifactLocked || busy}
              onCheckedChange={() =>
                void onUpdateMotionLocks({
                  ...motionLocks,
                  compositions: toggleArrayItem(motionLocks.compositions, compId),
                })
              }
            />
          </label>
          {selectedClip ? (
            <>
              <label className="flex min-h-[28px] items-center justify-between gap-2 text-[12px] text-[#384152]">
                <span className="truncate">
                  {t('motion.lockTrack', { track: selectedClip.trackIndex })}
                </span>
                <Switch
                  checked={trackLocked}
                  disabled={artifactLocked || busy}
                  onCheckedChange={() =>
                    void onUpdateMotionLocks({
                      ...motionLocks,
                      tracks: toggleArrayItem(motionLocks.tracks, selectedClip.trackIndex),
                    })
                  }
                />
              </label>
              <label className="flex min-h-[28px] items-center justify-between gap-2 text-[12px] text-[#384152]">
                <span className="truncate">
                  {t('motion.lockElement', { hfId: selectedClip.hfId })}
                </span>
                <Switch
                  checked={clipDirectlyLocked}
                  disabled={artifactLocked || busy}
                  onCheckedChange={() =>
                    void onUpdateMotionLocks({ ...motionLocks, elements: toggleElementLock() })
                  }
                />
              </label>
            </>
          ) : null}
        </div>
      </section>

      {isBrandOutdated ? (
        <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-slate-900/[0.06] pt-3 text-[11.5px]">
          <span className="inline-flex min-w-0 items-center gap-[7px] text-[#646e82]">
            <i className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2864eb]" />
            <span className="truncate">
              {t('motion.brandFooterMsg', { name: changedBrandName })}
            </span>
          </span>
          <button
            type="button"
            disabled={busy || artifactLocked}
            onClick={() => void onApplyBrandSync()}
            className="shrink-0 cursor-pointer text-[11.5px] font-semibold text-[#2864eb] hover:underline disabled:opacity-45"
          >
            {t('motion.brandFooterAction')}
          </button>
        </div>
      ) : null}
    </div>
  );
};
