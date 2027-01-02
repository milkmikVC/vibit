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

const ZOOM_PRESETS = [50, 75, 100, 150] as const;

const ACTIVE_BLUE_TOOL_CLASSES =
  'bg-[#2864eb] bg-[linear-gradient(150deg,#4379ee,#1d4ed6)] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.56),inset_0_-1px_1px_rgba(0,34,119,0.22),0_3px_8px_-2px_rgba(29,78,214,0.42)]';

const ACTIVE_SEGMENT_PILL_CLASSES =
  'bg-white/95 font-semibold text-[#1d2533] shadow-[inset_0_1px_1px_#fff,0_1px_3px_rgba(24,37,59,0.14),0_0_0_1px_rgba(13,28,51,0.03)]';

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
  zoom,
  historyCounts,
  onHistoryAction,
  onSendCanvasCommand,
}) => {
  const { t } = useI18n();
  const [frameMenuOpen, setFrameMenuOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);

  const activeFrame = useMemo(() => {
    if (focusedFrameId) {
      return frames.find((f) => f.id === focusedFrameId) ?? frames[0] ?? null;
    }
    return frames[0] ?? null;
  }, [frames, focusedFrameId]);

  const isOverview = canvasViewMode === 'overview';
  const isSingleFill = canvasViewMode === 'single' && singleFitMode === 'fill';
  const isSingleFit = canvasViewMode === 'single' && singleFitMode === 'fit';

  const triggerLabel = isOverview
    ? t('canvas.allFramesOverview')
    : activeFrame?.title || activeFrameLabel || t('canvas.allFramesOverview');

  const zoomPercent = Math.max(
    8,
    Math.round((Number.isFinite(zoom) && zoom > 0 ? zoom : 1) * 100),
  );

  return (
    <div
      role="toolbar"
      aria-label="Canvas controls"
      onPointerDown={(e) => e.stopPropagation()}
      className="relative isolate inline-flex h-[46px] items-center gap-0.5 rounded-full border border-[#2d3540]/[0.14] bg-[linear-gradient(162deg,rgba(255,255,255,0.92),rgba(241,245,252,0.84)_48%,rgba(235,240,249,0.9))] px-2 py-[7px] text-[13px] font-medium text-[#263041] shadow-[0_10px_22px_-9px_rgba(28,33,44,0.16),0_1.5px_4px_-1px_rgba(19,22,29,0.08),inset_0_1.5px_0.5px_rgba(255,255,255,0.98),inset_0_-1px_1px_rgba(255,255,255,0.88)] backdrop-blur-[16px] backdrop-saturate-[170%]"
    >
      {/* 1. Frame Selector Trigger: clean bold text + chevron, zero truncation on 全部画板 / 首页 · 桌面端 */}
      {frames.length > 0 ? (
        <Popover open={frameMenuOpen} onOpenChange={setFrameMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="mr-0.5 inline-flex h-8 max-w-[220px] shrink-0 cursor-pointer items-center gap-2 rounded-[16px] pr-[9px] pl-[11px] text-[13px] font-semibold whitespace-nowrap text-[#15171d] transition-all hover:bg-white/75 data-[state=open]:bg-white/85 data-[state=open]:shadow-[inset_0_1px_1px_#fff,0_1px_3px_rgba(30,51,66,0.08)]"
            >
              <span className="truncate">{triggerLabel}</span>
              <Icon
                icon="vibit-solid:chevron-down"
                className="h-3.5 w-3.5 shrink-0 text-[#626e82]"
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="start"
            sideOffset={10}
            className="w-56 rounded-[16px] border-slate-900/[0.085] bg-white/98 p-1.5 shadow-[0_-4px_28px_rgba(17,28,52,0.11),0_6px_18px_rgba(17,28,52,0.07)]"
          >
            <button
              type="button"
              onClick={() => {
                onSendCanvasCommand({ cmd: 'set-view-mode', viewMode: 'overview' });
                setFrameMenuOpen(false);
              }}
              className={`flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 text-[13px] transition-colors ${
                isOverview
                  ? 'bg-[#eef3ff] font-semibold text-[#2864eb]'
                  : 'text-[#181e29] hover:bg-[#f3f5f9]'
              }`}
            >
              <span className="truncate">{t('canvas.allFramesOverview')}</span>
              {isOverview ? (
                <Icon icon="vibit-solid:check" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
              ) : (
                <span className="text-[11px] tabular-nums text-[#8a93a4]">{frames.length}</span>
              )}
            </button>
            <div className="my-1 h-px bg-[#eef0f5]" />
            <div className="ae-scroll-y max-h-60 space-y-0.5">
              {frames.map((frame) => {
                const frameLocked = Boolean(artifactDetail?.locks?.frames.includes(frame.id));
                const isCurrent = !isOverview && (activeFrame?.id === frame.id || focusedFrameId === frame.id);
                const frameIcon =
                  frame.width <= 520 ? 'vibit-solid:phone' : 'vibit-solid:desktop';
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => {
                      onSendCanvasCommand({ cmd: 'select-frame', frameId: frame.id });
                      setFrameMenuOpen(false);
                    }}
                    className={`flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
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
                        <Icon icon="vibit-solid:lock" className="h-3.5 w-3.5 text-amber-600" />
                      ) : null}
                      {isCurrent ? (
                        <Icon icon="vibit-solid:check" className="h-3.5 w-3.5 text-[#2864eb]" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <span className="mr-0.5 inline-flex h-8 items-center px-[11px] text-[13px] font-semibold whitespace-nowrap text-[#15171d]">
          {triggerLabel}
        </span>
      )}

      {/* 2. Compact 2-Icon-Only View Switch: [ ⊞ | ⏹ ] */}
      <div
        role="group"
        aria-label={t('canvas.canvasOverviewAria')}
        className="inline-flex h-8 items-center gap-[1px] rounded-[14px] bg-[#334466]/[0.06] p-[2px] text-[#687489] shadow-[inset_0_1px_1.5px_rgba(51,68,102,0.075),0_1px_0.6px_rgba(255,255,255,0.66)]"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={isOverview}
              aria-label={t('canvas.canvasOverviewAria')}
              onClick={() => onSendCanvasCommand({ cmd: 'set-view-mode', viewMode: 'overview' })}
              className={`inline-grid h-[28px] w-[31px] cursor-pointer place-items-center rounded-[12px] transition-all ${
                isOverview ? ACTIVE_SEGMENT_PILL_CLASSES : 'hover:text-[#15171d]'
              }`}
            >
              <svg viewBox="0 0 16 16" className="h-[13.5px] w-[13.5px]" fill="currentColor" aria-hidden="true">
                <rect x="2" y="2" width="5" height="5" rx="1.35" />
                <rect x="9" y="2" width="5" height="5" rx="1.35" />
                <rect x="2" y="9" width="5" height="5" rx="1.35" />
                <rect x="9" y="9" width="5" height="5" rx="1.35" />
              </svg>
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={10}>
            {t('canvas.canvasOverviewTooltip')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={!isOverview}
              aria-label={t('canvas.singlePageAria')}
              onClick={() => onSendCanvasCommand({ cmd: 'set-view-mode', viewMode: 'single' })}
              className={`inline-grid h-[28px] w-[31px] cursor-pointer place-items-center rounded-[12px] transition-all ${
                !isOverview ? ACTIVE_SEGMENT_PILL_CLASSES : 'hover:text-[#15171d]'
              }`}
            >
              <svg viewBox="0 0 16 16" className="h-[13.5px] w-[13.5px]" fill="currentColor" aria-hidden="true">
                <rect x="2.2" y="3.5" width="11.6" height="9" rx="2.3" />
              </svg>
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={10}>
            {t('canvas.singlePageTooltip')}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* 3. Tool Modes: 32×32 circular buttons, glowing #2864eb gradient active pill */}
      <div className="ml-1 inline-flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={toolMode === 'interact'}
              aria-label={t('canvas.browseToolAria')}
              onClick={() => onSelectToolMode('interact')}
              className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-all ${
                toolMode === 'interact'
                  ? ACTIVE_BLUE_TOOL_CLASSES
                  : 'text-[#263041] hover:bg-white/75 hover:text-[#15171d]'
              }`}
            >
              <svg viewBox="0 0 18 18" className="h-[15px] w-[15px]" fill="currentColor" aria-hidden="true">
                <path d="M4.2 2.75a.82.82 0 0 1 1.1-.77l9.3 3.92a.82.82 0 0 1-.08 1.54l-3.82 1.07-1.52 3.84a.82.82 0 0 1-1.55-.08L4.2 2.75Z" />
              </svg>
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={10}>
            {t('canvas.selectTooltip')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={toolMode === 'hand'}
              aria-label={t('canvas.handToolAria')}
              onClick={() => onSelectToolMode('hand')}
              className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-all ${
                toolMode === 'hand'
                  ? ACTIVE_BLUE_TOOL_CLASSES
                  : 'text-[#263041] hover:bg-white/75 hover:text-[#15171d]'
              }`}
            >
              <svg viewBox="0 0 20 20" className="h-[15px] w-[15px]" fill="currentColor" aria-hidden="true">
                <path d="M10.1 2.2a1.15 1.15 0 0 1 1.15 1.15v4.3h.5V4.1a1.15 1.15 0 0 1 2.3 0v4.1h.5V5.7a1.15 1.15 0 0 1 2.3 0v5.85a5.85 5.85 0 0 1-5.85 5.85H9.6a5.4 5.4 0 0 1-4.38-2.24l-2.3-3.2a1.25 1.25 0 0 1 1.98-1.52l1.25 1.5V4.2a1.15 1.15 0 0 1 2.3 0v3.45h.5V3.35A1.15 1.15 0 0 1 10.1 2.2Z" />
              </svg>
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={10}>
            {t('canvas.panTooltip')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-pressed={toolMode === 'comment'}
              aria-label={t('canvas.commentToolAria')}
              onClick={() => onSelectToolMode('comment')}
              className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-all ${
                toolMode === 'comment'
                  ? ACTIVE_BLUE_TOOL_CLASSES
                  : 'text-[#263041] hover:bg-white/75 hover:text-[#15171d]'
              }`}
            >
              <svg viewBox="0 0 20 20" className="h-[15px] w-[15px]" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M3.2 5.4A2.4 2.4 0 0 1 5.6 3h8.8a2.4 2.4 0 0 1 2.4 2.4v6.2a2.4 2.4 0 0 1-2.4 2.4H8.45l-3.48 2.45a.75.75 0 0 1-1.18-.61V14A2.4 2.4 0 0 1 3.2 11.6V5.4Zm3.3 1.75a.75.75 0 0 0 0 1.5h7a.75.75 0 0 0 0-1.5h-7Zm0 3.1a.75.75 0 0 0 0 1.5h4.6a.75.75 0 0 0 0-1.5H6.5Z"
                />
              </svg>
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={10}>
            {t('canvas.addCommentTooltip')}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* 4 & 5. Divider + Undo / Redo: [ ↶  ↷ ] */}
      {!isDesignSystem ? (
        <>
          <div className="mx-1 h-4 w-px bg-slate-900/12" />
          <div className="inline-flex items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={historyCounts.undo === 0 || isArtifactLocked}
                  onClick={() => onHistoryAction('undo')}
                  aria-label={t('canvas.undoAria')}
                  className={`inline-grid h-8 w-8 place-items-center rounded-full transition-all ${
                    historyCounts.undo === 0 || isArtifactLocked
                      ? 'pointer-events-none cursor-default text-[#aab3c3]'
                      : 'cursor-pointer text-[#263041] hover:bg-white/75 hover:text-[#15171d]'
                  }`}
                >
                  <Icon icon="vibit-solid:undo" className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={10}>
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
                  className={`inline-grid h-8 w-8 place-items-center rounded-full transition-all ${
                    historyCounts.redo === 0 || isArtifactLocked
                      ? 'pointer-events-none cursor-default text-[#aab3c3]'
                      : 'cursor-pointer text-[#263041] hover:bg-white/75 hover:text-[#15171d]'
                  }`}
                >
                  <Icon icon="vibit-solid:redo" className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={10}>
                {t('canvas.redoTooltip', { shortcut: getShortcutLabel('redo') })}
              </TooltipContent>
            </Tooltip>
          </div>
        </>
      ) : null}

      {/* 6. Divider */}
      <div className="mx-1 h-4 w-px bg-slate-900/12" />

      {/* 7 & 8. Right Section: Overview => [ 56% ▾ ]; Single => [ 填充 | 适应 ] + ▶ */}
      {isOverview ? (
        <Popover open={zoomMenuOpen} onOpenChange={setZoomMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`${zoomPercent}%`}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[16px] pr-2 pl-2.5 text-[13px] font-semibold tabular-nums text-[#15171d] transition-all hover:bg-white/75 data-[state=open]:bg-white/85 data-[state=open]:shadow-[inset_0_1px_1px_#fff,0_1px_3px_rgba(30,51,66,0.08)]"
            >
              <span>{zoomPercent}%</span>
              <Icon
                icon="vibit-solid:chevron-down"
                className="h-3.5 w-3.5 shrink-0 text-[#626e82]"
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="end"
            sideOffset={10}
            className="w-40 rounded-[16px] border-slate-900/[0.085] bg-white/98 p-1.5 shadow-[0_-4px_28px_rgba(17,28,52,0.11),0_6px_18px_rgba(17,28,52,0.07)]"
          >
            <button
              type="button"
              onClick={() => {
                onSendCanvasCommand({ cmd: 'fit' });
                setZoomMenuOpen(false);
              }}
              className="flex h-8 w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 text-[12.5px] font-medium text-[#181e29] transition-colors hover:bg-[#f3f5f9]"
            >
              <span>{t('canvas.fitAll')}</span>
              <span className="text-[11px] text-[#8a93a4]">0</span>
            </button>
            <div className="my-1 h-px bg-[#eef0f5]" />
            <div className="space-y-0.5">
              {ZOOM_PRESETS.map((pct) => {
                const isActiveZoom = Math.abs(zoomPercent - pct) <= 1;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      onSendCanvasCommand({ cmd: 'zoom-to', zoom: pct / 100 });
                      setZoomMenuOpen(false);
                    }}
                    className={`flex h-7 w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 text-[12.5px] tabular-nums transition-colors ${
                      isActiveZoom
                        ? 'bg-[#eef3ff] font-semibold text-[#2864eb]'
                        : 'text-[#181e29] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span>{pct}%</span>
                    {isActiveZoom ? (
                      <Icon icon="vibit-solid:check" className="h-3.5 w-3.5 text-[#2864eb]" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="my-1 h-px bg-[#eef0f5]" />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSendCanvasCommand({ cmd: 'zoom-out' })}
                aria-label={t('canvas.zoomOut')}
                className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center rounded-[9px] text-[#384255] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d]"
              >
                <Icon icon="vibit-solid:minus" className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSendCanvasCommand({ cmd: 'zoom-in' })}
                aria-label={t('canvas.zoomIn')}
                className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center rounded-[9px] text-[#384255] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d]"
              >
                <Icon icon="vibit-solid:plus" className="h-3.5 w-3.5" />
              </button>
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <div className="inline-flex items-center gap-1">
          <div
            role="group"
            className="inline-flex h-8 items-center gap-[1px] rounded-[14px] bg-[#334466]/[0.06] p-[2px] text-[#687489] shadow-[inset_0_1px_1.5px_rgba(51,68,102,0.075),0_1px_0.6px_rgba(255,255,255,0.66)]"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-pressed={isSingleFill}
                  onClick={() => onSendCanvasCommand({ cmd: 'set-single-fit', fitMode: 'fill' })}
                  className={`inline-flex h-[28px] cursor-pointer items-center justify-center rounded-[12px] px-2.5 text-[12.5px] whitespace-nowrap transition-all ${
                    isSingleFill
                      ? ACTIVE_SEGMENT_PILL_CLASSES
                      : 'font-medium hover:text-[#15171d]'
                  }`}
                >
                  {t('canvas.fill')}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={10}>
                {t('canvas.fillViewport')}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-pressed={isSingleFit}
                  onClick={() => onSendCanvasCommand({ cmd: 'set-single-fit', fitMode: 'fit' })}
                  className={`inline-flex h-[28px] cursor-pointer items-center justify-center rounded-[12px] px-2.5 text-[12.5px] whitespace-nowrap transition-all ${
                    isSingleFit
                      ? ACTIVE_SEGMENT_PILL_CLASSES
                      : 'font-medium hover:text-[#15171d]'
                  }`}
                >
                  {t('canvas.fit')}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={10}>
                {t('canvas.fitArtboard')}
              </TooltipContent>
            </Tooltip>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-pressed={Boolean(playingFrameId)}
                aria-label={
                  playingFrameId ? t('canvas.exitPlayAria') : t('canvas.playPrototypeAria')
                }
                onClick={() => onSendCanvasCommand({ cmd: 'toggle-play' })}
                className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-all ${
                  playingFrameId
                    ? ACTIVE_BLUE_TOOL_CLASSES
                    : 'text-[#263041] hover:bg-white/75 hover:text-[#15171d]'
                }`}
              >
                {playingFrameId ? (
                  <span className="h-[11px] w-[11px] rounded-[2.5px] bg-white" />
                ) : (
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 translate-x-[0.5px]" fill="currentColor" aria-hidden="true">
                    <path d="M6.3 2.84A1.5 1.5 0 0 0 4 4.11v11.78a1.5 1.5 0 0 0 2.3 1.27l9.344-5.891a1.5 1.5 0 0 0 0-2.538L6.3 2.841Z" />
                  </svg>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={10}>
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
                  className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#263041] transition-colors hover:bg-white/75 hover:text-[#2864eb]"
                >
                  <Icon icon="vibit-solid:refresh" className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={10}>
                {t('canvas.replayTooltip')}
              </TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      )}
    </div>
  );
};
