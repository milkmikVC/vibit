import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { MotionClipOutline } from '@antielement/shared';
import { useI18n } from '../../i18n';
import { copyTextToClipboard } from '../sharedWorkbenchTypes';
import {
  formatMotionClockFrames,
  formatMotionClockShort,
  formatMotionCommentClock,
  formatMotionNotesForAi,
} from './motionModelHelpers';
import type { MotionResolvedPinView } from './motionTypes';

export interface MotionNotesPanelProps {
  artifactTitle?: string;
  projectId?: string;
  artifactId?: string;
  selectedClip: MotionClipOutline | null;
  pins: readonly MotionResolvedPinView[];
  activePinId?: string | null;
  currentTimeSec: number;
  fps: number;
  busy: boolean;
  composerFocusTick?: number;
  onSeek: (timeSec: number) => void;
  onSelectPin?: (pin: MotionResolvedPinView) => void;
  onToggleResolve?: (commentId: string, currentStatus: 'open' | 'resolved') => Promise<void>;
  onAddNoteAtPlayhead: (body: string, clip?: MotionClipOutline | null) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
  onNotify?: (message: string) => void;
}

export const MotionNotesPanel: React.FC<MotionNotesPanelProps> = ({
  artifactTitle = 'Motion',
  projectId = '',
  artifactId = '',
  selectedClip,
  pins,
  activePinId = null,
  currentTimeSec,
  fps,
  busy,
  composerFocusTick = 0,
  onSeek,
  onSelectPin,
  onToggleResolve,
  onAddNoteAtPlayhead,
  onNotify,
}) => {
  const { t } = useI18n();
  const [noteDraft, setNoteDraft] = useState('');
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (composerFocusTick > 0) {
      inputRef.current?.focus();
    }
  }, [composerFocusTick]);

  const handleSend = () => {
    const body = noteDraft.trim();
    if (!body || busy) return;
    setNoteDraft('');
    void onAddNoteAtPlayhead(body, selectedClip);
  };

  const handleCopyForAi = async () => {
    const text = formatMotionNotesForAi({
      title: artifactTitle,
      projectId,
      artifactId,
      pins,
      fps,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      onNotify?.(t('motion.notesCopiedToast'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 pt-3 text-[12px]">
      {/* Sub-row: Current Frame Timecode + Copy for AI */}
      <div className="mb-0.5 flex shrink-0 items-center justify-between gap-2 text-[11.3px] text-[#838c9e]">
        <span>
          {t('motion.notesCurrentFrame', { time: '' }).trim()}{' '}
          <code className="font-mono font-[570] text-[#2b3548] tabular-nums">
            {formatMotionClockFrames(currentTimeSec, fps)}
          </code>
        </span>
        <button
          type="button"
          onClick={() => void handleCopyForAi()}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[7px] px-2 py-1 text-[11.3px] font-[570] text-[#2864eb] transition-colors hover:bg-[#e8f0ff]"
        >
          <Icon icon="vibit-solid:copy" className="h-3 w-3" />
          <span>{t('motion.notesCopyForAi')}</span>
        </button>
      </div>

      {/* Unified Comment Cards */}
      <div className="ae-scroll-y flex min-h-0 flex-1 flex-col gap-[9px] overflow-y-auto pr-0.5">
        {pins.length === 0 ? (
          <div className="px-3.5 py-7 text-center text-[12px] leading-relaxed text-[#8b94a6]">
            {t('motion.notesEmpty')}
          </div>
        ) : (
          pins.map((pin, idx) => {
            const isNearTime = Math.abs(currentTimeSec - pin.pinTimeSec) < 0.25;
            const isActive = activePinId === pin.commentId || (!activePinId && isNearTime);
            const isDone = pin.commentStatus === 'resolved';
            const authorLabel = pin.authorName || t('motion.notesAuthorMe');
            const initial = authorLabel.slice(0, 1).toUpperCase();
            const clockStr = formatMotionCommentClock(pin.createdAt);

            return (
              <article
                key={pin.commentId}
                onClick={() => {
                  if (onSelectPin) {
                    onSelectPin(pin);
                  } else {
                    onSeek(pin.pinTimeSec);
                  }
                }}
                className={`cursor-pointer rounded-[12px] border bg-white px-3 py-[11px] transition-all ${
                  isActive
                    ? 'border-[#2864eb]/42 shadow-[0_6px_16px_-10px_rgba(40,100,235,0.22),0_0_0_1px_rgba(40,100,235,0.08)]'
                    : 'border-[#e6eaf2] shadow-[0_1px_2px_rgba(15,26,48,0.025)] hover:border-[#cdd6e7]'
                }`}
              >
                <div className="mb-[7px] flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[10.5px] font-[660] tabular-nums ${
                        isActive ? 'bg-[#2864eb] text-white' : 'bg-[#e7ecf6] text-[#384661]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <code
                      className={`shrink-0 rounded-[6px] px-[7px] py-0.5 font-mono text-[11px] font-[570] tabular-nums ${
                        isActive ? 'bg-[#eef3ff] text-[#2864eb]' : 'bg-[#f3f5fa] text-[#2b3548]'
                      }`}
                    >
                      ▶ {formatMotionClockFrames(pin.pinTimeSec, fps)}
                    </code>
                    <span className="truncate text-[11px] text-[#8a93a5]">{pin.displayLabel}</span>
                  </div>

                  {onToggleResolve ? (
                    <button
                      type="button"
                      title={isDone ? t('motion.notesReopen') : t('motion.notesMarkResolved')}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onToggleResolve(pin.commentId, pin.commentStatus);
                      }}
                      className={`inline-flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[6.5px] transition-colors ${
                        isDone
                          ? 'bg-[#ecfdf5] text-[#059669]'
                          : 'text-[#8a93a5] hover:bg-[#eef3ff] hover:text-[#2864eb]'
                      }`}
                    >
                      <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>

                <div className="mb-1 flex items-center gap-1.5">
                  <i className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#eef2fa] text-[10px] font-[650] not-italic text-[#3e537d]">
                    {initial}
                  </i>
                  <b className="truncate text-[12px] font-[590] text-[#1a202c]">{authorLabel}</b>
                  {clockStr ? (
                    <small className="text-[11px] text-[#939cae] tabular-nums">{clockStr}</small>
                  ) : null}
                </div>

                <p className="pl-6 text-[12.2px] leading-[1.54] text-[#343d4f]">{pin.body}</p>
              </article>
            );
          })
        )}
      </div>

      {/* Bottom Rounded White Composer */}
      <div className="mt-auto flex shrink-0 flex-col gap-1.5 rounded-[13px] border border-[#e2e7f1] bg-white px-[11px] pt-2.5 pb-[9px] shadow-[0_2px_8px_-4px_rgba(15,26,48,0.06)] transition-all focus-within:border-[#2864eb]/48 focus-within:shadow-[0_0_0_3px_rgba(40,100,235,0.09)]">
        <div className="flex items-center justify-between gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3ff] px-[7.5px] py-0.5 text-[11px] font-[580] text-[#2864eb] tabular-nums">
            <Icon icon="vibit-solid:pin" className="h-3 w-3" />
            <span>
              {t('motion.notesCurrentFrame', { time: formatMotionClockShort(currentTimeSec) })}
            </span>
          </span>
          {selectedClip ? (
            <span className="truncate font-mono text-[10.5px] text-[#858ea0]">
              #{selectedClip.hfId}
            </span>
          ) : null}
        </div>

        <textarea
          ref={inputRef}
          rows={2}
          value={noteDraft}
          placeholder={t('motion.notesProPlaceholder')}
          onChange={(e) => setNoteDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || !e.shiftKey)) {
              e.preventDefault();
              handleSend();
            }
          }}
          className="min-h-[34px] w-full resize-none border-0 bg-transparent text-[12.3px] leading-[1.48] text-[#151923] outline-none placeholder:text-[#97a0b2]"
        />

        <div className="flex items-center justify-between">
          <kbd className="font-sans text-[11px] text-[#9aa3b4]">
            {t('motion.notesSendShortcut')}
          </kbd>
          <button
            type="button"
            disabled={busy || !noteDraft.trim()}
            title={t('motion.stagePinNote')}
            aria-label={t('motion.stagePinNote')}
            onClick={handleSend}
            className="inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full bg-[#2864eb] text-white shadow-[0_2px_6px_rgba(40,100,235,0.32)] transition-colors hover:bg-[#2257cf] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <svg
              viewBox="0 0 16 16"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8 12.5V3.5M4.2 7.2 8 3.4l3.8 3.8" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
