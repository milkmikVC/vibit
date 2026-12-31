import React, { useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { Button } from '../../components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useI18n } from '../../i18n';
import { formatMotionClockFrames } from './motionModelHelpers';
import type { MotionCaptionSegmentItem } from './motionTypes';

export interface MotionCaptionRailProps {
  segments: readonly MotionCaptionSegmentItem[];
  durationSec: number;
  fps: number;
  currentTimeSec: number;
  locked: boolean;
  busy: boolean;
  onSeek: (timeSec: number) => void;
  onImportCaptionsFile: (file: File) => Promise<void>;
  onUpdateSegmentText: (segmentId: string, nextText: string) => Promise<void>;
}

export const MotionCaptionRail: React.FC<MotionCaptionRailProps> = ({
  segments,
  durationSec,
  fps,
  currentTimeSec,
  locked,
  busy,
  onSeek,
  onImportCaptionsFile,
  onUpdateSegmentText,
}) => {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');

  const safeDuration = Math.max(0.5, durationSec || 6);

  const handleCommitEdit = async (seg: MotionCaptionSegmentItem) => {
    const trimmed = draftText.trim();
    setEditingId(null);
    if (!trimmed || trimmed === seg.text || locked) return;
    await onUpdateSegmentText(seg.id, trimmed);
  };

  return (
    <div
      data-lane="captions"
      className="group/lane grid h-[33px] grid-cols-[58px_minmax(0,1fr)] items-center gap-2.5"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.vtt,.json,text/vtt,application/x-subrip"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void onImportCaptionsFile(file);
          }
          e.target.value = '';
        }}
      />

      <div className="flex items-center justify-between pr-0.5 text-[11.5px] font-[530] text-[#6e778a]">
        <span className="truncate">{t('motion.laneCaptions')}</span>
        {!locked ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            title={t('motion.importCaptions')}
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[5.5px] text-[#959fb2] opacity-0 transition-all group-hover/lane:opacity-100 hover:bg-[#e9edf5] hover:text-[#252f42] disabled:pointer-events-none"
          >
            <Icon icon="heroicons:arrow-up-tray" className="h-3 w-3" />
          </button>
        ) : null}
      </div>

      <div className="relative h-[33px] overflow-hidden rounded-[9.5px] bg-[#eef1f7]">
        {segments.length === 0 ? (
          <div className="flex h-full items-center justify-between gap-2 px-2.5 text-[11px] text-[#838c9e]">
            <span className="truncate">{t('motion.captionsEmpty')}</span>
            {!locked ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 cursor-pointer font-[560] text-[#2864eb] hover:underline"
              >
                {t('motion.importCaptions')}
              </button>
            ) : null}
          </div>
        ) : (
          segments.map((seg) => {
            const leftPct = Math.max(0, Math.min(99, (seg.startSec / safeDuration) * 100));
            const widthPct = Math.max(
              2.5,
              Math.min(100 - leftPct, ((seg.endSec - seg.startSec) / safeDuration) * 100),
            );
            const isActive = currentTimeSec >= seg.startSec && currentTimeSec <= seg.endSec;
            const isOpen = editingId === seg.id;

            return (
              <Popover
                key={seg.id}
                open={isOpen}
                onOpenChange={(nextOpen) => {
                  if (nextOpen) {
                    onSeek(seg.startSec);
                    if (!locked) {
                      setDraftText(seg.text);
                      setEditingId(seg.id);
                    }
                  } else if (isOpen) {
                    setEditingId(null);
                  }
                }}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onSeek(seg.startSec)}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    title={`${formatMotionClockFrames(seg.startSec, fps)} – ${formatMotionClockFrames(seg.endSec, fps)}: ${seg.text}`}
                    className={`absolute top-[3px] flex h-[27px] cursor-pointer items-center overflow-hidden rounded-[7px] px-2.5 text-left text-[11px] transition-all ${
                      isActive
                        ? 'bg-white font-[550] text-[#1c2536] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.32)]'
                        : 'bg-white/76 text-[#596377] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.05)] hover:bg-white'
                    }`}
                  >
                    <span className="truncate">{seg.text}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 space-y-2.5 rounded-[12px] p-3">
                  <div className="text-[11.5px] font-[620] text-[#151923]">
                    {t('motion.captionsEditTitle', {
                      start: formatMotionClockFrames(seg.startSec, fps),
                      end: formatMotionClockFrames(seg.endSec, fps),
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={draftText}
                    disabled={locked || busy}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleCommitEdit(seg);
                      }
                    }}
                    className="w-full rounded-[8.5px] bg-[#f3f5f9] px-2.5 py-1.5 text-[12px] text-[#151923] outline-none focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb]"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <Button variant="ghost" size="xs" onClick={() => setEditingId(null)}>
                      {t('common.cancel')}
                    </Button>
                    <Button
                      variant="primary"
                      size="xs"
                      disabled={locked || busy || !draftText.trim()}
                      onClick={() => void handleCommitEdit(seg)}
                    >
                      {t('common.save')}
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            );
          })
        )}
      </div>
    </div>
  );
};
