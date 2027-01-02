import React, { useId } from 'react';
import { Icon } from '@iconify/react';
import type { VibitRailIconName } from '../components/VibitRailMotionIcon';
import type { HomeTypeFilter } from './homeGrouping';

export type HomeSolidIconName =
  | 'library'
  | 'canvas'
  | 'system'
  | 'icons'
  | 'type'
  | 'palette'
  | 'logo'
  | 'motion'
  | 'search'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'sort'
  | 'sliders'
  | 'plus'
  | 'grid'
  | 'list'
  | 'folder'
  | 'folder-open'
  | 'check'
  | 'close'
  | 'capture'
  | 'import'
  | 'play'
  | 'spark'
  | 'comment'
  | 'pen'
  | 'cursor'
  | 'hand'
  | 'pipette';

export const HOME_KIND_SOLID_ICON: Record<HomeTypeFilter, VibitRailIconName> = {
  any: 'library',
  design: 'canvas',
  'design-system': 'system',
  icon: 'icons',
  font: 'type',
  palette: 'palette',
  logo: 'logo',
  motion: 'motion',
};

export const HOME_COVER_SOLID_GRID: readonly HomeSolidIconName[] = [
  'library',
  'canvas',
  'icons',
  'type',
  'palette',
  'logo',
  'spark',
  'comment',
  'pen',
  'cursor',
  'sliders',
  'play',
  'folder',
  'hand',
  'pipette',
] as const;

/** Maps every HomeSolidIconName to its registered Iconify `vibit-solid:*` identifier. */
export const HOME_SOLID_ICONIFY_ID: Record<HomeSolidIconName, string> = {
  library: 'vibit-solid:library',
  canvas: 'vibit-solid:canvas',
  system: 'vibit-solid:system',
  icons: 'vibit-solid:icons',
  type: 'vibit-solid:type',
  palette: 'vibit-solid:palette',
  logo: 'vibit-solid:logo',
  motion: 'vibit-solid:motion',
  search: 'vibit-solid:search',
  'chevron-down': 'vibit-solid:chevron-down',
  'chevron-left': 'vibit-solid:chevron-left',
  'chevron-right': 'vibit-solid:chevron-right',
  sort: 'vibit-solid:sort',
  sliders: 'vibit-solid:sliders',
  plus: 'vibit-solid:plus',
  grid: 'vibit-solid:grid',
  list: 'vibit-solid:list',
  folder: 'vibit-solid:folder',
  'folder-open': 'vibit-solid:folder-open',
  check: 'vibit-solid:check',
  close: 'vibit-solid:close',
  capture: 'vibit-solid:capture',
  import: 'vibit-solid:import',
  play: 'vibit-solid:play',
  spark: 'vibit-solid:spark',
  comment: 'vibit-solid:comment',
  pen: 'vibit-solid:pen',
  cursor: 'vibit-solid:cursor',
  hand: 'vibit-solid:hand',
  pipette: 'vibit-solid:pipette',
};

export const HomeSolidIcon: React.FC<{
  name: HomeSolidIconName;
  className?: string;
}> = ({ name, className }) => (
  <Icon icon={HOME_SOLID_ICONIFY_ID[name]} aria-hidden="true" className={className} />
);

const VIBIT_MARK_PATH =
  'M220.061 356.645 C314.144 356.645 367.917 500.176 405.098 643.319 C420.016 700.747 435.238 735.647 455.993 735.647 C490.94 735.647 588.38 547.939 588.38 512.763 C588.38 470.033 507.04 554.349 459.121 554.349 C380.452 554.349 527.795 383.046 481.402 383.046 C458.587 383.046 399.708 438.495 380.681 419.672 C351.031 390.341 572.433 176.644 657.97 176.644 C765.1 176.644 590.059 431.194 647.516 431.194 C675.367 431.194 762.659 351.075 818.284 351.075 C854.3 351.075 858.037 379.001 829.119 421.732 C703.592 607.223 585.404 861.32 455.001 861.32 C319.18 861.32 321.289 606.242 194.957 422.572 C169.755 385.932 177.56 356.645 220.061 356.645 Z';

export const HomeVibitMark: React.FC<{
  className?: string;
  monochrome?: boolean;
}> = ({ className, monochrome = false }) => {
  const rawId = useId();
  const gradientId = `home-vibit-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (monochrome) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="144 149 740 740"
        aria-hidden="true"
        className={className}
      >
        <path fill="currentColor" fillRule="evenodd" d={VIBIT_MARK_PATH} />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="144 149 740 740"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1="717.057"
          y1="196.241"
          x2="306.943"
          y2="827.759"
        >
          <stop stopColor="#82b2fa" />
          <stop offset=".31" stopColor="#3d78f1" />
          <stop offset=".68" stopColor="#2d63eb" />
          <stop offset="1" stopColor="#2a5ada" />
        </linearGradient>
      </defs>
      <path fill={`url(#${gradientId})`} fillRule="evenodd" d={VIBIT_MARK_PATH} />
    </svg>
  );
};
