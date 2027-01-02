import React, { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import type { CommentItem } from '@antielement/shared';
import { Input } from '../../components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Switch } from '../../components/ui/switch';
import { copyTextToClipboard, getItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  CANDIDATE_COMPARE_SIZES,
  downloadIconPngFile,
  downloadIconSvgFile,
  formatDisplayIconTitle,
  formatIconStyleLabel,
  type IconSurfaceMode,
  type NormalizedIconCandidate,
  type NormalizedIconEntry,
} from './iconHelpers';
import { IconPreviewGraphic } from './CandidateReviewStage';

const INSPECTOR_PRESET_COLORS = [
  '#2864eb',
  '#15171d',
  '#765bed',
  '#118d75',
  '#545f73',
  '#e11d48',
  '#d97706',
];

interface IconInspectorDrawerProps {
  icon: NormalizedIconEntry | null;
  pendingCandidate?: NormalizedIconCandidate | null;
  pendingCandidatesCount: number;
  isItemLocked: boolean;
  locked: boolean;
  busy: boolean;
  inspectorColor: string;
  accentColor: string;
  surfaceMode: IconSurfaceMode;
  showBlueprintGuides: boolean;
  copiedPrompt: boolean;
  hasIcons: boolean;
  comments: CommentItem[];
  highlightedCommentId?: string | null;
  onChangeInspectorColor: (next: string) => void;
  onChangeAccentColor: (next: string) => void;
  onChangeBlueprintGuides: (next: boolean) => void;
  onToggleLock: (iconName: string) => Promise<void>;
  onRestoreVersion: (iconName: string, versionId: string) => Promise<void>;
  onOpenCandidateModal: () => void;
  onClickUpload: () => void;
  onCopyPrompt: () => void;
  onClickExport: () => void;
  onAddComment: (iconName: string, text: string) => Promise<void>;
  onOpenCommentsDrawer?: () => void;
  onNotify?: (message: string) => void;
}

export const IconInspectorDrawer: React.FC<IconInspectorDrawerProps> = ({
  icon,
  pendingCandidate = null,
  pendingCandidatesCount,
  isItemLocked,
  locked,
  busy,
  inspectorColor,
  accentColor,
  surfaceMode,
  showBlueprintGuides,
  copiedPrompt,
  hasIcons,
  comments,
  highlightedCommentId,
  onChangeInspectorColor,
  onChangeAccentColor,
  onChangeBlueprintGuides,
  onToggleLock,
  onRestoreVersion,
  onOpenCandidateModal,
  onClickUpload,
  onCopyPrompt,
  onClickExport,
  onAddComment,
  onOpenCommentsDrawer,
  onNotify,
}) => {
  const { locale, wt } = useWorkbenchText();
  const isZh = locale === 'zh-CN';

  const [showRawSvg, setShowRawSvg] = useState(false);
  const [showCommentsSection, setShowCommentsSection] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);

  const itemComments = icon ? getItemComments(comments, 'icon', icon.name) : [];

  useEffect(() => {
    if (highlightedCommentId && itemComments.some((c) => c.id === highlightedCommentId)) {
      setShowCommentsSection(true);
    }
  }, [highlightedCommentId, itemComments]);

  if (!icon) {
    return (
      <aside className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col bg-transparent px-6 pt-8 pb-7 lg:w-[320px]">
        <div className="flex h-[40px] items-center justify-between">
          <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#151821] dark:text-foreground">
            {wt('wb.icon.inspectorTitle')}
          </h2>
        </div>
        <div className="my-auto py-12 text-center text-[13px] leading-relaxed text-[#7c8494]">
          {wt('wb.common.noSelection')}
        </div>
      </aside>
    );
  }

  const isDarkSurface = surfaceMode === 'dark';
  const effectivePreviewInk =
    isDarkSurface && ['#111318', '#15171d'].includes(inspectorColor.toLowerCase())
      ? '#f3f5f8'
      : inspectorColor;

  const handleCopySvg = async () => {
    const ok = await copyTextToClipboard(icon.currentSvg);
    if (ok) {
      setCopiedSvg(true);
      onNotify?.(wt('wb.common.copied', { label: icon.name }));
      window.setTimeout(() => setCopiedSvg(false), 1600);
    }
  };

  const handleDownloadPng = async () => {
    const ok = await downloadIconPngFile(icon.currentSvg, icon.name, 128, inspectorColor, accentColor);
    if (ok) onNotify?.(wt('wb.common.exportReady'));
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

  const menuRowCls =
    'flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] disabled:cursor-not-allowed disabled:opacity-45';

  return (
    <aside
      data-icon-key={icon.name}
      className="ae-layered-inspector ae-scroll-y flex w-full shrink-0 flex-col bg-transparent px-6 pt-8 pb-7 lg:w-[320px]"
    >
      {/* Inspector Header: Clean Capitalized Title on left + ··· Popover on right */}
      <div className="mb-5 flex h-[40px] items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            title={icon.name}
            className="truncate text-[19px] font-semibold tracking-[-0.02em] text-[#151821] dark:text-foreground"
          >
            {formatDisplayIconTitle(icon.name)}
          </h2>
          {isItemLocked ? (
            <span
              title={wt('wb.common.lockedBadge')}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8f0ff] text-[#2864eb]"
            >
              <Icon icon="vibit-solid:lock" className="h-3 w-3" />
            </span>
          ) : null}
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={isZh ? '更多图标操作' : 'More icon actions'}
              className="-mr-1.5 inline-grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-[10px] text-[#5d6471] transition-colors hover:bg-[#111827]/[0.05] hover:text-[#15171d] data-[state=open]:bg-[#2864eb]/[0.08] data-[state=open]:text-[#2864eb]"
            >
              <Icon icon="vibit-solid:more" className="h-5 w-5" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-56 rounded-[16px] border border-[rgba(20,31,53,0.08)] bg-white p-1.5 text-[#15171d] shadow-[0_12px_35px_rgba(17,28,52,0.14),0_1px_3px_rgba(24,34,57,0.05)]"
          >
            <button
              type="button"
              onClick={onOpenCandidateModal}
              className="flex h-[34px] w-full cursor-pointer items-center justify-between rounded-[10px] px-3 text-left text-[13px] font-medium text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon icon="vibit-solid:layers" className="h-4 w-4 text-[#555d6d]" />
                <span>{isZh ? '对比候选图标' : 'Compare Versions'}</span>
              </span>
              {pendingCandidate || pendingCandidatesCount > 0 ? (
                <span className="rounded-full bg-[#2864eb] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  {pendingCandidatesCount || 1}
                </span>
              ) : null}
            </button>

            <button type="button" disabled={locked || busy} onClick={() => void onToggleLock(icon.name)} className={menuRowCls}>
              <Icon icon={isItemLocked ? 'vibit-solid:unlock' : 'vibit-solid:lock'} className="h-4 w-4 text-[#555d6d]" />
              <span>{isItemLocked ? wt('wb.common.unlockItem') : wt('wb.common.lockItem')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCommentsSection((prev) => !prev)}
              className="flex h-[34px] w-full cursor-pointer items-center justify-between rounded-[10px] px-3 text-left text-[13px] text-[#242b38] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon icon="vibit-solid:comment" className="h-4 w-4 text-[#555d6d]" />
                <span>{wt('wb.common.addComment')}</span>
              </span>
              {itemComments.length > 0 ? (
                <span className="font-mono text-[11px] text-[#2864eb]">{itemComments.length}</span>
              ) : null}
            </button>

            {icon.previousVersionId ? (
              <button
                type="button"
                disabled={locked || busy || isItemLocked}
                onClick={() => void onRestoreVersion(icon.name, icon.previousVersionId!)}
                className={menuRowCls}
              >
                <Icon icon="vibit-solid:undo" className="h-4 w-4 text-[#555d6d]" />
                <span>{wt('wb.icon.rollback')}</span>
              </button>
            ) : null}

            <hr className="my-1 border-t border-[#e9ebf0]" />

            <button
              type="button"
              onClick={() => downloadIconSvgFile(icon.currentSvg, icon.name, inspectorColor, accentColor)}
              className={menuRowCls}
            >
              <Icon icon="vibit-solid:download" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.icon.downloadSvg')}</span>
            </button>
            <button type="button" onClick={() => void handleDownloadPng()} className={menuRowCls}>
              <Icon icon="vibit-solid:capture" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.icon.downloadPng')}</span>
            </button>

            <hr className="my-1 border-t border-[#e9ebf0]" />

            <button type="button" disabled={locked || busy} onClick={onClickUpload} className={menuRowCls}>
              <Icon icon="vibit-solid:export" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.icon.uploadSvgs')}</span>
            </button>
            <button type="button" onClick={onCopyPrompt} className={menuRowCls}>
              <Icon icon={copiedPrompt ? 'vibit-solid:check' : 'vibit-solid:spark'} className="h-4 w-4 text-[#2864eb]" />
              <span>{copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}</span>
            </button>
            <button type="button" disabled={busy || !hasIcons} onClick={onClickExport} className={menuRowCls}>
              <Icon icon="vibit-solid:archive" className="h-4 w-4 text-[#555d6d]" />
              <span>{wt('wb.common.exportZip')}</span>
            </button>
          </PopoverContent>
        </Popover>
      </div>

      {/* Large Square Blueprint Construction Stage (.artwell) */}
      <div
        className={`relative grid aspect-square w-full shrink-0 place-items-center overflow-hidden rounded-[16px] border shadow-[0_2px_7px_-2px_rgba(15,26,48,0.035)] ${
          isDarkSurface ? 'border-white/10 bg-[#161a24]' : 'border-[#e7ebf3] bg-white'
        }`}
        style={
          showBlueprintGuides
            ? {
                backgroundImage:
                  'radial-gradient(circle, rgba(40,100,235,0.16) 0.85px, transparent 1px)',
                backgroundSize: '14px 14px',
                backgroundPosition: 'center',
              }
            : undefined
        }
      >
        {showBlueprintGuides ? (
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-[#b9cdf5]"
          >
            {/* Corner-to-corner diagonals & center crosshairs */}
            <line x1="0" y1="0" x2="100" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="100" y1="0" x2="0" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="50" y1="0" x2="50" y2="100" stroke="currentColor" strokeWidth="0.4" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" strokeWidth="0.4" />
            {/* Full-bleed keyline grid rails */}
            <line x1="25" y1="0" x2="25" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="75" y1="0" x2="75" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="0" y1="25" x2="100" y2="25" stroke="currentColor" strokeWidth="0.45" />
            <line x1="0" y1="75" x2="100" y2="75" stroke="currentColor" strokeWidth="0.45" />
            {/* Outer & dashed inner keyline circles */}
            <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="0.48" />
            <circle
              cx="50"
              cy="50"
              r="21"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.45"
              strokeDasharray="1.8 1.8"
            />
          </svg>
        ) : null}

        <div className="relative z-10">
          <IconPreviewGraphic
            svg={icon.currentSvg}
            isRasterDataUri={icon.isRasterDataUri}
            size={112}
            primaryColor={effectivePreviewInk}
            accentColor={accentColor}
          />
        </div>
      </div>

      {/* 5-Size Optical Scale Strip (16  20  24  32  48) */}
      <div className="flex items-end justify-between border-b border-[#e8ebf2] px-1 pt-5 pb-5 dark:border-border">
        {CANDIDATE_COMPARE_SIZES.map((px) => (
          <div key={px} className="flex flex-col items-center gap-2">
            <div className="grid h-12 place-items-center">
              <IconPreviewGraphic
                svg={icon.currentSvg}
                isRasterDataUri={icon.isRasterDataUri}
                size={px}
                primaryColor={effectivePreviewInk}
                accentColor={accentColor}
              />
            </div>
            <small className="font-mono text-[12px] font-normal tabular-nums text-[#707784]">
              {px}
            </small>
          </div>
        ))}
      </div>

      {/* Clean Property Rows: 样式 / 预览颜色 / 参考线 */}
      <div className="py-4">
        <div className="flex h-[38px] items-center justify-between text-[13.5px]">
          <span className="text-[#707784]">{isZh ? '样式' : 'Style'}</span>
          <span className="font-medium text-[#15171d] dark:text-foreground">
            {formatIconStyleLabel(icon.style, isZh)}
          </span>
        </div>

        <div className="flex h-[38px] items-center justify-between text-[13.5px]">
          <span className="text-[#707784]">{isZh ? '预览颜色' : 'Preview Color'}</span>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="-mr-2 inline-flex h-[32px] cursor-pointer items-center gap-2 rounded-[10px] px-2 text-[13.5px] font-medium text-[#15171d] transition-colors hover:bg-white dark:text-foreground"
              >
                <span
                  className="h-4 w-4 rounded-[5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)]"
                  style={{ backgroundColor: inspectorColor }}
                />
                <span className="font-mono text-[13px] font-medium">
                  {inspectorColor.toUpperCase()}
                </span>
                <Icon icon="vibit-solid:chevron-down" className="h-3.5 w-3.5 text-[#8a909b]" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-60 space-y-2.5 rounded-[15px] border border-[rgba(20,31,53,0.08)] bg-white p-3.5 shadow-[0_12px_35px_rgba(17,28,52,0.14)]"
            >
              <div className="text-[12px] font-semibold text-[#15171d]">
                {isZh ? '预览颜色' : 'Preview Color'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INSPECTOR_PRESET_COLORS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeInspectorColor(preset)}
                    className={`h-6 w-6 cursor-pointer rounded-[6px] transition-transform hover:scale-105 ${
                      inspectorColor.toLowerCase() === preset.toLowerCase()
                        ? 'ring-2 ring-[#2864eb] ring-offset-1'
                        : 'shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]'
                    }`}
                    style={{ backgroundColor: preset }}
                    aria-label={preset}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(inspectorColor) ? inspectorColor : '#2864eb'}
                  onChange={(e) => onChangeInspectorColor(e.target.value)}
                  className="h-8 w-9 cursor-pointer rounded-[7px] border border-[#dfe3ec] bg-white p-0.5"
                />
                <Input
                  value={inspectorColor.toUpperCase()}
                  onChange={(e) => onChangeInspectorColor(e.target.value)}
                  className="h-8 font-mono text-[12px]"
                />
              </div>
              {icon.style === 'duotone' ? (
                <div className="border-t border-[#e9ebf0] pt-2">
                  <div className="mb-1 text-[11.5px] text-[#707784]">
                    {wt('wb.icon.accentColor')}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : '#2864eb'}
                      onChange={(e) => onChangeAccentColor(e.target.value)}
                      className="h-7 w-8 cursor-pointer rounded-[6px] border border-[#dfe3ec] bg-white p-0.5"
                    />
                    <Input
                      value={accentColor.toUpperCase()}
                      onChange={(e) => onChangeAccentColor(e.target.value)}
                      className="h-7 font-mono text-[11.5px]"
                    />
                  </div>
                </div>
              ) : null}
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex h-[38px] items-center justify-between text-[13.5px]">
          <span className="text-[#707784]">{isZh ? '参考线' : 'Guides'}</span>
          <Switch
            checked={showBlueprintGuides}
            onCheckedChange={onChangeBlueprintGuides}
            aria-label={isZh ? '参考线' : 'Guides'}
            className="data-[state=checked]:bg-[#2864eb]"
          />
        </div>
      </div>

      {/* Full-Width #2864eb Rounded Pill CTA: [📋 复制 SVG] */}
      <button
        type="button"
        onClick={() => void handleCopySvg()}
        className="inline-flex h-[38px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[13px] bg-[#2864eb] text-[13.5px] font-semibold text-white shadow-[0_1px_2px_rgba(20,56,145,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#1e54d4] active:scale-[0.985]"
      >
        <Icon icon={copiedSvg ? 'vibit-solid:check' : 'vibit-solid:copy'} className="h-4 w-4" />
        <span>{copiedSvg ? (isZh ? '已复制 SVG' : 'Copied SVG') : wt('wb.icon.copySvg')}</span>
      </button>

      {/* Bottom Collapsible & Modal Action Rows (.folds): SVG 源码 > & 版本记录 > */}
      <div className="mt-5">
        <div className="border-t border-[#e8ebf2] dark:border-border">
          <button
            type="button"
            onClick={() => setShowRawSvg((prev) => !prev)}
            className="flex h-[44px] w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-medium text-[#3b4252] transition-colors hover:text-[#15171d] dark:text-foreground"
          >
            <span>{wt('wb.icon.rawSvg')}</span>
            <Icon
              icon={showRawSvg ? 'vibit-solid:chevron-down' : 'vibit-solid:chevron-right'}
              className="h-4 w-4 text-[#838b99]"
            />
          </button>
          {showRawSvg ? (
            <div className="pb-3">
              <pre className="max-h-40 overflow-auto rounded-[11px] border border-[rgba(15,26,48,0.06)] bg-white p-3 font-mono text-[11px] leading-relaxed text-[#5c6577] dark:bg-surface">
                {icon.currentSvg}
              </pre>
            </div>
          ) : null}
        </div>

        <div className="border-t border-[#e8ebf2] dark:border-border">
          <button
            type="button"
            onClick={onOpenCandidateModal}
            className="flex h-[44px] w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-medium text-[#3b4252] transition-colors hover:text-[#15171d] dark:text-foreground"
          >
            <span className="inline-flex items-center gap-2">
              <span>{isZh ? '版本记录' : 'Version History'}</span>
              {pendingCandidate || pendingCandidatesCount > 0 ? (
                <span className="rounded-full bg-[#2864eb] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  {pendingCandidatesCount || 1}
                </span>
              ) : null}
            </span>
            <Icon icon="vibit-solid:chevron-right" className="h-4 w-4 text-[#838b99]" />
          </button>
        </div>

        {/* Pinpoint Comments fold (shown when icon has comments or opened from ··· menu) */}
        {showCommentsSection || itemComments.length > 0 ? (
          <div className="border-t border-[#e8ebf2] pt-3 dark:border-border">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[#151923]">
                {wt('wb.common.comments')} ({itemComments.length})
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
            {itemComments.length > 0 ? (
              <div className="mb-2 max-h-28 space-y-1.5 overflow-y-auto">
                {itemComments.map((comment) => (
                  <div
                    key={comment.id}
                    className={`rounded-[9px] px-2.5 py-2 text-[12px] ${
                      comment.id === highlightedCommentId
                        ? 'bg-[#e8f0ff] text-[#151923] ring-1 ring-[#2864eb]/35'
                        : 'bg-white text-[#252d3c] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.06)]'
                    }`}
                  >
                    {comment.body}
                  </div>
                ))}
              </div>
            ) : null}
            <form onSubmit={handleSubmitComment} className="flex items-center gap-1.5">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder={wt('wb.common.commentPlaceholder')}
                disabled={busy || submittingComment}
                className="h-8 min-w-0 flex-1 rounded-[9px] bg-white px-2.5 text-[12px] text-[#15171d] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.08)] focus:ring-[1.5px] focus:ring-[#2864eb] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentDraft.trim() || busy || submittingComment}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-[#2864eb] px-2.5 text-[12px] font-semibold text-white hover:bg-[#1e54d4] disabled:opacity-45"
              >
                <Icon icon="lucide:send-horizontal" className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </aside>
  );
};
