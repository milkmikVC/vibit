import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type { CommentItem } from '@antielement/shared';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';
import { copyTextToClipboard, getItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  CANDIDATE_COMPARE_SIZES,
  downloadIconPngFile,
  downloadIconSvgFile,
  extractSvgViewBox,
  type IconSurfaceMode,
  type NormalizedIconCandidate,
  type NormalizedIconEntry,
} from './iconHelpers';
import { IconPreviewGraphic } from './CandidateReviewStage';

interface IconInspectorDrawerProps {
  icon: NormalizedIconEntry | null;
  pendingCandidate?: NormalizedIconCandidate | null;
  isItemLocked: boolean;
  locked: boolean;
  busy: boolean;
  primaryColor: string;
  accentColor: string;
  surfaceMode: IconSurfaceMode;
  showKeylineGrid: boolean;
  comments: CommentItem[];
  highlightedCommentId?: string | null;
  onChangeSurfaceMode: (next: IconSurfaceMode) => void;
  onChangeKeylineGrid: (next: boolean) => void;
  onToggleLock: (iconName: string) => Promise<void>;
  onRestoreVersion: (iconName: string, versionId: string) => Promise<void>;
  onApproveCandidate?: (iconName: string, versionId: string) => Promise<void>;
  onAddComment: (iconName: string, text: string) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
  onNotify?: (message: string) => void;
}

function formatDisplayIconTitle(rawName: string): string {
  const clean = rawName.replace(/^custom:/i, '');
  return clean
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export const IconInspectorDrawer: React.FC<IconInspectorDrawerProps> = ({
  icon,
  pendingCandidate = null,
  isItemLocked,
  locked,
  busy,
  primaryColor,
  accentColor,
  surfaceMode,
  showKeylineGrid,
  comments,
  highlightedCommentId,
  onChangeSurfaceMode,
  onChangeKeylineGrid,
  onToggleLock,
  onRestoreVersion,
  onApproveCandidate,
  onAddComment,
  onOpenCommentsDrawer,
  onNotify,
}) => {
  const { wt } = useWorkbenchText();
  const [commentDraft, setCommentDraft] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [showRawSvg, setShowRawSvg] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [candidateChoice, setCandidateChoice] = useState<'primary' | 'heavier'>('primary');

  if (!icon) {
    return (
      <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col bg-transparent px-5 pt-6 pb-6 lg:w-[320px]">
        <div className="border-b border-[rgba(15,26,48,0.065)] pb-3.5">
          <h2 className="text-[16px] font-semibold text-[#151923] dark:text-foreground">
            {wt('wb.icon.inspectorTitle')}
          </h2>
        </div>
        <div className="my-auto py-12 text-center text-[12.5px] leading-relaxed text-[#7c8494]">
          {wt('wb.common.noSelection')}
        </div>
      </aside>
    );
  }

  const itemComments = getItemComments(comments, 'icon', icon.name);
  const isDarkSurface = surfaceMode === 'dark';
  const effectiveColor =
    isDarkSurface && ['#111318', '#15171d'].includes(primaryColor.toLowerCase())
      ? '#f3f5f8'
      : primaryColor;
  const heroColor =
    ['#111318', '#15171d'].includes(primaryColor.toLowerCase()) && !isDarkSurface
      ? '#2864eb'
      : effectiveColor;
  const viewBoxLabel = extractSvgViewBox(icon.currentSvg);

  const handleCopySvg = async () => {
    const ok = await copyTextToClipboard(icon.currentSvg);
    if (ok) {
      onNotify?.(wt('wb.common.copied', { label: icon.name }));
    }
  };

  const handleDownloadPng = async () => {
    const ok = await downloadIconPngFile(icon.currentSvg, icon.name, 128, primaryColor, accentColor);
    if (ok) {
      onNotify?.(wt('wb.common.exportReady'));
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = commentDraft.trim();
    if (!body || submittingComment) return;
    setSubmittingComment(true);
    try {
      await onAddComment(icon.name, body);
      setCommentDraft('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const selectedCandidateVersion =
    pendingCandidate && candidateChoice === 'heavier' && pendingCandidate.heavierOption
      ? pendingCandidate.heavierOption
      : pendingCandidate?.primaryOption ?? null;

  return (
    <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col bg-transparent px-5 pt-5 pb-6 lg:w-[320px]">
      {/* Inspector Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[rgba(15,26,48,0.065)] pb-3.5">
        <div className="min-w-0">
          <h2 className="truncate text-[16.5px] font-semibold tracking-[-0.015em] text-[#151821] dark:text-foreground">
            {formatDisplayIconTitle(icon.name)}
          </h2>
          <div className="mt-0.5 truncate font-mono text-[11.5px] text-[#868e9d]">
            {icon.name}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {icon.previousVersionId ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={locked || busy || isItemLocked}
                  onClick={() => void onRestoreVersion(icon.name, icon.previousVersionId!)}
                  aria-label={wt('wb.icon.rollback')}
                  className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-white hover:text-[#151821] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Icon icon="heroicons:arrow-uturn-left" className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{wt('wb.icon.rollback')}</TooltipContent>
            </Tooltip>
          ) : null}

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                disabled={locked || busy}
                onClick={() => void onToggleLock(icon.name)}
                aria-label={isItemLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
                className={`inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  isItemLocked
                    ? 'bg-[#e8f0ff] text-[#2864eb]'
                    : 'text-[#788192] hover:bg-white hover:text-[#151821]'
                }`}
              >
                <Icon
                  icon={isItemLocked ? 'lucide:lock' : 'lucide:lock-open'}
                  className="h-3.5 w-3.5"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isItemLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Elevated Artwell Hero Preview + Multi-Size Strip (Frame 02 .artwell + .samples) */}
      <div className="border-b border-[rgba(15,26,48,0.065)] py-4">
        <div
          className={`relative grid aspect-[1.45] w-full place-items-center overflow-hidden rounded-[13px] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.058),0_2px_7px_-2px_rgba(15,26,48,0.035)] ${
            isDarkSurface ? 'bg-[#161a24]' : 'bg-white'
          }`}
          style={{
            backgroundImage: showKeylineGrid
              ? 'radial-gradient(circle, rgba(40,100,235,0.15) 0.9px, transparent 1px)'
              : undefined,
            backgroundSize: '14px 14px',
            backgroundPosition: 'center',
          }}
        >
          {showKeylineGrid ? (
            <div className="pointer-events-none absolute h-[64%] aspect-square">
              <div className="absolute inset-0 rounded-full border border-[#a6bfee]/60" />
              <div className="absolute inset-[14%] rounded-full border border-dashed border-[#a6bfee]/65" />
              <div className="absolute inset-[8%] rounded-[6px] border border-[#a6bfee]/55" />
            </div>
          ) : null}
          <IconPreviewGraphic
            svg={icon.currentSvg}
            isRasterDataUri={icon.isRasterDataUri}
            size={84}
            primaryColor={heroColor}
            accentColor={accentColor}
          />
        </div>

        <div className="mt-3.5 flex items-end justify-between px-1">
          {CANDIDATE_COMPARE_SIZES.map((px) => (
            <div key={px} className="flex flex-col items-center gap-1.5">
              <div className="grid h-11 place-items-center">
                <IconPreviewGraphic
                  svg={icon.currentSvg}
                  isRasterDataUri={icon.isRasterDataUri}
                  size={px}
                  primaryColor={heroColor}
                  accentColor={accentColor}
                />
              </div>
              <small className="font-mono text-[11px] tabular-nums text-[#7a8292]">{px}</small>
            </div>
          ))}
        </div>
      </div>

      {/* Section 1: Geometry & Appearance (Outer-spine heading + 10px pl-2.5 indented #eceff6 wells) */}
      <section className="ae-inspector-sec border-b border-[rgba(15,26,48,0.065)] py-3.5">
        <div className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923] dark:text-foreground">
          {wt('wb.icon.sectionGeometry')}
        </div>
        <div className="ae-inspector-rows flex flex-col gap-2 pl-2.5">
          <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] text-[#7a8292]">{wt('wb.icon.styleLabel')}</span>
            <div className="ae-inspector-well flex h-[31px] items-center justify-between rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px] font-medium capitalize text-[#181e29] dark:bg-surface-elevated dark:text-foreground">
              <span>{icon.style}</span>
              {icon.weight !== undefined ? (
                <span className="font-mono text-[11px] text-[#7a8292]">
                  {wt('wb.icon.strokeWeight', { weight: icon.weight.toFixed(2) })}
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] text-[#7a8292]">{wt('wb.icon.gridLabel')}</span>
            <div className="ae-inspector-well flex h-[31px] items-center justify-between rounded-[8.5px] bg-[#eceff6] px-2.5 font-mono text-[12px] text-[#181e29] dark:bg-surface-elevated dark:text-foreground">
              <span>{viewBoxLabel}</span>
              <span className="text-[11px] text-[#7a8292]">SVG</span>
            </div>
          </div>

          <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] text-[#7a8292]">{wt('wb.icon.surfaceLabel')}</span>
            <div className="flex h-[31px] items-center gap-0.5 rounded-[8.5px] bg-[#eceff6] p-[2.5px] text-[11.5px] dark:bg-surface-elevated">
              {(['light', 'dark', 'checkerboard'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeSurfaceMode(mode)}
                  aria-pressed={surfaceMode === mode}
                  className={`h-[26px] flex-1 cursor-pointer rounded-[6.5px] font-medium transition-all ${
                    surfaceMode === mode
                      ? 'bg-white text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)] dark:bg-surface dark:text-foreground'
                      : 'text-[#6c7586] hover:text-[#151923]'
                  }`}
                >
                  {wt(
                    mode === 'light'
                      ? 'wb.icon.surfaceLight'
                      : mode === 'dark'
                        ? 'wb.icon.surfaceDark'
                        : 'wb.icon.surfaceChecker',
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="flex h-[30px] items-center justify-between">
            <span className="text-[12px] text-[#7a8292]">{wt('wb.icon.keylineGrid')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={showKeylineGrid}
              onClick={() => onChangeKeylineGrid(!showKeylineGrid)}
              className={`relative h-[19px] w-[34px] cursor-pointer rounded-full transition-colors ${
                showKeylineGrid ? 'bg-[#2864eb]' : 'bg-[#d6dce8]'
              }`}
            >
              <span
                className={`absolute top-[2px] left-[2px] h-[15px] w-[15px] rounded-full bg-white shadow-xs transition-transform ${
                  showKeylineGrid ? 'translate-x-[15px]' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Optional Candidate Selector inside Inspector when pendingCandidate exists */}
      {pendingCandidate && onApproveCandidate && selectedCandidateVersion ? (
        <section className="ae-inspector-sec border-b border-[rgba(15,26,48,0.065)] py-3.5">
          <div className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923] dark:text-foreground">
            {wt('wb.icon.sectionCandidates')}
          </div>
          <div className="ae-inspector-rows flex flex-col gap-2 pl-2.5">
            <div className="flex h-[31px] items-center gap-0.5 rounded-[8.5px] bg-[#eceff6] p-[2.5px] text-[11.5px] dark:bg-surface-elevated">
              <button
                type="button"
                onClick={() => setCandidateChoice('primary')}
                aria-pressed={candidateChoice === 'primary'}
                className={`h-[26px] flex-1 cursor-pointer rounded-[6.5px] font-medium ${
                  candidateChoice === 'primary'
                    ? 'bg-white text-[#151923] shadow-2xs'
                    : 'text-[#6c7586]'
                }`}
              >
                {wt('wb.icon.colCandidate')}
              </button>
              {pendingCandidate.heavierOption ? (
                <button
                  type="button"
                  onClick={() => setCandidateChoice('heavier')}
                  aria-pressed={candidateChoice === 'heavier'}
                  className={`h-[26px] flex-1 cursor-pointer rounded-[6.5px] font-medium ${
                    candidateChoice === 'heavier'
                      ? 'bg-white text-[#151923] shadow-2xs'
                      : 'text-[#6c7586]'
                  }`}
                >
                  {wt('wb.icon.colHeavier', {
                    width: (pendingCandidate.heavierOption.addedWidth ?? 0.35).toFixed(2),
                  })}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              disabled={locked || busy || isItemLocked}
              onClick={() =>
                void onApproveCandidate(icon.name, selectedCandidateVersion.versionId)
              }
              className="inline-flex h-[32px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#e8f0ff] text-[12px] font-semibold text-[#2864eb] hover:bg-[#dce8ff] disabled:opacity-45"
            >
              <Icon icon="heroicons:check" className="h-3.5 w-3.5" />
              <span>{wt('wb.icon.approveOne')}</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Section 2: Export & Delivery */}
      <section className="ae-inspector-sec border-b border-[rgba(15,26,48,0.065)] py-3.5">
        <div className="ae-inspector-sectitle mb-2.5 text-[12.5px] font-semibold text-[#151923] dark:text-foreground">
          {wt('wb.icon.sectionExport')}
        </div>
        <div className="ae-inspector-rows flex flex-col gap-2 pl-2.5">
          <button
            type="button"
            onClick={() => void handleCopySvg()}
            className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9.5px] bg-[#2864eb] text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(20,56,145,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] transition-colors hover:bg-[#1e54d4]"
          >
            <Icon icon="lucide:copy" className="h-3.5 w-3.5" />
            <span>{wt('wb.icon.copySvg')}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => downloadIconSvgFile(icon.currentSvg, icon.name, primaryColor, accentColor)}
              className="inline-flex h-[31px] cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2 text-[11.5px] font-medium text-[#242b38] transition-colors hover:bg-[#e2e7f1] dark:bg-surface-elevated dark:text-foreground"
            >
              <Icon icon="heroicons:arrow-down-tray" className="h-3.5 w-3.5" />
              <span>{wt('wb.icon.downloadSvg')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPng()}
              className="inline-flex h-[31px] cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2 text-[11.5px] font-medium text-[#242b38] transition-colors hover:bg-[#e2e7f1] dark:bg-surface-elevated dark:text-foreground"
            >
              <Icon icon="lucide:image" className="h-3.5 w-3.5" />
              <span>{wt('wb.icon.downloadPng')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Folds: SVG Markup & Version History */}
      <div className="border-b border-[rgba(15,26,48,0.065)]">
        <button
          type="button"
          onClick={() => setShowRawSvg((prev) => !prev)}
          className="flex h-10 w-full cursor-pointer items-center justify-between text-left text-[12.5px] font-semibold text-[#151923] dark:text-foreground"
        >
          <span>{wt('wb.icon.rawSvg')}</span>
          <Icon
            icon={showRawSvg ? 'heroicons:chevron-down' : 'heroicons:chevron-right'}
            className="h-3.5 w-3.5 text-[#838b99]"
          />
        </button>
        {showRawSvg ? (
          <div className="pb-3 pl-2.5">
            <pre className="max-h-36 overflow-auto rounded-[9.5px] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#5c6577] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.06)] dark:bg-surface">
              {icon.currentSvg}
            </pre>
          </div>
        ) : null}
      </div>

      {icon.history.length > 0 ? (
        <div className="border-b border-[rgba(15,26,48,0.065)]">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="flex h-10 w-full cursor-pointer items-center justify-between text-left text-[12.5px] font-semibold text-[#151923] dark:text-foreground"
          >
            <span>{wt('wb.icon.historyTitle', { count: icon.history.length })}</span>
            <Icon
              icon={showHistory ? 'heroicons:chevron-down' : 'heroicons:chevron-right'}
              className="h-3.5 w-3.5 text-[#838b99]"
            />
          </button>
          {showHistory ? (
            <div className="space-y-1.5 pb-3 pl-2.5">
              {icon.history.map((ver, idx) => {
                const isActive =
                  ver.versionId === icon.currentVersionId ||
                  (!icon.currentVersionId && idx === icon.history.length - 1);
                return (
                  <div
                    key={ver.versionId}
                    className={`flex items-center justify-between gap-2 rounded-[8.5px] px-2.5 py-1.5 text-[11.5px] ${
                      isActive
                        ? 'bg-[#e8f0ff] text-[#2864eb]'
                        : 'bg-[#eceff6] text-[#242b38] dark:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {ver.svg ? (
                        <IconPreviewGraphic
                          svg={ver.svg}
                          isRasterDataUri={ver.isRasterDataUri}
                          size={16}
                          primaryColor={isActive ? '#2864eb' : primaryColor}
                          accentColor={accentColor}
                        />
                      ) : null}
                      <span className="truncate font-mono text-[11px]">
                        {ver.versionId.slice(0, 12)}
                      </span>
                    </div>
                    {isActive ? (
                      <span className="text-[10.5px] font-semibold">{wt('wb.icon.currentTag')}</span>
                    ) : (
                      <button
                        type="button"
                        disabled={locked || busy || isItemLocked}
                        onClick={() => void onRestoreVersion(icon.name, ver.versionId)}
                        className="cursor-pointer rounded-[6px] bg-white px-2 py-0.5 text-[11px] font-medium text-[#242b38] shadow-2xs hover:text-[#2864eb] disabled:opacity-45"
                      >
                        {wt('wb.icon.useVersion')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Section 3: Pinpoint Comments */}
      <section className="ae-inspector-sec pt-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="ae-inspector-sectitle inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#151923] dark:text-foreground">
            <span>{wt('wb.common.comments')}</span>
            {itemComments.length > 0 ? (
              <span className="rounded-full bg-[#e8eefc] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#2864eb]">
                {itemComments.length}
              </span>
            ) : null}
          </span>
          {onOpenCommentsDrawer && itemComments.length > 0 ? (
            <button
              type="button"
              onClick={onOpenCommentsDrawer}
              className="cursor-pointer text-[11.5px] font-medium text-[#2864eb] hover:underline"
            >
              {wt('wb.common.openDrawer')}
            </button>
          ) : null}
        </div>

        <div className="ae-inspector-rows flex flex-col gap-2 pl-2.5">
          {itemComments.length === 0 ? (
            <p className="text-[11.5px] text-[#868e9d]">{wt('wb.common.noComments')}</p>
          ) : (
            <div className="max-h-32 space-y-1.5 overflow-y-auto">
              {itemComments.map((comment) => {
                const highlighted = comment.id === highlightedCommentId;
                return (
                  <div
                    key={comment.id}
                    className={`rounded-[8.5px] p-2 text-[12px] ${
                      highlighted
                        ? 'bg-[#e8f0ff] text-[#151923] ring-1 ring-[#2864eb]/35'
                        : 'bg-[#eceff6] text-[#252d3c] dark:bg-surface-elevated dark:text-foreground'
                    } ${comment.status === 'resolved' ? 'opacity-60' : ''}`}
                  >
                    <p className="whitespace-pre-wrap">{comment.body}</p>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSubmitComment} className="space-y-1.5">
            <div className="rounded-[8.5px] bg-[#eceff6] p-2 transition-shadow focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb] dark:bg-surface-elevated">
              <textarea
                rows={2}
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder={wt('wb.common.commentPlaceholder')}
                disabled={busy || submittingComment}
                className="w-full resize-none bg-transparent text-[12px] text-[#181e29] placeholder:text-[#8f97a7] focus:outline-none dark:text-foreground"
              />
            </div>
            <button
              type="submit"
              disabled={!commentDraft.trim() || busy || submittingComment}
              className="inline-flex h-[30px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8.5px] bg-[#eceff6] text-[12px] font-medium text-[#242b38] transition-colors hover:bg-[#e2e7f1] enabled:bg-[#2864eb] enabled:font-semibold enabled:text-white enabled:hover:bg-[#1e54d4] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Icon icon="lucide:message-circle-more" className="h-3.5 w-3.5" />
              <span>{wt('wb.common.addComment')}</span>
            </button>
          </form>
        </div>
      </section>
    </aside>
  );
};
