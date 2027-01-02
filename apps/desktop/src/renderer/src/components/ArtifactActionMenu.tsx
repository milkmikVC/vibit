import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { ArtifactMeta, LinkedWorkspaceEntry, ProjectManifest } from '@antielement/shared';
import { useI18n } from '../i18n';
import { sanitizeErrorForUser } from '../lib/errorSanitizer';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

export interface ArtifactActionEntry {
  project: ProjectManifest;
  artifact: ArtifactMeta;
}

interface ArtifactActionMenuProps {
  project: ProjectManifest;
  artifact: ArtifactMeta;
  projects: ProjectManifest[];
  busy?: boolean;
  variant?: 'card' | 'row';
  onTogglePin: () => Promise<void> | void;
  onToggleLock: () => Promise<void> | void;
  onToggleArchive: () => Promise<void> | void;
  onOpenRename: () => void;
  onDuplicate: () => Promise<void> | void;
  onCopyId: () => Promise<void> | void;
  onUpdateProjectWorkspaces?: (
    workspacePaths: string[],
    action: 'add' | 'remove',
    changedPath?: string,
  ) => Promise<void>;
  trustedWorkspaces?: string[];
  deniedWorkspaces?: string[];
  onToggleWorkspaceTrust?: (workspacePath: string, trusted: boolean) => Promise<void>;
  onMoveToProject: (targetProjectId: string) => Promise<void> | void;
  onOpenDelete: () => void;
}

export const ArtifactActionMenu: React.FC<ArtifactActionMenuProps> = ({
  project,
  artifact,
  projects,
  busy = false,
  variant = 'card',
  onTogglePin,
  onToggleLock,
  onToggleArchive,
  onOpenRename,
  onDuplicate,
  onCopyId,
  onUpdateProjectWorkspaces,
  trustedWorkspaces = [],
  deniedWorkspaces = [],
  onToggleWorkspaceTrust,
  onMoveToProject,
  onOpenDelete,
}) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [menuView, setMenuView] = useState<'main' | 'move' | 'repos'>('main');
  const [updatingRepos, setUpdatingRepos] = useState(false);
  const [pendingTrustPath, setPendingTrustPath] = useState<string | null>(null);
  const isArchived = Boolean(artifact.archived);

  const linkedWorkspaces: LinkedWorkspaceEntry[] =
    project.workspaces && project.workspaces.length > 0
      ? project.workspaces
      : project.workspacePath
        ? [
            {
              path: project.workspacePath,
              ...(project.gitCommonDir ? { gitCommonDir: project.gitCommonDir } : {}),
              ...(project.gitRepoRoot ? { gitRepoRoot: project.gitRepoRoot } : {}),
            },
          ]
        : [];

  const formatCompactPath = (rawPath: string): string => {
    const normalized = rawPath.replace(/[\\/]+$/, '');
    const parts = normalized.split(/[\\/]/).filter(Boolean);
    if (parts.length <= 2) {
      return normalized;
    }
    return `…/${parts.slice(-2).join('/')}`;
  };

  const getPathTrustInfo = (rawPath: string): { trusted: boolean; inheritedFrom?: string } => {
    const norm = rawPath.replace(/[\\/]+$/, '').toLowerCase();
    const matchLongest = (list: string[]): { len: number; entry?: string } => {
      let bestLen = -1;
      let bestEntry: string | undefined;
      for (const item of list) {
        const normItem = item.replace(/[\\/]+$/, '').toLowerCase();
        if (
          norm === normItem ||
          norm.startsWith(`${normItem}/`) ||
          norm.startsWith(`${normItem}\\`)
        ) {
          if (normItem.length > bestLen) {
            bestLen = normItem.length;
            bestEntry = item;
          }
        }
      }
      return { len: bestLen, entry: bestEntry };
    };
    const bestTrusted = matchLongest(trustedWorkspaces);
    if (bestTrusted.len < 0) {
      return { trusted: false };
    }
    const bestDenied = matchLongest(deniedWorkspaces);
    if (bestTrusted.len <= bestDenied.len) {
      return { trusted: false };
    }
    const inheritedFrom =
      bestTrusted.entry && bestTrusted.entry.replace(/[\\/]+$/, '').toLowerCase() !== norm
        ? bestTrusted.entry
        : undefined;
    return { trusted: true, ...(inheritedFrom ? { inheritedFrom } : {}) };
  };

  const handleAddWorkspaceRepo = async () => {
    const picker = window.antielement?.pickWorkspaceDir;
    if (!picker || !onUpdateProjectWorkspaces || updatingRepos) {
      return;
    }
    setUpdatingRepos(true);
    try {
      const picked = await picker(linkedWorkspaces[0]?.path ?? project.gitRepoRoot);
      if (!picked.canceled && picked.path) {
        const nextPaths = [...linkedWorkspaces.map((w) => w.path), picked.path];
        await onUpdateProjectWorkspaces(nextPaths, 'add', picked.path);
      }
    } finally {
      setUpdatingRepos(false);
    }
  };

  const handleRemoveWorkspaceRepo = async (indexToRemove: number) => {
    if (!onUpdateProjectWorkspaces || updatingRepos) {
      return;
    }
    setUpdatingRepos(true);
    try {
      const removedPath = linkedWorkspaces[indexToRemove]?.path;
      const nextPaths = linkedWorkspaces
        .filter((_, idx) => idx !== indexToRemove)
        .map((w) => w.path);
      await onUpdateProjectWorkspaces(nextPaths, 'remove', removedPath);
    } finally {
      setUpdatingRepos(false);
    }
  };

  const handleToggleTrust = async (workspacePath: string, nextTrusted: boolean) => {
    if (!onToggleWorkspaceTrust || updatingRepos) {
      return;
    }
    setUpdatingRepos(true);
    try {
      await onToggleWorkspaceTrust(workspacePath, nextTrusted);
      setPendingTrustPath(null);
    } finally {
      setUpdatingRepos(false);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setMenuView('main');
      setPendingTrustPath(null);
    }
  };

  useEffect(() => {
    if (!open || menuView !== 'main') {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'a' && !busy && (!artifact.locked || isArchived)) {
        e.preventDefault();
        setOpen(false);
        void onToggleArchive();
      } else if (key === 'c') {
        e.preventDefault();
        setOpen(false);
        void onCopyId();
      } else if (!isArchived && key === 'p' && !busy) {
        e.preventDefault();
        setOpen(false);
        void onTogglePin();
      } else if (!isArchived && key === 'l' && !busy) {
        e.preventDefault();
        setOpen(false);
        void onToggleLock();
      } else if (!isArchived && key === 'r' && !busy && !artifact.locked) {
        e.preventDefault();
        setOpen(false);
        onOpenRename();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    open,
    menuView,
    busy,
    artifact.locked,
    isArchived,
    onTogglePin,
    onToggleLock,
    onToggleArchive,
    onOpenRename,
    onCopyId,
  ]);

  const itemClass =
    'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-[13.5px] font-normal text-[#15171d] transition-colors hover:bg-[#f5f6fa] disabled:pointer-events-none disabled:opacity-45';

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('actionMenu.actionsAria')}
          title={t('actionMenu.moreTitle')}
          onClick={(e) => e.stopPropagation()}
          className={
            variant === 'card'
              ? `inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-[9px] transition-all ${
                  open
                    ? 'bg-[#eef3ff] text-[#2864eb] opacity-100'
                    : 'text-[#8f96a3] opacity-0 hover:bg-[#f3f5f9] hover:text-[#15171d] group-hover:opacity-100 focus-visible:opacity-100'
                }`
              : `inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] transition-colors ${
                  open
                    ? 'bg-[#eef3ff] text-[#2864eb]'
                    : 'text-[#8f96a3] hover:bg-[#f3f5f9] hover:text-[#15171d]'
                }`
          }
        >
          <Icon icon="vibit-solid:more" className="h-4 w-4" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={6}
        onClick={(e) => e.stopPropagation()}
        className={`${menuView === 'repos' ? 'w-[288px]' : 'w-[224px]'} rounded-[16px] border-[#0f172a]/[0.09] bg-white p-1.5 text-[#15171d] shadow-[0_20px_52px_-12px_rgba(15,26,48,0.18),0_2px_8px_rgba(15,23,42,0.06)]`}
      >
        {menuView === 'main' ? (
          <div role="menu" aria-label={t('actionMenu.optionsAria')} className="space-y-0.5">
            {isArchived ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => {
                    handleOpenChange(false);
                    void onToggleArchive();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      icon="lucide:archive-restore"
                      className="h-4 w-4 shrink-0 text-[#2864eb]"
                    />
                    <span>{t('actionMenu.unarchive')}</span>
                  </span>
                  <span className="text-[12px] font-medium text-[#929aa8]">A</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleOpenChange(false);
                    void onCopyId();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon icon="vibit-solid:link" className="h-4 w-4 shrink-0 text-[#5d6471]" />
                    <span>{t('actionMenu.copyId')}</span>
                  </span>
                  <span className="text-[12px] font-medium text-[#929aa8]">C</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => {
                    handleOpenChange(false);
                    void onTogglePin();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      icon={artifact.pinned ? 'lucide:pin-off' : 'vibit-solid:pin'}
                      className={`h-4 w-4 shrink-0 ${artifact.pinned ? 'text-[#2864eb]' : 'text-[#5d6471]'}`}
                    />
                    <span>{artifact.pinned ? t('actionMenu.unpin') : t('actionMenu.pin')}</span>
                  </span>
                  <span className="text-[12px] font-medium text-[#929aa8]">P</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => {
                    handleOpenChange(false);
                    void onToggleLock();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      icon={artifact.locked ? 'vibit-solid:unlock' : 'vibit-solid:lock'}
                      className={`h-4 w-4 shrink-0 ${artifact.locked ? 'text-amber-600' : 'text-[#5d6471]'}`}
                    />
                    <span>{artifact.locked ? t('common.unlock') : t('common.lock')}</span>
                  </span>
                  <span className="text-[12px] font-medium text-[#929aa8]">L</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={busy || Boolean(artifact.locked)}
                  title={artifact.locked ? t('actionMenu.unlockFirst') : undefined}
                  onClick={() => {
                    handleOpenChange(false);
                    onOpenRename();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon icon="vibit-solid:edit" className="h-4 w-4 shrink-0 text-[#5d6471]" />
                    <span>{t('actionMenu.rename')}</span>
                  </span>
                  <span className="text-[12px] font-medium text-[#929aa8]">R</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => {
                    handleOpenChange(false);
                    void onDuplicate();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon icon="vibit-solid:copy" className="h-4 w-4 shrink-0 text-[#5d6471]" />
                    <span>{t('actionMenu.duplicate')}</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleOpenChange(false);
                    void onCopyId();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon icon="vibit-solid:link" className="h-4 w-4 shrink-0 text-[#5d6471]" />
                    <span>{t('actionMenu.copyId')}</span>
                  </span>
                  <span className="text-[12px] font-medium text-[#929aa8]">C</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => setMenuView('move')}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon icon="vibit-solid:share" className="h-4 w-4 shrink-0 text-[#5d6471]" />
                    <span>{t('actionMenu.moveTo')}</span>
                  </span>
                  <Icon icon="vibit-solid:chevron-right" className="h-3.5 w-3.5 text-[#929aa8]" />
                </button>

                {onUpdateProjectWorkspaces ? (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={busy}
                    onClick={() => setMenuView('repos')}
                    className={itemClass}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        icon="vibit-solid:folder-open"
                        className="h-4 w-4 shrink-0 text-[#5d6471]"
                      />
                      <span>{t('actionMenu.linkedRepos')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-medium tabular-nums text-[#929aa8]">
                      {linkedWorkspaces.length > 0 ? <span>{linkedWorkspaces.length}</span> : null}
                      <Icon icon="vibit-solid:chevron-right" className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  role="menuitem"
                  disabled={busy || Boolean(artifact.locked)}
                  title={artifact.locked ? t('actionMenu.unlockFirst') : undefined}
                  onClick={() => {
                    handleOpenChange(false);
                    void onToggleArchive();
                  }}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon icon="vibit-solid:archive" className="h-4 w-4 shrink-0 text-[#5d6471]" />
                    <span>{t('actionMenu.archive')}</span>
                  </span>
                  <span className="text-[12px] font-medium text-[#929aa8]">A</span>
                </button>
              </>
            )}

            <div className="my-1.5 h-px bg-[#eef0f5]" />

            <button
              type="button"
              role="menuitem"
              disabled={busy || Boolean(artifact.locked)}
              title={artifact.locked ? t('actionMenu.unlockFirst') : undefined}
              onClick={() => {
                handleOpenChange(false);
                onOpenDelete();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13.5px] font-normal text-danger transition-colors hover:bg-danger-soft disabled:pointer-events-none disabled:opacity-45"
            >
              <Icon icon="vibit-solid:trash" className="h-4 w-4 shrink-0" />
              <span>{t('common.delete')}</span>
            </button>
          </div>
        ) : menuView === 'move' ? (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setMenuView('main')}
              className="flex w-full cursor-pointer items-center gap-1.5 rounded-[10px] border-b border-[#eef0f5] px-2 py-1.5 text-[12.5px] font-medium text-[#6a717e] transition-colors hover:bg-[#f5f6fa] hover:text-[#15171d]"
            >
              <Icon icon="vibit-solid:chevron-left" className="h-3.5 w-3.5" />
              <span>{t('actionMenu.moveToProject')}</span>
            </button>

            <div className="max-h-56 space-y-0.5 overflow-y-auto pt-0.5">
              {projects.map((targetProject) => {
                const isCurrent = targetProject.id === project.id;
                return (
                  <button
                    key={targetProject.id}
                    type="button"
                    disabled={isCurrent || busy}
                    onClick={() => {
                      handleOpenChange(false);
                      void onMoveToProject(targetProject.id);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-[#15171d] transition-colors hover:bg-[#f5f6fa] disabled:cursor-default disabled:opacity-55 disabled:hover:bg-transparent"
                  >
                    <span className="truncate">{targetProject.name}</span>
                    {isCurrent ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#2864eb]">
                        <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                        {t('actionMenu.current')}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {projects.length <= 1 ? (
              <div className="px-2.5 py-1.5 text-[11.5px] text-[#707784]">
                {t('actionMenu.createAnotherProject')}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setMenuView('main')}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border-b border-[#eef0f5] px-2 py-1.5 text-[12.5px] font-medium text-[#6a717e] transition-colors hover:bg-[#f5f6fa] hover:text-[#15171d]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon icon="vibit-solid:chevron-left" className="h-3.5 w-3.5" />
                <span>{t('actionMenu.linkedRepos')}</span>
              </span>
              <span className="max-w-[110px] truncate text-[11px] font-normal text-[#8a909b]">
                {project.name}
              </span>
            </button>

            <div className="max-h-52 space-y-1 overflow-y-auto px-0.5 pt-0.5">
              {pendingTrustPath ? (
                <div className="space-y-2 rounded-[11px] bg-[#f5f7fb] p-2.5">
                  <div className="text-[12px] font-semibold text-[#15171d]">
                    {t('actionMenu.repoTrustConfirmTitle')}
                  </div>
                  <div
                    title={pendingTrustPath}
                    className="truncate font-mono text-[11px] text-[#6a717e]"
                  >
                    {formatCompactPath(pendingTrustPath)}
                  </div>
                  <p className="text-[11px] leading-[1.45] text-[#707784]">
                    {t('actionMenu.repoTrustConfirmDesc')}
                  </p>
                  <div className="flex items-center justify-end gap-1.5 pt-0.5">
                    <button
                      type="button"
                      disabled={updatingRepos}
                      onClick={() => setPendingTrustPath(null)}
                      className="h-7 cursor-pointer rounded-[8px] bg-white px-2.5 text-[11px] font-medium text-[#3c4556] shadow-2xs disabled:opacity-45"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={updatingRepos}
                      onClick={() => void handleToggleTrust(pendingTrustPath, true)}
                      className="h-7 cursor-pointer rounded-[8px] bg-[#15171c] px-2.5 text-[11px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
                    >
                      {updatingRepos
                        ? t('common.saving')
                        : t('actionMenu.repoTrustConfirmAction')}
                    </button>
                  </div>
                </div>
              ) : linkedWorkspaces.length === 0 ? (
                <div className="px-2 py-2 text-[12px] text-[#707784]">
                  {t('actionMenu.noLinkedRepos')}
                </div>
              ) : (
                linkedWorkspaces.map((entry, idx) => {
                  const trustInfo = getPathTrustInfo(entry.path);
                  const trusted = trustInfo.trusted;
                  return (
                    <div
                      key={`${entry.path}-${idx}`}
                      className="flex items-center justify-between gap-1.5 rounded-[10px] bg-[#f5f6f8] px-2.5 py-1.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          title={entry.path}
                          className="truncate font-mono text-[11.5px] text-[#15171d]"
                        >
                          {formatCompactPath(entry.path)}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          {entry.gitCommonDir ? (
                            <span className="text-[10.5px] text-[#707784]">
                              {t('actionMenu.gitWorktreeAuto')}
                            </span>
                          ) : null}
                          {onToggleWorkspaceTrust ? (
                            <button
                              type="button"
                              disabled={updatingRepos}
                              onClick={() => {
                                if (trusted) {
                                  void handleToggleTrust(entry.path, false);
                                } else {
                                  setPendingTrustPath(entry.path);
                                }
                              }}
                              title={
                                trusted
                                  ? trustInfo.inheritedFrom
                                    ? t('actionMenu.repoInheritedRevokeHint', {
                                        parent: formatCompactPath(trustInfo.inheritedFrom),
                                      })
                                    : t('actionMenu.repoRevokeHint')
                                  : t('actionMenu.repoTrustHint')
                              }
                              className={`inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-0.25 text-[10px] font-medium transition-colors disabled:opacity-45 ${
                                trusted
                                  ? 'bg-[#eef3ff] text-[#2864eb] hover:bg-[#e1ebff]'
                                  : 'bg-black/[0.06] text-[#6a717e] hover:bg-black/[0.1] hover:text-[#15171d]'
                              }`}
                            >
                              {trusted ? (
                                <Icon icon="vibit-solid:check" className="h-2.5 w-2.5" />
                              ) : null}
                              <span>
                                {trusted
                                  ? t('actionMenu.repoTrusted')
                                  : t('actionMenu.repoAllowBuild')}
                              </span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={updatingRepos}
                        onClick={() => void handleRemoveWorkspaceRepo(idx)}
                        title={t('actionMenu.removeRepoAria')}
                        aria-label={t('actionMenu.removeRepoAria')}
                        className="inline-grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-[7px] text-[#707784] transition-colors hover:bg-black/[0.06] hover:text-[#15171d] disabled:opacity-45"
                      >
                        <Icon icon="vibit-solid:close" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {window.antielement?.pickWorkspaceDir ? (
              <button
                type="button"
                disabled={updatingRepos}
                onClick={() => void handleAddWorkspaceRepo()}
                className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9.5px] bg-[#f3f5f9] px-2.5 text-[12.5px] font-medium text-[#2b3342] transition-colors hover:bg-[#e9edf4] disabled:opacity-50"
              >
                <Icon icon="vibit-solid:plus" className="h-3.5 w-3.5" />
                <span>{updatingRepos ? t('common.saving') : t('actionMenu.addRepo')}</span>
              </button>
            ) : null}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

interface RenameArtifactDialogProps {
  entry: ArtifactActionEntry | null;
  onClose: () => void;
  onRename: (projectId: string, artifact: ArtifactMeta, nextTitle: string) => Promise<void>;
}

export const RenameArtifactDialog: React.FC<RenameArtifactDialogProps> = ({
  entry,
  onClose,
  onRename,
}) => {
  const { locale, t } = useI18n();
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!entry) {
      return;
    }
    setTitle(entry.artifact.title);
    setError(null);
    setSubmitting(false);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [entry]);

  useEffect(() => {
    if (!entry) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, submitting, onClose]);

  if (!entry) {
    return null;
  }

  const trimmed = title.trim();
  const unchanged = trimmed === entry.artifact.title;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !trimmed || unchanged) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onRename(entry.project.id, entry.artifact, trimmed);
      onClose();
    } catch (err) {
      console.error('Failed to rename artifact:', err);
      setError(sanitizeErrorForUser(err, 'rename-artifact', locale).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ae-rename-artifact-title"
      onClick={() => {
        if (!submitting) {
          onClose();
        }
      }}
      className="ae-fade-in ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/28 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in w-full max-w-[408px] rounded-[20px] border border-[#0f172a]/[0.09] bg-white p-[22px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.20),0_3px_10px_rgba(15,23,42,0.06)]"
      >
        <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#eef0f5] pb-3">
          <h2
            id="ae-rename-artifact-title"
            className="text-[16px] font-semibold tracking-[-0.015em] text-[#15171d]"
          >
            {t('actionMenu.renameTitle')}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t('actionMenu.closeRenameAria')}
            className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
          >
            <Icon icon="vibit-solid:close" className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#5c6577]">
              {t('actionMenu.titleInProject', { project: entry.project.name })}
            </label>
            <input
              ref={inputRef}
              value={title}
              disabled={submitting}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('actionMenu.titlePlaceholder')}
              className="h-9 w-full rounded-[10px] bg-[#f3f5f9] px-3 text-[13px] text-[#181e29] placeholder:text-[#8a909b] focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb] focus:outline-none disabled:opacity-50"
            />
          </div>

          {error ? (
            <div className="rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-[#eef0f5] pt-3.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-8.5 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4] disabled:opacity-45"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting || !trimmed || unchanged}
              className="h-8.5 cursor-pointer rounded-[9px] bg-[#15171c] px-4 text-[12.5px] font-medium text-white hover:bg-[#2c303a] disabled:pointer-events-none disabled:opacity-38"
            >
              {submitting ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface DeleteArtifactDialogProps {
  entry: ArtifactActionEntry | null;
  onClose: () => void;
  onDelete: (projectId: string, artifact: ArtifactMeta) => Promise<void>;
}

export const DeleteArtifactDialog: React.FC<DeleteArtifactDialogProps> = ({
  entry,
  onClose,
  onDelete,
}) => {
  const { locale, t } = useI18n();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!entry) {
      return;
    }
    setError(null);
    setSubmitting(false);
  }, [entry]);

  useEffect(() => {
    if (!entry) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, submitting, onClose]);

  if (!entry) {
    return null;
  }

  const handleConfirm = async () => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onDelete(entry.project.id, entry.artifact);
      onClose();
    } catch (err) {
      console.error('Failed to delete artifact:', err);
      setError(sanitizeErrorForUser(err, 'delete-artifact', locale).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="ae-delete-artifact-title"
      aria-describedby="ae-delete-artifact-desc"
      onClick={() => {
        if (!submitting) {
          onClose();
        }
      }}
      className="ae-fade-in ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/28 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in w-full max-w-[428px] rounded-[20px] border border-[#0f172a]/[0.09] bg-white p-[22px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.20),0_3px_10px_rgba(15,23,42,0.06)]"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-danger-soft text-danger">
            <Icon icon="vibit-solid:trash" className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="ae-delete-artifact-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-[#15171d]"
            >
              {t('actionMenu.deleteTitle', { title: entry.artifact.title })}
            </h2>
            <p
              id="ae-delete-artifact-desc"
              className="mt-1 text-[13px] leading-relaxed text-[#707784]"
            >
              {t('actionMenu.deleteDescBefore')}
              <span className="font-medium text-[#15171d]">{entry.project.name}</span>
              {t('actionMenu.deleteDescAfter')}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t('actionMenu.closeDeleteAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
          >
            <Icon icon="vibit-solid:close" className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <div className="mt-3 rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#eef0f5] pt-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="h-8.5 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4] disabled:opacity-45"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            className="h-8.5 cursor-pointer rounded-[9px] border border-danger/35 bg-danger-soft px-4 text-[12.5px] font-medium text-danger transition-colors hover:border-danger/60 disabled:opacity-45"
          >
            {submitting ? t('common.deleting') : t('common.delete')}
          </button>
        </div>
      </div>
    </div>
  );
};

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes >= 100 * 1024 ? 0 : 1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface RestoreArtifactDialogProps {
  entry: ArtifactActionEntry | null;
  onClose: () => void;
  onRestore: (
    projectId: string,
    artifact: ArtifactMeta,
    openAfterRestore: boolean,
  ) => Promise<void>;
}

export const RestoreArtifactDialog: React.FC<RestoreArtifactDialogProps> = ({
  entry,
  onClose,
  onRestore,
}) => {
  const { locale, t } = useI18n();
  const [submittingMode, setSubmittingMode] = useState<'only' | 'open' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submitting = submittingMode !== null;

  useEffect(() => {
    if (!entry) {
      return;
    }
    setError(null);
    setSubmittingMode(null);
  }, [entry]);

  useEffect(() => {
    if (!entry) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, submitting, onClose]);

  if (!entry) {
    return null;
  }

  const handleAction = async (openAfterRestore: boolean) => {
    if (submitting) {
      return;
    }
    setSubmittingMode(openAfterRestore ? 'open' : 'only');
    setError(null);
    try {
      await onRestore(entry.project.id, entry.artifact, openAfterRestore);
      onClose();
    } catch (err) {
      console.error('Failed to restore archived artifact:', err);
      setError(sanitizeErrorForUser(err, 'unarchive-artifact', locale).message);
    } finally {
      setSubmittingMode(null);
    }
  };

  const hasSizeStats =
    typeof entry.artifact.archiveCompressedBytes === 'number' &&
    typeof entry.artifact.archiveOriginalBytes === 'number' &&
    entry.artifact.archiveOriginalBytes > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ae-restore-artifact-title"
      aria-describedby="ae-restore-artifact-desc"
      onClick={() => {
        if (!submitting) {
          onClose();
        }
      }}
      className="ae-fade-in ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/28 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in w-full max-w-[448px] rounded-[20px] border border-[#0f172a]/[0.09] bg-white p-[22px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.20),0_3px_10px_rgba(15,23,42,0.06)]"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-[#eef3ff] text-[#2864eb]">
            <Icon icon="lucide:archive-restore" className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="ae-restore-artifact-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-[#15171d]"
            >
              {t('actionMenu.restoreTitle', { title: entry.artifact.title })}
            </h2>
            <p
              id="ae-restore-artifact-desc"
              className="mt-1 text-[13px] leading-relaxed text-[#707784]"
            >
              {t('actionMenu.restoreDescBefore')}
              <span className="font-medium text-[#15171d]">{entry.project.name}</span>
              {t('actionMenu.restoreDescAfter')}
            </p>
            {hasSizeStats ? (
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-[9px] bg-[#f5f7fb] px-2.5 py-1 text-[11.5px] tabular-nums text-[#5c6577]">
                <Icon icon="vibit-solid:archive" className="h-3.5 w-3.5 text-[#707784]" />
                <span>
                  {t('actionMenu.restoreStorageSummary', {
                    compressed: formatStorageBytes(entry.artifact.archiveCompressedBytes!),
                    original: formatStorageBytes(entry.artifact.archiveOriginalBytes!),
                  })}
                </span>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t('actionMenu.closeRestoreAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
          >
            <Icon icon="vibit-solid:close" className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <div className="mt-3 rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#eef0f5] pt-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="h-8.5 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4] disabled:opacity-45"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleAction(false)}
            className="h-8.5 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4] disabled:opacity-45"
          >
            {submittingMode === 'only' ? t('actionMenu.restoring') : t('actionMenu.restoreOnly')}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleAction(true)}
            className="h-8.5 cursor-pointer rounded-[9px] bg-[#15171c] px-4 text-[12.5px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
          >
            {submittingMode === 'open'
              ? t('actionMenu.restoring')
              : t('actionMenu.restoreAndOpen')}
          </button>
        </div>
      </div>
    </div>
  );
};
