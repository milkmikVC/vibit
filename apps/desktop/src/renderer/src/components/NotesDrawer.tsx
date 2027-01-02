import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type { ArtifactKind, CommentAnchor, CommentItem } from '@antielement/shared';
import { useI18n } from '../i18n';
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

const DRAWER_CARD_CLASSES =
  'ae-drawer-in flex h-full w-full flex-col overflow-hidden rounded-[18px] border border-slate-900/[0.075] bg-white text-[#181d27] shadow-[0_14px_36px_-12px_rgba(15,26,48,0.13),0_2px_6px_rgba(15,23,42,0.04)] [.ae-layered-inspector>&]:rounded-none [.ae-layered-inspector>&]:border-0 [.ae-layered-inspector>&]:bg-transparent [.ae-layered-inspector>&]:shadow-none';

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

  const youLabel = t('notes.authorYou');

  return (
    <aside
      aria-label={t('notes.asideAria')}
      onPointerDown={(e) => e.stopPropagation()}
      className={DRAWER_CARD_CLASSES}
    >
      {/* 1. Header: Bold 评论 + × on top, "{artifactTitle} · N 条待处理" subtitle right underneath */}
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#eef0f5] px-[18px] pt-[16px] pb-[13px]">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16.5px] leading-[1.3] font-semibold tracking-[-0.012em] text-[#151821]">
            {t('notes.title')}
          </h2>
          <div className="mt-[3px] truncate text-[12px] text-[#868e9d]">
            {artifactTitle || t('notes.fallbackSubtitle')}
            {' · '}
            {openCount > 0 ? t('notes.openCount', { count: openCount }) : t('notes.allDone')}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t('notes.closeAria')}
          className="-mt-0.5 -mr-1 inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#788192] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821]"
        >
          <Icon icon="vibit-solid:close" className="h-4 w-4" />
        </button>
      </div>

      {/* 2. Filter & AI Copy Bar: [未解决 2 | 已解决 1] + [📋 复制给 AI] pill */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#eef0f5] px-[18px] py-[11px]">
        <div
          role="tablist"
          aria-label={t('notes.visibilityGroupAria')}
          className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] bg-[#f1f3f8] p-[2.5px]"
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
                className={`inline-flex h-[25px] cursor-pointer items-center gap-1.5 rounded-[6.5px] px-2.5 text-[12px] transition-all ${
                  isSelected
                    ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.08)]'
                    : 'font-normal text-[#6c7586] hover:text-[#181e29]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    isSelected ? 'font-semibold text-[#2864eb]' : 'text-[#8a93a4]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              disabled={openCount === 0}
              onClick={() => void handleCopyPromptForAi()}
              className={`inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[8.5px] px-2.5 text-[12px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 ${
                copiedPrompt
                  ? 'bg-[#eef3ff] text-[#2864eb]'
                  : 'bg-[#f3f5f9] text-[#2b3445] hover:bg-[#eef3ff] hover:text-[#2864eb]'
              }`}
            >
              <Icon
                icon={copiedPrompt ? 'vibit-solid:check' : 'vibit-solid:copy'}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span>{copiedPrompt ? t('notes.copiedForAiShort') : t('notes.copyForAiShort')}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('notes.copyForAiTooltip')}</TooltipContent>
        </Tooltip>
      </div>

      {/* 3. Scrollable Pin-Centric Comment Cards */}
      <div className="ae-scroll-y min-h-0 flex-1 space-y-1.5 px-[18px] py-2.5">
        {visibleComments.length === 0 ? (
          <div className="my-3 rounded-[12px] bg-[#f7f8fc] px-4 py-6 text-center text-[12.5px] leading-relaxed text-[#7e8798]">
            {activeTab === 'open' && openCount === 0 && resolvedCount > 0 ? (
              <>
                <b className="mb-1 block text-[13px] font-semibold text-[#1f2634]">
                  {t('notes.allResolvedTitle')}
                </b>
                <p>{t('notes.allResolvedDesc', { count: resolvedCount })}</p>
              </>
            ) : activeTab === 'resolved' ? (
              <>
                <b className="mb-1 block text-[13px] font-semibold text-[#1f2634]">
                  {t('notes.noResolvedTitle')}
                </b>
                <p>
                  {openCount > 0
                    ? t('notes.openCount', { count: openCount })
                    : t('notes.emptyTitle')}
                </p>
              </>
            ) : (
              <>
                <b className="mb-1 block text-[13px] font-semibold text-[#1f2634]">
                  {t('notes.emptyTitle')}
                </b>
                <p>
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
                className={`group cursor-pointer rounded-[11px] px-[11px] pt-[11px] pb-[12px] transition-all ${
                  isActive
                    ? 'bg-[#f4f7ff] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.16)]'
                    : 'bg-transparent hover:bg-[#f6f8fc]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`inline-flex h-[19px] min-w-[19px] shrink-0 items-center justify-center rounded-[6px_6px_6px_2px] px-1 text-[11px] font-semibold tabular-nums transition-colors ${
                      isResolved
                        ? 'bg-[#eaedf3] text-[#7c8596]'
                        : isActive
                          ? 'bg-[#2864eb] text-white'
                          : 'bg-[#e5ecfc] text-[#2864eb]'
                    }`}
                  >
                    {displayIndex}
                  </span>

                  <div className="flex min-w-0 flex-1 items-baseline gap-1.5 overflow-hidden">
                    <b className="truncate text-[13px] font-semibold text-[#151923]">
                      {anchorParts.primary}
                    </b>
                    {anchorParts.secondary ? (
                      <span className="truncate text-[11.5px] text-[#8890a0]">
                        · {anchorParts.secondary}
                      </span>
                    ) : null}
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {timeLabel ? (
                      <span className="mr-0.5 text-[11px] tabular-nums text-[#949cab]">
                        {timeLabel}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      disabled={busyCommentId === comment.id}
                      onClick={() => void toggleStatus(comment)}
                      title={statusActionLabel}
                      aria-label={statusActionLabel}
                      className={`inline-grid h-6 w-6 cursor-pointer place-items-center rounded-[6.5px] transition-colors disabled:opacity-45 ${
                        isResolved
                          ? 'text-[#059669] hover:bg-white'
                          : 'text-[#7e8798] hover:bg-white hover:text-[#2864eb] hover:shadow-[0_1px_2px_rgba(15,26,48,0.06)]'
                      }`}
                    >
                      <Icon
                        icon={isResolved ? 'vibit-solid:undo' : 'vibit-solid:check'}
                        className="h-3.5 w-3.5"
                      />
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
                      className="hidden h-6 w-6 cursor-pointer place-items-center rounded-[6.5px] text-[#9aa3b4] transition-all group-hover:inline-grid hover:bg-red-50 hover:text-red-600 disabled:opacity-45"
                    >
                      <Icon icon="vibit-solid:trash" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {motionInfo ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-[27px] text-[11px]">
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

                <div className="mt-1.5 pl-[27px]">
                  <p
                    className={`whitespace-pre-wrap break-words text-[12.5px] leading-[1.58] ${
                      isResolved ? 'text-[#5f6879]' : 'text-[#252d3c]'
                    }`}
                  >
                    {comment.body}
                  </p>

                  {replies.length > 0 ? (
                    <div className="mt-2 space-y-1.5 border-l-2 border-[#dfe5f1] pl-2.5">
                      {replies.map((rep) => (
                        <div key={rep.id}>
                          <div className="flex items-center gap-1.5 text-[11.5px]">
                            <b className="font-semibold text-[#485266]">{youLabel}</b>
                            {rep.timeLabel ? (
                              <span className="text-[11px] tabular-nums text-[#959eae]">
                                {rep.timeLabel}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 whitespace-pre-wrap break-words text-[12px] leading-[1.52] text-[#555f72]">
                            {rep.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* 4. Sleek Compact Single-Row Reply Composer: "回复 #1 · 主标题   ↵ 发送" + #f3f5f9 input bar with circular send button */}
      <form
        onSubmit={(e) => void handleSendReply(e)}
        className="mt-auto shrink-0 border-t border-[#eef0f5] px-[18px] pt-[11px] pb-[15px]"
      >
        <div className="mb-[7px] flex items-center justify-between gap-2 px-0.5 text-[11.5px] text-[#8790a0]">
          {activeThreadEntry ? (
            <span className="min-w-0 truncate">
              {t('notes.replyWord')}{' '}
              <b className="font-semibold text-[#4b5568]">
                #{activeThreadEntry.displayIndex} ·{' '}
                {formatCommentAnchorParts(activeThreadEntry.comment).primary}
              </b>
            </span>
          ) : (
            <span className="min-w-0 truncate">{t('notes.newCommentHint')}</span>
          )}
          <span className="shrink-0">{t('notes.enterToSend')}</span>
        </div>

        <div className="flex h-[35px] items-center gap-1.5 rounded-[9px] bg-[#f3f5f9] pr-[5px] pl-[11px] transition-all focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]">
          <input
            type="text"
            maxLength={320}
            value={draftReply}
            onChange={(e) => setDraftReply(e.target.value)}
            placeholder={t('notes.replyPlaceholder')}
            aria-label={t('notes.replyPlaceholder')}
            className="w-full min-w-0 flex-1 bg-transparent text-[12.5px] text-[#181e29] outline-none placeholder:text-[#8f97a7]"
          />
          <button
            type="submit"
            disabled={!draftReply.trim() || sendingReply}
            aria-label={t('notes.sendReplyAria')}
            className={`inline-grid h-[25px] w-[25px] shrink-0 place-items-center rounded-full transition-all ${
              draftReply.trim() && !sendingReply
                ? 'cursor-pointer bg-[#2864eb] text-white shadow-[0_2px_6px_rgba(40,100,235,0.3)] hover:bg-[#1e54d4]'
                : 'cursor-default bg-[#e2e6ef] text-[#8891a2]'
            }`}
          >
            <Icon icon="vibit-solid:chevron-up" className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
};
