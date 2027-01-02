import React from 'react';
import { Icon } from '@iconify/react';
import { useI18n } from '../../i18n';
import type { MotionResolvedPinView } from './motionTypes';

interface MotionNoteActionsProps {
  pin: MotionResolvedPinView;
  busy: boolean;
  onToggleResolve?: (commentId: string, currentStatus: 'open' | 'resolved') => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
}

export const MotionNoteActions: React.FC<MotionNoteActionsProps> = ({
  pin, busy, onToggleResolve, onDeleteComment,
}) => {
  const { t } = useI18n();
  const resolved = pin.commentStatus === 'resolved';
  const toggleLabel = resolved ? t('motion.notesReopen') : t('motion.notesMarkResolved');
  const buttonClass = 'inline-flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-[6.5px] transition-colors disabled:opacity-50';
  return (
    <div className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      {onToggleResolve && (
        <button
          type="button"
          title={toggleLabel}
          aria-label={toggleLabel}
          disabled={busy}
          onClick={() => void onToggleResolve(pin.commentId, pin.commentStatus)}
          className={buttonClass + (resolved
            ? ' bg-[#ecfdf5] text-[#059669]'
            : ' text-[#8a93a5] hover:bg-[#eef3ff] hover:text-[#2864eb]')}
        >
          <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
        </button>
      )}
      {onDeleteComment && (
        <button
          type="button"
          title={t('notes.deleteCommentAria')}
          aria-label={t('notes.deleteCommentAria')}
          disabled={busy}
          onClick={() => void onDeleteComment(pin.commentId)}
          className={buttonClass + ' text-[#8a93a5] hover:bg-red-50 hover:text-red-600'}
        >
          <Icon icon="vibit-solid:trash" className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};
