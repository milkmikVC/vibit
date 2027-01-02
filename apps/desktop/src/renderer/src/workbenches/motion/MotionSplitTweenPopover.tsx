import React from 'react';
import { Icon } from '@iconify/react';
import type { MotionClipOutline, MotionPatchOp } from '@antielement/shared';
import { FloatingDismissLayer } from '../../components/ui/floating-layer';
import { useI18n } from '../../i18n';
import type { MotionPendingSplitPrompt } from './motionTypes';

export interface MotionSplitTweenPopoverProps {
  splitPrompt: MotionPendingSplitPrompt;
  busy: boolean;
  onClose: () => void;
  onApplyTimingPatch: (
    patch: MotionPatchOp,
    inversePatch?: MotionPatchOp,
    label?: string,
  ) => Promise<void>;
  onSendTimingNoteToAgent: (clip: MotionClipOutline, noteBody: string) => Promise<void>;
}

export const MotionSplitTweenPopover: React.FC<MotionSplitTweenPopoverProps> = ({
  splitPrompt,
  busy,
  onClose,
  onApplyTimingPatch,
  onSendTimingNoteToAgent,
}) => {
  const { t } = useI18n();

  return (
    <FloatingDismissLayer
      onDismiss={onClose}
      style={{
        left: Math.min(
          typeof window !== 'undefined' ? window.innerWidth - 320 : 320,
          Math.max(16, splitPrompt.anchorX - 148),
        ),
        top: Math.max(64, splitPrompt.anchorY - 150),
      }}
      className="fixed w-[296px] rounded-[14px] border border-slate-900/[0.09] bg-white/98 p-3.5 text-[#151923] shadow-[0_18px_40px_-12px_rgba(15,26,48,0.2),0_2px_6px_rgba(15,23,42,0.05)] backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <b className="block text-[12.5px] font-[630] text-[#151923]">
            {t('motion.splitPopoverTitle')}
          </b>
          <p className="mt-1 text-[11.4px] leading-[1.5] text-[#687285]">
            {t('motion.splitPromptDesc', {
              label: splitPrompt.clip.label,
              tweens: splitPrompt.animationsLeftBehind.join(', '),
            })}
          </p>
        </div>
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={onClose}
          className="inline-flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#788192] hover:bg-[#f2f4f8] hover:text-[#151821]"
        >
          <Icon icon="vibit-solid:close" className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-[11px] grid grid-cols-2 gap-[7px]">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            onClose();
            void onApplyTimingPatch(
              splitPrompt.splitPatch,
              undefined,
              `Split & retime ${splitPrompt.clip.label}`,
            );
          }}
          className="inline-flex h-[29px] cursor-pointer items-center justify-center rounded-[8px] bg-[#2864eb] px-2.5 text-[11.5px] font-[570] text-white transition-colors hover:bg-[#2257cf] disabled:opacity-45"
        >
          {t('motion.splitPopoverAction')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            onClose();
            void onSendTimingNoteToAgent(splitPrompt.clip, splitPrompt.agentNoteDraft);
          }}
          className="inline-flex h-[29px] cursor-pointer items-center justify-center rounded-[8px] bg-[#eef1f7] px-2.5 text-[11.5px] font-[570] text-[#2c3547] transition-colors hover:bg-[#e4e9f2] disabled:opacity-45"
        >
          {t('motion.splitPopoverAiAction')}
        </button>
      </div>
    </FloatingDismissLayer>
  );
};
