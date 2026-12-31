import { isLogoVariantLocked, type CommentItem } from '@antielement/shared';
import React, { useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { countOpenItemComments } from '../sharedWorkbenchTypes';
import { useWorkbenchText, type WorkbenchMessageKey } from '../workbenchMessages';
import {
  LOGO_COLORWAYS,
  LOGO_LOCKUPS,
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
  if (colorway === 'mono-dark') {
    return 'bg-[#f4f6fa] text-[#15171d] shadow-[inset_0_0_0_1px_#e4e7ef]';
  }
  return 'bg-white text-[#15171d] shadow-[inset_0_0_0_1px_#e4e7ef]';
}

export const ClearspaceSafeZoneFrame: React.FC<{
  showClearspace: boolean;
  ratio: number;
  darkSurface?: boolean;
  children: React.ReactNode;
}> = ({ showClearspace, ratio, darkSurface = false, children }) => {
  const padPx = Math.min(36, Math.max(8, Math.round(ratio * 64)));
  const guideBorder = darkSurface ? 'border-white/40' : 'border-[#2864eb]/45';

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
              className={`pointer-events-none absolute -inset-x-[400px] inset-y-0 border-y border-dashed ${guideBorder}`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 -inset-y-[300px] border-x border-dashed ${guideBorder}`}
            />
            <i className="pointer-events-none absolute -top-1 -left-1 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
            <i className="pointer-events-none absolute -top-1 -right-1 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
            <i className="pointer-events-none absolute -bottom-1 -left-1 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
            <i className="pointer-events-none absolute -right-1 -bottom-1 h-2 w-2 rounded-[2px] border-[1.5px] border-[#2864eb] bg-white" />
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
  const [dragOverCellKey, setDragOverCellKey] = useState<string | null>(null);

  const selectedCell = cells[selectedCellKey] ?? cells[makeLogoCellKey('mark', 'full')]!;
  const isReversed = selectedCell.colorway === 'mono-light';

  const lockupLabel = (l: LogoLockupKind) =>
    wt(`wb.logo.lockup.${l}` as WorkbenchMessageKey);
  const colorwayLabel = (c: LogoColorwayKind) =>
    wt(`wb.logo.colorway.${c}` as WorkbenchMessageKey);

  const triggerCellPicker = (lockup: LogoLockupKind, colorway: LogoColorwayKind) => {
    if (locked || busy || isLogoVariantLocked(lockup, colorway, lockedItems)) return;
    setUploadTarget({ lockup, colorway });
    cellFileInputRef.current?.click();
  };

  return (
    <div className="space-y-6">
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

      {/* Safe-Zone Blueprint Construction Hero Stage (.vx-logopad) */}
      <section
        className={`relative grid h-[248px] place-items-center overflow-hidden rounded-[15px] transition-colors ${
          isReversed ? 'bg-[#121d33] text-white' : 'bg-[#f3f7ff] text-[#15171d]'
        }`}
        style={{
          backgroundImage: isReversed
            ? 'linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(0deg, rgba(255,255,255,0.05) 1px, transparent 1px)'
            : 'linear-gradient(90deg, rgba(40,100,235,0.07) 1px, transparent 1px), linear-gradient(0deg, rgba(40,100,235,0.07) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          backgroundPosition: 'center',
        }}
      >
        <ClearspaceSafeZoneFrame
          showClearspace={showClearspace}
          ratio={clearspaceRatio}
          darkSurface={isReversed}
        >
          {selectedCell.svg ? (
            <span
              className={`inline-flex items-center justify-center [&>svg]:max-h-24 [&>svg]:w-auto [&>svg]:max-w-[280px] ${
                selectedCell.lockup === 'favicon' ? '[&>svg]:h-12 [&>svg]:w-12' : ''
              }`}
              dangerouslySetInnerHTML={{ __html: selectedCell.svg }}
            />
          ) : (
            <span className="text-[28px] font-semibold tracking-[-0.04em] opacity-80">
              {brandName}
            </span>
          )}
        </ClearspaceSafeZoneFrame>

        <div className="absolute bottom-3.5 left-4 inline-flex items-center gap-1.5 rounded-[9px] bg-white px-2.5 py-1 text-[12px] font-medium text-[#2864eb] shadow-2xs">
          <Icon icon="lucide:scan" className="h-3.5 w-3.5" />
          <span>{wt('wb.logo.clearspaceGrid', { ratio: clearspaceRatio.toFixed(2) })}</span>
        </div>

        <div className="absolute top-3.5 right-4 rounded-[8px] bg-white/90 px-2.5 py-1 font-mono text-[11px] font-medium text-[#4b5568] shadow-2xs">
          {lockupLabel(selectedCell.lockup)} · {colorwayLabel(selectedCell.colorway)}
        </div>
      </section>

      {/* Pending Candidates Strip */}
      {candidates.length > 0 ? (
        <section className="rounded-[15px] border border-[#2864eb]/25 bg-[#f6f9ff] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Icon icon="lucide:sparkles" className="h-4 w-4 text-[#2864eb]" />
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
                    <Icon icon="heroicons:check" className="h-3.5 w-3.5" />
                    <span>{wt('wb.logo.selectCandidate')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 5 Lockups × 3 Colorways Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#151923]">
            <Icon icon="lucide:layout-grid" className="h-4 w-4 text-[#2864eb]" />
            {wt('wb.logo.matrixTitle')}
          </span>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[560px] space-y-2.5">
            <div className="grid grid-cols-[148px_1fr_1fr_1fr] gap-2.5 px-1 text-[11.5px] font-semibold text-[#707784]">
              <div />
              {LOGO_COLORWAYS.map((cw) => (
                <div key={cw} className="text-center">
                  {colorwayLabel(cw)}
                </div>
              ))}
            </div>

            {LOGO_LOCKUPS.map((lockup) => (
              <div
                key={lockup}
                className="grid grid-cols-[148px_1fr_1fr_1fr] items-stretch gap-2.5"
              >
                <div className="flex flex-col justify-center rounded-[12px] bg-[#f5f6fa] px-3 py-2">
                  <span className="text-[12.5px] font-semibold text-[#151923]">
                    {lockupLabel(lockup)}
                  </span>
                  <span className="font-mono text-[10.5px] text-[#7c8596] uppercase">
                    {lockup}
                  </span>
                </div>

                {LOGO_COLORWAYS.map((colorway) => {
                  const key = makeLogoCellKey(lockup, colorway);
                  const cell = cells[key]!;
                  const isSelected = selectedCell.key === key;
                  const isCellLocked = isLogoVariantLocked(lockup, colorway, lockedItems);
                  const openComments = countOpenItemComments(comments, 'logo-variant', key);
                  const isDragOver = dragOverCellKey === key;

                  return (
                    <div
                      key={key}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        onSelectCell(key);
                        if (!cell.svg && !locked && !isCellLocked) {
                          triggerCellPicker(lockup, colorway);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectCell(key);
                        }
                      }}
                      onDragOver={(e) => {
                        if (locked || isCellLocked) return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverCellKey(key);
                      }}
                      onDragLeave={() => {
                        if (dragOverCellKey === key) setDragOverCellKey(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverCellKey(null);
                        if (locked || isCellLocked) return;
                        const file = e.dataTransfer.files?.[0];
                        if (file) {
                          onSelectCell(key);
                          void onUploadCellSvg(lockup, colorway, file);
                        }
                      }}
                      className={`relative flex h-24 cursor-pointer items-center justify-center rounded-[12px] p-2 transition-all ${getLogoColorwaySurfaceClass(colorway)} ${
                        isDragOver
                          ? 'ring-2 ring-[#2864eb] ring-offset-2'
                          : isSelected
                            ? 'ring-2 ring-[#2864eb]'
                            : 'hover:ring-1 hover:ring-[#2864eb]/45'
                      }`}
                    >
                      <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
                        {isCellLocked ? (
                          <span className="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full bg-black/30 text-white">
                            <Icon icon="lucide:lock" className="h-2.5 w-2.5" />
                          </span>
                        ) : null}
                        {openComments > 0 ? (
                          <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#2864eb] px-1 font-mono text-[9.5px] font-bold text-white">
                            {openComments}
                          </span>
                        ) : null}
                      </div>

                      {cell.svg ? (
                        <span
                          className={`inline-flex max-h-[68%] max-w-[78%] items-center justify-center [&>svg]:max-h-14 [&>svg]:max-w-full ${
                            lockup === 'favicon' ? '[&>svg]:h-6 [&>svg]:w-6' : ''
                          }`}
                          dangerouslySetInnerHTML={{ __html: cell.svg }}
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-center opacity-50">
                          <Icon icon="heroicons:arrow-up-tray" className="h-3.5 w-3.5" />
                          <span className="text-[10.5px]">{wt('wb.logo.dropCellHint')}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
