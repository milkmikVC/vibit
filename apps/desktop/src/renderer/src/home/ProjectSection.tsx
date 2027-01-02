import React, { useState } from 'react';
import type { AgentActivityState, ArtifactMeta, ProjectManifest } from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { useI18n } from '../i18n';
import type { ExtendedArtifactKind, PolymorphicArtifactMeta } from '../workbenches/types';
import { ArtifactCoverCard } from './ArtifactCoverCard';
import { HOME_KIND_SOLID_ICON, HomeSolidIcon } from './HomeSolidIcons';
import {
  formatCompactWorkspacePath,
  getDefaultStarterTitle,
  getHomeKindLabel,
  getNewArtifactPlaceholder,
  getProjectLinkedWorkspaces,
  HOME_CREATE_KIND_ORDER,
  type HomeArtifactEntry,
  type HomeLayoutView,
  type ProjectGroupSection,
} from './homeGrouping';

export interface ProjectSectionProps {
  section: ProjectGroupSection;
  projects: ProjectManifest[];
  layoutView: HomeLayoutView;
  daemonBaseUrl?: string;
  daemonSessionToken?: string;
  fontFaceCss: string;
  agentActivity?: AgentActivityState | null;
  busyAction: boolean;
  trustedWorkspaces?: string[];
  deniedWorkspaces?: string[];
  onOpenEntry: (entry: HomeArtifactEntry) => void;
  onCreateInProject: (
    projectId: string,
    kind: ExtendedArtifactKind,
    title?: string,
  ) => Promise<void>;
  onTogglePin: (projectId: string, artifact: ArtifactMeta) => Promise<void>;
  onToggleLock: (projectId: string, artifact: ArtifactMeta) => Promise<void>;
  onToggleArchive: (project: ProjectManifest, artifact: ArtifactMeta) => Promise<void>;
  onOpenRename: (entry: HomeArtifactEntry) => void;
  onDuplicate: (project: ProjectManifest, artifact: ArtifactMeta) => Promise<void>;
  onCopyId: (project: ProjectManifest, artifact: ArtifactMeta) => Promise<void>;
  onUpdateProjectWorkspaces: (
    project: ProjectManifest,
    nextPaths: string[],
    action: 'add' | 'remove',
  ) => Promise<void>;
  onToggleWorkspaceTrust?: (workspacePath: string, trusted: boolean) => Promise<void>;
  onMoveToProject: (
    project: ProjectManifest,
    artifact: ArtifactMeta,
    targetProjectId: string,
  ) => Promise<void>;
  onOpenDelete: (entry: HomeArtifactEntry) => void;
}

export const ProjectSection: React.FC<ProjectSectionProps> = ({
  section,
  projects,
  layoutView,
  daemonBaseUrl,
  daemonSessionToken,
  fontFaceCss,
  agentActivity,
  busyAction,
  trustedWorkspaces,
  deniedWorkspaces,
  onOpenEntry,
  onCreateInProject,
  onTogglePin,
  onToggleLock,
  onToggleArchive,
  onOpenRename,
  onDuplicate,
  onCopyId,
  onUpdateProjectWorkspaces,
  onToggleWorkspaceTrust,
  onMoveToProject,
  onOpenDelete,
}) => {
  const { locale, t } = useI18n();
  const { project, entries } = section;
  const [collapsed, setCollapsed] = useState(false);
  const [newPopoverOpen, setNewPopoverOpen] = useState(false);
  const [selectedKind, setSelectedKind] = useState<ExtendedArtifactKind>('design');
  const [draftTitle, setDraftTitle] = useState('');
  const [linkingRepo, setLinkingRepo] = useState(false);

  const workspaces = getProjectLinkedWorkspaces(project);
  const primaryWorkspace = workspaces[0];

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    const title = draftTitle.trim() || getDefaultStarterTitle(selectedKind, t);
    await onCreateInProject(project.id, selectedKind, title);
    setDraftTitle('');
    setNewPopoverOpen(false);
  };

  const handleQuickCreateKind = async (kind: ExtendedArtifactKind) => {
    if (busyAction) return;
    await onCreateInProject(project.id, kind, getDefaultStarterTitle(kind, t));
  };

  const handlePickRepo = async () => {
    const picker = window.antielement?.pickWorkspaceDir;
    if (!picker || linkingRepo) return;
    setLinkingRepo(true);
    try {
      const picked = await picker(primaryWorkspace?.path ?? project.gitRepoRoot);
      if (!picked.canceled && picked.path) {
        await onUpdateProjectWorkspaces(
          project,
          [...workspaces.map((w) => w.path), picked.path],
          'add',
        );
      }
    } finally {
      setLinkingRepo(false);
    }
  };

  return (
    <section className="mb-10 last:mb-0">
      {/* Clean Collapsible Project Header (zero negative-margin self-clipping) */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={t('home.projectCollapseAria', { project: project.name })}
            className="group inline-flex max-w-full min-w-0 cursor-pointer items-center gap-2 rounded-[10px] py-1 text-left transition-colors active:scale-[0.99]"
          >
            <HomeSolidIcon
              name={collapsed ? 'chevron-right' : 'chevron-down'}
              className="h-3.5 w-3.5 shrink-0 text-[#9096a1] transition-colors group-hover:text-[#2864eb]"
            />
            <span className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.02em] whitespace-nowrap text-[#15171d]">
              {project.name}
            </span>
            <span className="shrink-0 rounded-full bg-[#f3f5f9] px-2 py-0.5 text-[11.5px] font-medium tabular-nums text-[#7a8190]">
              {entries.length}
            </span>
          </button>

          {primaryWorkspace ? (
            <span
              title={workspaces.map((w) => w.path).join('\n')}
              className="hidden max-w-[240px] shrink-0 items-center gap-1.5 rounded-full bg-[#f5f6f8] px-2.5 py-0.5 font-mono text-[11px] text-[#6a717e] sm:inline-flex"
            >
              <HomeSolidIcon name="folder-open" className="h-3 w-3 shrink-0 text-[#8a909b]" />
              <span className="truncate">{formatCompactWorkspacePath(primaryWorkspace.path)}</span>
              {workspaces.length > 1 ? (
                <span className="shrink-0 rounded-full bg-black/[0.06] px-1.5 text-[10px]">
                  +{workspaces.length - 1}
                </span>
              ) : null}
            </span>
          ) : window.antielement?.pickWorkspaceDir ? (
            <button
              type="button"
              disabled={linkingRepo}
              onClick={() => void handlePickRepo()}
              className="hidden shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#f5f6f8] px-2.5 py-0.5 text-[11.5px] whitespace-nowrap text-[#7a8190] transition-all hover:bg-[#eceff5] hover:text-[#2864eb] active:scale-[0.98] disabled:opacity-50 sm:inline-flex"
            >
              <HomeSolidIcon name="folder-open" className="h-3 w-3" />
              <span>{t('home.projectLinkRepo')}</span>
            </button>
          ) : null}
        </div>

        <Popover open={newPopoverOpen} onOpenChange={setNewPopoverOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[11px] bg-[#f5f6f8] px-3 text-[12.5px] font-medium whitespace-nowrap text-[#2b3342] transition-all hover:bg-[#eceff5] hover:text-[#2864eb] active:scale-[0.98]"
            >
              <HomeSolidIcon name="plus" className="h-3 w-3" />
              <span>{t('home.projectNewButton')}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[324px] space-y-3 rounded-[18px] border-[#141f35]/[0.08] bg-white p-3.5 text-[#15171d] shadow-[0_18px_48px_-12px_rgba(17,28,52,0.18)]"
          >
            <div className="truncate text-[13px] font-semibold text-[#15171d]">
              {t('home.projectNewTitle', { project: project.name })}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {HOME_CREATE_KIND_ORDER.map((kind) => {
                const isSelected = selectedKind === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setSelectedKind(kind)}
                    className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-[11px] px-2 py-2 text-[11.5px] font-medium whitespace-nowrap transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'bg-[#eef3ff] font-semibold text-[#2864eb] shadow-[inset_0_0_0_1.5px_#2864eb]'
                        : 'bg-[#f5f6f8] text-[#6a717e] hover:bg-[#eceff5] hover:text-[#15171d]'
                    }`}
                  >
                    <HomeSolidIcon
                      name={HOME_KIND_SOLID_ICON[kind]}
                      className={`h-4 w-4 shrink-0 ${isSelected ? 'text-[#2864eb]' : 'text-[#6a717e]'}`}
                    />
                    <span>{getHomeKindLabel(kind, locale, t)}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-2.5">
              <input
                autoFocus
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={getNewArtifactPlaceholder(selectedKind, t)}
                className="h-8.5 w-full rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] text-[#15171d] placeholder:text-[#8a909b] focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewPopoverOpen(false)}
                  className="h-8 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium whitespace-nowrap text-[#3c4556] transition-all hover:bg-[#e9edf4] active:scale-[0.98]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="h-8 cursor-pointer rounded-[9px] bg-[#15171c] px-3.5 text-[12.5px] font-medium whitespace-nowrap text-white transition-all hover:bg-[#2c303a] active:scale-[0.98] disabled:opacity-45"
                >
                  {busyAction ? t('common.creating') : t('common.create')}
                </button>
              </div>
            </form>
          </PopoverContent>
        </Popover>
      </div>

      {/* Section Body */}
      {!collapsed ? (
        entries.length === 0 ? (
          <div className="rounded-[18px] border border-dashed border-[#d8dee9] bg-[#f8f9fc] p-7 text-center">
            <div className="text-[14px] font-semibold text-[#15171d]">
              {t('home.projectEmptyTitle', { project: project.name })}
            </div>
            <p className="mx-auto mt-1 max-w-[520px] text-[12.5px] text-[#7a8190]">
              {t('home.projectEmptyDesc')}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {HOME_CREATE_KIND_ORDER.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleQuickCreateKind(kind)}
                  className="group inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-[12px] bg-white px-3 text-[12.5px] font-medium whitespace-nowrap text-[#15171d] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.08),0_1px_2px_rgba(15,26,48,0.03)] transition-all hover:text-[#2864eb] hover:shadow-[inset_0_0_0_1px_rgba(40,100,235,0.35)] active:scale-[0.98] disabled:opacity-50"
                >
                  <HomeSolidIcon
                    name={HOME_KIND_SOLID_ICON[kind]}
                    className="h-3.5 w-3.5 text-[#6a717e] group-hover:text-[#2864eb]"
                  />
                  <span>+ {getHomeKindLabel(kind, locale, t)}</span>
                </button>
              ))}
            </div>
          </div>
        ) : layoutView === 'grid' ? (
          <div className="grid grid-cols-1 gap-x-[clamp(17px,1.75vw,32px)] gap-y-[29px] sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry) => {
              const artMeta = entry.artifact as ArtifactMeta;
              return (
                <ArtifactCoverCard
                  key={`${project.id}/${entry.artifact.id}`}
                  variant="grid"
                  showProjectName={false}
                  project={project}
                  artifact={entry.artifact as PolymorphicArtifactMeta}
                  projects={projects}
                  daemonBaseUrl={daemonBaseUrl}
                  daemonSessionToken={daemonSessionToken}
                  fontFaceCss={fontFaceCss}
                  agentActivity={agentActivity}
                  busyAction={busyAction}
                  trustedWorkspaces={trustedWorkspaces}
                  deniedWorkspaces={deniedWorkspaces}
                  onOpen={() => onOpenEntry(entry)}
                  onTogglePin={() => onTogglePin(project.id, artMeta)}
                  onToggleLock={() => onToggleLock(project.id, artMeta)}
                  onToggleArchive={() => onToggleArchive(project, artMeta)}
                  onOpenRename={() => onOpenRename(entry)}
                  onDuplicate={() => onDuplicate(project, artMeta)}
                  onCopyId={() => onCopyId(project, artMeta)}
                  onUpdateProjectWorkspaces={(paths, action) =>
                    onUpdateProjectWorkspaces(project, paths, action)
                  }
                  onToggleWorkspaceTrust={onToggleWorkspaceTrust}
                  onMoveToProject={(targetId) => onMoveToProject(project, artMeta, targetId)}
                  onOpenDelete={() => onOpenDelete(entry)}
                />
              );
            })}
          </div>
        ) : (
          <div>
            <div className="grid grid-cols-[2.2fr_1.1fr_0.9fr_0.7fr_96px] border-b border-[#e9ebf0] px-2 pb-2.5 text-[11.5px] font-medium tracking-wide text-[#8a909b]">
              <span>{t('home.tableColArtifact')}</span>
              <span>{t('home.tableColProject')}</span>
              <span>{t('home.tableColType')}</span>
              <span>{t('home.tableColUpdated')}</span>
              <span className="text-right">{t('home.tableColAction')}</span>
            </div>
            {entries.map((entry) => {
              const artMeta = entry.artifact as ArtifactMeta;
              return (
                <ArtifactCoverCard
                  key={`${project.id}/${entry.artifact.id}`}
                  variant="list"
                  project={project}
                  artifact={entry.artifact as PolymorphicArtifactMeta}
                  projects={projects}
                  daemonBaseUrl={daemonBaseUrl}
                  daemonSessionToken={daemonSessionToken}
                  fontFaceCss={fontFaceCss}
                  agentActivity={agentActivity}
                  busyAction={busyAction}
                  trustedWorkspaces={trustedWorkspaces}
                  deniedWorkspaces={deniedWorkspaces}
                  onOpen={() => onOpenEntry(entry)}
                  onTogglePin={() => onTogglePin(project.id, artMeta)}
                  onToggleLock={() => onToggleLock(project.id, artMeta)}
                  onToggleArchive={() => onToggleArchive(project, artMeta)}
                  onOpenRename={() => onOpenRename(entry)}
                  onDuplicate={() => onDuplicate(project, artMeta)}
                  onCopyId={() => onCopyId(project, artMeta)}
                  onUpdateProjectWorkspaces={(paths, action) =>
                    onUpdateProjectWorkspaces(project, paths, action)
                  }
                  onToggleWorkspaceTrust={onToggleWorkspaceTrust}
                  onMoveToProject={(targetId) => onMoveToProject(project, artMeta, targetId)}
                  onOpenDelete={() => onOpenDelete(entry)}
                />
              );
            })}
          </div>
        )
      ) : null}
    </section>
  );
};
