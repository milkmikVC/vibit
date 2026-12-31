import React from 'react';
import { Icon } from '@iconify/react';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Switch } from '../components/ui/switch';
import { useI18n, type DesktopMessageKey } from '../i18n';
import {
  HOME_TYPE_FILTER_ORDER,
  type HomeGroupMode,
  type HomeLayoutView,
  type HomeSortBy,
  type HomeTypeFilter,
} from './homeGrouping';

export interface TypeFilterBarProps {
  typeFilter: HomeTypeFilter;
  typeCounts: Record<HomeTypeFilter, number>;
  sortBy: HomeSortBy;
  pinnedOnly: boolean;
  showArchived: boolean;
  archivedTotalCount: number;
  groupMode: HomeGroupMode;
  showGroupToggle?: boolean;
  layoutView: HomeLayoutView;
  onTypeFilterChange: (next: HomeTypeFilter) => void;
  onSortByChange: (next: HomeSortBy) => void;
  onPinnedOnlyChange: (next: boolean) => void;
  onShowArchivedChange: (next: boolean) => void;
  onGroupModeChange: (next: HomeGroupMode) => void;
  onLayoutViewChange: (next: HomeLayoutView) => void;
}

const FILTER_LABEL_KEYS: Record<HomeTypeFilter, DesktopMessageKey> = {
  any: 'home.typeAll',
  design: 'home.typeDesign',
  motion: 'home.typeMotion',
  'design-system': 'home.typeDesignSystem',
  icon: 'home.typeIcon',
  palette: 'home.typePalette',
  font: 'home.typeFont',
  logo: 'home.typeLogo',
};

export const TypeFilterBar: React.FC<TypeFilterBarProps> = ({
  typeFilter,
  typeCounts,
  sortBy,
  pinnedOnly,
  showArchived,
  archivedTotalCount,
  groupMode,
  showGroupToggle = false,
  layoutView,
  onTypeFilterChange,
  onSortByChange,
  onPinnedOnlyChange,
  onShowArchivedChange,
  onGroupModeChange,
  onLayoutViewChange,
}) => {
  const { t } = useI18n();
  const hasActiveFilters = pinnedOnly || showArchived;

  return (
    <div className="mt-6 mb-[26px] flex h-[51px] items-center justify-between gap-4 border-b border-[#e9ebf0]">
      {/* Underline Category Tabs across all 7 polymorphic asset kinds */}
      <div
        role="tablist"
        aria-label={t('home.type')}
        className="flex h-full min-w-0 flex-1 items-center gap-[clamp(18px,2.2vw,38px)] overflow-x-auto px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {HOME_TYPE_FILTER_ORDER.map((item) => {
          const isActive = typeFilter === item;
          const count = typeCounts[item] ?? 0;

          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTypeFilterChange(item)}
              className={`group relative inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 text-[14px] transition-colors ${
                isActive
                  ? 'font-semibold text-[#2864eb]'
                  : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
              }`}
            >
              <span>{t(FILTER_LABEL_KEYS[item])}</span>
              <small
                className={`text-[12px] tabular-nums transition-colors ${
                  isActive
                    ? 'font-semibold text-[#2864eb]'
                    : 'font-normal text-[#929aa8] group-hover:text-[#2864eb]'
                }`}
              >
                {count}
              </small>
              {isActive ? (
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] rounded-[2px] bg-[#2864eb]" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Right Controls: Sort + Pinned/Archived/Grouping + Grid/List */}
      <div className="flex shrink-0 items-center gap-1.5">
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t('home.sortBy')}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[11px] px-2.5 text-[13px] font-medium text-[#6a717d] transition-colors hover:bg-[#2864eb]/[0.07] hover:text-[#2864eb]"
            >
              <span>{sortBy === 'updated' ? t('home.sortUpdated') : t('home.sortName')}</span>
              <Icon icon="heroicons:chevron-down" className="h-3.5 w-3.5 opacity-80" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={6}
            className="w-[180px] rounded-[15px] border-[#0f172a]/[0.09] bg-white p-1.5 shadow-[0_16px_40px_-10px_rgba(15,26,48,0.16)]"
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
                  onClick={() => onSortByChange(opt.id)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-[13px] transition-colors hover:bg-[#f5f6fa] ${
                    active ? 'font-semibold text-[#2864eb]' : 'font-medium text-[#15171d]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {active ? <Icon icon="heroicons:check" className="h-4 w-4 text-[#2864eb]" /> : null}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t('home.filterAndSortAria')}
              title={t('home.filterAndSortAria')}
              className={`relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[11px] transition-colors ${
                hasActiveFilters
                  ? 'bg-[#2864eb]/[0.08] text-[#2864eb]'
                  : 'text-[#5d6471] hover:bg-[#f3f5f9] hover:text-[#15171d]'
              }`}
            >
              <Icon icon="lucide:sliders-horizontal" className="h-4 w-4" />
              {hasActiveFilters ? (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#2864eb]" />
              ) : null}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={6}
            className="w-[248px] rounded-[16px] border-[#0f172a]/[0.09] bg-white p-2 text-[#15171d] shadow-[0_18px_44px_-10px_rgba(15,26,48,0.18)]"
          >
            <div className="flex items-center justify-between border-b border-[#eef0f5] px-2.5 py-2.5 text-[13px]">
              <span>{t('home.pinned')}</span>
              <Switch checked={pinnedOnly} onCheckedChange={onPinnedOnlyChange} />
            </div>

            <div
              className={`flex items-center justify-between px-2.5 py-2.5 text-[13px] ${
                showGroupToggle ? 'border-b border-[#eef0f5]' : ''
              }`}
            >
              <span className="flex items-center gap-1.5">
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
                <span>{t('home.groupByProject')}</span>
                <Switch
                  checked={groupMode === 'project'}
                  onCheckedChange={(checked) => onGroupModeChange(checked ? 'project' : 'flat')}
                />
              </div>
            ) : null}
          </PopoverContent>
        </Popover>

        <button
          type="button"
          onClick={() => onLayoutViewChange('grid')}
          title={t('home.gridView')}
          aria-label={t('home.gridView')}
          className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-[11px] transition-colors ${
            layoutView === 'grid'
              ? 'bg-[#2864eb]/[0.08] text-[#2864eb]'
              : 'text-[#5d6471] hover:bg-[#f3f5f9] hover:text-[#15171d]'
          }`}
        >
          <Icon icon="heroicons:squares-2x2" className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onLayoutViewChange('list')}
          title={t('home.listView')}
          aria-label={t('home.listView')}
          className={`inline-grid h-8 w-8 cursor-pointer place-items-center rounded-[11px] transition-colors ${
            layoutView === 'list'
              ? 'bg-[#2864eb]/[0.08] text-[#2864eb]'
              : 'text-[#5d6471] hover:bg-[#f3f5f9] hover:text-[#15171d]'
          }`}
        >
          <Icon icon="heroicons:list-bullet" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
