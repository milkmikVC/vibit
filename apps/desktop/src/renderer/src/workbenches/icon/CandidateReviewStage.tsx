import { isIconLocked } from '@antielement/shared';
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { useWorkbenchText } from '../workbenchMessages';
import {
  CANDIDATE_COMPARE_SIZES,
  type IconSurfaceMode,
  type NormalizedIconCandidate,
  type NormalizedIconEntry,
  type NormalizedIconVersion,
} from './iconHelpers';

interface CandidateReviewStageProps {
  candidates: NormalizedIconCandidate[];
  iconsByName: Map<string, NormalizedIconEntry>;
  lockedItems: Set<string>;
  locked: boolean;
  busy: boolean;
  primaryColor: string;
  accentColor: string;
  surfaceMode: IconSurfaceMode;
  onApproveChanges: (changes: Array<{ name: string; versionId: string }>) => Promise<void>;
  onRollbackIcon: (name: string, previousVersionId: string) => Promise<void>;
}

export const IconPreviewGraphic: React.FC<{
  svg: string;
  isRasterDataUri?: boolean;
  size: number;
  primaryColor: string;
  accentColor: string;
  showKeylineGrid?: boolean;
}> = ({
  svg,
  isRasterDataUri = false,
  size,
  primaryColor,
  accentColor,
  showKeylineGrid = false,
}) => {
  const styleVars = useMemo(
    () =>
      ({
        width: `${size}px`,
        height: `${size}px`,
        color: primaryColor,
        '--icon-accent': accentColor,
      }) as React.CSSProperties,
    [size, primaryColor, accentColor],
  );

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      {showKeylineGrid ? (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-[#2864eb]/40"
        >
          <rect x="0.25" y="0.25" width="23.5" height="23.5" fill="none" stroke="currentColor" strokeWidth="0.35" />
          <rect x="3" y="3" width="18" height="18" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.35" />
          <rect x="4" y="2" width="16" height="20" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="1 1" />
          <rect x="2" y="4" width="20" height="16" rx="1.5" fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="1 1" />
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="0.35" />
          <line x1="0" y1="12" x2="24" y2="12" stroke="currentColor" strokeWidth="0.25" />
          <line x1="12" y1="0" x2="12" y2="24" stroke="currentColor" strokeWidth="0.25" />
          <line x1="0" y1="0" x2="24" y2="24" stroke="currentColor" strokeWidth="0.2" />
          <line x1="24" y1="0" x2="0" y2="24" stroke="currentColor" strokeWidth="0.2" />
        </svg>
      ) : null}
      {isRasterDataUri ? (
        <img
          src={svg}
          alt=""
          className="h-full w-full object-contain"
          draggable={false}
        />
      ) : (
        <span
          style={styleVars}
          className="inline-flex items-center justify-center [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      )}
    </div>
  );
};

export function getIconSurfaceClass(mode: IconSurfaceMode): string {
  if (mode === 'dark') {
    return 'bg-[#161a24] text-[#f3f5f8] border-white/10';
  }
  if (mode === 'checkerboard') {
    return 'bg-[linear-gradient(45deg,rgba(40,100,235,0.08)_25%,transparent_25%,transparent_75%,rgba(40,100,235,0.08)_75%),linear-gradient(45deg,rgba(40,100,235,0.08)_25%,transparent_25%,transparent_75%,rgba(40,100,235,0.08)_75%)] bg-[length:14px_14px] [background-position:0_0,7px_7px] border-[#e5e8f0]';
  }
  return 'bg-white text-[#15171d] border-[rgba(15,26,48,0.06)]';
}

const MultiScaleOptionCard: React.FC<{
  title: string;
  version: NormalizedIconVersion | null;
  emptyLabel: string;
  selected?: boolean;
  selectable?: boolean;
  surfaceMode: IconSurfaceMode;
  primaryColor: string;
  accentColor: string;
  onSelect?: () => void;
}> = ({
  title,
  version,
  emptyLabel,
  selected = false,
  selectable = false,
  surfaceMode,
  primaryColor,
  accentColor,
  onSelect,
}) => {
  const { wt } = useWorkbenchText();
  const lightInk = primaryColor.toLowerCase() === '#f3f5f8' ? '#15171d' : primaryColor;
  const heroInk = surfaceMode === 'dark' ? '#f3f5f8' : '#2864eb';

  return (
    <div
      onClick={selectable && version ? onSelect : undefined}
      role={selectable && version ? 'button' : undefined}
      tabIndex={selectable && version ? 0 : undefined}
      aria-pressed={selectable ? selected : undefined}
      onKeyDown={(e) => {
        if (selectable && version && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={`flex flex-col gap-3 rounded-[14px] border p-3.5 transition-all ${
        selectable && version ? 'cursor-pointer' : ''
      } ${
        selected
          ? 'border-[#2864eb] bg-[#f8faff] shadow-[inset_0_0_0_0.5px_#2864eb] dark:bg-accent-soft'
          : 'border-[#e5e8f0] bg-white hover:bg-[#fafbff] dark:border-border dark:bg-surface'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[12.5px] font-semibold text-[#15171d] dark:text-foreground">
          {title}
        </span>
        {selectable ? (
          <span
            aria-hidden="true"
            className={`h-[17px] w-[17px] shrink-0 rounded-full transition-all ${
              selected ? 'border-[5px] border-[#2864eb] bg-white' : 'border border-[#d5dae5] bg-white'
            }`}
          />
        ) : null}
      </div>

      {version && version.svg ? (
        <>
          {/* Hero 24x24 Construction Grid Stage (Frame 10 .vx-good) */}
          <div
            className={`grid h-[124px] place-items-center rounded-[10px] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.045)] ${
              surfaceMode === 'dark' ? 'bg-[#161a24]' : 'bg-[#f6f8fc]'
            }`}
            style={{
              backgroundImage:
                'linear-gradient(rgba(40,100,235,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(40,100,235,0.07) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
              backgroundPosition: 'center',
            }}
          >
            <IconPreviewGraphic
              svg={version.svg}
              isRasterDataUri={version.isRasterDataUri}
              size={68}
              primaryColor={heroInk}
              accentColor={accentColor}
              showKeylineGrid
            />
          </div>

          {/* Multi-Size 16 / 20 / 24 / 32 / 48 Optical Density Strip (.vx-sizes) */}
          <div className="flex items-end justify-around gap-1.5 py-0.5">
            {CANDIDATE_COMPARE_SIZES.map((px) => (
              <div key={px} className="flex flex-col items-center gap-1">
                <div className="grid h-12 place-items-center">
                  <IconPreviewGraphic
                    svg={version.svg}
                    isRasterDataUri={version.isRasterDataUri}
                    size={px}
                    primaryColor={lightInk}
                    accentColor={accentColor}
                  />
                </div>
                <span className="font-mono text-[11px] tabular-nums text-[#798194]">{px}</span>
              </div>
            ))}
          </div>

          {/* Light & Dark Surface Side-by-Side Comparison Strip (.vx-inverse) */}
          <div className="flex items-center justify-between gap-2 rounded-[9px] bg-[#f4f6fa] px-2.5 py-1.5 text-[11.5px] font-medium text-[#4a5365] dark:bg-surface-elevated dark:text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span
                title={wt('wb.icon.surfaceLight')}
                className="inline-grid h-7 w-7 place-items-center rounded-[7px] bg-white text-[#15171d] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.08)]"
              >
                <IconPreviewGraphic
                  svg={version.svg}
                  isRasterDataUri={version.isRasterDataUri}
                  size={17}
                  primaryColor="#15171d"
                  accentColor={accentColor}
                />
              </span>
              <span
                title={wt('wb.icon.surfaceDark')}
                className="inline-grid h-7 w-7 place-items-center rounded-[7px] bg-[#181d28] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
              >
                <IconPreviewGraphic
                  svg={version.svg}
                  isRasterDataUri={version.isRasterDataUri}
                  size={17}
                  primaryColor="#ffffff"
                  accentColor={accentColor}
                />
              </span>
            </div>
            <span className="truncate font-mono text-[11px] capitalize">
              {version.style}
              {version.weight !== undefined ? ` · ${version.weight.toFixed(2)}` : ''}
            </span>
          </div>
        </>
      ) : (
        <div className="flex min-h-[180px] items-center justify-center rounded-[10px] border border-dashed border-[#dfe4ee] bg-[#fafbfd] text-[12px] text-[#8a909b]">
          {emptyLabel}
        </div>
      )}
    </div>
  );
};

export const CandidateReviewStage: React.FC<CandidateReviewStageProps> = ({
  candidates,
  iconsByName,
  lockedItems,
  locked,
  busy,
  primaryColor,
  accentColor,
  surfaceMode,
  onApproveChanges,
  onRollbackIcon,
}) => {
  const { wt } = useWorkbenchText();
  const [collapsed, setCollapsed] = useState(false);
  const [selectedVariantByIcon, setSelectedVariantByIcon] = useState<
    Record<string, 'primary' | 'heavier'>
  >({});

  if (candidates.length === 0) {
    return null;
  }

  const resolveChosenVersion = (cand: NormalizedIconCandidate): NormalizedIconVersion => {
    const choice = selectedVariantByIcon[cand.name] ?? 'primary';
    if (choice === 'heavier' && cand.heavierOption) {
      return cand.heavierOption;
    }
    return cand.primaryOption;
  };

  const approvableCandidates = candidates.filter((c) => !isIconLocked(c.name, lockedItems));

  return (
    <section className="mb-6 overflow-hidden rounded-[15px] border border-[#2864eb]/22 bg-[#fbfcff] shadow-[0_6px_20px_-10px_rgba(40,100,235,0.12)] dark:bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#e8eef9] bg-[#f2f6ff] px-4 py-3 dark:border-border dark:bg-accent-soft/45">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-[8.5px] bg-[#2864eb] text-white shadow-2xs">
            <Icon icon="lucide:sparkles" className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-[13px] font-semibold text-[#151923] dark:text-foreground">
              {wt('wb.icon.candidatesTitle', { count: candidates.length })}
            </div>
            <div className="text-[11.5px] text-[#6b7588] dark:text-muted-foreground">
              {wt('wb.icon.candidatesDesc')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={locked || busy || approvableCandidates.length === 0}
            onClick={() => {
              const changes = approvableCandidates.map((cand) => ({
                name: cand.name,
                versionId: resolveChosenVersion(cand).versionId,
              }));
              void onApproveChanges(changes);
            }}
            className="inline-flex h-[31px] cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#2864eb] px-3 text-[12px] font-semibold text-white shadow-2xs transition-colors hover:bg-[#1e54d4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Icon icon="heroicons:check" className="h-3.5 w-3.5" />
            <span>{wt('wb.icon.approveAll')}</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="inline-grid h-[31px] w-[31px] cursor-pointer place-items-center rounded-[8.5px] text-[#6b7588] hover:bg-white/80 hover:text-[#151923]"
          >
            <Icon
              icon={collapsed ? 'heroicons:chevron-down' : 'heroicons:chevron-up'}
              className="h-4 w-4"
            />
          </button>
        </div>
      </div>

      {!collapsed ? (
        <div className="divide-y divide-[#eef1f7] dark:divide-border">
          {candidates.map((cand) => {
            const isItemLocked = isIconLocked(cand.name, lockedItems);
            const activeChoice =
              selectedVariantByIcon[cand.name] === 'heavier' && cand.heavierOption
                ? 'heavier'
                : 'primary';
            const chosenVersion = resolveChosenVersion(cand);
            const existingEntry = iconsByName.get(cand.name);
            const previousVersionId = existingEntry?.previousVersionId ?? null;

            return (
              <div key={cand.name} className="p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[13px] font-semibold text-[#151923] dark:text-foreground">
                      {cand.name}
                    </span>
                    <span className="rounded-[6px] bg-[#eef1f7] px-2 py-0.5 text-[10.5px] font-medium uppercase text-[#667085] dark:bg-surface-elevated">
                      {cand.style}
                    </span>
                    {isItemLocked ? (
                      <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#e8f0ff] px-2 py-0.5 text-[10.5px] font-medium text-[#2864eb]">
                        <Icon icon="lucide:lock" className="h-3 w-3" />
                        {wt('wb.common.lockedBadge')}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {previousVersionId ? (
                      <button
                        type="button"
                        disabled={locked || busy || isItemLocked}
                        onClick={() => void onRollbackIcon(cand.name, previousVersionId)}
                        className="inline-flex h-[29px] cursor-pointer items-center gap-1 rounded-[8px] bg-[#eff2f7] px-2.5 text-[11.5px] font-medium text-[#343d4f] hover:bg-[#e5e9f2] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Icon icon="heroicons:arrow-uturn-left" className="h-3.5 w-3.5" />
                        <span>{wt('wb.icon.rollback')}</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={locked || busy || isItemLocked}
                      onClick={() =>
                        void onApproveChanges([
                          { name: cand.name, versionId: chosenVersion.versionId },
                        ])
                      }
                      className="inline-flex h-[29px] cursor-pointer items-center gap-1 rounded-[8px] bg-[#2864eb] px-3 text-[11.5px] font-semibold text-white hover:bg-[#1e54d4] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Icon icon="heroicons:check" className="h-3.5 w-3.5" />
                      <span>{wt('wb.icon.approveOne')}</span>
                    </button>
                  </div>
                </div>

                <div
                  className={`grid gap-3.5 ${
                    cand.heavierOption ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'
                  }`}
                >
                  <MultiScaleOptionCard
                    title={wt('wb.icon.colCurrent')}
                    version={cand.currentVersion}
                    emptyLabel={wt('wb.icon.noneBaseline')}
                    surfaceMode={surfaceMode}
                    primaryColor={primaryColor}
                    accentColor={accentColor}
                  />
                  <MultiScaleOptionCard
                    title={wt('wb.icon.colCandidate')}
                    version={cand.primaryOption}
                    emptyLabel="—"
                    selectable
                    selected={activeChoice === 'primary'}
                    surfaceMode={surfaceMode}
                    primaryColor={primaryColor}
                    accentColor={accentColor}
                    onSelect={() =>
                      setSelectedVariantByIcon((prev) => ({ ...prev, [cand.name]: 'primary' }))
                    }
                  />
                  {cand.heavierOption ? (
                    <MultiScaleOptionCard
                      title={wt('wb.icon.colHeavier', {
                        width: (cand.heavierOption.addedWidth ?? 0.35).toFixed(2),
                      })}
                      version={cand.heavierOption}
                      emptyLabel="—"
                      selectable
                      selected={activeChoice === 'heavier'}
                      surfaceMode={surfaceMode}
                      primaryColor={primaryColor}
                      accentColor={accentColor}
                      onSelect={() =>
                        setSelectedVariantByIcon((prev) => ({ ...prev, [cand.name]: 'heavier' }))
                      }
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
};
