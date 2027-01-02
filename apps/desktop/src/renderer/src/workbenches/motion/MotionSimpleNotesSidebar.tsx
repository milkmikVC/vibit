import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { MotionClipOutline } from '@antielement/shared';
import { useI18n } from '../../i18n';
import { copyTextToClipboard } from '../sharedWorkbenchTypes';
import {
  formatMotionClockShort,
  formatMotionCommentClock,
  formatMotionNotesForAi,
} from './motionModelHelpers';
import type { MotionNotesFilter, MotionResolvedPinView } from './motionTypes';

export interface MotionSimpleNotesSidebarProps {
  artifactTitle: string;
  projectId: string;
  artifactId: string;
  pins: readonly MotionResolvedPinView[];
  activePinId: string | null;
  selectedClip?: MotionClipOutline | null;
  currentTimeSec: number;
  fps: number;
  busy: boolean;
  composerFocusTick: number;
  onSelectPin: (pin: MotionResolvedPinView) => void;
  onToggleResolve: (commentId: string, currentStatus: 'open' | 'resolved') => Promise<void>;
  onAddNoteAtPlayhead: (body: string, clip?: MotionClipOutline | null) => Promise<void>;
  onNotify?: (message: string) => void;
}

export const MotionSimpleNotesSidebar: React.FC<MotionSimpleNotesSidebarProps> = ({
  artifactTitle,
  projectId,
  artifactId,
  pins,
  activePinId,
  selectedClip,
  currentTimeSec,
  fps,
  busy,
  composerFocusTick,
  onSelectPin,
  onToggleResolve,
  onAddNoteAtPlayhead,
  onNotify,
}) => {
  const { t } = useI18n();
  const [filter, setFilter] = useState<MotionNotesFilter>('open');
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (composerFocusTick > 0) {
      textareaRef.current?.focus();
    }
  }, [composerFocusTick]);

  const openCount = useMemo(
    () => pins.filter((p) => p.commentStatus === 'open').length,
    [pins],
  );

  const filteredPins = useMemo(
    () => pins.filter((p) => p.commentStatus === filter),
    [filter, pins],
  );

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!trimmed || busy) return;
    setDraft('');
    setFilter('open');
    void onAddNoteAtPlayhead(trimmed, selectedClip);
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
    <div
      data-motion-simple-notes="1"
      className="flex min-h-0 flex-1 flex-col gap-2.5 text-[12px]"
    >
      {/* Header: `批注` + Blue Count Pill + `[未解决 | 已解决]` Filter */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-900/[0.06] pb-[11px]">
        <div className="flex items-center gap-1.5">
          <b className="text-[14px] font-[640] text-[#151923]">{t('motion.tabNotes')}</b>
          <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e8eefc] px-[5.5px] text-[11px] font-[650] text-[#2864eb] tabular-nums">
            {openCount}
          </span>
        </div>

        <div
          role="tablist"
          className="inline-flex h-[27px] items-center gap-0.5 rounded-[8px] bg-[#eceff5] p-0.5"
        >
          <button
            type="button"
            aria-pressed={filter === 'open'}
            onClick={() => setFilter('open')}
            className={`h-[23px] cursor-pointer rounded-[6px] px-[8.5px] text-[11.3px] transition-all ${
              filter === 'open'
                ? 'bg-white font-[590] text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                : 'font-[520] text-[#6c7587] hover:text-[#151923]'
            }`}
          >
            {t('motion.notesFilterOpen')}
          </button>
          <button
            type="button"
            aria-pressed={filter === 'resolved'}
            onClick={() => setFilter('resolved')}
            className={`h-[23px] cursor-pointer rounded-[6px] px-[8.5px] text-[11.3px] transition-all ${
              filter === 'resolved'
                ? 'bg-white font-[590] text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                : 'font-[520] text-[#6c7587] hover:text-[#151923]'
            }`}
          >
            {t('motion.notesFilterResolved')}
          </button>
        </div>
      </div>

      {/* Sub-row: `点击时间轴或卡片定位画面` + `复制给 AI` */}
      <div className="mb-0.5 flex shrink-0 items-center justify-between gap-1.5 text-[11.3px] text-[#838c9e]">
        <span className="truncate">{t('motion.notesSubHint')}</span>
        <button
          type="button"
          onClick={() => void handleCopyForAi()}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[7px] px-2 py-1 text-[11.3px] font-[570] text-[#2864eb] transition-colors hover:bg-[#e8f0ff]"
        >
          <Icon icon="vibit-solid:copy" className="h-3 w-3" />
          <span>{t('motion.notesCopyForAi')}</span>
        </button>
      </div>

      {/* Scrollable Comment Cards */}
      <div className="ae-scroll-y flex min-h-0 flex-1 flex-col gap-[9px] overflow-y-auto pr-0.5">
        {filteredPins.length === 0 ? (
          <div className="px-3.5 py-7 text-center text-[12px] leading-relaxed text-[#8b94a6]">
            {filter === 'open' ? t('motion.notesEmptyOpen') : t('motion.notesEmptyResolved')}
          </div>
        ) : (
          filteredPins.map((pin, idx) => {
            const isNearTime = Math.abs(currentTimeSec - pin.pinTimeSec) < 0.25;
            const isActive =
              activePinId === pin.commentId || (!activePinId && isNearTime);
            const isDone = pin.commentStatus === 'resolved';
            const authorLabel = pin.authorName || t('motion.notesAuthorMe');
            const initial = authorLabel.slice(0, 1).toUpperCase();
            const clockStr = formatMotionCommentClock(pin.createdAt);
            const anchorTag = pin.hfId
              ? pin.displayLabel || t('motion.notesAnchorStage')
              : t('motion.notesAnchorTime');

            return (
              <article
                key={pin.commentId}
                onClick={() => onSelectPin(pin)}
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
                      ▶ {formatMotionClockShort(pin.pinTimeSec)}
                    </code>
                    <span className="truncate text-[11px] text-[#8a93a5]">{anchorTag}</span>
                  </div>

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
        </div>

        <textarea
          ref={textareaRef}
          rows={2}
          value={draft}
          placeholder={t('motion.notesSimplePlaceholder')}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              handleSend();
            }
          }}
          className="min-h-[36px] w-full resize-none border-0 bg-transparent text-[12.3px] leading-[1.48] text-[#151923] outline-none placeholder:text-[#97a0b2]"
        />

        <div className="flex items-center justify-between">
          <kbd className="font-sans text-[11px] text-[#9aa3b4]">
            {t('motion.notesSendShortcut')}
          </kbd>
          <button
            type="button"
            disabled={busy || !draft.trim()}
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
