import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type { ArtifactKind, CommentAnchor, CommentItem } from '@antielement/shared';
import { useI18n } from '../i18n';
import { getShortcutLabel } from '../lib/platform';
import {
  extractMotionNoteDisplay,
  formatMotionAnchorForAiPrompt,
} from './notesMotionFormatting';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export interface NotesDrawerProps {
  projectId: string;
  projectName: string;
  artifactId: string;
  artifactTitle: string;
  artifactKind?: ArtifactKind;
  comments: CommentItem[];
  showOpen: boolean;
  showResolved: boolean;
  highlightedCommentId: string | null;
  onClose: () => void;
  onToggleShowOpen: () => void;
  onToggleShowResolved: () => void;
  onSelectComment: (comment: CommentItem) => void;
  onToggleCommentStatus: (comment: CommentItem) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onReplyOrCreate?: (input: {
    targetComment: CommentItem | null;
    anchor: CommentAnchor;
    body: string;
  }) => Promise<void> | void;
}

interface LocalFollowUpReply {
  id: string;
  body: string;
  timeLabel: string;
}

function formatCommentAnchorForPrompt(c: CommentItem): string {
  const motionPrompt = formatMotionAnchorForAiPrompt(c);
  if (motionPrompt) return motionPrompt;
  const parts: string[] = [];
  if (c.anchor.kind && c.anchor.kind !== 'element') parts.push(`anchorKind="${c.anchor.kind}"`);
  if (c.anchor.itemKey) parts.push(`itemKey=${JSON.stringify(c.anchor.itemKey)}`);
  if (c.anchor.variantKey) parts.push(`variantKey=${JSON.stringify(c.anchor.variantKey)}`);
  if (c.anchor.label && c.anchor.label !== c.anchor.itemKey) {
    parts.push(`label=${JSON.stringify(c.anchor.label)}`);
  }
  if (c.anchor.frameId) parts.push(`frame="${c.anchor.frameId}"`);
  if (c.anchor.dcId) parts.push(`data-dc-id="${c.anchor.dcId}"`);
  else if (c.anchor.selector) parts.push(c.anchor.selector);
  else if (!c.anchor.itemKey) {
    parts.push(`${Math.round(c.anchor.xRatio * 100)}%,${Math.round(c.anchor.yRatio * 100)}%`);
  }
  return parts.join(' ');
}

function formatCommentAnchorParts(c: CommentItem): { primary: string; secondary: string | null } {
  const motionDisplay = extractMotionNoteDisplay(c);
  if (motionDisplay) {
    return {
      primary: motionDisplay.badgeTargetText || 'Motion',
      secondary: motionDisplay.timecodeLabel,
    };
  }
  const { kind, itemKey, variantKey, label, frameId, dcId, selector } = c.anchor;
  if ((kind && kind !== 'element') || itemKey) {
    const kindPrefix = kind === 'logo-variant' ? 'logo' : (kind ?? 'item');
    const targetName = label || itemKey || 'item';
    const variantSuffix = variantKey && !targetName.includes(variantKey) ? ` (${variantKey})` : '';
    return { primary: `${targetName}${variantSuffix}`, secondary: kindPrefix };
  }
  const target = label || (dcId ? `#${dcId}` : selector && selector !== 'frame' ? selector : null);
  if (target) return { primary: target, secondary: frameId || null };
  return { primary: frameId || 'canvas', secondary: null };
}

function formatShortTime(isoString?: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

async function writeClipboardSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

export const NotesDrawer: React.FC<NotesDrawerProps> = ({
  projectId,
  projectName,
  artifactId,
  artifactTitle,
  artifactKind,
  comments,
  showOpen,
  showResolved,
  highlightedCommentId,
  onClose,
  onToggleShowOpen,
  onToggleShowResolved,
  onSelectComment,
  onToggleCommentStatus,
  onDeleteComment,
  onReplyOrCreate,
}) => {
  const { t } = useI18n();
  const [busyCommentId, setBusyCommentId] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [draftReply, setDraftReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [localReplies, setLocalReplies] = useState<Record<string, LocalFollowUpReply[]>>({});

  const indexedComments = useMemo(
    () => comments.map((comment, idx) => ({ comment, displayIndex: idx + 1 })),
    [comments],
  );
  const openComments = useMemo(() => comments.filter((c) => c.status === 'open'), [comments]);
  const openCount = openComments.length;
  const resolvedCount = comments.length - openCount;
  const activeTab: 'open' | 'resolved' = showResolved && !showOpen ? 'resolved' : 'open';

  const handleSelectTab = (tab: 'open' | 'resolved') => {
    if (tab === 'open') {
      if (!showOpen) onToggleShowOpen();
      if (showResolved) onToggleShowResolved();
    } else {
      if (!showResolved) onToggleShowResolved();
      if (showOpen) onToggleShowOpen();
    }
  };

  const visibleComments = useMemo(
    () =>
      indexedComments.filter(({ comment }) =>
        activeTab === 'resolved' ? comment.status === 'resolved' : comment.status === 'open',
      ),
    [indexedComments, activeTab],
  );

  const activeThreadEntry = useMemo(() => {
    if (highlightedCommentId) {
      const found = visibleComments.find(({ comment }) => comment.id === highlightedCommentId);
      if (found) return found;
    }
    return visibleComments[0] ?? null;
  }, [visibleComments, highlightedCommentId]);

  const toggleStatus = async (comment: CommentItem) => {
    setBusyCommentId(comment.id);
    try {
      await onToggleCommentStatus(comment);
    } finally {
      setBusyCommentId(null);
    }
  };

  const handleCopyPromptForAi = async () => {
    if (openComments.length === 0) return;
    const lines = openComments.map((c, idx) => {
      const followUps = localReplies[c.id] ?? [];
      const followUpSuffix =
        followUps.length > 0 ? ` (Follow-up: ${followUps.map((r) => r.body).join(' / ')})` : '';
      return `${idx + 1}. [project="${projectId}" artifact="${artifactId}" ${formatCommentAnchorForPrompt(c)} commentId="${c.id}"]: ${c.body}${followUpSuffix}`;
    });
    const isMotionPrompt =
      artifactKind === 'motion' || openComments.some((c) => Boolean(c.anchor.motion));
    const header = t(isMotionPrompt ? 'notes.copyMotionPromptHeader' : 'notes.copyPromptHeader', {
      projectName,
      projectId,
      artifactId,
    });
    if (await writeClipboardSafe(`${header}\n\n${lines.join('\n')}`)) {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    }
  };

  const handleSendReply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draftReply.trim();
    if (!trimmed || sendingReply) return;
    const targetComment = activeThreadEntry?.comment ?? null;
    const anchor: CommentAnchor = targetComment?.anchor ?? { xRatio: 0.5, yRatio: 0.5 };

    setSendingReply(true);
    try {
      if (onReplyOrCreate) {
        await onReplyOrCreate({ targetComment, anchor, body: trimmed });
      } else if (targetComment) {
        const timeLabel = formatShortTime(new Date().toISOString());
        setLocalReplies((prev) => ({
          ...prev,
          [targetComment.id]: [
            ...(prev[targetComment.id] ?? []),
            { id: `rep-${Date.now()}`, body: trimmed, timeLabel },
          ],
        }));
      } else {
        const header = t('notes.copyPromptHeader', { projectName, projectId, artifactId });
        if (
          await writeClipboardSafe(
            `${header}\n\n1. [project="${projectId}" artifact="${artifactId}"]: ${trimmed}`,
          )
        ) {
          setCopiedPrompt(true);
          window.setTimeout(() => setCopiedPrompt(false), 2200);
        }
      }
      setDraftReply('');
    } finally {
      setSendingReply(false);
    }
  };

  const authorDefaultLabel = t('notes.authorDefault');
  const authorInitial = (authorDefaultLabel.trim()[0] || 'R').toUpperCase();
  const youLabel = t('notes.authorYou');
  const youInitial = (youLabel.trim()[0] || 'Y').toUpperCase();

  return (
    <aside
      aria-label={t('notes.asideAria')}
      onPointerDown={(e) => e.stopPropagation()}
      className="flex h-full w-[320px] shrink-0 flex-col overflow-hidden bg-gradient-to-b from-[#f8f9fc] to-[#f7f8fb] text-[#181d27]"
    >
      {/* Header: Bold 评论 + [未解决 | 已解决] Segmented Pill + × Close Button */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-900/[0.06] px-[18px] pt-[14px] pb-3">
        <span className="text-[15px] font-semibold tracking-[-0.012em] text-[#151821]">
          {t('notes.title')}
        </span>

        <div className="flex items-center gap-1.5">
          <div
            role="tablist"
            aria-label={t('notes.visibilityGroupAria')}
            className="inline-flex h-[28px] items-center gap-0.5 rounded-[8px] bg-[#eceff5] p-[2px]"
          >
            {(
              [
                { id: 'open', label: t('notes.statusOpen'), count: openCount },
                { id: 'resolved', label: t('notes.statusResolved'), count: resolvedCount },
              ] as const
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`inline-flex h-[24px] cursor-pointer items-center gap-1 rounded-[6px] px-2.5 text-[11.5px] transition-all ${
                    isSelected
                      ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_2.5px_rgba(15,26,48,0.08)]'
                      : 'font-medium text-[#6c7587] hover:text-[#151923]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10.5px] tabular-nums ${
                      isSelected ? 'font-semibold text-[#2864eb]' : 'text-[#8a93a4]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('notes.closeAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#eceff5] hover:text-[#151821]"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Secondary Bar: Artifact subtitle + 复制给 AI pill button */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-900/[0.06] px-[18px] py-2.5">
        <div className="min-w-0 truncate text-[11.5px] text-[#838c9e]">
          {artifactTitle || t('notes.fallbackSubtitle')}
          {' · '}
          {openCount > 0 ? t('notes.openCount', { count: openCount }) : t('notes.allDone')}
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              disabled={openCount === 0}
              onClick={() => void handleCopyPromptForAi()}
              className={`inline-flex h-[28px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-[11.5px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 ${
                copiedPrompt
                  ? 'bg-[#eef3ff] text-[#2864eb]'
                  : 'bg-[#eceff6] text-[#2b3445] hover:bg-[#e5ecfc] hover:text-[#2864eb]'
              }`}
            >
              <Icon
                icon={copiedPrompt ? 'heroicons:check' : 'lucide:copy'}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span>{copiedPrompt ? t('notes.copiedForAiShort') : t('notes.copyForAiShort')}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('notes.copyForAiTooltip')}</TooltipContent>
        </Tooltip>
      </div>

      {/* Scrollable Thread Cards */}
      <div className="ae-scroll-y min-h-0 flex-1 space-y-2.5 px-[18px] py-3">
        {visibleComments.length === 0 ? (
          <div className="rounded-[12px] bg-[#eef1f7]/65 px-4 py-7 text-center">
            {activeTab === 'open' && openCount === 0 && resolvedCount > 0 ? (
              <>
                <div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-[9px] bg-white text-[#2864eb] shadow-2xs">
                  <Icon icon="lucide:check" className="h-4 w-4" />
                </div>
                <p className="text-[13px] font-semibold text-[#151923]">{t('notes.allResolvedTitle')}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#7c8494]">
                  {t('notes.allResolvedDesc', { count: resolvedCount })}
                </p>
              </>
            ) : activeTab === 'resolved' ? (
              <>
                <p className="text-[13px] font-semibold text-[#151923]">{t('notes.noResolvedTitle')}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#7c8494]">
                  {openCount > 0 ? t('notes.openCount', { count: openCount }) : t('notes.emptyTitle')}
                </p>
              </>
            ) : (
              <>
                <div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-[9px] bg-white text-[#7a8292] shadow-2xs">
                  <Icon icon="lucide:message-circle" className="h-4 w-4" />
                </div>
                <p className="text-[13px] font-semibold text-[#151923]">{t('notes.emptyTitle')}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#7c8494]">
                  {t('notes.emptyDescBefore')}
                  <span className="font-semibold text-[#151923]">{t('notes.emptyDescTool')}</span>
                  {t('notes.emptyDescAfter')}
                </p>
              </>
            )}
          </div>
        ) : (
          visibleComments.map(({ comment, displayIndex }) => {
            const isActive = activeThreadEntry?.comment.id === comment.id;
            const isResolved = comment.status === 'resolved';
            const anchorParts = formatCommentAnchorParts(comment);
            const motionInfo = extractMotionNoteDisplay(comment);
            const timeLabel = formatShortTime(comment.createdAt);
            const replies = localReplies[comment.id] ?? [];
            const statusActionLabel = isResolved ? t('notes.reopen') : t('notes.resolve');

            return (
              <article
                key={comment.id}
                onClick={() => onSelectComment(comment)}
                className={`group cursor-pointer rounded-[12px] border bg-white p-3 transition-all ${
                  isActive
                    ? 'border-[#2864eb]/40 shadow-[0_6px_16px_-10px_rgba(40,100,235,0.22),0_0_0_1px_rgba(40,100,235,0.08)]'
                    : 'border-[#e6eaf2] shadow-[0_1px_2px_rgba(15,26,48,0.025)] hover:border-[#cdd6e7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className={`inline-flex h-[19px] min-w-[19px] shrink-0 items-center justify-center rounded-[6px_6px_6px_2px] px-1 text-[11px] font-semibold tabular-nums ${
                        isResolved ? 'bg-[#eaedf3] text-[#7c8596]' : 'bg-[#2864eb] text-white'
                      }`}
                    >
                      {displayIndex}
                    </span>
                    <div className="flex min-w-0 flex-1 items-baseline gap-1.5 overflow-hidden">
                      <b className="truncate text-[12.5px] font-semibold text-[#151923]">
                        {anchorParts.primary}
                      </b>
                      {anchorParts.secondary ? (
                        <span className="truncate text-[11px] text-[#8890a0]">· {anchorParts.secondary}</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      disabled={busyCommentId === comment.id}
                      onClick={() => void toggleStatus(comment)}
                      title={statusActionLabel}
                      aria-label={statusActionLabel}
                      className={`inline-grid h-[23px] w-[23px] cursor-pointer place-items-center rounded-[6.5px] transition-colors disabled:opacity-45 ${
                        isResolved
                          ? 'bg-[#ecfdf5] text-[#059669] hover:bg-[#d1fae5]'
                          : 'text-[#8a93a5] hover:bg-[#eef3ff] hover:text-[#2864eb]'
                      }`}
                    >
                      <Icon icon={isResolved ? 'lucide:undo-2' : 'lucide:check'} className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyCommentId === comment.id}
                      onClick={async () => {
                        setBusyCommentId(comment.id);
                        try {
                          await onDeleteComment(comment.id);
                        } finally {
                          setBusyCommentId(null);
                        }
                      }}
                      aria-label={t('notes.deleteCommentAria')}
                      className="inline-grid h-[23px] w-[23px] cursor-pointer place-items-center rounded-[6.5px] text-[#9aa3b4] opacity-0 transition-all group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 disabled:opacity-45"
                    >
                      <Icon icon="lucide:trash-2" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {motionInfo ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-[27px] text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        motionInfo.status === 'resolved-live'
                          ? 'bg-[#eef3ff] text-[#2864eb]'
                          : motionInfo.status === 'element-missing'
                            ? 'bg-amber-500/12 text-amber-800'
                            : 'bg-[#f2f4f8] text-[#6c7586]'
                      }`}
                    >
                      {motionInfo.status}
                    </span>
                    {motionInfo.driftLabel ? (
                      <span className="rounded bg-[#f2f4f8] px-1.5 py-0.5 font-mono text-[10px] text-[#6c7586]">
                        {t('notes.motionDriftedBadge', { drift: motionInfo.driftLabel })}
                      </span>
                    ) : null}
                    {motionInfo.status === 'element-missing' && motionInfo.targetLabelSnapshot ? (
                      <span className="w-full truncate text-[11px] text-amber-800">
                        {t('motion.pinMissingElement', { label: motionInfo.targetLabelSnapshot })}
                      </span>
                    ) : motionInfo.status === 'scene-orphaned' ? (
                      <span className="w-full truncate text-[11px] text-[#7c8494]">
                        {t('motion.pinSceneOrphaned', { time: motionInfo.createdTimecodeLabel })}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-2.5 flex items-center gap-1.5 pl-[2px]">
                  <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#eef2fa] text-[10px] font-semibold text-[#3e537d]">
                    {authorInitial}
                  </span>
                  <b className="text-[12px] font-semibold text-[#1a202c]">{authorDefaultLabel}</b>
                  {timeLabel ? <span className="text-[11px] tabular-nums text-[#939cae]">{timeLabel}</span> : null}
                </div>

                <p
                  className={`mt-1 pl-[25px] whitespace-pre-wrap break-words text-[12.5px] leading-[1.56] ${
                    isResolved ? 'text-[#5f6879]' : 'text-[#252d3c]'
                  }`}
                >
                  {comment.body}
                </p>

                {replies.length > 0 ? (
                  <div className="mt-2.5 ml-[25px] space-y-2 border-l-2 border-[#dfe5f1] pl-2.5">
                    {replies.map((rep) => (
                      <div key={rep.id}>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded-full bg-[#eef3ff] text-[9.5px] font-semibold text-[#2864eb]">
                            {youInitial}
                          </span>
                          <b className="text-[11.5px] font-semibold text-[#384255]">{youLabel}</b>
                          {rep.timeLabel ? (
                            <span className="text-[10.5px] tabular-nums text-[#959eae]">{rep.timeLabel}</span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 pl-[22px] whitespace-pre-wrap break-words text-[12px] leading-[1.5] text-[#4b5568]">
                          {rep.body}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="mt-2.5 flex items-center justify-end pl-[25px]" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    disabled={busyCommentId === comment.id}
                    onClick={() => void toggleStatus(comment)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] font-semibold transition-colors disabled:opacity-45 ${
                      isResolved
                        ? 'text-[#6c7587] hover:bg-[#eef1f7] hover:text-[#151923]'
                        : 'text-[#2864eb] hover:bg-[#eef3ff]'
                    }`}
                  >
                    <Icon icon={isResolved ? 'lucide:undo-2' : 'lucide:check'} className="h-3.5 w-3.5" />
                    <span>{isResolved ? t('notes.reopen') : t('notes.resolveAction')}</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Bottom Rounded White Composer Box */}
      <form
        onSubmit={(e) => void handleSendReply(e)}
        className="shrink-0 border-t border-slate-900/[0.06] px-[18px] pt-2.5 pb-3.5"
      >
        <div className="rounded-[13px] border border-[#e2e7f1] bg-white px-3 pt-2.5 pb-2 shadow-[0_2px_8px_-4px_rgba(15,26,48,0.06)] transition-all focus-within:border-[#2864eb]/50 focus-within:ring-3 focus-within:ring-[#2864eb]/[0.09]">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            {activeThreadEntry ? (
              <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-[#eef3ff] px-2 py-0.5 text-[10.8px] font-medium text-[#2864eb]">
                <span className="truncate">
                  {t('notes.replyTargetHint', {
                    index: activeThreadEntry.displayIndex,
                    target: formatCommentAnchorParts(activeThreadEntry.comment).primary,
                  })}
                </span>
              </span>
            ) : (
              <span className="truncate text-[11px] text-[#8a93a4]">{t('notes.newCommentHint')}</span>
            )}
          </div>

          <textarea
            rows={2}
            value={draftReply}
            onChange={(e) => setDraftReply(e.target.value)}
            placeholder={t('notes.replyPlaceholder')}
            aria-label={t('notes.replyPlaceholder')}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleSendReply();
              }
            }}
            className="min-h-[36px] w-full resize-none bg-transparent text-[12.5px] leading-[1.48] text-[#151923] outline-none placeholder:text-[#97a0b2]"
          />

          <div className="mt-1 flex items-center justify-between">
            <kbd className="font-sans text-[11px] text-[#9aa3b4]">{getShortcutLabel('pinComment')}</kbd>
            <button
              type="submit"
              disabled={!draftReply.trim() || sendingReply}
              aria-label={t('notes.sendReplyAria')}
              className={`inline-grid h-[26px] w-[26px] place-items-center rounded-full transition-all ${
                draftReply.trim() && !sendingReply
                  ? 'cursor-pointer bg-[#2864eb] text-white shadow-[0_2px_6px_rgba(40,100,235,0.32)] hover:bg-[#1e54d4]'
                  : 'cursor-default bg-[#e2e6ef] text-[#8891a2]'
              }`}
            >
              <Icon icon="lucide:arrow-up" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
};
