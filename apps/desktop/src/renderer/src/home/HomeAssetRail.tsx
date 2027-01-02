import React from 'react';
import { VibitRailMotionIcon } from '../components/VibitRailMotionIcon';
import { useI18n } from '../i18n';
import { HOME_KIND_SOLID_ICON } from './HomeSolidIcons';
import {
  getHomeKindLabel,
  HOME_TYPE_FILTER_ORDER,
  type HomeTypeFilter,
} from './homeGrouping';

export interface HomeAssetRailProps {
  typeFilter: HomeTypeFilter;
  typeCounts: Record<HomeTypeFilter, number>;
  onTypeFilterChange: (next: HomeTypeFilter) => void;
}

const RAIL_GLASS_STYLE: React.CSSProperties = {
  left: 'clamp(20px, 1.8vw, 32px)',
  background:
    'linear-gradient(145deg, rgba(250,252,255,0.82), rgba(236,240,246,0.62) 55%, rgba(245,247,250,0.72))',
  backdropFilter: 'blur(18px) saturate(155%)',
  WebkitBackdropFilter: 'blur(18px) saturate(155%)',
  boxShadow:
    '0 10px 24px -8px rgba(28,38,51,0.14), 0 2px 5px rgba(22,31,50,0.04), 0 0 0 1px rgba(41,51,75,0.09), inset 0 1.5px 0.5px #ffffff, inset 1.2px 0 0.6px rgba(255,255,255,0.94), inset 0 0 0 0.85px rgba(255,255,255,0.7), inset 0 -2px 4px -1px rgba(15,23,42,0.055)',
};

const ACTIVE_DOCK_BUTTON_STYLE: React.CSSProperties = {
  background: 'linear-gradient(150deg, #4379ee, #1d4ed6)',
  boxShadow:
    '0 3px 8px -2px rgba(29,78,214,0.39), inset 0 1px 1px rgba(255,255,255,0.56), inset 0 -1px 1px rgba(0,34,119,0.22)',
};

export const HomeAssetRail: React.FC<HomeAssetRailProps> = ({
  typeFilter,
  typeCounts,
  onTypeFilterChange,
}) => {
  const { locale, t } = useI18n();
  const navAriaLabel = locale.toLowerCase().startsWith('zh') ? '资产分类' : 'Asset categories';

  return (
    <aside
      data-home-asset-rail="true"
      style={RAIL_GLASS_STYLE}
      className="pointer-events-auto absolute top-1/2 z-20 -translate-y-1/2 rounded-[26px]"
    >
      <nav aria-label={navAriaLabel} className="flex flex-col gap-[5px] p-[7px]">
        {HOME_TYPE_FILTER_ORDER.map((item, index) => {
          const isActive = typeFilter === item;
          const count = typeCounts[item] ?? 0;
          const label = getHomeKindLabel(item, locale, t);
          const isFirst = index === 0;

          return (
            <button
              key={item}
              type="button"
              aria-pressed={isActive}
              aria-label={label}
              onClick={() => onTypeFilterChange(item)}
              style={isActive ? ACTIVE_DOCK_BUTTON_STYLE : undefined}
              className={`group relative inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[19px] transition-[background-color,color,box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2864eb]/70 active:scale-[0.96] motion-reduce:transition-none ${
                isFirst ? 'mb-[14px]' : ''
              } ${
                isActive
                  ? 'text-white'
                  : 'text-[#465062] hover:bg-white/[0.86] hover:text-[#15171d] hover:shadow-[0_1px_4px_rgba(27,39,54,0.09),inset_0_1px_1px_#ffffff]'
              }`}
            >
              <VibitRailMotionIcon
                name={HOME_KIND_SOLID_ICON[item]}
                className="h-[20px] w-[20px] shrink-0"
              />

              {isFirst ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[calc(100%+9px)] left-1/2 h-px w-[21px] -translate-x-1/2 bg-[#566478]/[0.18]"
                />
              ) : null}

              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-[calc(100%+12px)] z-30 inline-flex -translate-y-1/2 translate-x-[3px] items-center gap-[9px] rounded-[10px] bg-[#20242c] px-[11px] py-[7px] text-[12.5px] leading-[18px] font-medium whitespace-nowrap text-white opacity-0 shadow-[0_4px_14px_rgba(17,25,39,0.14),0_1px_3px_rgba(17,25,39,0.1)] transition-[opacity,transform] duration-[140ms] ease-out group-hover:translate-x-0 group-hover:opacity-100 group-hover:delay-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-none"
              >
                <span>{label}</span>
                <small className="text-[12px] font-normal tabular-nums text-[#bec5d1]">
                  {count}
                </small>
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
