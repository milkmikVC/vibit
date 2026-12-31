import { isLogoVariantLocked } from '@antielement/shared';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { Button } from '../../components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import {
  copyTextToClipboard,
  findHighlightedComment,
  formatWorkbenchError,
  getLockedItemSet,
  handleExportOpResult,
  readFileAsText,
  sanitizeSvgMarkup,
  type CustomWorkbenchProps,
} from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  buildLogoStarterPrompt,
  buildLogoSummary,
  extractLogoPrimaryColor,
  formatClearspaceRatio,
  makeLogoCellKey,
  normalizeLogoPayload,
  parseLogoCellKey,
  type LogoColorwayKind,
  type LogoLockupKind,
  type NormalizedLogoCandidate,
  type NormalizedLogoPayload,
} from './logoHelpers';
import { LogoContextMockups } from './LogoContextMockups';
import { LogoLockupGraphic, LogoMatrixAndInspector } from './LogoMatrixAndInspector';
import { LogoVariantInspector } from './LogoVariantInspector';

type LogoBoardView = 'lockups' | 'mockups' | 'guidelines';

export const LogoWorkbench: React.FC<CustomWorkbenchProps> = ({
  project,
  detail,
  locked,
  busy = false,
  highlightedCommentId,
  onSavePayload,
  onInvokeDomainOp,
  onToggleItemLock,
  onCreateItemComment,
  onOpenCommentsDrawer,
  onNotify,
}) => {
  const { wt } = useWorkbenchText();
  const quickFileInputRef = useRef<HTMLInputElement | null>(null);

  const payload = useMemo(
    () => normalizeLogoPayload(detail.payload, detail.meta.title || project.name || 'Brand'),
    [detail.payload, detail.meta.title, project.name],
  );
  const lockedItems = useMemo(() => getLockedItemSet(detail.locks), [detail.locks]);

  const [boardView, setBoardView] = useState<LogoBoardView>('lockups');
  const [selectedCellKey, setSelectedCellKey] = useState<string>(() =>
    makeLogoCellKey('horizontal', 'full'),
  );
  const [showClearspace, setShowClearspace] = useState(true);
  const [forceShowMatrix, setForceShowMatrix] = useState(false);

  const [localBusy, setLocalBusy] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retry?: () => Promise<void>;
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const effectiveBusy = busy || localBusy;

  useEffect(() => {
    const highlighted = findHighlightedComment(detail.comments, highlightedCommentId);
    if (highlighted?.anchor.itemKey && parseLogoCellKey(highlighted.anchor.itemKey)) {
      setSelectedCellKey(highlighted.anchor.itemKey);
      setForceShowMatrix(true);
      setBoardView('lockups');
    }
  }, [detail.comments, highlightedCommentId]);

  const primaryColorHex = useMemo(() => extractLogoPrimaryColor(payload), [payload]);

  const linkedPaletteTitle = useMemo(() => {
    const paletteRef = (detail.meta.refs ?? []).find((r) => r.kind === 'palette');
    if (paletteRef) {
      const matched = (project.artifacts ?? []).find((a) => a.id === paletteRef.artifactId);
      if (matched?.title) return matched.title;
      if (paletteRef.alias) return paletteRef.alias;
    }
    const projectPalette = (project.artifacts ?? []).find((a) => a.kind === 'palette');
    return projectPalette?.title ?? null;
  }, [detail.meta.refs, project.artifacts]);

  const runGuarded = async (action: () => Promise<void>) => {
    if (effectiveBusy) return;
    setLocalBusy(true);
    setErrorState(null);
    try {
      await action();
    } catch (err) {
      setErrorState({
        message: formatWorkbenchError(err),
        retry: action,
      });
    } finally {
      setLocalBusy(false);
    }
  };

  const isVariantLocked = (lockup: LogoLockupKind, colorway: LogoColorwayKind) =>
    isLogoVariantLocked(lockup, colorway, lockedItems);

  const handleUploadCellSvg = async (
    lockup: LogoLockupKind,
    colorway: LogoColorwayKind,
    file: File,
  ) => {
    const key = makeLogoCellKey(lockup, colorway);
    if (locked || isVariantLocked(lockup, colorway)) return;

    await runGuarded(async () => {
      const rawSvg = await readFileAsText(file);
      const cleanSvg = sanitizeSvgMarkup(rawSvg);
      if (!cleanSvg) {
        throw new Error('Selected file does not contain valid <svg> markup.');
      }

      await onInvokeDomainOp('logo-ops', {
        op: 'import-svg',
        lockup,
        colorway,
        svg: cleanSvg,
      });

      setSelectedCellKey(key);
      setForceShowMatrix(true);
      onNotify?.(wt('wb.logo.uploadedToast', { lockup, colorway }));
    });
  };

  const handleSelectCandidate = async (candidate: NormalizedLogoCandidate) => {
    const key = makeLogoCellKey(candidate.lockup, candidate.colorway);
    if (locked || isVariantLocked(candidate.lockup, candidate.colorway)) return;

    await runGuarded(async () => {
      await onInvokeDomainOp('logo-ops', {
        op: 'select',
        lockup: candidate.lockup,
        colorway: candidate.colorway,
        versionId: candidate.versionId,
        expectedRevision: payload.revision,
      });
      setSelectedCellKey(key);
      onNotify?.(wt('wb.logo.selectedToast', { lockup: candidate.lockup }));
    });
  };

  const handleChangeClearspaceRatio = async (ratio: number) => {
    if (locked) return;
    await runGuarded(async () => {
      const nextPayload: NormalizedLogoPayload = {
        ...payload,
        clearspaceRatio: ratio,
      };
      await onSavePayload(
        { ...payload.raw, clearspaceRatio: ratio },
        buildLogoSummary(nextPayload),
      );
    });
  };

  const handleExportBrandKit = async () => {
    await runGuarded(async () => {
      const res = await onInvokeDomainOp('logo-ops', {
        op: 'export-brand-kit',
        expectedRevision: payload.revision,
      });
      const outcome = handleExportOpResult(res, `${detail.meta.id}-brand-kit.zip`);
      if (outcome.savedPath) {
        onNotify?.(wt('wb.common.exportedTo', { path: outcome.savedPath }));
      } else {
        onNotify?.(wt('wb.common.exportReady'));
      }
    });
  };

  const handleCopyPrompt = async () => {
    const prompt = buildLogoStarterPrompt(
      project.name,
      project.id,
      detail.meta.id,
      payload.brandName,
    );
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopiedPrompt(true);
      onNotify?.(wt('wb.common.copiedPrompt'));
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  const isEmpty = payload.populatedCount === 0 && payload.candidates.length === 0;
  const activeTarget = parseLogoCellKey(selectedCellKey) ?? {
    lockup: 'horizontal' as const,
    colorway: 'full' as const,
  };
  const displayHeading = detail.meta.title?.trim() || payload.brandName;

  const navItems: ReadonlyArray<{ id: LogoBoardView; label: string }> = [
    { id: 'lockups', label: wt('wb.logo.navLockups') },
    { id: 'mockups', label: wt('wb.logo.navMockups') },
    { id: 'guidelines', label: wt('wb.logo.navGuidelines') },
  ];

  return (
    <div
      className="relative flex h-full min-h-0 w-full flex-col bg-[#f8f9fc] text-[#15171d]"
      onDragOver={(e) => {
        if (locked) return;
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDragActive(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (locked) return;
        const file = e.dataTransfer.files?.[0];
        if (file) {
          void handleUploadCellSvg(activeTarget.lockup, activeTarget.colorway, file);
        }
      }}
    >
      <input
        ref={quickFileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleUploadCellSvg(activeTarget.lockup, activeTarget.colorway, file);
          }
          e.target.value = '';
        }}
      />

      {dragActive && !locked ? (
        <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#2864eb] bg-[#eef3ff]/85 backdrop-blur-xs">
          <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#2864eb] shadow-md">
            <Icon icon="heroicons:arrow-up-tray" className="h-4.5 w-4.5" />
            {wt('wb.common.dropActive')}
          </div>
        </div>
      ) : null}

      {locked ? (
        <div className="flex items-center gap-2 border-b border-[rgba(15,23,42,0.07)] bg-[#f3f5f9] px-5 py-2 text-[12px] text-[#5c6577]">
          <Icon icon="lucide:lock" className="h-3.5 w-3.5 text-[#2864eb]" />
          <span>{wt('wb.common.lockedBanner')}</span>
        </div>
      ) : null}

      {errorState ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-danger/30 bg-danger-soft px-5 py-2 text-[12.5px] text-danger">
          <div className="flex items-center gap-2">
            <Icon icon="heroicons:exclamation-triangle" className="h-4 w-4 shrink-0" />
            <span>{errorState.message}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {errorState.retry ? (
              <Button
                variant="danger"
                size="xs"
                disabled={effectiveBusy}
                onClick={() => void runGuarded(errorState.retry!)}
              >
                <Icon icon="heroicons:arrow-path" className="h-3.5 w-3.5" />
                {wt('wb.common.retry')}
              </Button>
            ) : null}
            <Button variant="ghost" size="xs" onClick={() => setErrorState(null)}>
              {wt('wb.common.dismiss')}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Layered Workspace: Foreground White Board + Recessed Right Variant Inspector */}
      <div className="ae-layered-workspace flex min-h-0 flex-1 flex-col bg-[linear-gradient(180deg,#f8f9fc_0%,#f7f8fb_100%)] lg:flex-row">
        <div className="ae-layered-board is-split ae-scroll-y relative z-10 flex min-h-0 min-w-0 flex-1 flex-col bg-white px-6 pb-8 lg:rounded-r-[15px] lg:border-r lg:border-[rgba(15,26,48,0.07)] lg:px-10 lg:shadow-[8px_0_22px_-8px_rgba(15,26,48,0.065),2px_0_6px_-1px_rgba(15,26,48,0.035)]">
          {/* Board Header matching 06_logo.png 1:1 */}
          <header className="shrink-0 pt-7">
            <div className="flex items-center justify-between gap-4">
              <h1 className="min-w-0 flex-1">
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="group -ml-2 inline-flex max-w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2 py-1 text-left transition-colors hover:bg-[#111827]/4"
                    >
                      <span className="whitespace-nowrap text-[28px] leading-[1.22] font-semibold tracking-[-0.035em] text-[#15171d] sm:text-[32px]">
                        {displayHeading}
                      </span>
                      <Icon
                        icon="heroicons:chevron-down"
                        className="h-[18px] w-[18px] shrink-0 text-[#9096a1] transition-all group-hover:translate-y-[1px] group-hover:text-[#2864eb]"
                      />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-60 space-y-1 rounded-[15px] p-1.5 text-[13px]">
                    <button
                      type="button"
                      disabled={locked || effectiveBusy}
                      onClick={() => quickFileInputRef.current?.click()}
                      className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] text-[#1c2434] transition-colors hover:bg-[#f3f5f9] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4 text-[#5c6577]" />
                      <span>{wt('wb.logo.replaceSvg')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt()}
                      className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] text-[#1c2434] transition-colors hover:bg-[#f3f5f9]"
                    >
                      <Icon
                        icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
                        className="h-4 w-4 text-[#2864eb]"
                      />
                      <span>
                        {copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={effectiveBusy || payload.populatedCount === 0}
                      onClick={() => void handleExportBrandKit()}
                      className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] text-[#1c2434] transition-colors hover:bg-[#f3f5f9] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4 text-[#5c6577]" />
                      <span>{wt('wb.logo.exportBrandKit')}</span>
                    </button>
                  </PopoverContent>
                </Popover>
              </h1>

              <div className="shrink-0">
                <button
                  type="button"
                  disabled={locked || effectiveBusy}
                  onClick={() => quickFileInputRef.current?.click()}
                  className="inline-flex h-[37px] cursor-pointer items-center justify-center rounded-[16px] bg-[#15171c] px-4 text-[13.5px] font-medium whitespace-nowrap text-white transition-all hover:bg-[#2c303a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isEmpty ? wt('wb.logo.uploadSvg') : wt('wb.logo.replaceSvg')}
                </button>
              </div>
            </div>

            <nav className="mt-4 flex h-[48px] items-center gap-8 overflow-x-auto border-b border-[#e9ebf0]">
              {navItems.map((tab) => {
                const active = boardView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBoardView(tab.id)}
                    className={`relative inline-flex h-full shrink-0 cursor-pointer items-center text-[14.5px] whitespace-nowrap transition-colors ${
                      active
                        ? 'font-semibold text-[#2864eb]'
                        : 'font-medium text-[#6a717e] hover:text-[#2864eb]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {active ? (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#2864eb]" />
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </header>

          <div className="mt-5 flex-1">
            {isEmpty && !forceShowMatrix && boardView === 'lockups' ? (
              <div className="mx-auto my-10 flex max-w-lg flex-col items-center rounded-[18px] border border-dashed border-[#c8d0dc] bg-[#f8f9fc] p-8 text-center">
                <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef3ff] text-[#2864eb]">
                  <Icon icon="heroicons:cube" className="h-6 w-6" />
                </div>
                <h3 className="text-[15.5px] font-semibold text-[#151923]">
                  {wt('wb.logo.emptyTitle')}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#707784]">
                  {wt('wb.logo.emptyDesc')}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={locked || effectiveBusy}
                    onClick={() => quickFileInputRef.current?.click()}
                    className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[11px] bg-[#2864eb] px-4 text-[13px] font-semibold text-white hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4" />
                    {wt('wb.logo.uploadSvg')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForceShowMatrix(true)}
                    className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[11px] bg-[#eceff6] px-3.5 text-[13px] font-medium text-[#1c2434] hover:bg-[#e2e7f1]"
                  >
                    <Icon icon="lucide:layout-grid" className="h-4 w-4" />
                    {wt('wb.logo.openMatrix')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt()}
                    className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[11px] bg-white px-3.5 text-[13px] font-medium text-[#2864eb] shadow-[inset_0_0_0_1px_rgba(40,100,235,0.25)] hover:bg-[#eef3ff]"
                  >
                    <Icon
                      icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
                      className="h-4 w-4 text-[#2864eb]"
                    />
                    {copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  hidden={boardView !== 'lockups'}
                  className={boardView === 'lockups' ? 'ae-fade-in' : 'hidden'}
                >
                  <LogoMatrixAndInspector
                    brandName={payload.brandName}
                    cells={payload.cells}
                    candidates={payload.candidates}
                    selectedCellKey={selectedCellKey}
                    showClearspace={showClearspace}
                    clearspaceRatio={payload.clearspaceRatio}
                    lockedItems={lockedItems}
                    comments={detail.comments}
                    locked={locked}
                    busy={effectiveBusy}
                    onSelectCell={setSelectedCellKey}
                    onUploadCellSvg={handleUploadCellSvg}
                    onSelectCandidate={handleSelectCandidate}
                  />
                </div>

                <div
                  hidden={boardView !== 'mockups'}
                  className={boardView === 'mockups' ? 'ae-fade-in' : 'hidden'}
                >
                  <LogoContextMockups payload={payload} />
                </div>

                <div
                  hidden={boardView !== 'guidelines'}
                  className={boardView === 'guidelines' ? 'ae-fade-in' : 'hidden'}
                >
                  <section className="space-y-6">
                    <h2 className="text-[18px] font-semibold text-[#151923]">
                      {wt('wb.logo.guidelinesHeading')}
                    </h2>

                    <div
                      className="grid h-[260px] place-items-center overflow-hidden rounded-[18px] bg-[#f7f9fe]"
                      style={{
                        backgroundImage:
                          'linear-gradient(90deg, rgba(55,117,242,0.065) 1px, transparent 1px), linear-gradient(0deg, rgba(55,117,242,0.065) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                        backgroundPosition: 'center',
                      }}
                    >
                      <LogoLockupGraphic
                        lockup="horizontal"
                        colorway="full"
                        cells={payload.cells}
                        brandName={payload.brandName}
                        sizeClass="text-[68px]"
                        svgMaxClass="[&>svg]:max-h-24 [&>svg]:max-w-[280px]"
                      />
                    </div>

                    <div className="divide-y divide-[#e9ebf0] border-b border-[#e9ebf0]">
                      <div className="flex h-[58px] items-center justify-between gap-4 text-[14px]">
                        <span className="text-[#707784]">{wt('wb.logo.guideClearspace')}</span>
                        <b className="font-medium text-[#15171d]">
                          {wt('wb.logo.guideClearspaceVal', {
                            ratio: formatClearspaceRatio(payload.clearspaceRatio),
                          })}
                        </b>
                      </div>

                      <div className="flex h-[58px] items-center justify-between gap-4 text-[14px]">
                        <span className="text-[#707784]">{wt('wb.logo.guideMinHoriz')}</span>
                        <b className="font-mono font-medium text-[#15171d]">80 px</b>
                      </div>

                      <div className="flex h-[58px] items-center justify-between gap-4 text-[14px]">
                        <span className="text-[#707784]">{wt('wb.logo.guideMinMark')}</span>
                        <b className="font-mono font-medium text-[#15171d]">16 px</b>
                      </div>
                    </div>

                    <p className="text-[14px] leading-relaxed text-[#5c6577]">
                      {wt('wb.logo.guideNote')}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyPrompt()}
                        className="inline-flex h-[37px] cursor-pointer items-center gap-2 rounded-[14px] bg-[#eef3ff] px-4 text-[13px] font-medium text-[#2864eb] transition-colors hover:bg-[#e2ecff]"
                      >
                        <Icon
                          icon={copiedPrompt ? 'heroicons:check' : 'lucide:sparkles'}
                          className="h-4 w-4"
                        />
                        <span>
                          {copiedPrompt ? wt('wb.common.copiedPrompt') : wt('wb.common.copyPrompt')}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={effectiveBusy || payload.populatedCount === 0}
                        onClick={() => void handleExportBrandKit()}
                        className="inline-flex h-[37px] cursor-pointer items-center gap-2 rounded-[14px] bg-[#15171c] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2c303a] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Icon icon="heroicons:arrow-down-tray" className="h-4 w-4" />
                        <span>{wt('wb.logo.exportBrandKit')}</span>
                      </button>
                    </div>
                  </section>
                </div>
              </>
            )}
          </div>
        </div>

        <LogoVariantInspector
          brandName={payload.brandName}
          revision={payload.revision}
          primaryColorHex={primaryColorHex}
          linkedPaletteTitle={linkedPaletteTitle}
          cells={payload.cells}
          selectedCellKey={selectedCellKey}
          populatedCount={payload.populatedCount}
          showClearspace={showClearspace}
          clearspaceRatio={payload.clearspaceRatio}
          lockedItems={lockedItems}
          comments={detail.comments}
          highlightedCommentId={highlightedCommentId}
          locked={locked}
          busy={effectiveBusy}
          onSelectCell={setSelectedCellKey}
          onClickUploadForSelected={() => quickFileInputRef.current?.click()}
          onToggleShowClearspace={setShowClearspace}
          onChangeClearspaceRatio={handleChangeClearspaceRatio}
          onToggleCellLock={async (cellKey) => {
            await runGuarded(() => onToggleItemLock(cellKey));
          }}
          onExportBrandKit={handleExportBrandKit}
          onAddCellComment={async (cell, label, text) => {
            await onCreateItemComment(
              {
                kind: 'logo-variant',
                itemKey: cell.key,
                variantKey: cell.colorway,
                label,
                xRatio: 0.5,
                yRatio: 0.5,
              },
              text,
            );
          }}
          onOpenCommentsDrawer={onOpenCommentsDrawer}
          onNotify={onNotify}
        />
      </div>
    </div>
  );
};
