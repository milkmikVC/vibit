import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  AgentActivityState,
  AiHostsIntegrationStatus,
  AppUpdateState,
  ProjectManifest,
} from '@antielement/shared';
import { VibitBrand } from '../components/VibitBrand';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/ui/tooltip';
import { useI18n } from '../i18n';
import { formatShortcut, getShortcutLabel, getTitlebarPaddingClass } from '../lib/platform';
import { ARTIFACT_KIND_VISUALS } from '../workbenches/registry';
import { normalizeArtifactKind, type PolymorphicArtifactMeta } from '../workbenches/types';
import {
  StudioTopbarActions,
  type StudioTopbarWorkbenchProps,
} from './StudioTopbarActions';
import {
  HOME_TAB_KEY,
  type ActiveTabSelection,
  type StudioTabDescriptor,
  type TabKey,
} from './useTabManager';

export interface StudioTabBarProps {
  projects: ProjectManifest[];
  tabs: StudioTabDescriptor[];
  activeTab: ActiveTabSelection;
  dirtyTabKeys: ReadonlySet<TabKey>;
  wsConnected: boolean;
  daemonPort?: number;
  hostsStatus: AiHostsIntegrationStatus | null;
  agentActivity: AgentActivityState | null;
  updateState: AppUpdateState | null;
  busyAction?: boolean;
  currentProjectId?: string | null;
  currentArtifactId?: string | null;
  workbench?: StudioTopbarWorkbenchProps | null;
  onSelectHome: () => void;
  onSelectTab: (key: TabKey) => void;
  onCloseTab: (key: TabKey) => void;
  onOpenArtifactTab?: (projectId: string, artifactId: string) => void;
  onCreateProject?: (name: string) => Promise<void>;
  onOpenHostsGuide: () => void;
  onOpenChangelog: () => void;
}

const OpenTabQuickButton: React.FC<{
  projects: ProjectManifest[];
  currentProjectId: string | null;
  currentArtifactId: string | null;
  busyAction: boolean;
  onSelectHome: () => void;
  onOpenArtifactTab?: (projectId: string, artifactId: string) => void;
  onCreateProject?: (name: string) => Promise<void>;
}> = ({
  projects,
  currentProjectId,
  currentArtifactId,
  busyAction,
  onSelectHome,
  onOpenArtifactTab,
  onCreateProject,
}) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [browsedProjectId, setBrowsedProjectId] = useState<string | null>(null);
  const [newProjectName, setNewProjectName] = useState('');

  if (!onOpenArtifactTab) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onSelectHome}
            aria-label={t('tabs.openTabAria')}
            className="ae-no-drag mb-[3px] -ml-1.5 inline-flex h-[29px] w-[29px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-[#5d6471] transition-colors hover:bg-[#111827]/[0.05] hover:text-foreground dark:text-muted-foreground"
          >
            <Icon icon="heroicons:plus" className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{t('tabs.openTabTooltip')}</TooltipContent>
      </Tooltip>
    );
  }

  const browsedProject =
    projects.find((p) => p.id === (browsedProjectId ?? currentProjectId)) ?? projects[0] ?? null;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setBrowsedProjectId(currentProjectId ?? projects[0]?.id ?? null);
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t('tabs.openTabAria')}
              className={`ae-no-drag mb-[3px] -ml-1.5 inline-flex h-[29px] w-[29px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] transition-colors ${
                open
                  ? 'bg-accent-soft text-accent'
                  : 'text-[#5d6471] hover:bg-[#111827]/[0.05] hover:text-foreground dark:text-muted-foreground'
              }`}
            >
              <Icon icon="heroicons:plus" className="h-4 w-4" />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{t('tabs.openTabTooltip')}</TooltipContent>
      </Tooltip>

      <PopoverContent align="start" className="w-[316px] space-y-2.5 rounded-2xl p-2.5">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onSelectHome();
          }}
          className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-accent-soft hover:text-accent"
        >
          <span className="inline-flex items-center gap-2">
            <Icon icon="heroicons:squares-2x2" className="h-4 w-4 text-accent" />
            <span>{t('tabs.browseLibrary')}</span>
          </span>
          <Icon icon="heroicons:chevron-right" className="h-3.5 w-3.5 text-subtle-foreground" />
        </button>

        {projects.length > 0 ? (
          <div className="border-t border-border pt-2">
            {projects.length > 1 ? (
              <div className="mb-2 flex flex-wrap gap-1 px-0.5">
                {projects.map((proj) => {
                  const selected = proj.id === browsedProject?.id;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => setBrowsedProjectId(proj.id)}
                      className={`inline-flex h-6.5 max-w-[140px] cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11.5px] font-medium transition-colors ${
                        selected
                          ? 'bg-accent-soft text-accent'
                          : 'bg-surface-elevated text-muted-foreground hover:bg-surface-hover hover:text-foreground'
                      }`}
                    >
                      <span className="truncate">{proj.name}</span>
                      <span className="text-[10.5px] tabular-nums opacity-75">
                        {proj.artifacts.filter((a) => !a.archived).length}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mb-1 px-2 text-[11px] font-semibold text-subtle-foreground">
                {browsedProject?.name}
              </div>
            )}

            {browsedProject ? (
              <div className="ae-scroll-y max-h-48 space-y-0.5">
                {browsedProject.artifacts
                  .filter((art) => !art.archived)
                  .map((art) => {
                    const artKind = normalizeArtifactKind((art as PolymorphicArtifactMeta).kind);
                    const artVisual = ARTIFACT_KIND_VISUALS[artKind];
                    const isCurrent =
                      browsedProject.id === currentProjectId && art.id === currentArtifactId;
                    return (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          onOpenArtifactTab(browsedProject.id, art.id);
                          setOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                          isCurrent
                            ? 'bg-accent-soft font-medium text-accent'
                            : 'text-foreground hover:bg-surface-hover'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon
                            icon={artVisual.icon}
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isCurrent ? 'text-accent' : 'text-muted-foreground'
                            }`}
                          />
                          <span className="truncate">{art.title}</span>
                        </span>
                        <span className="shrink-0 text-[11px] text-subtle-foreground">
                          {t(artVisual.shortLabelKey)}
                        </span>
                      </button>
                    );
                  })}
              </div>
            ) : null}
          </div>
        ) : null}

        {onCreateProject ? (
          <form
            className="border-t border-border pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newProjectName.trim() && !busyAction) {
                void onCreateProject(newProjectName.trim()).then(() => {
                  setNewProjectName('');
                  setOpen(false);
                });
              }
            }}
          >
            <div className="flex items-center gap-1.5">
              <div className="ae-inspector-well flex-1">
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder={t('canvas.newProjectPlaceholder')}
                  className="w-full min-w-0 bg-transparent text-[12px] text-foreground outline-none placeholder:text-subtle-foreground"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction || !newProjectName.trim()}
                className="inline-flex h-[31px] w-[31px] shrink-0 cursor-pointer items-center justify-center rounded-[8.5px] bg-accent text-white transition-opacity hover:opacity-92 disabled:cursor-default disabled:opacity-40"
              >
                <Icon icon="heroicons:plus" className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        ) : null}
      </PopoverContent>
    </Popover>
  );
};

export const StudioTabBar: React.FC<StudioTabBarProps> = ({
  projects,
  tabs,
  activeTab,
  dirtyTabKeys,
  wsConnected,
  daemonPort,
  hostsStatus,
  agentActivity,
  updateState,
  busyAction = false,
  currentProjectId = null,
  currentArtifactId = null,
  workbench = null,
  onSelectHome,
  onSelectTab,
  onCloseTab,
  onOpenArtifactTab,
  onCreateProject,
  onOpenHostsGuide,
  onOpenChangelog,
}) => {
  const { t } = useI18n();

  const projectNamesById = useMemo(
    () => new Map<string, string>(projects.map((p) => [p.id, p.name])),
    [projects],
  );

  const spansMultipleProjects = useMemo(
    () => new Set(tabs.map((tab) => tab.projectId)).size > 1,
    [tabs],
  );

  const isHomeActive = activeTab === HOME_TAB_KEY;
  const closeShortcut = formatShortcut('⌘W');

  return (
    <header
      className={`ae-drag-region flex h-[50px] shrink-0 items-center justify-between gap-3 select-none ${getTitlebarPaddingClass('pr-5')}`}
    >
      {/* Left: Brandmark + Divider + Seamless Chrome Tab Strip + Quick '+' Open Tab */}
      <div className="flex min-w-0 items-center gap-3.5 self-stretch">
        <button
          type="button"
          onClick={onSelectHome}
          className="ae-no-drag flex shrink-0 cursor-pointer items-center py-1 transition-opacity hover:opacity-80"
          title={t('tabs.homeTooltip', { shortcut: getShortcutLabel('backToHome') })}
        >
          <VibitBrand />
        </button>

        <span
          className="h-[17px] w-px shrink-0 bg-[#dcdfe5] dark:bg-border-strong"
          aria-hidden="true"
        />

        <div className="ae-chrome-tabbar">
          <div
            role="tablist"
            aria-label={t('home.artifacts')}
            className="ae-chrome-tabs ae-no-drag"
          >
            {/* Leftmost Pinned Asset Library Tab */}
            <div
              data-home-tab="true"
              className={`ae-chrome-tabpiece ${isHomeActive ? 'is-active' : ''}`}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isHomeActive}
                    aria-current={isHomeActive ? 'page' : undefined}
                    onClick={onSelectHome}
                    className={`inline-flex h-full flex-1 cursor-pointer items-center gap-2 rounded-t-[11px] px-3.5 text-[13.5px] tracking-[-0.01em] whitespace-nowrap transition-colors duration-160 ${
                      isHomeActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 transition-colors duration-160 ${
                        isHomeActive ? 'text-accent' : 'text-[#6c7585] dark:text-muted-foreground'
                      }`}
                    >
                      <path d="M17.49 3.76C17.84 3.76 18.18 3.95 18.39 4.22L18.52 4.44C18.64 4.62 18.66 4.97 18.71 5.18L19.15 7.05L19.67 9.29L20.38 12.26L20.87 14.39L21.2 15.79C21.35 16.43 21.51 17.05 21.64 17.69C21.69 17.96 21.78 18.22 21.8 18.5C21.81 18.63 21.79 18.76 21.75 18.89C21.68 19.16 21.48 19.45 21.24 19.59C20.87 19.8 20.09 19.88 19.66 19.98C19.25 20.07 18.83 20.21 18.41 20.24C17.97 20.26 17.55 19.99 17.37 19.6C17.26 19.37 17.23 19.11 17.17 18.86L16.72 16.99L14.88 9.17L14.3 6.72C14.22 6.38 14.03 5.73 14.05 5.4C14.1 4.53 14.84 4.34 15.54 4.18L16.47 3.97C16.8 3.9 17.14 3.77 17.49 3.76ZM3.37 3.81L6.61 3.81C7.15 3.81 7.75 4.41 7.75 4.95L7.75 19.08C7.75 19.64 7.2 20.22 6.63 20.22L3.33 20.22C3.3 20.22 3.23 20.19 3.2 20.18C2.72 20.08 2.3 19.66 2.23 19.18L2.2 19.05L2.2 4.92C2.2 4.42 2.79 3.81 3.29 3.81L3.37 3.81ZM9.97 3.8L12.36 3.8C12.86 3.8 13.47 4.37 13.47 4.88L13.47 19.16C13.47 19.71 12.85 20.23 12.32 20.23L9.97 20.23C9.45 20.23 8.84 19.69 8.84 19.16L8.84 4.88C8.84 4.35 9.46 3.8 9.97 3.8ZM3.36 7.08C3.35 7.36 3.58 7.67 3.88 7.67L6.04 7.67C6.34 7.67 6.61 7.42 6.61 7.12C6.61 6.83 6.34 6.55 6.04 6.55L3.88 6.55C3.61 6.55 3.36 6.82 3.36 7.08Z" />
                    </svg>
                    <span className="whitespace-nowrap">{t('tabs.homeTab')}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {t('tabs.homeTooltip', { shortcut: getShortcutLabel('backToHome') })}
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Open Artifact Tabs */}
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              const isDirty = dirtyTabKeys.has(tab.key);
              const visual = ARTIFACT_KIND_VISUALS[tab.kind];
              const projectName = projectNamesById.get(tab.projectId);
              const isTabAgentWorking = Boolean(
                agentActivity &&
                  (agentActivity.phase === 'working' || agentActivity.phase === 'applying') &&
                  agentActivity.projectId === tab.projectId &&
                  (!agentActivity.artifactId || agentActivity.artifactId === tab.artifactId),
              );

              return (
                <div
                  key={tab.key}
                  role="tab"
                  tabIndex={0}
                  aria-selected={isActive}
                  onClick={() => onSelectTab(tab.key)}
                  onMouseDown={(e) => {
                    if (e.button === 1) e.preventDefault();
                  }}
                  onAuxClick={(e) => {
                    if (e.button === 1) {
                      e.preventDefault();
                      e.stopPropagation();
                      onCloseTab(tab.key);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTab(tab.key);
                    }
                  }}
                  title={projectName ? `${projectName} / ${tab.title}` : tab.title}
                  className={`ae-chrome-tabpiece group cursor-pointer ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  <div
                    className={`flex h-full min-w-0 flex-1 items-center gap-2 pl-3.5 text-[13.5px] tracking-[-0.01em] transition-colors duration-160 ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <Icon
                      icon={visual.icon}
                      className={`h-4 w-4 shrink-0 transition-colors duration-160 ${
                        isActive
                          ? visual.iconColorClass
                          : 'text-[#6c7585] group-hover:text-foreground dark:text-muted-foreground'
                      }`}
                    />
                    <span className="min-w-0 flex-1 truncate">{tab.title}</span>

                    {spansMultipleProjects && projectName ? (
                      <span className="max-w-[60px] shrink-0 truncate rounded bg-black/[0.05] px-1.5 py-0.25 text-[10px] font-normal text-muted-foreground">
                        {projectName}
                      </span>
                    ) : null}

                    {isTabAgentWorking ? (
                      <span
                        title={t('tabs.agentWorkingTooltip')}
                        className="relative inline-flex h-2 w-2 shrink-0"
                      >
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                      </span>
                    ) : null}

                    {isDirty ? (
                      <span
                        title={t('tabs.unsavedBadge')}
                        aria-label={t('tabs.unsavedBadge')}
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      />
                    ) : null}
                  </div>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={t('tabs.closeTabAria', { title: tab.title })}
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseTab(tab.key);
                        }}
                        className={`inline-grid h-[21px] w-[21px] shrink-0 cursor-pointer place-items-center rounded-full transition-[opacity,background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#152345]/[0.09] hover:text-foreground active:scale-92 ${
                          isActive
                            ? 'text-[#67707b] opacity-90 hover:opacity-100'
                            : 'text-[#818a99] opacity-38 group-hover:opacity-100 focus-visible:opacity-100'
                        }`}
                      >
                        <Icon icon="heroicons:x-mark" className="h-3.5 w-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {t('tabs.closeTabTooltip', { shortcut: closeShortcut })}
                    </TooltipContent>
                  </Tooltip>
                </div>
              );
            })}
          </div>

          <OpenTabQuickButton
            projects={projects}
            currentProjectId={currentProjectId}
            currentArtifactId={currentArtifactId}
            busyAction={busyAction}
            onSelectHome={onSelectHome}
            onOpenArtifactTab={onOpenArtifactTab}
            onCreateProject={onCreateProject}
          />
        </div>
      </div>

      {/* Right: Contextual Artifact Actions + AI Hosts Live Pill + Overflow '···' Menu */}
      <StudioTopbarActions
        wsConnected={wsConnected}
        daemonPort={daemonPort}
        hostsStatus={hostsStatus}
        updateState={updateState}
        workbench={workbench}
        onOpenHostsGuide={onOpenHostsGuide}
        onOpenChangelog={onOpenChangelog}
      />
    </header>
  );
};
