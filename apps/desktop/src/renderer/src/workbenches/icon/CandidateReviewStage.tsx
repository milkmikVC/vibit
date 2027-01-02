import { isIconLocked } from '@antielement/shared';
import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { useWorkbenchText } from '../workbenchMessages';
import {
  CANDIDATE_COMPARE_SIZES,
  formatIconStyleLabel,
  formatShortIconName,
  type IconSurfaceMode,
  type NormalizedIconCandidate,
  type NormalizedIconEntry,
  type NormalizedIconVersion,
} from './iconHelpers';

export interface CandidateReviewStageProps {
  open?: boolean;
  artifactTitle?: string;
  initialIconName?: string | null;
  allIcons?: NormalizedIconEntry[];
  candidates: NormalizedIconCandidate[];
  iconsByName: Map<string, NormalizedIconEntry>;
  lockedItems: Set<string>;
  locked: boolean;
  busy: boolean;
  primaryColor: string;
  accentColor: string;
  surfaceMode: IconSurfaceMode;
  onClose?: () => void;
  onSelectIcon?: (name: string) => void;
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
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="0.35" />
          <line x1="0" y1="12" x2="24" y2="12" stroke="currentColor" strokeWidth="0.25" />
          <line x1="12" y1="0" x2="12" y2="24" stroke="currentColor" strokeWidth="0.25" />
          <line x1="0" y1="0" x2="24" y2="24" stroke="currentColor" strokeWidth="0.2" />
          <line x1="24" y1="0" x2="0" y2="24" stroke="currentColor" strokeWidth="0.2" />
        </svg>
      ) : null}
      {isRasterDataUri ? (
        <img src={svg} alt="" className="h-full w-full object-contain" draggable={false} />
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

interface ReviewOptionSlot {
  slotKey: string;
  letter: string;
  title: string;
  styleTag: string;
  version: NormalizedIconVersion;
  isCurrent: boolean;
}

const CandidateOptionCard: React.FC<{
  option: ReviewOptionSlot;
  selected: boolean;
  accentColor: string;
  onSelect: () => void;
}> = ({ option, selected, accentColor, onSelect }) => (
  <button
    type="button"
    onClick={onSelect}
    aria-pressed={selected}
    className={`flex min-w-0 cursor-pointer flex-col items-stretch gap-4 rounded-[18px] p-4 text-left transition-all ${
      selected
        ? 'border-[1.5px] border-[#2864eb] bg-white shadow-[0_6px_20px_-8px_rgba(40,100,235,0.18)]'
        : 'border border-[#e0e4ec] bg-white hover:border-[#c3cfe6] hover:bg-[#fafbff]'
    }`}
  >
    {/* Top row: 候选 A / B + radio circle */}
    <div className="flex w-full items-center justify-between gap-2">
      <span className="truncate text-[13.5px] font-semibold text-[#15171d]">{option.title}</span>
      <span
        aria-hidden="true"
        className={`h-[18px] w-[18px] shrink-0 rounded-full transition-all ${
          selected ? 'border-[5px] border-[#2864eb] bg-white' : 'border-[1.5px] border-[#d8dce5] bg-white'
        }`}
      />
    </div>

    {/* Blueprint grid preview box (.vx-good) */}
    <div
      className="grid h-[184px] w-full place-items-center rounded-[13px] bg-[#f4f7fd]"
      style={{
        backgroundImage:
          'linear-gradient(rgba(40,100,235,0.065) 1px, transparent 1px), linear-gradient(90deg, rgba(40,100,235,0.065) 1px, transparent 1px)',
        backgroundSize: '22px 22px',
        backgroundPosition: 'center',
      }}
    >
      <IconPreviewGraphic
        svg={option.version.svg}
        isRasterDataUri={option.version.isRasterDataUri}
        size={76}
        primaryColor="#2864eb"
        accentColor={accentColor}
      />
    </div>

    {/* 16 20 24 32 48 multi-size optical strip (.vx-sizes) */}
    <div className="flex w-full items-end justify-around gap-1.5 py-0.5">
      {CANDIDATE_COMPARE_SIZES.map((px) => (
        <div key={px} className="flex flex-col items-center gap-1.5">
          <div className="grid h-12 place-items-center">
            <IconPreviewGraphic
              svg={option.version.svg}
              isRasterDataUri={option.version.isRasterDataUri}
              size={px}
              primaryColor="#15171d"
              accentColor={accentColor}
            />
          </div>
          <small className="font-mono text-[11.5px] font-normal tabular-nums text-[#798194]">
            {px}
          </small>
        </div>
      ))}
    </div>

    {/* Bottom style pill with dark #181d28 inverse badge */}
    <div className="flex w-full items-center justify-between gap-2 rounded-[11px] bg-[#f4f6fa] px-2.5 py-2">
      <span className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-[#181d28] text-white">
        <IconPreviewGraphic
          svg={option.version.svg}
          isRasterDataUri={option.version.isRasterDataUri}
          size={16}
          primaryColor="#ffffff"
          accentColor={accentColor}
        />
      </span>
      <span className="truncate text-[12.5px] font-medium text-[#3b4252]">{option.styleTag}</span>
    </div>
  </button>
);

export const CandidateReviewStage: React.FC<CandidateReviewStageProps> = ({
  open,
  artifactTitle = 'Vibit Solid',
  initialIconName = null,
  allIcons = [],
  candidates,
  iconsByName,
  lockedItems,
  locked,
  busy,
  accentColor,
  onClose,
  onSelectIcon,
  onApproveChanges,
  onRollbackIcon,
}) => {
  const { locale, wt } = useWorkbenchText();
  const isZh = locale === 'zh-CN';

  const isOpen = open ?? candidates.length > 0;

  const candidatesByName = useMemo(
    () => new Map(candidates.map((c) => [c.name, c])),
    [candidates],
  );

  // Build ordered review subjects: pending candidates first (if any), else all catalog icons
  const reviewIconNames = useMemo(() => {
    if (candidates.length > 0) {
      const names = candidates.map((c) => c.name);
      if (initialIconName && !names.includes(initialIconName) && iconsByName.has(initialIconName)) {
        return [initialIconName, ...names];
      }
      return names;
    }
    const catalog = allIcons.length > 0 ? allIcons.map((i) => i.name) : [...iconsByName.keys()];
    return catalog;
  }, [candidates, allIcons, iconsByName, initialIconName]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedVersionByIcon, setSelectedVersionByIcon] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (initialIconName) {
      const idx = reviewIconNames.indexOf(initialIconName);
      if (idx >= 0) {
        setActiveIndex(idx);
        return;
      }
    }
    setActiveIndex(0);
  }, [isOpen, initialIconName, reviewIconNames]);

  useEffect(() => {
    if (!isOpen || !onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, busy, onClose]);

  if (!isOpen || reviewIconNames.length === 0) {
    return null;
  }

  const clampedIndex = Math.min(Math.max(0, activeIndex), reviewIconNames.length - 1);
  const activeName = reviewIconNames[clampedIndex]!;
  const activeCandidate = candidatesByName.get(activeName) ?? null;
  const activeEntry = iconsByName.get(activeName) ?? null;
  const isItemLocked = isIconLocked(activeName, lockedItems);

  // Build side-by-side option cards (候选 A, 候选 B, ...)
  const optionSlots: ReviewOptionSlot[] = [];
  if (activeCandidate) {
    const letters = ['A', 'B', 'C'];
    const rawList: Array<{ ver: NormalizedIconVersion; isCurr: boolean; extra?: string }> = [];
    rawList.push({ ver: activeCandidate.primaryOption, isCurr: false });
    if (activeCandidate.heavierOption) {
      rawList.push({
        ver: activeCandidate.heavierOption,
        isCurr: false,
        extra: `+${(activeCandidate.heavierOption.addedWidth ?? 0.35).toFixed(2)}`,
      });
    }
    if (activeCandidate.currentVersion?.svg) {
      rawList.push({ ver: activeCandidate.currentVersion, isCurr: true });
    }
    rawList.forEach((entry, idx) => {
      const letter = letters[idx] ?? String(idx + 1);
      const baseStyle = formatIconStyleLabel(entry.ver.style, isZh);
      optionSlots.push({
        slotKey: entry.ver.versionId,
        letter,
        title: isZh ? `候选 ${letter}` : `Option ${letter}`,
        styleTag: entry.extra ? `${baseStyle} (${entry.extra})` : baseStyle,
        version: entry.ver,
        isCurrent: entry.isCurr,
      });
    });
  } else if (activeEntry) {
    const withSvg = activeEntry.history.filter((v) => Boolean(v.svg));
    const list =
      withSvg.length > 0
        ? withSvg.slice(-3)
        : activeEntry.currentSvg
          ? [
              {
                versionId: activeEntry.currentVersionId ?? `${activeEntry.name}-current`,
                name: activeEntry.name,
                style: activeEntry.style,
                svg: activeEntry.currentSvg,
                isRasterDataUri: activeEntry.isRasterDataUri,
              },
            ]
          : [];
    const letters = ['A', 'B', 'C'];
    list.forEach((ver, idx) => {
      const letter = letters[idx] ?? String(idx + 1);
      const isCurr =
        ver.versionId === activeEntry.currentVersionId ||
        (!activeEntry.currentVersionId && idx === list.length - 1);
      optionSlots.push({
        slotKey: ver.versionId,
        letter,
        title: isZh ? `候选 ${letter}` : `Version ${letter}`,
        styleTag: formatIconStyleLabel(ver.style, isZh),
        version: ver,
        isCurrent: isCurr,
      });
    });
  }

  const defaultVersionId =
    activeCandidate?.primaryOption.versionId ??
    optionSlots.find((s) => s.isCurrent)?.version.versionId ??
    optionSlots[0]?.version.versionId ??
    '';
  const selectedVersionId = selectedVersionByIcon[activeName] ?? defaultVersionId;
  const currentSlot = optionSlots.find((s) => s.isCurrent);
  const headerSvg =
    activeEntry?.currentSvg || activeCandidate?.primaryOption.svg || optionSlots[0]?.version.svg || '';
  const totalStepperCount = Math.max(allIcons.length, reviewIconNames.length);
  const approvableCandidates = candidates.filter((c) => !isIconLocked(c.name, lockedItems));

  const handleApplySelected = async () => {
    if (!selectedVersionId || locked || busy || isItemLocked) return;
    if (activeCandidate) {
      await onApproveChanges([{ name: activeName, versionId: selectedVersionId }]);
    } else if (activeEntry && selectedVersionId !== activeEntry.currentVersionId) {
      await onRollbackIcon(activeName, selectedVersionId);
    }
    onClose?.();
  };

  return (
    <div
      className="ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[2px] ae-fade-in"
      onClick={() => {
        if (!busy) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isZh ? '对比候选图标' : 'Compare Icon Candidates'}
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in max-h-[90vh] w-[min(94vw,750px)] overflow-y-auto rounded-[20px] border border-[rgba(24,40,70,0.08)] bg-white p-6 text-[#15171d] shadow-[0_24px_64px_-16px_rgba(15,26,48,0.22),0_2px_8px_rgba(15,23,42,0.06)]"
      >
        {/* Header: 对比候选图标 + × */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#15171d]">
            {isZh ? '对比候选图标' : 'Compare Icon Candidates'}
          </h2>
          {onClose ? (
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              aria-label={wt('wb.common.dismiss')}
              className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-[9px] text-[#7c8596] transition-colors hover:bg-[#f2f4f8] hover:text-[#15171d] disabled:opacity-40"
            >
              <Icon icon="vibit-solid:close" className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        {/* Sub-bar: icon glyph + bold name + artifact title on left, < 1 / N > stepper on right */}
        <div className="mt-4 mb-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0f5] pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {headerSvg ? (
              <IconPreviewGraphic
                svg={headerSvg}
                size={19}
                primaryColor="#15171d"
                accentColor={accentColor}
              />
            ) : null}
            <span className="truncate text-[15px] font-semibold text-[#15171d]">
              {formatShortIconName(activeName)}
            </span>
            <span className="truncate text-[13.5px] text-[#838b98]">{artifactTitle}</span>
            {isItemLocked ? (
              <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#e8f0ff] px-2 py-0.5 text-[11px] font-medium text-[#2864eb]">
                <Icon icon="vibit-solid:lock" className="h-3 w-3" />
                {wt('wb.common.lockedBadge')}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={reviewIconNames.length <= 1}
              onClick={() => {
                const nextIdx = (clampedIndex - 1 + reviewIconNames.length) % reviewIconNames.length;
                setActiveIndex(nextIdx);
                if (reviewIconNames[nextIdx]) onSelectIcon?.(reviewIconNames[nextIdx]!);
              }}
              aria-label={isZh ? '上一个图标' : 'Previous icon'}
              className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#5d6471] transition-colors hover:bg-[#f2f4f8] hover:text-[#15171d] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Icon icon="vibit-solid:chevron-left" className="h-4 w-4" />
            </button>
            <span className="min-w-[52px] text-center font-mono text-[12.5px] tabular-nums text-[#707784]">
              {clampedIndex + 1} / {candidates.length > 0 ? reviewIconNames.length : totalStepperCount}
            </span>
            <button
              type="button"
              disabled={reviewIconNames.length <= 1}
              onClick={() => {
                const nextIdx = (clampedIndex + 1) % reviewIconNames.length;
                setActiveIndex(nextIdx);
                if (reviewIconNames[nextIdx]) onSelectIcon?.(reviewIconNames[nextIdx]!);
              }}
              aria-label={isZh ? '下一个图标' : 'Next icon'}
              className="inline-grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] text-[#5d6471] transition-colors hover:bg-[#f2f4f8] hover:text-[#15171d] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Icon icon="vibit-solid:chevron-right" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Side-by-side Candidate Cards */}
        <div
          className={`grid gap-4 ${
            optionSlots.length >= 3
              ? 'grid-cols-1 md:grid-cols-3'
              : optionSlots.length === 1
                ? 'grid-cols-1'
                : 'grid-cols-1 md:grid-cols-2'
          }`}
        >
          {optionSlots.map((slot) => (
            <CandidateOptionCard
              key={slot.slotKey}
              option={slot}
              selected={selectedVersionId === slot.version.versionId}
              accentColor={accentColor}
              onSelect={() =>
                setSelectedVersionByIcon((prev) => ({
                  ...prev,
                  [activeName]: slot.version.versionId,
                }))
              }
            />
          ))}
        </div>

        {/* Footer: 当前版本 ... on left, [取消] + dark #15171c [应用所选版本] on right */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#707784]">
            <span>
              {isZh ? '当前版本' : 'Current'}{' '}
              <strong className="ml-1.5 font-medium text-[#4b5568]">
                {currentSlot ? currentSlot.letter : isZh ? '新增' : 'New'}
              </strong>
            </span>
            {approvableCandidates.length > 1 ? (
              <button
                type="button"
                disabled={locked || busy}
                onClick={() => {
                  const changes = approvableCandidates.map((cand) => ({
                    name: cand.name,
                    versionId:
                      selectedVersionByIcon[cand.name] ?? cand.primaryOption.versionId,
                  }));
                  void onApproveChanges(changes).then(() => onClose?.());
                }}
                className="cursor-pointer text-[12.5px] font-medium text-[#2864eb] hover:underline disabled:opacity-45"
              >
                {wt('wb.icon.approveAll')} ({approvableCandidates.length})
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5">
            {onClose ? (
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="inline-flex h-[37px] cursor-pointer items-center justify-center rounded-[12px] bg-[#f2f4f8] px-4 text-[13px] font-medium text-[#242b38] transition-colors hover:bg-[#e7ebf2] disabled:opacity-45"
              >
                {wt('wb.common.cancel')}
              </button>
            ) : null}
            <button
              type="button"
              disabled={locked || busy || isItemLocked || !selectedVersionId}
              onClick={() => void handleApplySelected()}
              className="inline-flex h-[37px] cursor-pointer items-center justify-center rounded-[12px] bg-[#15171c] px-4 text-[13px] font-semibold text-white transition-all hover:bg-[#272c36] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isZh ? '应用所选版本' : 'Apply Selected Version'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
