import { isLogoVariantLocked, type CommentItem } from '@antielement/shared';
import React, { useId, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { countOpenItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText, type WorkbenchMessageKey } from '../workbenchMessages';
import {
  deriveShortBrandWord,
  DISPLAY_LOGO_LOCKUPS,
  formatClearspaceRatio,
  makeLogoCellKey,
  type LogoColorwayKind,
  type LogoLockupKind,
  type NormalizedLogoCandidate,
  type NormalizedLogoCell,
} from './logoHelpers';

interface LogoMatrixAndInspectorProps {
  brandName: string;
  cells: Record<string, NormalizedLogoCell>;
  candidates: NormalizedLogoCandidate[];
  selectedCellKey: string;
  showClearspace: boolean;
  clearspaceRatio: number;
  lockedItems: Set<string>;
  comments: CommentItem[];
  locked: boolean;
  busy: boolean;
  onSelectCell: (cellKey: string) => void;
  onUploadCellSvg: (
    lockup: LogoLockupKind,
    colorway: LogoColorwayKind,
    file: File,
  ) => Promise<void>;
  onSelectCandidate: (candidate: NormalizedLogoCandidate) => Promise<void>;
}

export function getLogoColorwaySurfaceClass(colorway: LogoColorwayKind): string {
  if (colorway === 'mono-light') {
    return 'bg-[#121d33] text-[#f5f7fb] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]';
  }
  return 'bg-[#f7f9fe] text-[#15171d] shadow-[inset_0_0_0_1px_#e4e7ef]';
}

export const VibitVectorMark: React.FC<{
  colorway: LogoColorwayKind;
  className?: string;
}> = ({ colorway, className = 'h-[0.95em] w-[0.95em]' }) => {
  const rawId = useId();
  const gradId = `vibit-logo-mark-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const fill =
    colorway === 'mono-light'
      ? '#ffffff'
      : colorway === 'mono-dark'
        ? '#14171f'
        : `url(#${gradId})`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="144 149 740 740"
      aria-hidden="true"
      className={`block shrink-0 ${className}`}
    >
      {colorway === 'full' ? (
        <defs>
          <linearGradient
            id={gradId}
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
      ) : null}
      <path
        fill={fill}
        fillRule="evenodd"
        d="M220.061 356.645 C314.144 356.645 367.917 500.176 405.098 643.319 C420.016 700.747 435.238 735.647 455.993 735.647 C490.94 735.647 588.38 547.939 588.38 512.763 C588.38 470.033 507.04 554.349 459.121 554.349 C380.452 554.349 527.795 383.046 481.402 383.046 C458.587 383.046 399.708 438.495 380.681 419.672 C351.031 390.341 572.433 176.644 657.97 176.644 C765.1 176.644 590.059 431.194 647.516 431.194 C675.367 431.194 762.659 351.075 818.284 351.075 C854.3 351.075 858.037 379.001 829.119 421.732 C703.592 607.223 585.404 861.32 455.001 861.32 C319.18 861.32 321.289 606.242 194.957 422.572 C169.755 385.932 177.56 356.645 220.061 356.645 Z"
      />
    </svg>
  );
};

export const LogoLockupGraphic: React.FC<{
  lockup: LogoLockupKind;
  colorway: LogoColorwayKind;
  cells: Record<string, NormalizedLogoCell>;
  brandName: string;
  sizeClass?: string;
  svgMaxClass?: string;
}> = ({
  lockup,
  colorway,
  cells,
  brandName,
  sizeClass = 'text-[28px]',
  svgMaxClass = '[&>svg]:max-h-14 [&>svg]:max-w-[200px]',
}) => {
  const exactSvg = cells[makeLogoCellKey(lockup, colorway)]?.svg ?? '';
  const fullLockupSvg = cells[makeLogoCellKey(lockup, 'full')]?.svg ?? '';
  const colorwayFilter =
    colorway === 'mono-light'
      ? 'brightness-0 invert'
      : colorway === 'mono-dark'
        ? 'brightness-0'
        : '';

  if (exactSvg) {
    return (
      <span
        className={`inline-flex items-center justify-center [&>svg]:h-auto [&>svg]:w-auto ${svgMaxClass}`}
        dangerouslySetInnerHTML={{ __html: exactSvg }}
      />
    );
  }

  if (fullLockupSvg) {
    return (
      <span
        className={`inline-flex items-center justify-center [&>svg]:h-auto [&>svg]:w-auto ${svgMaxClass} ${colorwayFilter}`}
        dangerouslySetInnerHTML={{ __html: fullLockupSvg }}
      />
    );
  }

  const baseMarkExact = cells[makeLogoCellKey('mark', colorway)]?.svg ?? '';
  const baseMarkFull =
    cells[makeLogoCellKey('mark', 'full')]?.svg ||
    cells[makeLogoCellKey('favicon', 'full')]?.svg ||
    '';

  const markNode = baseMarkExact ? (
    <span
      className="inline-flex h-[0.95em] w-[0.95em] shrink-0 items-center justify-center [&>svg]:h-full [&>svg]:w-full"
      dangerouslySetInnerHTML={{ __html: baseMarkExact }}
    />
  ) : baseMarkFull ? (
    <span
      className={`inline-flex h-[0.95em] w-[0.95em] shrink-0 items-center justify-center [&>svg]:h-full [&>svg]:w-full ${colorwayFilter}`}
      dangerouslySetInnerHTML={{ __html: baseMarkFull }}
    />
  ) : (
    <VibitVectorMark colorway={colorway} />
  );

  const shortWord = deriveShortBrandWord(brandName);
  const wordColor = colorway === 'mono-light' ? 'text-white' : 'text-[#14171f]';

  if (lockup === 'mark') {
    return <span className={`inline-flex items-center justify-center leading-none ${sizeClass}`}>{markNode}</span>;
  }

  if (lockup === 'wordmark') {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none font-bold tracking-[-0.055em] ${wordColor} ${sizeClass}`}
      >
        {shortWord}
      </span>
    );
  }

  if (lockup === 'stacked') {
    return (
      <span
        className={`inline-flex flex-col items-center justify-center gap-[0.14em] leading-none font-bold tracking-[-0.055em] ${wordColor} ${sizeClass}`}
      >
        <span className="text-[0.86em]">{markNode}</span>
        <b className="text-[0.68em] font-bold">{shortWord}</b>
      </span>
    );
  }

  if (lockup === 'favicon') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[0.3em] p-[0.18em] leading-none ${
          colorway === 'mono-light'
            ? 'bg-[#253248] shadow-[0_2px_8px_rgba(0,0,0,0.3)]'
            : 'bg-white shadow-[0_2px_8px_rgba(23,45,85,0.11),inset_0_0_0_1px_rgba(15,26,48,0.06)]'
        } ${sizeClass}`}
      >
        <span className="text-[0.72em]">{markNode}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center gap-[0.15em] leading-none font-bold tracking-[-0.055em] ${wordColor} ${sizeClass}`}
    >
      {markNode}
      <b className="-translate-y-[0.02em] font-bold">{shortWord}</b>
    </span>
  );
};

export const ClearspaceSafeZoneFrame: React.FC<{
  showClearspace: boolean;
  ratio: number;
  darkSurface?: boolean;
  children: React.ReactNode;
}> = ({ showClearspace, ratio, darkSurface = false, children }) => {
  const padPx = Math.min(64, Math.max(12, Math.round(ratio * 84)));
  const guideBorder = darkSurface ? 'border-white/40' : 'border-[#477bf1]/55';

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <div
        className="relative z-10 flex items-center justify-center"
        style={{ padding: `${padPx}px` }}
      >
        {showClearspace ? (
          <>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-x-[1200px] inset-y-0 border-y border-dashed ${guideBorder}`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 -inset-y-[800px] border-x border-dashed ${guideBorder}`}
            />
            <i className="pointer-events-none absolute -top-1 -left-1 z-10 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
            <i className="pointer-events-none absolute -top-1 -right-1 z-10 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
            <i className="pointer-events-none absolute -bottom-1 -left-1 z-10 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
            <i className="pointer-events-none absolute -right-1 -bottom-1 z-10 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
          </>
        ) : null}
        {children}
      </div>
    </div>
  );
};

export const LogoMatrixAndInspector: React.FC<LogoMatrixAndInspectorProps> = ({
  brandName,
  cells,
  candidates,
  selectedCellKey,
  showClearspace,
  clearspaceRatio,
  lockedItems,
  comments,
  locked,
  busy,
  onSelectCell,
  onUploadCellSvg,
  onSelectCandidate,
}) => {
  const { wt } = useWorkbenchText();
  const cellFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTarget, setUploadTarget] = useState<{
    lockup: LogoLockupKind;
    colorway: LogoColorwayKind;
  } | null>(null);
  const [dragOverLockup, setDragOverLockup] = useState<LogoLockupKind | null>(null);

  const selectedCell = cells[selectedCellKey] ?? cells[makeLogoCellKey('horizontal', 'full')]!;
  const activeColorway = selectedCell.colorway;
  const isReversed = activeColorway === 'mono-light';

  const lockupLabel = (l: LogoLockupKind) =>
    wt(`wb.logo.lockup.${l}` as WorkbenchMessageKey);

  return (
    <div className="space-y-4">
      <input
        ref={cellFileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && uploadTarget) {
            void onUploadCellSvg(uploadTarget.lockup, uploadTarget.colorway, file);
          }
          e.target.value = '';
        }}
      />

      {/* Safe-Zone Blueprint Construction Hero Stage (.vx-logopad) matching 06_logo.png 1:1 */}
      <section
        className={`relative grid min-h-[380px] place-items-center overflow-hidden rounded-[18px] transition-colors ${
          isReversed ? 'bg-[#121d33] text-white' : 'bg-[#f7f9fe] text-[#15171d]'
        }`}
        style={{
          backgroundImage: isReversed
            ? 'linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(0deg, rgba(255,255,255,0.05) 1px, transparent 1px)'
            : 'linear-gradient(90deg, rgba(55,117,242,0.065) 1px, transparent 1px), linear-gradient(0deg, rgba(55,117,242,0.065) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          backgroundPosition: 'center',
        }}
      >
        <ClearspaceSafeZoneFrame
          showClearspace={showClearspace}
          ratio={clearspaceRatio}
          darkSurface={isReversed}
        >
          <LogoLockupGraphic
            lockup={selectedCell.lockup}
            colorway={activeColorway}
            cells={cells}
            brandName={brandName}
            sizeClass="text-[76px] sm:text-[104px]"
            svgMaxClass={
              selectedCell.lockup === 'favicon'
                ? '[&>svg]:h-20 [&>svg]:w-20'
                : '[&>svg]:max-h-36 [&>svg]:max-w-[360px]'
            }
          />
        </ClearspaceSafeZoneFrame>

        <div
          className={`absolute bottom-4 left-5 inline-flex items-center rounded-[10px] px-3 py-1.5 text-[12.5px] font-medium shadow-2xs ${
            isReversed
              ? 'bg-white/12 text-white backdrop-blur-xs'
              : 'bg-white text-[#2864eb]'
          }`}
        >
          {wt('wb.logo.clearspaceStamp', { ratio: formatClearspaceRatio(clearspaceRatio) })}
        </div>
      </section>

      {/* Pending Candidates Strip (shown when AI host generates candidate variants) */}
      {candidates.length > 0 ? (
        <section className="rounded-[15px] border border-[#2864eb]/25 bg-[#f6f9ff] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Icon icon="vibit-solid:spark" className="h-4 w-4 text-[#2864eb]" />
            <span className="text-[13px] font-semibold text-[#151923]">
              {wt('wb.logo.candidatesTitle', { count: candidates.length })}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {candidates.map((cand) => {
              const isTargetLocked = isLogoVariantLocked(cand.lockup, cand.colorway, lockedItems);
              return (
                <div
                  key={cand.versionId}
                  className="flex flex-col justify-between rounded-[12px] bg-white p-3 shadow-[inset_0_0_0_1px_#e4e7ef]"
                >
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#151923]">
                      {lockupLabel(cand.lockup)}
                    </span>
                    <span className="rounded-[5px] bg-[#f3f5f9] px-1.5 py-0.5 font-mono text-[10px] text-[#687285]">
                      {cand.colorway}
                    </span>
                  </div>
                  <div
                    className={`my-1 flex h-24 items-center justify-center rounded-[9px] p-3 ${getLogoColorwaySurfaceClass(cand.colorway)}`}
                  >
                    <span
                      className="inline-flex h-full w-full items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full"
                      dangerouslySetInnerHTML={{ __html: cand.svg }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={locked || busy || isTargetLocked}
                    onClick={() => void onSelectCandidate(cand)}
                    className="mt-2 inline-flex h-[30px] w-full cursor-pointer items-center justify-center gap-1 rounded-[8px] bg-[#2864eb] text-[11.5px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                    <span>{wt('wb.logo.selectCandidate')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 5 Horizontal Lockup Selector Cards (.vx-lockups) matching 06_logo.png 1:1 */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {DISPLAY_LOGO_LOCKUPS.map((lockup) => {
          const targetKey = makeLogoCellKey(lockup, activeColorway);
          const isSelected = selectedCell.lockup === lockup;
          const isCellLocked = isLogoVariantLocked(lockup, activeColorway, lockedItems);
          const openComments = countOpenItemComments(comments, 'logo-variant', targetKey);
          const isDragOver = dragOverLockup === lockup;

          return (
            <button
              key={lockup}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectCell(targetKey)}
              onDoubleClick={() => {
                if (!locked && !busy && !isCellLocked) {
                  setUploadTarget({ lockup, colorway: activeColorway });
                  cellFileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                if (locked || isCellLocked) return;
                e.preventDefault();
                e.stopPropagation();
                setDragOverLockup(lockup);
              }}
              onDragLeave={() => {
                if (dragOverLockup === lockup) setDragOverLockup(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOverLockup(null);
                if (locked || isCellLocked) return;
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  onSelectCell(targetKey);
                  void onUploadCellSvg(lockup, activeColorway, file);
                }
              }}
              className={`relative flex cursor-pointer flex-col items-center gap-2.5 rounded-[15px] p-3 pb-3.5 text-center transition-all ${
                isDragOver
                  ? 'border-[1.5px] border-[#2864eb] bg-[#eef3ff] ring-2 ring-[#2864eb]/30'
                  : isSelected
                    ? 'border-[1.5px] border-[#2864eb] bg-[#f2f6ff] text-[#2864eb] shadow-[0_3px_10px_-3px_rgba(40,100,235,0.16)]'
                    : 'border border-[#e4e7ed] bg-white text-[#15171d] hover:border-[#b1c4eb]'
              }`}
            >
              {isCellLocked || openComments > 0 ? (
                <span className="absolute top-2 right-2 z-10 flex items-center gap-1">
                  {isCellLocked ? (
                    <Icon icon="vibit-solid:lock" className="h-3 w-3 text-[#2864eb]" />
                  ) : null}
                  {openComments > 0 ? (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2864eb] px-1 font-mono text-[9.5px] font-bold text-white">
                      {openComments}
                    </span>
                  ) : null}
                </span>
              ) : null}

              <div
                className={`grid h-[82px] w-full place-items-center overflow-hidden rounded-[10px] px-2 ${
                  isReversed
                    ? 'bg-[#121d33]'
                    : isSelected
                      ? 'bg-[#f2f6ff]'
                      : 'bg-white'
                }`}
              >
                <LogoLockupGraphic
                  lockup={lockup}
                  colorway={activeColorway}
                  cells={cells}
                  brandName={brandName}
                  sizeClass="text-[26px]"
                  svgMaxClass={
                    lockup === 'favicon'
                      ? '[&>svg]:h-7 [&>svg]:w-7'
                      : '[&>svg]:max-h-11 [&>svg]:max-w-[120px]'
                  }
                />
              </div>

              <span
                className={`text-[13px] whitespace-nowrap ${
                  isSelected ? 'font-semibold text-[#2864eb]' : 'font-medium text-[#242b38]'
                }`}
              >
                {lockupLabel(lockup)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
