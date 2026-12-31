import {
  isRampLocked as isRampItemLocked,
  isSemanticLocked,
  itemLockKeys,
} from '@antielement/shared';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { Button } from '../../components/ui/button';
import {
  copyTextToClipboard,
  findHighlightedComment,
  formatWorkbenchError,
  getItemComments,
  getLockedItemSet,
  handleExportOpResult,
  readFileAsText,
  triggerBrowserDownload,
  type CustomWorkbenchProps,
} from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import { RAMP_STEPS } from './paletteColorMath';
import {
  buildPaletteStarterPrompt,
  buildPaletteSummary,
  createStarterPalettePayload,
  exportPaletteAsCssVariables,
  exportPaletteAsTailwindV4Theme,
  normalizePalettePayload,
  serializePalettePayload,
  type NormalizedPalettePayload,
  type PaletteRampRole,
  type SemanticTokenKey,
} from './paletteHelpers';
import { ColorRampEditor } from './ColorRampEditor';
import { PaletteStudioToolbar, type PaletteBoardView } from './PaletteStudioToolbar';
import { PaletteSwatchInspector } from './PaletteSwatchInspector';
import { SemanticContrastAndPreview } from './SemanticContrastAndPreview';

function resolveSwatchHexFromPayload(
  payload: NormalizedPalettePayload,
  itemKey: string,
  fallback = '#2864eb',
): string {
  if (itemKey.startsWith('semantic.light.')) {
    const k = itemKey.slice('semantic.light.'.length) as SemanticTokenKey;
    return payload.semanticTokens.light[k] ?? fallback;
  }
  if (itemKey.startsWith('semantic.dark.')) {
    const k = itemKey.slice('semantic.dark.'.length) as SemanticTokenKey;
    return payload.semanticTokens.dark[k] ?? fallback;
  }
  const [rampId, step] = itemKey.split('.');
  const ramp = payload.ramps.find((r) => r.id === rampId);
  if (ramp && step) {
    return ramp.swatches[step] ?? ramp.seed;
  }
  return fallback;
}

export const PaletteWorkbench: React.FC<CustomWorkbenchProps> = ({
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const payload = useMemo(() => normalizePalettePayload(detail.payload), [detail.payload]);
  const lockedItems = useMemo(() => getLockedItemSet(detail.locks), [detail.locks]);

  // Default active tab MUST be 'ramps' (色阶) matching 03_palette.png
  const [boardView, setBoardView] = useState<PaletteBoardView>('ramps');
  const [colorFormat, setColorFormat] = useState<'hex' | 'oklch'>('hex');
  const [selectedSwatch, setSelectedSwatch] = useState<{
    itemKey: string;
    label: string;
    hex: string;
  } | null>(null);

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
    if (highlighted?.anchor.itemKey) {
      const key = highlighted.anchor.itemKey;
      if (key.startsWith('semantic.')) {
        setBoardView('semantic');
      }
      setSelectedSwatch({
        itemKey: key,
        label: highlighted.anchor.label || key,
        hex: resolveSwatchHexFromPayload(payload, key),
      });
    }
  }, [detail.comments, highlightedCommentId, payload]);

  const activeSwatch = useMemo(() => {
    if (selectedSwatch) {
      return {
        ...selectedSwatch,
        hex: resolveSwatchHexFromPayload(payload, selectedSwatch.itemKey, selectedSwatch.hex),
      };
    }
    const firstRamp = payload.ramps[0];
    if (firstRamp) {
      const step = firstRamp.swatches['600'] ? '600' : '500';
      return {
        itemKey: `${firstRamp.id}.${step}`,
        label: `${firstRamp.name} ${step}`,
        hex: firstRamp.swatches[step] ?? firstRamp.seed,
      };
    }
    if (payload.hasExplicitContent) {
      return {
        itemKey: 'semantic.light.accent',
        label: 'Light · accent',
        hex: payload.semanticTokens.light.accent,
      };
    }
    return null;
  }, [payload, selectedSwatch]);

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

  const commitNormalizedPayload = async (next: NormalizedPalettePayload) => {
    const serialized = serializePalettePayload(next);
    await onSavePayload(serialized, buildPaletteSummary(next));
  };

  const handleCreateStarter = async () => {
    if (locked) return;
    await runGuarded(async () => {
      const starterRaw = createStarterPalettePayload('#2864eb');
      const normalized = normalizePalettePayload(starterRaw);
      await onSavePayload(starterRaw, buildPaletteSummary(normalized));
    });
  };

  const keys = itemLockKeys(lockedItems);
  const isRampLocked = (rampId: string) =>
    RAMP_STEPS.some((step) => isRampItemLocked(keys, rampId, step));

  const handleRegenerateRamp = async (rampId: string, seedHex: string) => {
    if (locked || isRampLocked(rampId)) return;
    await runGuarded(async () => {
      const rampObj = payload.ramps.find((r) => r.id === rampId);
      await onInvokeDomainOp('palette-ops', {
        op: 'generate-ramp',
        rampId,
        name: rampObj?.name ?? rampId,
        role: rampObj?.role,
        seed: seedHex,
      });
      onNotify?.(wt('wb.palette.rampGeneratedToast', { name: rampObj?.name ?? rampId }));
    });
  };

  const handleAddRamp = async (name: string, role: PaletteRampRole, seedHex: string) => {
    if (locked) return;
    await runGuarded(async () => {
      const baseSlug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'ramp';
      const id = payload.ramps.some((r) => r.id === baseSlug)
        ? `${baseSlug}-${payload.ramps.length + 1}`
        : baseSlug;
      await onInvokeDomainOp('palette-ops', {
        op: 'generate-ramp',
        id,
        name,
        role,
        seed: seedHex,
        updateSemantic: false,
      });
      setBoardView('ramps');
      onNotify?.(wt('wb.palette.rampGeneratedToast', { name }));
    });
  };

  const handleUpdateSemanticToken = async (
    theme: 'light' | 'dark',
    tokenKey: SemanticTokenKey,
    hex: string,
  ) => {
    if (locked || isSemanticLocked(keys, theme, tokenKey)) return;
    await runGuarded(async () => {
      const nextPayload: NormalizedPalettePayload = {
        ...payload,
        semanticTokens: {
          ...payload.semanticTokens,
          [theme]: {
            ...payload.semanticTokens[theme],
            [tokenKey]: hex,
          },
        },
        hasExplicitContent: true,
      };
      await commitNormalizedPayload(nextPayload);
    });
  };

  const handleImportTokenFiles = async (fileList: FileList | File[]) => {
    if (locked) return;
    const files = Array.from(fileList).filter(
      (f) =>
        /\.(css|json|txt)$/i.test(f.name) ||
        f.type.includes('json') ||
        f.type.includes('css'),
    );
    const target = files[0] ?? Array.from(fileList)[0];
    if (!target) return;

    await runGuarded(async () => {
      const text = await readFileAsText(target);
      await onInvokeDomainOp('palette-ops', {
        op: 'import-tokens',
        fileName: target.name,
        content: text,
      });
      onNotify?.(wt('wb.palette.importedToast'));
    });
  };

  const handleCopyCssVars = async () => {
    const ok = await copyTextToClipboard(exportPaletteAsCssVariables(payload));
    if (ok) {
      onNotify?.(wt('wb.common.copied', { label: ':root CSS' }));
    }
  };

  const handleCopyTailwindTheme = async () => {
    const ok = await copyTextToClipboard(exportPaletteAsTailwindV4Theme(payload));
    if (ok) {
      onNotify?.(wt('wb.common.copied', { label: 'Tailwind v4 @theme' }));
    }
  };

  const handleExportZip = async () => {
    await runGuarded(async () => {
      try {
        const res = await onInvokeDomainOp('palette-ops', { op: 'export' });
        const outcome = handleExportOpResult(res, `${detail.meta.id}-tokens.zip`);
        if (outcome.savedPath) {
          onNotify?.(wt('wb.common.exportedTo', { path: outcome.savedPath }));
          return;
        }
        if (outcome.downloaded) {
          onNotify?.(wt('wb.common.exportReady'));
          return;
        }
      } catch {
        // Fallback direct CSS download
      }
      triggerBrowserDownload(
        `${detail.meta.id}-tokens.css`,
        exportPaletteAsCssVariables(payload),
        'text/css;charset=utf-8',
      );
      onNotify?.(wt('wb.common.exportReady'));
    });
  };

  const handleCopyPrompt = async () => {
    const prompt = buildPaletteStarterPrompt(project.name, project.id, detail.meta.id);
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopiedPrompt(true);
      onNotify?.(wt('wb.common.copiedPrompt'));
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  const selectedComments = activeSwatch
    ? getItemComments(detail.comments, 'swatch', activeSwatch.itemKey)
    : [];

  return (
    <div
      className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-[linear-gradient(180deg,#f8f9fc_0%,#f7f8fb_100%)] text-[#15171d] dark:bg-background dark:text-foreground"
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
        if (e.dataTransfer.files?.length) {
          void handleImportTokenFiles(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".css,.json,text/css,application/json"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleImportTokenFiles(e.target.files);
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

      {/* Layered Workspace: Foreground White Board + Recessed 320px Right Inspector */}
      <div className="ae-layered-workspace flex min-h-0 flex-1 flex-col bg-[linear-gradient(180deg,#f8f9fc_0%,#f7f8fb_100%)] lg:flex-row">
        <div className="ae-layered-board ae-scroll-y relative z-10 flex min-h-0 min-w-0 flex-1 flex-col bg-white px-7 pt-8 pb-9 lg:rounded-r-[15px] lg:border-r lg:border-[rgba(15,26,48,0.07)] lg:px-11 lg:shadow-[8px_0_22px_-8px_rgba(15,26,48,0.065),2px_0_6px_-1px_rgba(15,26,48,0.035)] dark:bg-surface">
          <PaletteStudioToolbar
            title={detail.meta.title || 'Vibit Colors'}
            projectName={project.name}
            payload={payload}
            boardView={boardView}
            colorFormat={colorFormat}
            copiedPrompt={copiedPrompt}
            locked={locked}
            busy={effectiveBusy}
            onChangeBoardView={setBoardView}
            onChangeColorFormat={setColorFormat}
            onCopyPrompt={() => void handleCopyPrompt()}
            onClickImport={() => fileInputRef.current?.click()}
            onExportZip={() => void handleExportZip()}
            onAddRamp={handleAddRamp}
          />

          <div key={boardView} className="ae-pane-in mt-6 flex-1">
            {!payload.hasExplicitContent ? (
              <div className="mx-auto my-10 flex max-w-lg flex-col items-center rounded-[18px] border border-dashed border-[#c8d0dc] bg-[#f8f9fc] p-8 text-center">
                <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef3ff] text-[#2864eb]">
                  <Icon icon="heroicons:swatch" className="h-6 w-6" />
                </div>
                <h3 className="text-[15.5px] font-semibold text-[#151923]">
                  {wt('wb.palette.emptyTitle')}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#707784]">
                  {wt('wb.palette.emptyDesc')}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={locked || effectiveBusy}
                    onClick={() => void handleCreateStarter()}
                    className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[11px] bg-[#2864eb] px-4 text-[13px] font-semibold text-white hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Icon icon="heroicons:swatch" className="h-4 w-4" />
                    {wt('wb.palette.createStarter')}
                  </button>
                  <button
                    type="button"
                    disabled={locked || effectiveBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[11px] bg-[#eceff6] px-3.5 text-[13px] font-medium text-[#1c2434] hover:bg-[#e2e7f1] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4" />
                    {wt('wb.palette.importTokens')}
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
            ) : boardView === 'ramps' ? (
              <ColorRampEditor
                ramps={payload.ramps}
                colorFormat={colorFormat}
                selectedSwatchKey={activeSwatch?.itemKey ?? null}
                lockedItems={lockedItems}
                comments={detail.comments}
                locked={locked}
                busy={effectiveBusy}
                onSelectSwatch={(itemKey, label, hex) =>
                  setSelectedSwatch({ itemKey, label, hex })
                }
                onRegenerateRamp={handleRegenerateRamp}
                onToggleRampLock={async (rampLockKey) => {
                  await runGuarded(() => onToggleItemLock(rampLockKey));
                }}
                onNotify={onNotify}
              />
            ) : (
              <SemanticContrastAndPreview
                ramps={payload.ramps}
                semanticTokens={payload.semanticTokens}
                selectedSwatchKey={activeSwatch?.itemKey ?? null}
                lockedItems={lockedItems}
                locked={locked}
                busy={effectiveBusy}
                sectionFilter={boardView === 'semantic' ? 'semantic' : 'preview'}
                onSelectToken={(itemKey, label, hex) =>
                  setSelectedSwatch({ itemKey, label, hex })
                }
                onUpdateSemanticToken={handleUpdateSemanticToken}
              />
            )}
          </div>
        </div>

        <PaletteSwatchInspector
          artifactId={detail.meta.id}
          payload={payload}
          swatch={activeSwatch}
          colorFormat={colorFormat}
          copiedPrompt={copiedPrompt}
          isLocked={activeSwatch ? lockedItems.has(activeSwatch.itemKey) : false}
          comments={selectedComments}
          highlightedCommentId={highlightedCommentId}
          locked={locked}
          busy={effectiveBusy}
          onChangeColorFormat={setColorFormat}
          onToggleLock={async () => {
            if (activeSwatch) {
              await runGuarded(() => onToggleItemLock(activeSwatch.itemKey));
            }
          }}
          onAddComment={(text) =>
            runGuarded(async () => {
              if (!activeSwatch) return;
              await onCreateItemComment(
                {
                  kind: 'swatch',
                  itemKey: activeSwatch.itemKey,
                  label: activeSwatch.label,
                  xRatio: 0.5,
                  yRatio: 0.5,
                },
                text,
              );
            })
          }
          onOpenCommentsDrawer={onOpenCommentsDrawer}
          onClickImport={() => fileInputRef.current?.click()}
          onCopyPrompt={() => void handleCopyPrompt()}
          onCopyCssVars={() => void handleCopyCssVars()}
          onCopyTailwindTheme={() => void handleCopyTailwindTheme()}
          onExportZip={() => void handleExportZip()}
          onSelectSemanticRef={(itemKey, label, hex) => {
            setBoardView('semantic');
            setSelectedSwatch({ itemKey, label, hex });
          }}
          onNotify={onNotify}
        />
      </div>
    </div>
  );
};
