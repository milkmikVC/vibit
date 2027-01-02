import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  AgentActivityState,
  AiHostsIntegrationStatus,
  AppUpdateState,
  ArchiveArtifactResult,
  ArtifactMeta,
  ProjectManifest,
} from '@antielement/shared';
import { ArtifactCoverCard } from '../home/ArtifactCoverCard';
import { HomeAssetRail } from '../home/HomeAssetRail';
import { HOME_KIND_SOLID_ICON, HomeSolidIcon } from '../home/HomeSolidIcons';
import { HomeTopBar } from '../home/HomeTopBar';
import { ProjectSection } from '../home/ProjectSection';
import {
  computeTypeFilterCounts,
  filterAndSortHomeEntries,
  filterProjectsBySelection,
  getDefaultStarterTitle,
  getHomeKindLabel,
  groupHomeEntriesByProject,
  HOME_CREATE_KIND_ORDER,
  type HomeArtifactEntry,
  type HomeGroupMode,
  type HomeLayoutView,
  type HomeSortBy,
  type HomeTypeFilter,
} from '../home/homeGrouping';
import { useI18n } from '../i18n';
import { buildBundledBuiltinFontFaceCss } from '../lib/builtinFontsRuntime';
import { getTitlebarPaddingClass } from '../lib/platform';
import type { ExtendedArtifactKind } from '../workbenches/types';
import {
  DeleteArtifactDialog,
  formatStorageBytes,
  RenameArtifactDialog,
  RestoreArtifactDialog,
  type ArtifactActionEntry,
} from './ArtifactActionMenu';
import { VibitBrand } from './VibitBrand';

export type { HomeArtifactEntry, HomeGroupMode, HomeLayoutView, HomeSortBy, HomeTypeFilter };

export interface HomeViewProps {
  projects: ProjectManifest[];
  wsConnected: boolean;
  daemonPort?: number;
  daemonBaseUrl?: string;
  daemonSessionToken?: string;
  trustedWorkspaces?: string[];
  deniedWorkspaces?: string[];
  hostsStatus: AiHostsIntegrationStatus | null;
  agentActivity?: AgentActivityState | null;
  updateState?: AppUpdateState | null;
  busyAction: boolean;
  /** When true, StudioTabBar already renders Row 1 window chrome above HomeView. */
  embeddedInShell?: boolean;
  onOpenArtifact: (projectId: string, artifactId: string) => void;
  onTogglePin: (projectId: string, artifact: ArtifactMeta) => Promise<void>;
  onToggleLock: (projectId: string, artifact: ArtifactMeta) => Promise<void>;
  onArchiveArtifact: (projectId: string, artifact: ArtifactMeta) => Promise<ArchiveArtifactResult>;
  onUnarchiveArtifact: (
    projectId: string,
    artifact: ArtifactMeta,
    options?: { openAfterRestore?: boolean; suppressErrorDialog?: boolean },
  ) => Promise<void>;
  onRenameArtifact: (projectId: string, artifact: ArtifactMeta, nextTitle: string) => Promise<void>;
  onDuplicateArtifact: (projectId: string, artifact: ArtifactMeta) => Promise<void>;
  onMoveArtifact: (
    sourceProjectId: string,
    artifact: ArtifactMeta,
    targetProjectId: string,
  ) => Promise<void>;
  onDeleteArtifact: (projectId: string, artifact: ArtifactMeta) => Promise<void>;
  onCreateProject: (name: string) => Promise<void>;
  onUpdateProjectWorkspaces: (projectId: string, workspacePaths: string[]) => Promise<boolean>;
  onToggleWorkspaceTrust?: (workspacePath: string, trusted: boolean) => Promise<void>;
  onCreateStarterArtifact: (
    projectId: string,
    kind: ExtendedArtifactKind,
    title?: string,
  ) => Promise<void>;
  onOpenImport: (droppedFile?: File) => void;
  onOpenCapture: () => void;
  onOpenHostsGuide: () => void;
  onOpenChangelog: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  projects,
  daemonBaseUrl,
  daemonSessionToken,
  trustedWorkspaces = [],
  deniedWorkspaces = [],
  hostsStatus,
  agentActivity = null,
  busyAction,
  embeddedInShell = false,
  onOpenArtifact,
  onTogglePin,
  onToggleLock,
  onArchiveArtifact,
  onUnarchiveArtifact,
  onRenameArtifact,
  onDuplicateArtifact,
  onMoveArtifact,
  onDeleteArtifact,
  onCreateProject,
  onUpdateProjectWorkspaces,
  onToggleWorkspaceTrust,
  onCreateStarterArtifact,
  onOpenImport,
  onOpenCapture,
  onOpenHostsGuide,
}) => {
  const { locale, t } = useI18n();
  const fontFaceCss = useMemo(() => buildBundledBuiltinFontFaceCss(), []);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('__all__');
  const [layoutView, setLayoutView] = useState<HomeLayoutView>('grid');
  const [groupMode, setGroupMode] = useState<HomeGroupMode>('project');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<HomeSortBy>('updated');
  const [typeFilter, setTypeFilter] = useState<HomeTypeFilter>('any');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const [dragActive, setDragActive] = useState(false);
  const [renameTarget, setRenameTarget] = useState<ArtifactActionEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ArtifactActionEntry | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<ArtifactActionEntry | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const galleryScrollRef = useRef<HTMLDivElement | null>(null);
  const prevProjectIdsRef = useRef<Set<string>>(new Set(projects.map((p) => p.id)));

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Auto-select newly created projects or fall back gracefully if a project was removed
  useEffect(() => {
    const currentIds = new Set(projects.map((p) => p.id));
    const newlyAdded = projects.find((p) => !prevProjectIdsRef.current.has(p.id));
    prevProjectIdsRef.current = currentIds;
    if (newlyAdded && projects.length > 1) {
      setSelectedProjectId(newlyAdded.id);
      return;
    }
    if (selectedProjectId !== '__all__' && !currentIds.has(selectedProjectId)) {
      setSelectedProjectId('__all__');
    }
  }, [projects, selectedProjectId]);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  const handleTypeFilterChange = (next: HomeTypeFilter) => {
    setTypeFilter(next);
    if (galleryScrollRef.current) {
      galleryScrollRef.current.scrollTop = 0;
    }
  };

  const scopedProjects = useMemo(
    () => filterProjectsBySelection(projects, selectedProjectId),
    [projects, selectedProjectId],
  );

  const singleFocusedProject = scopedProjects.length === 1 ? scopedProjects[0]! : null;
  const isMultiProjectScope = scopedProjects.length > 1;
  const hasNarrowingFilter =
    typeFilter !== 'any' || pinnedOnly || searchQuery.trim().length > 0;

  const { totalEntriesCount, activeEntriesCount, archivedEntriesCount } = useMemo(() => {
    let total = 0;
    let active = 0;
    for (const p of scopedProjects) {
      for (const a of p.artifacts) {
        total += 1;
        if (!a.archived) active += 1;
      }
    }
    return {
      totalEntriesCount: total,
      activeEntriesCount: active,
      archivedEntriesCount: total - active,
    };
  }, [scopedProjects]);

  const typeCounts = useMemo(
    () =>
      computeTypeFilterCounts(scopedProjects, {
        searchQuery,
        pinnedOnly,
        showArchived,
      }),
    [scopedProjects, searchQuery, pinnedOnly, showArchived],
  );

  const filterState = useMemo(
    () => ({
      typeFilter,
      searchQuery,
      sortBy,
      pinnedOnly,
      showArchived,
    }),
    [typeFilter, searchQuery, sortBy, pinnedOnly, showArchived],
  );

  const flatEntries = useMemo(
    () => filterAndSortHomeEntries(scopedProjects, filterState),
    [scopedProjects, filterState],
  );

  const projectSections = useMemo(
    () => groupHomeEntriesByProject(scopedProjects, filterState),
    [scopedProjects, filterState],
  );

  const handleCopyArtifactId = async (project: ProjectManifest, artifact: ArtifactMeta) => {
    const value = `${project.id}/${artifact.id}`;
    try {
      await navigator.clipboard?.writeText(value);
      showToast(t('home.toastCopied', { value }));
    } catch {
      showToast(t('home.toastId', { value }));
    }
  };

  const handleToggleArchiveEntry = async (project: ProjectManifest, artifact: ArtifactMeta) => {
    try {
      if (artifact.archived) {
        await onUnarchiveArtifact(project.id, artifact, { openAfterRestore: false });
        showToast(t('home.toastUnarchived', { title: artifact.title }));
        return;
      }
      const res = await onArchiveArtifact(project.id, artifact);
      const compressed = formatStorageBytes(res.compressedBytes);
      const savedPercent =
        res.originalBytes > 0 && res.savedBytes > 0
          ? Math.round((res.savedBytes / res.originalBytes) * 100)
          : 0;
      showToast(
        savedPercent > 0
          ? t('home.toastArchivedSaved', {
              title: artifact.title,
              compressed,
              percent: savedPercent,
            })
          : t('home.toastArchived', {
              title: artifact.title,
              compressed,
            }),
      );
    } catch {
      // ErrorDialog surfaced by App.tsx.
    }
  };

  const handleOpenEntry = (entry: HomeArtifactEntry) => {
    if (entry.artifact.archived) {
      setRestoreTarget({
        project: entry.project,
        artifact: entry.artifact as ArtifactMeta,
      });
    } else {
      onOpenArtifact(entry.project.id, entry.artifact.id);
    }
  };

  const handleUpdateWorkspacesWithToast = async (
    proj: ProjectManifest,
    nextPaths: string[],
    action: 'add' | 'remove',
  ) => {
    const ok = await onUpdateProjectWorkspaces(proj.id, nextPaths);
    if (ok) {
      showToast(
        action === 'add'
          ? t('actionMenu.repoToastAdded', { name: proj.name })
          : t('actionMenu.repoToastRemoved', { name: proj.name }),
      );
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onOpenImport(file);
    }
  };

  const anyHostReady =
    hostsStatus?.antigravity.state === 'connected' ||
    hostsStatus?.codex.state === 'connected' ||
    hostsStatus?.codex.state === 'configured';

  const useGroupedSections = isMultiProjectScope && groupMode === 'project';
  const hasMatchingItems = useGroupedSections
    ? projectSections.length > 0
    : flatEntries.length > 0;

  const galleryTransitionKey = `${selectedProjectId}:${typeFilter}:${layoutView}:${groupMode}:${pinnedOnly}:${showArchived}`;

  return (
    <div
      className={
        embeddedInShell
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden text-[#15171d]'
          : 'ae-view-in flex h-screen w-screen flex-col overflow-hidden bg-[#f1f3f6] text-[#15171d]'
      }
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) {
          return;
        }
        setDragActive(false);
      }}
      onDrop={handleDrop}
    >
      {!embeddedInShell ? (
        <header
          className={`ae-drag-region flex h-[50px] shrink-0 items-center justify-between gap-4 ${getTitlebarPaddingClass('pr-5')}`}
        >
          <div className="flex items-center gap-3">
            <VibitBrand />
          </div>
        </header>
      ) : null}

      <main className="ae-window-stage relative flex min-h-0 flex-1 overflow-hidden bg-white">
        {dragActive ? (
          <div className="absolute inset-3 z-40 flex flex-col items-center justify-center rounded-[15px] border-2 border-dashed border-[#2864eb] bg-white/95 backdrop-blur-sm">
            <div className="mb-2.5 inline-flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#eef3ff] text-[#2864eb]">
              <HomeSolidIcon name="import" className="h-5 w-5" />
            </div>
            <div className="text-[15px] font-semibold text-[#15171d]">{t('home.dropTitle')}</div>
            <div className="mt-1 text-[12.5px] text-[#7a8190]">{t('home.dropSubtitle')}</div>
          </div>
        ) : null}

        {/* Frame 01 · 资产库 Floating Frosted-Glass Left Vertical Asset Rail */}
        <HomeAssetRail
          typeFilter={typeFilter}
          typeCounts={typeCounts}
          onTypeFilterChange={handleTypeFilterChange}
        />

        {/* Scrollable Gallery with Generous Left Clearance Past .asset-rail */}
        <div
          ref={galleryScrollRef}
          className="ae-scroll-y-centered min-h-0 min-w-0 flex-1 pl-[56px] sm:pl-[66px] lg:pl-[74px]"
        >
          <div
            className="mx-auto max-w-[1460px]"
            style={{
              padding: 'clamp(28px, 2.8vw, 44px) clamp(28px, 3.55vw, 64px) 48px',
            }}
          >
            {/* Frame 01 · 资产库 Single-Row Top Bar (.pagetop) */}
            <HomeTopBar
              projects={projects}
              selectedProjectId={selectedProjectId}
              searchQuery={searchQuery}
              sortBy={sortBy}
              pinnedOnly={pinnedOnly}
              showArchived={showArchived}
              archivedTotalCount={archivedEntriesCount}
              groupMode={groupMode}
              showGroupToggle={isMultiProjectScope}
              layoutView={layoutView}
              busyAction={busyAction}
              trustedWorkspaces={trustedWorkspaces}
              deniedWorkspaces={deniedWorkspaces}
              onSelectProjectId={setSelectedProjectId}
              onSearchQueryChange={setSearchQuery}
              onSortByChange={setSortBy}
              onPinnedOnlyChange={setPinnedOnly}
              onShowArchivedChange={setShowArchived}
              onGroupModeChange={setGroupMode}
              onLayoutViewChange={setLayoutView}
              onCreateProject={onCreateProject}
              onCreateStarterArtifact={onCreateStarterArtifact}
              onUpdateProjectWorkspaces={handleUpdateWorkspacesWithToast}
              onToggleWorkspaceTrust={onToggleWorkspaceTrust}
              onOpenImport={() => onOpenImport()}
              onOpenCapture={onOpenCapture}
            />

            {/* Main Library Body (4-States + 3-Column Gallery / List with Smooth Crossfade) */}
            <div key={galleryTransitionKey} className="ae-fade-in">
              {projects.length === 0 ? (
                <div className="mx-auto mt-14 max-w-[468px] rounded-[20px] border border-[#e9ebf0] bg-[#f8f9fc] p-7 text-center">
                  <div className="mx-auto mb-3.5 inline-flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#eef3ff] text-[#2864eb]">
                    <HomeSolidIcon name="folder" className="h-5 w-5" />
                  </div>
                  <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#15171d]">
                    {t('home.emptyWorkspaceTitle')}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#707784]">
                    {t('home.emptyWorkspaceDesc')}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={onOpenHostsGuide}
                      className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[12px] bg-white px-3.5 text-[13px] font-medium whitespace-nowrap text-[#15171d] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.09)] transition-all hover:bg-[#f3f5f9] active:scale-[0.98]"
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          anyHostReady ? 'bg-success' : 'bg-[#2864eb]'
                        }`}
                      />
                      <span>{t('home.connectAi')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenImport()}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[12px] bg-white px-3.5 text-[13px] font-medium whitespace-nowrap text-[#15171d] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.09)] transition-all hover:bg-[#f3f5f9] active:scale-[0.98]"
                    >
                      <HomeSolidIcon name="import" className="h-3.5 w-3.5 text-[#6a717e]" />
                      <span>{t('home.importHtmlZip')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void onCreateProject(t('home.starterProjectName'))}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[14px] bg-[#15171c] px-4 text-[13px] font-medium whitespace-nowrap text-white transition-all hover:bg-[#2c303a] active:scale-[0.98] disabled:opacity-45"
                    >
                      <HomeSolidIcon name="plus" className="h-3.5 w-3.5" />
                      <span>{busyAction ? t('common.creating') : t('home.newProject')}</span>
                    </button>
                  </div>
                </div>
              ) : singleFocusedProject &&
                totalEntriesCount === 0 &&
                !hasNarrowingFilter ? (
                <div className="mx-auto mt-10 max-w-[640px] rounded-[20px] border border-dashed border-[#d8dee9] bg-[#f8f9fc] p-8 text-center">
                  <div className="text-[15px] font-semibold text-[#15171d]">
                    {t('home.projectEmptyTitle', { project: singleFocusedProject.name })}
                  </div>
                  <p className="mx-auto mt-1.5 max-w-[500px] text-[13px] text-[#7a8190]">
                    {t('home.projectEmptyDesc')}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    {HOME_CREATE_KIND_ORDER.map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void onCreateStarterArtifact(
                            singleFocusedProject.id,
                            kind,
                            getDefaultStarterTitle(kind, t),
                          )
                        }
                        className="group inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[12px] bg-white px-3.5 text-[12.5px] font-medium whitespace-nowrap text-[#15171d] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.08),0_1px_2px_rgba(15,26,48,0.03)] transition-all hover:text-[#2864eb] hover:shadow-[inset_0_0_0_1px_rgba(40,100,235,0.35)] active:scale-[0.98] disabled:opacity-50"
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
              ) : !hasMatchingItems ? (
                <div className="mx-auto mt-12 flex min-h-[240px] max-w-[440px] flex-col items-center justify-center rounded-[20px] border border-dashed border-[#d8dee9] bg-[#fafbfd] p-7 text-center">
                  {activeEntriesCount === 0 && archivedEntriesCount > 0 && !showArchived ? (
                    <>
                      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#f3f5f9] text-[#6a717e]">
                        <Icon icon="vibit-solid:archive" className="h-4.5 w-4.5" />
                      </div>
                      <p className="text-[14px] font-semibold text-[#15171d]">
                        {t('home.allArchivedTitle')}
                      </p>
                      <p className="mt-1 text-[12.5px] text-[#7a8190]">
                        {t('home.allArchivedDesc', { count: archivedEntriesCount })}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowArchived(true)}
                        className="mt-4 inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#15171c] px-4 text-[12.5px] font-medium whitespace-nowrap text-white transition-all hover:bg-[#2c303a] active:scale-[0.98]"
                      >
                        <Icon icon="vibit-solid:archive" className="h-3.5 w-3.5" />
                        <span>{t('home.showArchivedAction')}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#f3f5f9] text-[#687386]">
                        <HomeSolidIcon name="search" className="h-5 w-5" />
                      </div>
                      <p className="text-[14px] font-semibold text-[#15171d]">
                        {t('home.noMatchingTitle')}
                      </p>
                      <p className="mt-1 text-[12.5px] text-[#7a8190]">
                        {totalEntriesCount === 0
                          ? t('home.noMatchingEmptyDesc')
                          : t('home.noMatchingFilterDesc')}
                      </p>
                      <div className="mt-4 flex justify-center gap-2">
                        {hasNarrowingFilter ? (
                          <button
                            type="button"
                            onClick={() => {
                              setTypeFilter('any');
                              setPinnedOnly(false);
                              setSearchQuery('');
                            }}
                            className="inline-flex h-8.5 cursor-pointer items-center rounded-[12px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium whitespace-nowrap text-[#2864eb] transition-all hover:bg-[#eef3ff] active:scale-[0.98]"
                          >
                            {t('home.resetFilters')}
                          </button>
                        ) : isMultiProjectScope ? (
                          <button
                            type="button"
                            onClick={() => {
                              setGroupMode('project');
                              setTypeFilter('any');
                            }}
                            className="inline-flex h-8.5 cursor-pointer items-center rounded-[12px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium whitespace-nowrap text-[#2b3342] transition-all hover:bg-[#e9edf4] active:scale-[0.98]"
                          >
                            {t('home.groupByProject')}
                          </button>
                        ) : null}
                      </div>
                    </>
                  )}
                </div>
              ) : useGroupedSections ? (
                <div>
                  {projectSections.map((section) => (
                    <ProjectSection
                      key={section.project.id}
                      section={section}
                      projects={projects}
                      layoutView={layoutView}
                      daemonBaseUrl={daemonBaseUrl}
                      daemonSessionToken={daemonSessionToken}
                      fontFaceCss={fontFaceCss}
                      agentActivity={agentActivity}
                      busyAction={busyAction}
                      trustedWorkspaces={trustedWorkspaces}
                      deniedWorkspaces={deniedWorkspaces}
                      onOpenEntry={handleOpenEntry}
                      onCreateInProject={onCreateStarterArtifact}
                      onTogglePin={onTogglePin}
                      onToggleLock={onToggleLock}
                      onToggleArchive={handleToggleArchiveEntry}
                      onOpenRename={(entry) =>
                        setRenameTarget({
                          project: entry.project,
                          artifact: entry.artifact as ArtifactMeta,
                        })
                      }
                      onDuplicate={async (proj, art) => {
                        await onDuplicateArtifact(proj.id, art);
                        showToast(t('home.toastDuplicated', { title: art.title }));
                      }}
                      onCopyId={handleCopyArtifactId}
                      onUpdateProjectWorkspaces={handleUpdateWorkspacesWithToast}
                      onToggleWorkspaceTrust={onToggleWorkspaceTrust}
                      onMoveToProject={async (proj, art, targetId) => {
                        const targetName =
                          projects.find((p) => p.id === targetId)?.name ?? targetId;
                        await onMoveArtifact(proj.id, art, targetId);
                        showToast(t('home.toastMovedTo', { target: targetName }));
                      }}
                      onOpenDelete={(entry) =>
                        setDeleteTarget({
                          project: entry.project,
                          artifact: entry.artifact as ArtifactMeta,
                        })
                      }
                    />
                  ))}
                </div>
              ) : layoutView === 'grid' ? (
                <div className="grid grid-cols-1 gap-x-[clamp(17px,1.75vw,32px)] gap-y-[29px] sm:grid-cols-2 lg:grid-cols-3">
                  {flatEntries.map((entry) => {
                    const artMeta = entry.artifact as ArtifactMeta;
                    return (
                      <ArtifactCoverCard
                        key={`${entry.project.id}/${entry.artifact.id}`}
                        variant="grid"
                        showProjectName={isMultiProjectScope}
                        project={entry.project}
                        artifact={entry.artifact}
                        projects={projects}
                        daemonBaseUrl={daemonBaseUrl}
                        daemonSessionToken={daemonSessionToken}
                        fontFaceCss={fontFaceCss}
                        agentActivity={agentActivity}
                        busyAction={busyAction}
                        trustedWorkspaces={trustedWorkspaces}
                        deniedWorkspaces={deniedWorkspaces}
                        onOpen={() => handleOpenEntry(entry)}
                        onTogglePin={() => onTogglePin(entry.project.id, artMeta)}
                        onToggleLock={() => onToggleLock(entry.project.id, artMeta)}
                        onToggleArchive={() => handleToggleArchiveEntry(entry.project, artMeta)}
                        onOpenRename={() =>
                          setRenameTarget({ project: entry.project, artifact: artMeta })
                        }
                        onDuplicate={async () => {
                          await onDuplicateArtifact(entry.project.id, artMeta);
                          showToast(t('home.toastDuplicated', { title: artMeta.title }));
                        }}
                        onCopyId={() => handleCopyArtifactId(entry.project, artMeta)}
                        onUpdateProjectWorkspaces={(nextPaths, action) =>
                          handleUpdateWorkspacesWithToast(entry.project, nextPaths, action)
                        }
                        onToggleWorkspaceTrust={onToggleWorkspaceTrust}
                        onMoveToProject={async (targetId) => {
                          const targetName =
                            projects.find((p) => p.id === targetId)?.name ?? targetId;
                          await onMoveArtifact(entry.project.id, artMeta, targetId);
                          showToast(t('home.toastMovedTo', { target: targetName }));
                        }}
                        onOpenDelete={() =>
                          setDeleteTarget({ project: entry.project, artifact: artMeta })
                        }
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
                  {flatEntries.map((entry) => {
                    const artMeta = entry.artifact as ArtifactMeta;
                    return (
                      <ArtifactCoverCard
                        key={`${entry.project.id}/${entry.artifact.id}`}
                        variant="list"
                        project={entry.project}
                        artifact={entry.artifact}
                        projects={projects}
                        daemonBaseUrl={daemonBaseUrl}
                        daemonSessionToken={daemonSessionToken}
                        fontFaceCss={fontFaceCss}
                        agentActivity={agentActivity}
                        busyAction={busyAction}
                        trustedWorkspaces={trustedWorkspaces}
                        deniedWorkspaces={deniedWorkspaces}
                        onOpen={() => handleOpenEntry(entry)}
                        onTogglePin={() => onTogglePin(entry.project.id, artMeta)}
                        onToggleLock={() => onToggleLock(entry.project.id, artMeta)}
                        onToggleArchive={() => handleToggleArchiveEntry(entry.project, artMeta)}
                        onOpenRename={() =>
                          setRenameTarget({ project: entry.project, artifact: artMeta })
                        }
                        onDuplicate={async () => {
                          await onDuplicateArtifact(entry.project.id, artMeta);
                          showToast(t('home.toastDuplicated', { title: artMeta.title }));
                        }}
                        onCopyId={() => handleCopyArtifactId(entry.project, artMeta)}
                        onUpdateProjectWorkspaces={(nextPaths, action) =>
                          handleUpdateWorkspacesWithToast(entry.project, nextPaths, action)
                        }
                        onToggleWorkspaceTrust={onToggleWorkspaceTrust}
                        onMoveToProject={async (targetId) => {
                          const targetName =
                            projects.find((p) => p.id === targetId)?.name ?? targetId;
                          await onMoveArtifact(entry.project.id, artMeta, targetId);
                          showToast(t('home.toastMovedTo', { target: targetName }));
                        }}
                        onOpenDelete={() =>
                          setDeleteTarget({ project: entry.project, artifact: artMeta })
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <RenameArtifactDialog
        entry={renameTarget}
        onClose={() => setRenameTarget(null)}
        onRename={onRenameArtifact}
      />

      <DeleteArtifactDialog
        entry={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDelete={onDeleteArtifact}
      />

      <RestoreArtifactDialog
        entry={restoreTarget}
        onClose={() => setRestoreTarget(null)}
        onRestore={async (projectId, artifact, openAfterRestore) => {
          await onUnarchiveArtifact(projectId, artifact, {
            openAfterRestore,
            suppressErrorDialog: true,
          });
          if (!openAfterRestore) {
            showToast(t('home.toastUnarchived', { title: artifact.title }));
          }
        }}
      />

      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="ae-toast-in pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#15171c] px-4 py-1.5 text-[12.5px] font-medium whitespace-nowrap text-white shadow-[0_12px_32px_rgba(15,23,42,0.22)]"
        >
          {toastMessage}
        </div>
      ) : null}
    </div>
  );
};
