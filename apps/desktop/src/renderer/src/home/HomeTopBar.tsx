import React, { useEffect, useRef, useState } from 'react';
import type { ProjectManifest } from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Switch } from '../components/ui/switch';
import { useI18n } from '../i18n';
import { isWindowsPlatform } from '../lib/platform';
import type { ExtendedArtifactKind } from '../workbenches/types';
import { HomeProjectPopover } from './HomeProjectPopover';
import { HOME_KIND_SOLID_ICON, HomeSolidIcon } from './HomeSolidIcons';
import {
  getDefaultStarterTitle,
  getHomeKindLabel,
  HOME_CREATE_KIND_ORDER,
  type HomeGroupMode,
  type HomeLayoutView,
  type HomeSortBy,
} from './homeGrouping';

export interface HomeTopBarProps {
  projects: ProjectManifest[];
  selectedProjectId: string;
  searchQuery: string;
  sortBy: HomeSortBy;
  pinnedOnly: boolean;
  showArchived: boolean;
  archivedTotalCount: number;
  groupMode: HomeGroupMode;
  showGroupToggle?: boolean;
  layoutView: HomeLayoutView;
  busyAction: boolean;
  trustedWorkspaces?: string[];
  deniedWorkspaces?: string[];
  onSelectProjectId: (projectId: string) => void;
  onSearchQueryChange: (next: string) => void;
  onSortByChange: (next: HomeSortBy) => void;
  onPinnedOnlyChange: (next: boolean) => void;
  onShowArchivedChange: (next: boolean) => void;
  onGroupModeChange: (next: HomeGroupMode) => void;
  onLayoutViewChange: (next: HomeLayoutView) => void;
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
  sortBy,
  pinnedOnly,
  showArchived,
  archivedTotalCount,
  groupMode,
  showGroupToggle = false,
  layoutView,
  busyAction,
  trustedWorkspaces = [],
  deniedWorkspaces = [],
  onSelectProjectId,
  onSearchQueryChange,
  onSortByChange,
  onPinnedOnlyChange,
  onShowArchivedChange,
  onGroupModeChange,
  onLayoutViewChange,
  onCreateProject,
  onCreateStarterArtifact,
  onUpdateProjectWorkspaces,
  onToggleWorkspaceTrust,
  onOpenImport,
  onOpenCapture,
}) => {
  const { locale, t } = useI18n();
  const isZh = locale.toLowerCase().startsWith('zh');
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [projectMenuView, setProjectMenuView] = useState<'list' | 'repos' | 'new'>('list');

  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [createTargetProjectId, setCreateTargetProjectId] = useState<string>('');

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
    setCreateMenuOpen(false);
    await onCreateStarterArtifact(targetId, kind, getDefaultStarterTitle(kind, t));
  };

  const shortcutLabel = isWindowsPlatform() ? 'Ctrl K' : '⌘ K';
  const hasActiveFilters = pinnedOnly || showArchived;
  const captureMenuLabel = isZh ? '捕获页面' : 'Capture Page';
  const importMenuLabel = isZh ? '导入文件' : 'Import File';

  return (
    <div className="mb-[clamp(27px,2.5vw,40px)] flex items-center justify-between gap-4 max-[680px]:flex-wrap">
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

      {/* Right Single-Row Toolbar: [🔍 搜索资产 ⌘ K] + [最近更新 ▾] + [🎚] + [+ 新建] */}
      <div className="flex shrink-0 items-center gap-3 max-[680px]:w-full">
        <label className="group flex h-[37px] w-[168px] shrink-0 cursor-text items-center gap-[9px] rounded-[16px] bg-[#f5f6f8] pr-[11px] pl-[13px] text-[13px] text-[#777e8d] transition-[background-color,box-shadow] duration-150 focus-within:bg-white focus-within:shadow-[inset_0_0_0_1.5px_#2864eb] sm:w-[196px] lg:w-[222px] max-[680px]:w-auto max-[680px]:min-w-0 max-[680px]:flex-1">
          <HomeSolidIcon
            name="search"
            className="h-[16px] w-[16px] shrink-0 text-[#777e8d] transition-colors group-focus-within:text-[#2864eb]"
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
            className="w-0 min-w-0 flex-1 bg-transparent text-[13.5px] text-[#15171d] placeholder:text-[#888f9c] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              aria-label={t('home.clearSearchAria')}
              className="inline-grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-full text-[#777e8d] transition-colors hover:bg-black/[0.06] hover:text-[#15171d]"
            >
              <HomeSolidIcon name="close" className="h-3 w-3" />
            </button>
          ) : (
            <kbd className="shrink-0 font-sans text-[12px] font-medium whitespace-nowrap text-[#9299a6] max-[820px]:hidden">
              {shortcutLabel}
            </kbd>
          )}
        </label>

        {/* View Tools Cluster: Sort + Display/Filter Settings */}
        <div className="flex shrink-0 items-center gap-1">
          <Popover open={sortMenuOpen} onOpenChange={setSortMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={t('home.sortBy')}
                title={t('home.sortBy')}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[11px] px-2.5 text-[13px] font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                  sortMenuOpen
                    ? 'bg-[#2864eb]/[0.08] text-[#2864eb]'
                    : 'text-[#515968] hover:bg-[#111827]/[0.045] hover:text-[#15171d]'
                }`}
              >
                <span>{sortBy === 'updated' ? t('home.sortUpdated') : t('home.sortName')}</span>
                <HomeSolidIcon
                  name="chevron-down"
                  className={`h-[13px] w-[13px] shrink-0 transition-colors ${
                    sortMenuOpen ? 'text-[#2864eb]' : 'text-[#818a99]'
                  }`}
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-[184px] rounded-[16px] border-[#141f35]/[0.08] bg-white p-1.5 shadow-[0_14px_38px_-10px_rgba(17,28,52,0.16),0_1px_4px_rgba(24,34,57,0.06)]"
            >
              {(
                [
                  { id: 'updated', label: t('home.sortUpdated') },
                  { id: 'name', label: t('home.sortName') },
                ] as const
              ).map((opt) => {
                const active = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSortByChange(opt.id);
                      setSortMenuOpen(false);
                    }}
                    className={`flex h-9 w-full cursor-pointer items-center justify-between rounded-[11px] px-2.5 text-[13.5px] whitespace-nowrap transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] active:scale-[0.99] ${
                      active ? 'font-semibold text-[#2864eb]' : 'font-medium text-[#15171d]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active ? (
                      <HomeSolidIcon name="check" className="h-3.5 w-3.5 text-[#2864eb]" />
                    ) : null}
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          <Popover open={filterMenuOpen} onOpenChange={setFilterMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={t('home.filterAndSortAria')}
                title={t('home.filterAndSortAria')}
                className={`relative inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[11px] transition-all duration-150 active:scale-[0.98] ${
                  filterMenuOpen || hasActiveFilters
                    ? 'bg-[#2864eb]/[0.08] text-[#2864eb]'
                    : 'text-[#5d6471] hover:bg-[#111827]/[0.045] hover:text-[#15171d]'
                }`}
              >
                <HomeSolidIcon name="sliders" className="h-[17px] w-[17px]" />
                {hasActiveFilters ? (
                  <span className="pointer-events-none absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#2864eb]" />
                ) : null}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-[258px] rounded-[18px] border-[#141f35]/[0.08] bg-white p-2 text-[#15171d] shadow-[0_14px_38px_-10px_rgba(17,28,52,0.16),0_1px_4px_rgba(24,34,57,0.06)]"
            >
              {/* Grid / List Layout View Switch */}
              <div className="flex items-center justify-between gap-2 border-b border-[#eef0f5] px-2.5 py-2 text-[13px]">
                <span className="font-medium whitespace-nowrap text-[#15171d]">
                  {isZh ? '视图布局' : 'Layout'}
                </span>
                <div className="inline-flex items-center gap-0.5 rounded-[11px] bg-[#eef0f4] p-[2.5px]">
                  <button
                    type="button"
                    aria-pressed={layoutView === 'grid'}
                    aria-label={t('home.gridView')}
                    title={t('home.gridView')}
                    onClick={() => onLayoutViewChange('grid')}
                    className={`inline-flex h-[27px] cursor-pointer items-center gap-1.5 rounded-[8.5px] px-2.5 text-[12px] font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                      layoutView === 'grid'
                        ? 'bg-white text-[#15171d] shadow-[0_1px_3px_rgba(33,40,58,0.12)]'
                        : 'text-[#636b7b] hover:text-[#15171d]'
                    }`}
                  >
                    <HomeSolidIcon name="grid" className="h-3.5 w-3.5" />
                    <span>{isZh ? '网格' : 'Grid'}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={layoutView === 'list'}
                    aria-label={t('home.listView')}
                    title={t('home.listView')}
                    onClick={() => onLayoutViewChange('list')}
                    className={`inline-flex h-[27px] cursor-pointer items-center gap-1.5 rounded-[8.5px] px-2.5 text-[12px] font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                      layoutView === 'list'
                        ? 'bg-white text-[#15171d] shadow-[0_1px_3px_rgba(33,40,58,0.12)]'
                        : 'text-[#636b7b] hover:text-[#15171d]'
                    }`}
                  >
                    <HomeSolidIcon name="list" className="h-3.5 w-3.5" />
                    <span>{isZh ? '列表' : 'List'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-[#eef0f5] px-2.5 py-2.5 text-[13px]">
                <span className="whitespace-nowrap">{t('home.pinned')}</span>
                <Switch checked={pinnedOnly} onCheckedChange={onPinnedOnlyChange} />
              </div>

              <div
                className={`flex items-center justify-between px-2.5 py-2.5 text-[13px] ${
                  showGroupToggle ? 'border-b border-[#eef0f5]' : ''
                }`}
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span>{t('home.showArchived')}</span>
                  {archivedTotalCount > 0 ? (
                    <span className="rounded-full bg-[#f3f5f9] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[#6a717e]">
                      {archivedTotalCount}
                    </span>
                  ) : null}
                </span>
                <Switch checked={showArchived} onCheckedChange={onShowArchivedChange} />
              </div>

              {showGroupToggle ? (
                <div className="flex items-center justify-between px-2.5 py-2.5 text-[13px]">
                  <span className="whitespace-nowrap">{t('home.groupByProject')}</span>
                  <Switch
                    checked={groupMode === 'project'}
                    onCheckedChange={(checked) => onGroupModeChange(checked ? 'project' : 'flat')}
                  />
                </div>
              ) : null}
            </PopoverContent>
          </Popover>
        </div>

        {/* Primary Dark #15171c [+ 新建] Pill Button */}
        <Popover open={createMenuOpen} onOpenChange={setCreateMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex h-[37px] shrink-0 cursor-pointer items-center gap-[7px] rounded-[16px] bg-[#15171c] px-4 text-[14px] font-medium whitespace-nowrap text-white transition-all duration-150 hover:bg-[#2c303a] active:scale-[0.98]"
            >
              <HomeSolidIcon name="plus" className="h-[15px] w-[15px] shrink-0" />
              <span>{t('home.newCtaButton')}</span>
            </button>
          </PopoverTrigger>

          <PopoverContent
            align="end"
            sideOffset={8}
            className="w-[224px] rounded-[18px] border-[#141f35]/[0.08] bg-white p-1.5 text-[#15171d] shadow-[0_14px_38px_-10px_rgba(17,28,52,0.16),0_1px_4px_rgba(24,34,57,0.06)]"
          >
            <div className="flex items-center justify-between gap-2 px-2.5 pt-2 pb-1.5">
              <span className="text-[12px] font-normal whitespace-nowrap text-[#707784]">
                {t('home.newAssetSection')}
              </span>
              {projects.length > 1 && !singleOrSelectedProject ? (
                <select
                  value={createTargetProjectId}
                  onChange={(e) => setCreateTargetProjectId(e.target.value)}
                  aria-label={t('import.targetProject')}
                  className="h-6 max-w-[122px] truncate rounded-[7px] bg-[#f3f5f9] px-2 text-[11.5px] font-medium text-[#3c4556] focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <div className="space-y-0.5">
              {HOME_CREATE_KIND_ORDER.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleCreateKind(kind)}
                  className="group flex h-9 w-full cursor-pointer items-center gap-[11px] rounded-[11px] px-[11px] text-left text-[13.5px] font-medium whitespace-nowrap text-[#15171d] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] active:scale-[0.99] disabled:opacity-45"
                >
                  <HomeSolidIcon
                    name={HOME_KIND_SOLID_ICON[kind]}
                    className="h-4 w-4 shrink-0 text-[#555d6d] transition-colors group-hover:text-[#2864eb]"
                  />
                  <span>{getHomeKindLabel(kind, locale, t)}</span>
                </button>
              ))}
            </div>

            <div className="mx-1.5 my-1.5 h-px bg-[#e9ebf0]" />

            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  onOpenCapture();
                }}
                className="group flex h-9 w-full cursor-pointer items-center gap-[11px] rounded-[11px] px-[11px] text-left text-[13.5px] font-medium whitespace-nowrap text-[#15171d] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] active:scale-[0.99]"
              >
                <HomeSolidIcon
                  name="capture"
                  className="h-4 w-4 shrink-0 text-[#555d6d] transition-colors group-hover:text-[#2864eb]"
                />
                <span>{captureMenuLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  onOpenImport();
                }}
                className="group flex h-9 w-full cursor-pointer items-center gap-[11px] rounded-[11px] px-[11px] text-left text-[13.5px] font-medium whitespace-nowrap text-[#15171d] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb] active:scale-[0.99]"
              >
                <HomeSolidIcon
                  name="import"
                  className="h-4 w-4 shrink-0 text-[#555d6d] transition-colors group-hover:text-[#2864eb]"
                />
                <span>{importMenuLabel}</span>
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
};
