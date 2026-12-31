import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { ProjectManifest } from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { useI18n, type DesktopMessageKey } from '../i18n';
import { isWindowsPlatform } from '../lib/platform';
import { ARTIFACT_KIND_VISUALS } from '../workbenches/registry';
import type { ExtendedArtifactKind } from '../workbenches/types';
import { HomeProjectPopover } from './HomeProjectPopover';
import { getDefaultStarterTitle, HOME_CREATE_KIND_ORDER } from './homeGrouping';

const CREATE_KIND_LABEL_KEYS: Record<ExtendedArtifactKind, DesktopMessageKey> = {
  design: 'home.typeDesign',
  motion: 'home.typeMotion',
  'design-system': 'home.typeDesignSystem',
  icon: 'home.typeIcon',
  palette: 'home.typePalette',
  font: 'home.typeFont',
  logo: 'home.typeLogo',
};

export interface HomeTopBarProps {
  projects: ProjectManifest[];
  selectedProjectId: string;
  searchQuery: string;
  busyAction: boolean;
  trustedWorkspaces?: string[];
  deniedWorkspaces?: string[];
  onSelectProjectId: (projectId: string) => void;
  onSearchQueryChange: (next: string) => void;
  onCreateProject: (name: string) => Promise<void>;
  onCreateStarterArtifact: (
    projectId: string,
    kind: ExtendedArtifactKind,
    title?: string,
  ) => Promise<void>;
  onUpdateProjectWorkspaces: (
    project: ProjectManifest,
    workspacePaths: string[],
    action: 'add' | 'remove',
  ) => Promise<void>;
  onToggleWorkspaceTrust?: (workspacePath: string, trusted: boolean) => Promise<void>;
  onOpenImport: () => void;
  onOpenCapture: () => void;
}

export const HomeTopBar: React.FC<HomeTopBarProps> = ({
  projects,
  selectedProjectId,
  searchQuery,
  busyAction,
  trustedWorkspaces = [],
  deniedWorkspaces = [],
  onSelectProjectId,
  onSearchQueryChange,
  onCreateProject,
  onCreateStarterArtifact,
  onUpdateProjectWorkspaces,
  onToggleWorkspaceTrust,
  onOpenImport,
  onOpenCapture,
}) => {
  const { t } = useI18n();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [projectMenuView, setProjectMenuView] = useState<'list' | 'repos' | 'new'>('list');

  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [createTargetProjectId, setCreateTargetProjectId] = useState<string>('');
  const [draftTitle, setDraftTitle] = useState('');

  const singleOrSelectedProject =
    projects.length === 1
      ? projects[0]!
      : selectedProjectId !== '__all__'
        ? projects.find((p) => p.id === selectedProjectId) ?? null
        : null;

  useEffect(() => {
    const firstId = singleOrSelectedProject?.id ?? projects[0]?.id ?? '';
    setCreateTargetProjectId(firstId);
  }, [singleOrSelectedProject?.id, projects]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCreateKind = async (kind: ExtendedArtifactKind) => {
    if (busyAction) return;
    const targetId =
      createTargetProjectId && projects.some((p) => p.id === createTargetProjectId)
        ? createTargetProjectId
        : singleOrSelectedProject?.id ?? projects[0]?.id;
    if (!targetId) {
      setCreateMenuOpen(false);
      setProjectMenuView('new');
      setProjectMenuOpen(true);
      return;
    }
    const title = draftTitle.trim() || getDefaultStarterTitle(kind, t);
    setCreateMenuOpen(false);
    setDraftTitle('');
    await onCreateStarterArtifact(targetId, kind, title);
  };

  const shortcutLabel = isWindowsPlatform() ? 'Ctrl K' : '⌘ K';

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <HomeProjectPopover
        projects={projects}
        selectedProjectId={selectedProjectId}
        busyAction={busyAction}
        trustedWorkspaces={trustedWorkspaces}
        deniedWorkspaces={deniedWorkspaces}
        open={projectMenuOpen}
        view={projectMenuView}
        onOpenChange={setProjectMenuOpen}
        onViewChange={setProjectMenuView}
        onSelectProjectId={onSelectProjectId}
        onCreateProject={onCreateProject}
        onUpdateProjectWorkspaces={onUpdateProjectWorkspaces}
        onToggleWorkspaceTrust={onToggleWorkspaceTrust}
      />

      {/* Right: Soft #f5f6f8 Search Pill (⌘K) + Dark #15171c Primary CTA */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="group flex h-[37px] w-[216px] cursor-text items-center gap-2 rounded-[16px] bg-[#f5f6f8] pr-2.5 pl-3.5 text-[13.5px] text-[#777e8d] transition-all focus-within:bg-white focus-within:shadow-[inset_0_0_0_1.5px_#2864eb] sm:w-[232px]">
          <Icon
            icon="heroicons:magnifying-glass"
            className="h-4 w-4 shrink-0 text-[#777e8d] transition-colors group-focus-within:text-[#2864eb]"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={t('home.searchPlaceholder')}
            aria-label={t('home.searchArtifactsAria')}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[#15171d] placeholder:text-[#888f9c] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              aria-label={t('home.clearSearchAria')}
              className="inline-grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-full text-[#777e8d] hover:bg-black/[0.06] hover:text-[#15171d]"
            >
              <Icon icon="heroicons:x-mark" className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="shrink-0 font-sans text-[12px] font-medium text-[#9299a6]">
              {shortcutLabel}
            </kbd>
          )}
        </label>

        <Popover open={createMenuOpen} onOpenChange={setCreateMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex h-[37px] cursor-pointer items-center gap-1.5 rounded-[16px] bg-[#15171c] px-4 text-[14px] font-medium text-white transition-all hover:bg-[#2c303a] active:scale-[0.98]"
            >
              <Icon icon="heroicons:plus" className="h-4 w-4" />
              <span>{t('home.newCtaButton')}</span>
            </button>
          </PopoverTrigger>

          <PopoverContent
            align="end"
            sideOffset={6}
            className="w-[272px] rounded-[18px] border-[#0f172a]/[0.09] bg-white p-2 text-[#15171d] shadow-[0_20px_52px_-12px_rgba(15,26,48,0.18),0_2px_8px_rgba(15,23,42,0.06)]"
          >
            {projects.length > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 px-2 pt-1">
                  <span className="text-[11.5px] font-medium text-[#8a909b]">
                    {t('home.newAssetSection')}
                  </span>
                  {projects.length > 1 && !singleOrSelectedProject ? (
                    <select
                      value={createTargetProjectId}
                      onChange={(e) => setCreateTargetProjectId(e.target.value)}
                      aria-label={t('import.targetProject')}
                      className="h-6 max-w-[144px] truncate rounded-[7px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#3c4556] focus:outline-none"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="max-w-[144px] truncate text-[11.5px] font-medium text-[#6a717e]">
                      {(singleOrSelectedProject ?? projects[0])?.name}
                    </span>
                  )}
                </div>

                <div className="px-1">
                  <input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder={t('home.customTitleOptional')}
                    className="h-8 w-full rounded-[9px] bg-[#f3f5f9] px-2.5 text-[12.5px] text-[#15171d] placeholder:text-[#8a909b] focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb] focus:outline-none"
                  />
                </div>

                <div className="space-y-0.5">
                  {HOME_CREATE_KIND_ORDER.map((kind) => {
                    const visual = ARTIFACT_KIND_VISUALS[kind];
                    return (
                      <button
                        key={kind}
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleCreateKind(kind)}
                        className="group flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-1.5 text-left text-[13.5px] font-medium text-[#15171d] transition-colors hover:bg-[#f5f6fa] disabled:opacity-45"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            icon={visual.icon}
                            className="h-4 w-4 text-[#6a717e] transition-colors group-hover:text-[#2864eb]"
                          />
                          <span>{t(CREATE_KIND_LABEL_KEYS[kind])}</span>
                        </span>
                        <Icon
                          icon="heroicons:plus"
                          className="h-3.5 w-3.5 text-[#929aa8] opacity-0 transition-opacity group-hover:opacity-100"
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="my-1.5 h-px bg-[#eef0f5]" />
              </div>
            ) : null}

            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  onOpenCapture();
                }}
                className="group flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] font-medium text-[#15171d] transition-colors hover:bg-[#f5f6fa]"
              >
                <Icon
                  icon="lucide:scan"
                  className="h-4 w-4 text-[#6a717e] group-hover:text-[#2864eb]"
                />
                <span>{t('home.capturePageAction')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  onOpenImport();
                }}
                className="group flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] font-medium text-[#15171d] transition-colors hover:bg-[#f5f6fa]"
              >
                <Icon
                  icon="heroicons:arrow-up-tray"
                  className="h-4 w-4 text-[#6a717e] group-hover:text-[#2864eb]"
                />
                <span>{t('home.importFileAction')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  setProjectMenuView('new');
                  setProjectMenuOpen(true);
                }}
                className="group flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] font-medium text-[#15171d] transition-colors hover:bg-[#f5f6fa]"
              >
                <Icon
                  icon="heroicons:folder-plus"
                  className="h-4 w-4 text-[#6a717e] group-hover:text-[#2864eb]"
                />
                <span>{t('home.newProject')}</span>
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
};
