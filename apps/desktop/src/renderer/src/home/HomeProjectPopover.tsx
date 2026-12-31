import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type { ProjectManifest } from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { useI18n } from '../i18n';
import {
  formatCompactWorkspacePath,
  getProjectLinkedWorkspaces,
} from './homeGrouping';

export interface HomeProjectPopoverProps {
  projects: ProjectManifest[];
  selectedProjectId: string;
  busyAction: boolean;
  trustedWorkspaces?: string[];
  deniedWorkspaces?: string[];
  open: boolean;
  view: 'list' | 'repos' | 'new';
  onOpenChange: (next: boolean) => void;
  onViewChange: (next: 'list' | 'repos' | 'new') => void;
  onSelectProjectId: (projectId: string) => void;
  onCreateProject: (name: string) => Promise<void>;
  onUpdateProjectWorkspaces: (
    project: ProjectManifest,
    workspacePaths: string[],
    action: 'add' | 'remove',
  ) => Promise<void>;
  onToggleWorkspaceTrust?: (workspacePath: string, trusted: boolean) => Promise<void>;
}

export const HomeProjectPopover: React.FC<HomeProjectPopoverProps> = ({
  projects,
  selectedProjectId,
  busyAction,
  trustedWorkspaces = [],
  deniedWorkspaces = [],
  open,
  view,
  onOpenChange,
  onViewChange,
  onSelectProjectId,
  onCreateProject,
  onUpdateProjectWorkspaces,
  onToggleWorkspaceTrust,
}) => {
  const { t } = useI18n();
  const [repoTargetId, setRepoTargetId] = useState<string | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [updatingRepos, setUpdatingRepos] = useState(false);
  const [pendingTrustPath, setPendingTrustPath] = useState<string | null>(null);

  const singleOrSelectedProject =
    projects.length === 1
      ? projects[0]!
      : selectedProjectId !== '__all__'
        ? projects.find((p) => p.id === selectedProjectId) ?? null
        : null;

  const repoProject =
    projects.find((p) => p.id === repoTargetId) ?? singleOrSelectedProject ?? projects[0] ?? null;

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
    if (bestTrusted.len < 0) return { trusted: false };
    const bestDenied = matchLongest(deniedWorkspaces);
    if (bestTrusted.len <= bestDenied.len) return { trusted: false };
    const inheritedFrom =
      bestTrusted.entry && bestTrusted.entry.replace(/[\\/]+$/, '').toLowerCase() !== norm
        ? bestTrusted.entry
        : undefined;
    return { trusted: true, ...(inheritedFrom ? { inheritedFrom } : {}) };
  };

  const handleMenuOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      onViewChange('list');
      setPendingTrustPath(null);
    }
  };

  const handleCreateProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    await onCreateProject(newProjectName.trim() || t('home.defaultProjectTitle'));
    setNewProjectName('');
    handleMenuOpenChange(false);
  };

  const handleAddRepo = async (target: ProjectManifest) => {
    const picker = window.antielement?.pickWorkspaceDir;
    if (!picker || updatingRepos) return;
    const current = getProjectLinkedWorkspaces(target);
    setUpdatingRepos(true);
    try {
      const picked = await picker(current[0]?.path ?? target.gitRepoRoot);
      if (!picked.canceled && picked.path) {
        await onUpdateProjectWorkspaces(
          target,
          [...current.map((w) => w.path), picked.path],
          'add',
        );
      }
    } finally {
      setUpdatingRepos(false);
    }
  };

  const handleRemoveRepo = async (target: ProjectManifest, indexToRemove: number) => {
    if (updatingRepos) return;
    const current = getProjectLinkedWorkspaces(target);
    setUpdatingRepos(true);
    try {
      await onUpdateProjectWorkspaces(
        target,
        current.filter((_, idx) => idx !== indexToRemove).map((w) => w.path),
        'remove',
      );
    } finally {
      setUpdatingRepos(false);
    }
  };

  const handleToggleTrust = async (workspacePath: string, trusted: boolean) => {
    if (!onToggleWorkspaceTrust || updatingRepos) return;
    setUpdatingRepos(true);
    try {
      await onToggleWorkspaceTrust(workspacePath, trusted);
      setPendingTrustPath(null);
    } finally {
      setUpdatingRepos(false);
    }
  };

  const totalArtifactsCount = projects.reduce(
    (sum, p) => sum + p.artifacts.filter((a) => !a.archived).length,
    0,
  );
  const activeWorkspaces = singleOrSelectedProject
    ? getProjectLinkedWorkspaces(singleOrSelectedProject)
    : [];
  const repoWorkspaces = repoProject ? getProjectLinkedWorkspaces(repoProject) : [];

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <h1 className="min-w-0 text-[32px] leading-[1.25] font-semibold tracking-[-1.15px] text-[#15171d]">
        <Popover open={open} onOpenChange={handleMenuOpenChange}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t('home.switchProjectAria')}
              title={t('home.switchProjectAria')}
              className="group -ml-2 inline-flex max-w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2.5 py-1 text-left transition-colors hover:bg-[#111827]/[0.045]"
            >
              <span className="truncate">
                {projects.length === 0
                  ? t('home.artifacts')
                  : singleOrSelectedProject
                    ? singleOrSelectedProject.name
                    : t('home.allProjects')}
              </span>
              <Icon
                icon="heroicons:chevron-down"
                className="h-5 w-5 shrink-0 text-[#9096a1] transition-all duration-150 group-hover:translate-y-[1px] group-hover:text-[#2864eb]"
              />
            </button>
          </PopoverTrigger>

          <PopoverContent
            align="start"
            sideOffset={6}
            className="w-[312px] rounded-[18px] border-[#0f172a]/[0.09] bg-white p-2 text-[#15171d] shadow-[0_20px_52px_-12px_rgba(15,26,48,0.18),0_2px_8px_rgba(15,23,42,0.06)]"
          >
            {view === 'list' ? (
              <div className="space-y-1">
                <div className="px-2.5 pt-1 pb-1 text-[11.5px] font-medium text-[#8a909b]">
                  {t('canvas.projectsLabel')}
                </div>

                {projects.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProjectId('__all__');
                      handleMenuOpenChange(false);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] font-medium text-[#15171d] transition-colors hover:bg-[#f5f6fa]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        icon="heroicons:squares-2x2"
                        className="h-4 w-4 shrink-0 text-[#6a717e]"
                      />
                      <span className="truncate">{t('home.allProjects')}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-[12px] tabular-nums text-[#8a909b]">
                        {totalArtifactsCount}
                      </span>
                      {selectedProjectId === '__all__' ? (
                        <Icon icon="heroicons:check" className="h-4 w-4 text-[#2864eb]" />
                      ) : null}
                    </span>
                  </button>
                ) : null}

                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  {projects.map((proj) => {
                    const isSelected = projects.length === 1 || selectedProjectId === proj.id;
                    const activeCount = proj.artifacts.filter((a) => !a.archived).length;
                    const projRepos = getProjectLinkedWorkspaces(proj);
                    return (
                      <div
                        key={proj.id}
                        className="flex items-center justify-between gap-1 rounded-[10px] pr-1 transition-colors hover:bg-[#f5f6fa]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProjectId(proj.id);
                            handleMenuOpenChange(false);
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 py-2 pr-1.5 pl-2.5 text-left text-[13.5px] font-medium text-[#15171d]"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              icon="heroicons:folder"
                              className={`h-4 w-4 shrink-0 ${isSelected ? 'text-[#2864eb]' : 'text-[#6a717e]'}`}
                            />
                            <span className="truncate">{proj.name}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="text-[12px] tabular-nums text-[#8a909b]">
                              {activeCount}
                            </span>
                            {isSelected ? (
                              <Icon icon="heroicons:check" className="h-4 w-4 text-[#2864eb]" />
                            ) : null}
                          </span>
                        </button>

                        <button
                          type="button"
                          title={t('actionMenu.linkedRepos')}
                          aria-label={t('actionMenu.linkedRepos')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setRepoTargetId(proj.id);
                            onViewChange('repos');
                          }}
                          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] px-1.5 text-[11px] text-[#7a8190] transition-colors hover:bg-[#e9edf4] hover:text-[#2864eb]"
                        >
                          <Icon icon="lucide:folder-open" className="h-3.5 w-3.5" />
                          {projRepos.length > 0 ? (
                            <span className="tabular-nums">{projRepos.length}</span>
                          ) : null}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="my-1 h-px bg-[#eef0f5]" />

                {singleOrSelectedProject ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRepoTargetId(singleOrSelectedProject.id);
                      onViewChange('repos');
                    }}
                    className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-[13px] font-medium text-[#3c4556] transition-colors hover:bg-[#f5f6fa]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon icon="lucide:folder-open" className="h-4 w-4 text-[#6a717e]" />
                      <span>{t('actionMenu.linkedRepos')}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[12px] tabular-nums text-[#8a909b]">
                      {activeWorkspaces.length > 0 ? <span>{activeWorkspaces.length}</span> : null}
                      <Icon icon="heroicons:chevron-right" className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => onViewChange('new')}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] font-medium text-[#2864eb] transition-colors hover:bg-[#eef3ff]"
                >
                  <Icon icon="heroicons:plus" className="h-4 w-4" />
                  <span>{t('home.newProject')}</span>
                </button>
              </div>
            ) : view === 'new' ? (
              <form onSubmit={(e) => void handleCreateProjectSubmit(e)} className="space-y-3 p-1">
                <button
                  type="button"
                  onClick={() => onViewChange('list')}
                  className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-medium text-[#6a717e] hover:text-[#15171d]"
                >
                  <Icon icon="heroicons:chevron-left" className="h-3.5 w-3.5" />
                  <span>{t('home.newProject')}</span>
                </button>
                <input
                  autoFocus
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder={t('home.newProjectPlaceholder')}
                  className="h-9 w-full rounded-[10px] bg-[#f3f5f9] px-3 text-[13px] text-[#15171d] placeholder:text-[#888f9c] focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb] focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onViewChange('list')}
                    className="h-8 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#3c4556] hover:bg-[#e9edf4]"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="h-8 cursor-pointer rounded-[9px] bg-[#15171c] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
                  >
                    {busyAction ? t('common.creating') : t('common.create')}
                  </button>
                </div>
              </form>
            ) : repoProject ? (
              <div className="space-y-2 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setPendingTrustPath(null);
                    onViewChange('list');
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border-b border-[#eef0f5] px-2 py-1.5 text-[12.5px] font-medium text-[#6a717e] hover:bg-[#f5f6fa] hover:text-[#15171d]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Icon icon="heroicons:chevron-left" className="h-3.5 w-3.5" />
                    <span>{t('actionMenu.linkedRepos')}</span>
                  </span>
                  <span className="max-w-[120px] truncate text-[11.5px] text-[#8a909b]">
                    {repoProject.name}
                  </span>
                </button>

                <div className="max-h-52 space-y-1.5 overflow-y-auto px-0.5">
                  {pendingTrustPath ? (
                    <div className="space-y-2 rounded-[11px] bg-[#f5f7fb] p-3">
                      <div className="text-[12.5px] font-semibold text-[#15171d]">
                        {t('actionMenu.repoTrustConfirmTitle')}
                      </div>
                      <div
                        title={pendingTrustPath}
                        className="truncate font-mono text-[11px] text-[#6a717e]"
                      >
                        {formatCompactWorkspacePath(pendingTrustPath)}
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-[#6a717e]">
                        {t('actionMenu.repoTrustConfirmDesc')}
                      </p>
                      <div className="flex justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={updatingRepos}
                          onClick={() => setPendingTrustPath(null)}
                          className="h-7 cursor-pointer rounded-[8px] bg-white px-2.5 text-[11.5px] font-medium text-[#3c4556] shadow-2xs"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          disabled={updatingRepos}
                          onClick={() => void handleToggleTrust(pendingTrustPath, true)}
                          className="h-7 cursor-pointer rounded-[8px] bg-[#15171c] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#2c303a]"
                        >
                          {updatingRepos
                            ? t('common.saving')
                            : t('actionMenu.repoTrustConfirmAction')}
                        </button>
                      </div>
                    </div>
                  ) : repoWorkspaces.length === 0 ? (
                    <div className="px-2 py-2 text-[12.5px] text-[#7a8190]">
                      {t('actionMenu.noLinkedRepos')}
                    </div>
                  ) : (
                    repoWorkspaces.map((entry, idx) => {
                      const trustInfo = getPathTrustInfo(entry.path);
                      return (
                        <div
                          key={`${entry.path}-${idx}`}
                          className="flex items-center justify-between gap-1.5 rounded-[10px] bg-[#f5f6f8] px-2.5 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div
                              title={entry.path}
                              className="truncate font-mono text-[11.5px] text-[#15171d]"
                            >
                              {formatCompactWorkspacePath(entry.path)}
                            </div>
                            {onToggleWorkspaceTrust ? (
                              <button
                                type="button"
                                disabled={updatingRepos}
                                onClick={() => {
                                  if (trustInfo.trusted) {
                                    void handleToggleTrust(entry.path, false);
                                  } else {
                                    setPendingTrustPath(entry.path);
                                  }
                                }}
                                className={`mt-1 inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                                  trustInfo.trusted
                                    ? 'bg-[#eef3ff] text-[#2864eb]'
                                    : 'bg-black/[0.06] text-[#6a717e] hover:text-[#15171d]'
                                }`}
                              >
                                {trustInfo.trusted ? (
                                  <Icon icon="heroicons:check" className="h-2.5 w-2.5" />
                                ) : null}
                                <span>
                                  {trustInfo.trusted
                                    ? t('actionMenu.repoTrusted')
                                    : t('actionMenu.repoAllowBuild')}
                                </span>
                              </button>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            disabled={updatingRepos}
                            onClick={() => void handleRemoveRepo(repoProject, idx)}
                            aria-label={t('actionMenu.removeRepoAria')}
                            className="inline-grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-[7px] text-[#7a8190] hover:bg-black/[0.06] hover:text-[#15171d]"
                          >
                            <Icon icon="heroicons:x-mark" className="h-3.5 w-3.5" />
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
                    onClick={() => void handleAddRepo(repoProject)}
                    className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9.5px] bg-[#f3f5f9] text-[12.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4] disabled:opacity-50"
                  >
                    <Icon icon="heroicons:plus" className="h-3.5 w-3.5" />
                    <span>{updatingRepos ? t('common.saving') : t('actionMenu.addRepo')}</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </PopoverContent>
        </Popover>
      </h1>

      {singleOrSelectedProject && activeWorkspaces[0] ? (
        <button
          type="button"
          onClick={() => {
            setRepoTargetId(singleOrSelectedProject.id);
            onViewChange('repos');
            onOpenChange(true);
          }}
          title={activeWorkspaces.map((w) => w.path).join('\n')}
          className="inline-flex h-7 max-w-[240px] cursor-pointer items-center gap-1.5 rounded-full bg-[#f5f6f8] px-3 font-mono text-[11.5px] text-[#6a717e] transition-colors hover:bg-[#eceff5] hover:text-[#2864eb]"
        >
          <Icon icon="lucide:folder-open" className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {formatCompactWorkspacePath(activeWorkspaces[0].path)}
          </span>
          {activeWorkspaces.length > 1 ? (
            <span className="rounded-full bg-black/[0.06] px-1.5 text-[10px]">
              +{activeWorkspaces.length - 1}
            </span>
          ) : null}
        </button>
      ) : null}
    </div>
  );
};
