import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  CanvasFrameInfo,
  CanvasToolMode,
  CanvasViewMode,
  SingleFitMode,
} from '../components/ArtifactViewport';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/ui/tooltip';
import { useI18n } from '../i18n';
import { getShortcutLabel } from '../lib/platform';
import type { PolymorphicArtifactDetail } from '../workbenches/types';

export interface CanvasCapsuleToolbarProps {
  artifactDetail: PolymorphicArtifactDetail | null;
  isDesignSystem: boolean;
  isArtifactLocked: boolean;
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
}

export const CanvasCapsuleToolbar: React.FC<CanvasCapsuleToolbarProps> = ({
  artifactDetail,
  isDesignSystem,
  isArtifactLocked,
  frames,
  focusedFrameId,
  activeFrameLabel,
  canvasViewMode,
  singleFitMode,
  playingFrameId,
  toolMode,
  onSelectToolMode,
  zoom: _zoom,
  historyCounts,
  onHistoryAction,
  onSendCanvasCommand,
}) => {
  const { t } = useI18n();
  const [frameMenuOpen, setFrameMenuOpen] = useState(false);

  const activeFrame = useMemo(() => {
    if (focusedFrameId) {
      return frames.find((f) => f.id === focusedFrameId) ?? frames[0] ?? null;
    }
    return frames[0] ?? null;
  }, [frames, focusedFrameId]);

  const activeDeviceIcon =
    activeFrame && activeFrame.width <= 520 ? 'lucide:smartphone' : 'lucide:monitor';

  const isOverview = canvasViewMode === 'overview';
  const isSingleFit = canvasViewMode === 'single' && singleFitMode === 'fit';
  const isSingleFill = canvasViewMode === 'single' && singleFitMode === 'fill';

  return (
    <div
      role="toolbar"
      aria-label="Canvas controls"
      onPointerDown={(e) => e.stopPropagation()}
      className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-slate-900/[0.08] bg-white/95 px-2 text-[#151923] shadow-[0_10px_28px_-8px_rgba(15,26,48,0.14),0_2px_6px_rgba(15,23,42,0.05)] backdrop-blur-xl"
    >
      {/* Left: Frame Selector Button with #2864eb monitor/device icon + bold frame title + chevron */}
      {frames.length > 0 ? (
        <Popover open={frameMenuOpen} onOpenChange={setFrameMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex h-[30px] max-w-[176px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold text-[#151923] transition-colors hover:bg-[#eef1f6]"
            >
              <Icon icon={activeDeviceIcon} className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
              <span className="truncate">{activeFrameLabel}</span>
              <Icon
                icon="heroicons:chevron-down"
                className="h-3.5 w-3.5 shrink-0 text-[#7a8292]"
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={10}
            className="w-60 rounded-[14px] border-slate-900/[0.085] bg-white/98 p-1.5 shadow-[0_14px_34px_-10px_rgba(15,26,48,0.16),0_2px_6px_rgba(15,23,42,0.05)]"
          >
            <button
              type="button"
              onClick={() => {
                onSendCanvasCommand({ cmd: 'set-view-mode', viewMode: 'overview' });
                setFrameMenuOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] px-2.5 py-1.5 text-[12.5px] transition-colors ${
                isOverview && !focusedFrameId
                  ? 'bg-[#eef3ff] font-semibold text-[#2864eb]'
                  : 'text-[#181e29] hover:bg-[#f3f5f9]'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon
                  icon="lucide:layout-grid"
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isOverview && !focusedFrameId ? 'text-[#2864eb]' : 'text-[#6c7586]'
                  }`}
                />
                <span className="truncate">{t('canvas.allFramesOverview')}</span>
              </span>
              <span className="text-[11px] tabular-nums text-[#8a93a4]">{frames.length}</span>
            </button>
            <div className="my-1 h-px bg-[#eef0f5]" />
            <div className="ae-scroll-y max-h-60 space-y-0.5">
              {frames.map((frame) => {
                const frameLocked = Boolean(artifactDetail?.locks?.frames.includes(frame.id));
                const isCurrent = focusedFrameId === frame.id;
                const frameIcon =
                  frame.width <= 520 ? 'lucide:smartphone' : 'lucide:monitor';
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => {
                      onSendCanvasCommand({ cmd: 'select-frame', frameId: frame.id });
                      setFrameMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                      isCurrent
                        ? 'bg-[#eef3ff] font-semibold text-[#2864eb]'
                        : 'text-[#181e29] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        icon={frameIcon}
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isCurrent ? 'text-[#2864eb]' : 'text-[#6c7586]'
                        }`}
                      />
                      <span className="truncate">{frame.title}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {frameLocked ? (
                        <Icon icon="lucide:lock" className="h-3.5 w-3.5 text-amber-600" />
                      ) : null}
                      {isCurrent ? (
                        <Icon icon="heroicons:check" className="h-3.5 w-3.5 text-[#2864eb]" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      ) : null}

      {/* View & Fit Segmented Capsule: [ ⊞ 网格总览 | ⛶ 适应 | ⤢ 填充 ] */}
      <div
        role="group"
        className="inline-flex h-[30px] items-center gap-0.5 rounded-full bg-[#eef1f6] p-0.5"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={isOverview}
              aria-label={t('canvas.canvasOverviewAria')}
              onClick={() => onSendCanvasCommand({ cmd: 'set-view-mode', viewMode: 'overview' })}
              className={`inline-flex h-[26px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] transition-all ${
                isOverview
                  ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.1)]'
                  : 'font-medium text-[#687285] hover:text-[#151923]'
              }`}
            >
              <Icon icon="lucide:layout-grid" className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">{t('canvas.gridOverview')}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('canvas.canvasOverviewTooltip')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={isSingleFit}
              onClick={() => onSendCanvasCommand({ cmd: 'set-single-fit', fitMode: 'fit' })}
              className={`inline-flex h-[26px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] transition-all ${
                isSingleFit
                  ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.1)]'
                  : 'font-medium text-[#687285] hover:text-[#151923]'
              }`}
            >
              <Icon icon="lucide:scan" className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">{t('canvas.fit')}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('canvas.fitArtboard')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={isSingleFill}
              onClick={() => onSendCanvasCommand({ cmd: 'set-single-fit', fitMode: 'fill' })}
              className={`inline-flex h-[26px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] transition-all ${
                isSingleFill
                  ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(15,26,48,0.1)]'
                  : 'font-medium text-[#687285] hover:text-[#151923]'
              }`}
            >
              <Icon icon="lucide:maximize-2" className="h-3 w-3 shrink-0" />
              <span className="whitespace-nowrap">{t('canvas.fill')}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('canvas.fillViewport')}</TooltipContent>
        </Tooltip>
      </div>

      <div className="mx-0.5 h-4 w-px bg-slate-900/[0.09]" />

      {/* Tool Modes: circular #2864eb solid active button */}
      <div className="inline-flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={toolMode === 'interact'}
              aria-label={t('canvas.browseToolAria')}
              onClick={() => onSelectToolMode('interact')}
              className={`inline-grid h-[28px] w-[28px] cursor-pointer place-items-center rounded-full transition-all ${
                toolMode === 'interact'
                  ? 'bg-[#2864eb] text-white shadow-[0_2px_7px_rgba(40,100,235,0.36)]'
                  : 'text-[#4b5568] hover:bg-[#eef1f6] hover:text-[#151923]'
              }`}
            >
              <Icon icon="lucide:mouse-pointer-2" className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('canvas.selectTooltip')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={toolMode === 'hand'}
              aria-label={t('canvas.handToolAria')}
              onClick={() => onSelectToolMode('hand')}
              className={`inline-grid h-[28px] w-[28px] cursor-pointer place-items-center rounded-full transition-all ${
                toolMode === 'hand'
                  ? 'bg-[#2864eb] text-white shadow-[0_2px_7px_rgba(40,100,235,0.36)]'
                  : 'text-[#4b5568] hover:bg-[#eef1f6] hover:text-[#151923]'
              }`}
            >
              <Icon icon="lucide:hand" className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('canvas.panTooltip')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={toolMode === 'comment'}
              aria-label={t('canvas.commentToolAria')}
              onClick={() => onSelectToolMode('comment')}
              className={`inline-grid h-[28px] w-[28px] cursor-pointer place-items-center rounded-full transition-all ${
                toolMode === 'comment'
                  ? 'bg-[#2864eb] text-white shadow-[0_2px_7px_rgba(40,100,235,0.36)]'
                  : 'text-[#4b5568] hover:bg-[#eef1f6] hover:text-[#151923]'
              }`}
            >
              <Icon icon="lucide:message-circle" className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('canvas.addCommentTooltip')}</TooltipContent>
        </Tooltip>
      </div>

      {/* History: [ ↶ 撤销 | ↷ 重做 ] */}
      {!isDesignSystem ? (
        <>
          <div className="mx-0.5 h-4 w-px bg-slate-900/[0.09]" />
          <div className="inline-flex items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={historyCounts.undo === 0 || isArtifactLocked}
                  onClick={() => onHistoryAction('undo')}
                  aria-label={t('canvas.undoAria')}
                  className={`inline-grid h-[28px] w-[28px] place-items-center rounded-full transition-colors ${
                    historyCounts.undo === 0 || isArtifactLocked
                      ? 'cursor-default text-[#b0b8c7]'
                      : 'cursor-pointer text-[#4b5568] hover:bg-[#eef1f6] hover:text-[#151923]'
                  }`}
                >
                  <Icon icon="lucide:undo-2" className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {t('canvas.undoTooltip', { shortcut: getShortcutLabel('undo') })}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={historyCounts.redo === 0 || isArtifactLocked}
                  onClick={() => onHistoryAction('redo')}
                  aria-label={t('canvas.redoAria')}
                  className={`inline-grid h-[28px] w-[28px] place-items-center rounded-full transition-colors ${
                    historyCounts.redo === 0 || isArtifactLocked
                      ? 'cursor-default text-[#b0b8c7]'
                      : 'cursor-pointer text-[#4b5568] hover:bg-[#eef1f6] hover:text-[#151923]'
                  }`}
                >
                  <Icon icon="lucide:redo-2" className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {t('canvas.redoTooltip', { shortcut: getShortcutLabel('redo') })}
              </TooltipContent>
            </Tooltip>
          </div>
        </>
      ) : null}

      <div className="mx-0.5 h-4 w-px bg-slate-900/[0.09]" />

      {/* Play Prototype: [ ▶ 演示 ] (#2864eb play triangle + bold label) */}
      <div className="inline-flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={Boolean(playingFrameId)}
              aria-label={
                playingFrameId ? t('canvas.exitPlayAria') : t('canvas.playPrototypeAria')
              }
              onClick={() => onSendCanvasCommand({ cmd: 'toggle-play' })}
              className={`inline-flex h-[28px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold transition-all ${
                playingFrameId
                  ? 'bg-[#2864eb] text-white shadow-[0_2px_7px_rgba(40,100,235,0.34)]'
                  : 'text-[#151923] hover:bg-[#eef3ff]'
              }`}
            >
              <Icon
                icon={playingFrameId ? 'heroicons:stop-solid' : 'heroicons:play-solid'}
                className={`h-3.5 w-3.5 shrink-0 ${
                  playingFrameId ? 'text-white' : 'text-[#2864eb]'
                }`}
              />
              <span className="whitespace-nowrap">
                {playingFrameId ? t('canvas.exitPlayLabel') : t('canvas.playLabel')}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent>
            {playingFrameId ? t('canvas.exitPlayTooltip') : t('canvas.playPrototypeTooltip')}
          </TooltipContent>
        </Tooltip>

        {playingFrameId ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={t('canvas.replayAria')}
                onClick={() =>
                  onSendCanvasCommand({ cmd: 'replay-frame', frameId: playingFrameId })
                }
                className="inline-grid h-[28px] w-[28px] cursor-pointer place-items-center rounded-full text-[#4b5568] transition-colors hover:bg-[#eef3ff] hover:text-[#2864eb]"
              >
                <Icon icon="heroicons:arrow-path" className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{t('canvas.replayTooltip')}</TooltipContent>
          </Tooltip>
        ) : null}
      </div>
    </div>
  );
};
