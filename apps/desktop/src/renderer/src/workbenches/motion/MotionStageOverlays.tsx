import React from 'react';
import { Icon } from '@iconify/react';
import { Button } from '../../components/ui/button';
import { FloatingDismissLayer } from '../../components/ui/floating-layer';
import { useI18n } from '../../i18n';
import { formatMotionClockFrames, formatMotionClockShort } from './motionModelHelpers';
import type {
  MotionCaptionSegmentItem,
  MotionResolvedPinView,
  MotionStageSelectionBox,
  MotionWorkbenchMode,
} from './motionTypes';

export interface InlineStageEditorState {
  hfId: string;
  compositionId?: string;
  text: string;
  clientX: number;
  clientY: number;
}

export interface StageNoteComposerState {
  xRatio: number;
  yRatio: number;
  hfId?: string;
  compositionId?: string;
  timeSec: number;
  body: string;
  clientX: number;
  clientY: number;
}

export interface MotionStageViewportOverlaysProps {
  mode: MotionWorkbenchMode;
  showSafeArea: boolean;
  showCaptions: boolean;
  currentTimeSec: number;
  selectionBox: MotionStageSelectionBox | null;
  pins: readonly MotionResolvedPinView[];
  activePinId: string | null;
  captionSegments: readonly MotionCaptionSegmentItem[];
  hasMountedCaptionsComp: boolean;
  onSelectPin?: (pin: MotionResolvedPinView) => void;
}

export const MotionStageViewportOverlays: React.FC<MotionStageViewportOverlaysProps> = ({
  mode,
  showSafeArea,
  showCaptions,
  currentTimeSec,
  selectionBox,
  pins,
  activePinId,
  captionSegments,
  hasMountedCaptionsComp,
  onSelectPin,
}) => {
  const { t } = useI18n();

  const spatialPins = pins.filter(
    (p) =>
      p.commentStatus === 'open' &&
      typeof p.xRatio === 'number' &&
      typeof p.yRatio === 'number',
  );

  const activeCaption =
    showCaptions && !hasMountedCaptionsComp
      ? captionSegments.find(
          (seg) => currentTimeSec >= seg.startSec && currentTimeSec <= seg.endSec,
        )
      : undefined;

  return (
    <>
      {/* 9:16 Safe Area Vertical Guide (Pro Mode) */}
      {mode === 'pro' && showSafeArea ? (
        <div
          aria-hidden="true"
          style={{ aspectRatio: '9 / 16' }}
          className="pointer-events-none absolute inset-y-0 left-1/2 z-20 flex h-full max-w-full -translate-x-1/2 items-start justify-center border-x-[1.5px] border-dashed border-white/32 pt-2.5"
        >
          <span className="rounded-full bg-slate-900/68 px-2 py-0.5 text-[10px] text-white/86">
            {t('motion.stageSafeArea')}
          </span>
        </div>
      ) : null}

      {/* Pro Mode Hairline `#3b78ff` Selection Outline + 4 White/Blue Corner Handles (Zero `#id` Sticker) */}
      {mode === 'pro' && selectionBox ? (
        <div
          data-motion-selection-box="1"
          style={{
            left: `${selectionBox.leftPct}%`,
            top: `${selectionBox.topPct}%`,
            width: `${selectionBox.widthPct}%`,
            height: `${selectionBox.heightPct}%`,
          }}
          className="pointer-events-none absolute z-20 rounded-[5px] shadow-[0_0_0_1.5px_#3b78ff]"
        >
          <i className="absolute -top-1 -left-1 block h-2 w-2 rounded-full border-[1.5px] border-[#2864eb] bg-white shadow-[0_1px_3px_rgba(8,14,32,0.35)]" />
          <i className="absolute -top-1 -right-1 block h-2 w-2 rounded-full border-[1.5px] border-[#2864eb] bg-white shadow-[0_1px_3px_rgba(8,14,32,0.35)]" />
          <i className="absolute -bottom-1 -left-1 block h-2 w-2 rounded-full border-[1.5px] border-[#2864eb] bg-white shadow-[0_1px_3px_rgba(8,14,32,0.35)]" />
          <i className="absolute -right-1 -bottom-1 block h-2 w-2 rounded-full border-[1.5px] border-[#2864eb] bg-white shadow-[0_1px_3px_rgba(8,14,32,0.35)]" />
        </div>
      ) : null}

      {/* `#2864eb` Numbered Teardrop Comment Pins on Stage */}
      {spatialPins.map((pin, idx) => {
        const leftPct = Math.max(4, Math.min(96, (pin.xRatio ?? 0.5) * 100));
        const topPct = Math.max(6, Math.min(94, (pin.yRatio ?? 0.5) * 100));
        const isActive = activePinId === pin.commentId;
        return (
          <button
            key={pin.commentId}
            type="button"
            data-motion-stage-pin={idx + 1}
            style={{ left: `${leftPct}%`, top: `${topPct}%` }}
            title={`#${idx + 1} · ${formatMotionClockShort(pin.pinTimeSec)} — ${pin.body}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPin?.(pin);
            }}
            className={`absolute z-30 inline-flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[99px_99px_99px_3px] bg-[#2864eb] text-[11.5px] font-[660] text-white shadow-[0_0_0_2.5px_#fff,0_6px_16px_rgba(15,32,82,0.42)] transition-transform hover:scale-[1.07] ${
              isActive ? 'scale-[1.08]' : ''
            }`}
          >
            {idx + 1}
          </button>
        );
      })}

      {/* Live Burn-in Caption Preview */}
      {activeCaption ? (
        <div className="pointer-events-none absolute bottom-[15px] left-1/2 z-20 max-w-[88%] -translate-x-1/2 truncate rounded-[8px] bg-[#0a0d1a]/68 px-[13px] py-1 text-[11.5px] text-[#f8faff]/94 backdrop-blur-md">
          {activeCaption.text}
        </div>
      ) : null}
    </>
  );
};

export interface MotionStageFloatingPopoversProps {
  currentTimeSec: number;
  fps: number;
  inlineEditor: InlineStageEditorState | null;
  noteComposer: StageNoteComposerState | null;
  onChangeInlineEditor: (next: InlineStageEditorState | null) => void;
  onCommitInlineText: (hfId: string, text: string, compositionId?: string) => Promise<void>;
  onChangeNoteComposer: (next: StageNoteComposerState | null) => void;
  onSubmitStageNote: (draft: StageNoteComposerState) => void;
}

export const MotionStageFloatingPopovers: React.FC<MotionStageFloatingPopoversProps> = ({
  currentTimeSec,
  fps,
  inlineEditor,
  noteComposer,
  onChangeInlineEditor,
  onCommitInlineText,
  onChangeNoteComposer,
  onSubmitStageNote,
}) => {
  const { t } = useI18n();

  return (
    <>
      {inlineEditor ? (
        <FloatingDismissLayer
          onDismiss={() => onChangeInlineEditor(null)}
          style={{
            left: Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 320 : 400,
              Math.max(16, inlineEditor.clientX - 140),
            ),
            top: Math.max(56, inlineEditor.clientY - 40),
          }}
          className="fixed w-72 rounded-[14px] border border-slate-900/[0.09] bg-white p-3 text-[#151923] shadow-[0_18px_40px_-12px_rgba(15,26,48,0.2),0_2px_6px_rgba(15,23,42,0.05)]"
        >
          <div className="mb-2 text-[12px] font-[620] text-[#151923]">
            {t('motion.stageInlineEditTitle', {
              time: formatMotionClockFrames(currentTimeSec, fps),
            })}
          </div>
          <textarea
            rows={2}
            value={inlineEditor.text}
            onChange={(e) => onChangeInlineEditor({ ...inlineEditor, text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const target = inlineEditor;
                onChangeInlineEditor(null);
                void onCommitInlineText(target.hfId, target.text, target.compositionId);
              }
            }}
            className="w-full rounded-[8.5px] bg-[#f3f5f9] px-2.5 py-1.5 text-[12.5px] text-[#151923] outline-none focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb]"
          />
          <div className="mt-2.5 flex items-center justify-end gap-1.5">
            <Button variant="ghost" size="xs" onClick={() => onChangeInlineEditor(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="xs"
              onClick={() => {
                const target = inlineEditor;
                onChangeInlineEditor(null);
                void onCommitInlineText(target.hfId, target.text, target.compositionId);
              }}
            >
              {t('motion.stageSaveText')}
            </Button>
          </div>
        </FloatingDismissLayer>
      ) : null}

      {noteComposer ? (
        <FloatingDismissLayer
          onDismiss={() => onChangeNoteComposer(null)}
          style={{
            left: Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 336 : 400,
              Math.max(16, noteComposer.clientX - 150),
            ),
            top: Math.max(56, noteComposer.clientY - 24),
          }}
          className="fixed w-80 rounded-[14px] border border-slate-900/[0.09] bg-white p-3 text-[#151923] shadow-[0_18px_40px_-12px_rgba(15,26,48,0.2),0_2px_6px_rgba(15,23,42,0.05)]"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3ff] px-2 py-0.5 text-[11px] font-[580] text-[#2864eb] tabular-nums">
              <Icon icon="vibit-solid:pin" className="h-3 w-3" />
              <span>{formatMotionClockFrames(noteComposer.timeSec, fps)}</span>
            </span>
            {noteComposer.hfId ? (
              <span className="truncate font-mono text-[10.5px] text-[#858ea0]">
                #{noteComposer.hfId}
              </span>
            ) : null}
          </div>
          <textarea
            rows={3}
            placeholder={t('motion.stageNotePlaceholder')}
            value={noteComposer.body}
            onChange={(e) => onChangeNoteComposer({ ...noteComposer, body: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && noteComposer.body.trim()) {
                e.preventDefault();
                onSubmitStageNote(noteComposer);
              }
            }}
            className="w-full rounded-[8.5px] bg-[#f3f5f9] px-2.5 py-1.5 text-[12px] text-[#151923] outline-none focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb]"
          />
          <div className="mt-2.5 flex items-center justify-end gap-1.5">
            <Button variant="ghost" size="xs" onClick={() => onChangeNoteComposer(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="xs"
              disabled={!noteComposer.body.trim()}
              onClick={() => onSubmitStageNote(noteComposer)}
            >
              {t('motion.stagePinNote')}
            </Button>
          </div>
        </FloatingDismissLayer>
      ) : null}
    </>
  );
};
