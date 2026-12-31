import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { Button } from '../../components/ui/button';
import {
  copyTextToClipboard,
  findHighlightedComment,
  formatWorkbenchError,
  getLockedItemSet,
  handleExportOpResult,
  readFileAsBase64,
  type CustomWorkbenchProps,
} from '../sharedWorkbenchTypes';
import { useWorkbenchText } from '../workbenchMessages';
import {
  buildExportableFontCss,
  buildFontStarterPrompt,
  detectTabForGlyph,
  normalizeFontPayload,
  resolveFontDownloadTarget,
  type GlyphCategoryTab,
} from './fontHelpers';
import { FontInspectorPanel } from './FontInspectorPanel';
import {
  FontInfoStage,
  FontProvenanceToolbar,
  useDynamicFontFace,
  type FontBoardView,
} from './FontProvenanceToolbar';
import { GlyphMatrixAndInspector } from './GlyphMatrixAndInspector';
import {
  TypeSpecimenStage,
  type SpecimenAlignMode,
  type SpecimenPaperMode,
} from './TypeSpecimenStage';

const FONT_EXT_RE = /\.(woff2|woff|ttf|otf)$/i;

export const FontWorkbench: React.FC<CustomWorkbenchProps> = ({
  project,
  detail,
  daemonBaseUrl,
  daemonSessionToken,
  locked,
  busy = false,
  highlightedCommentId,
  onInvokeDomainOp,
  onToggleItemLock,
  onCreateItemComment,
  onOpenCommentsDrawer,
  onNotify,
}) => {
  const { wt } = useWorkbenchText();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const payload = useMemo(
    () => normalizeFontPayload(detail.payload, detail.meta.title || 'Custom Font'),
    [detail.payload, detail.meta.title],
  );
  const lockedItems = useMemo(() => getLockedItemSet(detail.locks), [detail.locks]);

  const [boardView, setBoardView] = useState<FontBoardView>('specimen');
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);
  const [italicPreview, setItalicPreview] = useState(false);
  const [sampleText, setSampleText] = useState(payload.sampleText);
  const [fontSize, setFontSize] = useState(payload.fontSize);
  const [lineHeight, setLineHeight] = useState(payload.lineHeight);
  const [letterSpacing, setLetterSpacing] = useState(payload.letterSpacing);
  const [paperMode, setPaperMode] = useState<SpecimenPaperMode>('warm');
  const [textAlign, setTextAlign] = useState<SpecimenAlignMode>('center');

  const [activeTab, setActiveTab] = useState<GlyphCategoryTab>('upper');
  const [selectedChar, setSelectedChar] = useState('A');

  const [localBusy, setLocalBusy] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retry?: () => Promise<void>;
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const effectiveBusy = busy || localBusy;

  const previewFontStack = useDynamicFontFace(
    payload,
    project.id,
    detail.meta.id,
    daemonBaseUrl,
    daemonSessionToken,
  );

  useEffect(() => {
    setSampleText(payload.sampleText);
    setFontSize(payload.fontSize);
    setLineHeight(payload.lineHeight);
    setLetterSpacing(payload.letterSpacing);
    setItalicPreview(false);
  }, [
    detail.meta.id,
    payload.sampleText,
    payload.fontSize,
    payload.lineHeight,
    payload.letterSpacing,
  ]);

  useEffect(() => {
    const highlighted = findHighlightedComment(detail.comments, highlightedCommentId);
    if (highlighted?.anchor.itemKey && highlighted.anchor.itemKey.length > 0) {
      const ch = Array.from(highlighted.anchor.itemKey)[0];
      if (ch) {
        setSelectedChar(ch);
        setActiveTab(detectTabForGlyph(ch));
        setBoardView('glyphs');
      }
      if (highlighted.anchor.variantKey) {
        const matchedStyle = payload.styles.find(
          (s) => s.styleName.toLowerCase() === highlighted.anchor.variantKey!.toLowerCase(),
        );
        if (matchedStyle) {
          setSelectedStyleId(matchedStyle.id);
          setItalicPreview(false);
        }
      }
    }
  }, [detail.comments, highlightedCommentId, payload.styles]);

  const activeStyle = useMemo(() => {
    if (selectedStyleId) {
      const found = payload.styles.find((s) => s.id === selectedStyleId);
      if (found) return found;
    }
    return payload.styles[0] ?? null;
  }, [payload.styles, selectedStyleId]);

  const effectiveCssStyle: 'normal' | 'italic' = italicPreview
    ? 'italic'
    : (activeStyle?.cssStyle ?? 'normal');
  const effectiveStyleLabel = italicPreview
    ? 'Italic'
    : (activeStyle?.styleName ?? 'Regular');

  const linkedArtifacts = useMemo(() => {
    const refIds = new Set((detail.meta.refs ?? []).map((r) => r.artifactId));
    return (project.artifacts ?? []).filter(
      (a) =>
        a.id !== detail.meta.id &&
        (refIds.has(a.id) || (a.refs ?? []).some((r) => r.artifactId === detail.meta.id)),
    );
  }, [detail.meta.id, detail.meta.refs, project.artifacts]);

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

  const handleImportFontFiles = async (fileList: FileList | File[]) => {
    if (locked) return;
    const validFiles = Array.from(fileList).filter((f) => FONT_EXT_RE.test(f.name));
    if (validFiles.length === 0) return;

    await runGuarded(async () => {
      for (const file of validFiles) {
        const contentBase64 = await readFileAsBase64(file);
        await onInvokeDomainOp('font-ops', {
          op: 'import-file',
          fileName: file.name,
          contentBase64,
        });
        onNotify?.(wt('wb.font.importedToast', { name: file.name }));
      }
    });
  };

  const handleSaveSpecimen = async () => {
    if (locked) return;
    await runGuarded(async () => {
      await onInvokeDomainOp('font-ops', {
        op: 'update-specimen',
        sampleText,
        waterfallSizes: payload.waterfallSizes,
        fontSize,
        lineHeight,
        letterSpacing,
      });
      onNotify?.(wt('wb.font.savedSpecimen'));
    });
  };

  const handleExportPack = async () => {
    await runGuarded(async () => {
      const res = await onInvokeDomainOp('font-ops', { op: 'export' });
      const outcome = handleExportOpResult(res, `${detail.meta.id}-font-pack.zip`);
      if (outcome.savedPath) {
        onNotify?.(wt('wb.common.exportedTo', { path: outcome.savedPath }));
      } else {
        onNotify?.(wt('wb.common.exportReady'));
      }
    });
  };

  const handleDownloadFontFile = async (format: 'woff2' | 'ttf') => {
    const target = resolveFontDownloadTarget(
      activeStyle,
      format,
      payload.family,
      project.id,
      detail.meta.id,
      daemonBaseUrl,
    );
    if (target.url && typeof document !== 'undefined') {
      try {
        if (target.url.startsWith('data:')) {
          const a = document.createElement('a');
          a.href = target.url;
          a.download = target.fileName;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          a.remove();
          onNotify?.(wt('wb.common.exportReady'));
          return;
        }
        const res = await fetch(target.url, {
          headers: daemonSessionToken ? { 'X-Antielement-Token': daemonSessionToken } : undefined,
        });
        if (res.ok) {
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = objUrl;
          a.download = target.fileName;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
          onNotify?.(wt('wb.common.exportReady'));
          return;
        }
      } catch {
        // Fall back to full font pack export below.
      }
    }
    await handleExportPack();
  };

  const handleCopyFontCss = async () => {
    const css = buildExportableFontCss(payload);
    const ok = await copyTextToClipboard(css);
    if (ok) {
      onNotify?.(wt('wb.common.copied', { label: '@font-face CSS' }));
    }
  };

  const handleCopyPrompt = async () => {
    const prompt = buildFontStarterPrompt(
      project.name,
      project.id,
      detail.meta.id,
      payload.family,
    );
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      setCopiedPrompt(true);
      onNotify?.(wt('wb.common.copiedPrompt'));
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  const handleResetSpecimen = () => {
    setSampleText(payload.sampleText);
    setFontSize(payload.fontSize);
    setLineHeight(payload.lineHeight);
    setLetterSpacing(payload.letterSpacing);
    setPaperMode('warm');
    setTextAlign('center');
  };

  const handleAddGlyphComment = async (ch: string, styleName: string, text: string) => {
    await onCreateItemComment(
      {
        kind: 'glyph',
        itemKey: ch,
        variantKey: styleName,
        label: ch,
        xRatio: 0.5,
        yRatio: 0.5,
      },
      text,
    );
  };

  const isEmpty = payload.styles.length === 0;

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
        if (e.dataTransfer.files?.length) {
          void handleImportFontFiles(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".woff2,.woff,.ttf,.otf,font/woff2,font/ttf,font/otf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleImportFontFiles(e.target.files);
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

      {/* Layered Workspace: Foreground White Board + Recessed Right Typography Inspector */}
      <div className="ae-layered-workspace flex min-h-0 flex-1 flex-col bg-[linear-gradient(180deg,#f8f9fc_0%,#f7f8fb_100%)] lg:flex-row">
        <div className="ae-layered-board is-split ae-scroll-y relative z-10 flex min-h-0 min-w-0 flex-1 flex-col bg-white px-6 pb-8 lg:rounded-r-[15px] lg:border-r lg:border-[rgba(15,26,48,0.07)] lg:px-10 lg:shadow-[8px_0_22px_-8px_rgba(15,26,48,0.065),2px_0_6px_-1px_rgba(15,26,48,0.035)]">
          <FontProvenanceToolbar
            family={payload.family}
            styles={payload.styles}
            activeStyleId={activeStyle?.id ?? null}
            boardView={boardView}
            copiedPrompt={copiedPrompt}
            isEmpty={isEmpty}
            locked={locked}
            busy={effectiveBusy}
            onChangeBoardView={setBoardView}
            onSelectStyle={(styleId) => {
              setSelectedStyleId(styleId);
              setItalicPreview(false);
            }}
            onCopyPrompt={() => void handleCopyPrompt()}
            onImportFont={() => fileInputRef.current?.click()}
            onSaveSpecimen={() => void handleSaveSpecimen()}
            onExportPack={() => void handleExportPack()}
          />

          <div className="mt-5 flex-1">
            {isEmpty && boardView !== 'info' ? (
              <div className="mx-auto my-10 flex max-w-lg flex-col items-center rounded-[18px] border border-dashed border-[#c8d0dc] bg-[#f8f9fc] p-8 text-center">
                <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef3ff] text-[#2864eb]">
                  <Icon icon="lucide:a-large-small" className="h-6 w-6" />
                </div>
                <h3 className="text-[15.5px] font-semibold text-[#151923]">
                  {wt('wb.font.emptyTitle')}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#707784]">
                  {wt('wb.font.emptyDesc')}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={locked || effectiveBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-[35px] cursor-pointer items-center gap-1.5 rounded-[11px] bg-[#2864eb] px-4 text-[13px] font-semibold text-white hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Icon icon="heroicons:arrow-up-tray" className="h-4 w-4" />
                    {wt('wb.font.importFont')}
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
                  hidden={boardView !== 'specimen'}
                  className={boardView === 'specimen' ? 'ae-fade-in' : 'hidden'}
                >
                  <TypeSpecimenStage
                    family={payload.family}
                    previewFontStack={previewFontStack}
                    activeStyle={activeStyle}
                    effectiveStyleLabel={effectiveStyleLabel}
                    effectiveCssStyle={effectiveCssStyle}
                    sampleText={sampleText}
                    waterfallSizes={payload.waterfallSizes}
                    fontSize={fontSize}
                    lineHeight={lineHeight}
                    letterSpacing={letterSpacing}
                    paperMode={paperMode}
                    textAlign={textAlign}
                    onChangeSampleText={setSampleText}
                    onResetSpecimen={handleResetSpecimen}
                  />
                </div>

                <div
                  hidden={boardView !== 'glyphs'}
                  className={boardView === 'glyphs' ? 'ae-fade-in' : 'hidden'}
                >
                  <GlyphMatrixAndInspector
                    previewFontStack={previewFontStack}
                    activeStyle={activeStyle}
                    effectiveCssStyle={effectiveCssStyle}
                    activeTab={activeTab}
                    selectedChar={selectedChar}
                    lockedItems={lockedItems}
                    comments={detail.comments}
                    locked={locked}
                    busy={effectiveBusy}
                    onChangeTab={setActiveTab}
                    onSelectChar={setSelectedChar}
                    onToggleGlyphLock={async (ch) => {
                      await runGuarded(() => onToggleItemLock(ch));
                    }}
                    onAddGlyphComment={handleAddGlyphComment}
                  />
                </div>

                <div
                  hidden={boardView !== 'info'}
                  className={boardView === 'info' ? 'ae-fade-in' : 'hidden'}
                >
                  <FontInfoStage
                    family={payload.family}
                    styles={payload.styles}
                    licenseAudit={payload.licenseAudit}
                    copiedPrompt={copiedPrompt}
                    locked={locked}
                    busy={effectiveBusy}
                    onImportFont={() => fileInputRef.current?.click()}
                    onCopyPrompt={() => void handleCopyPrompt()}
                    onExportPack={() => void handleExportPack()}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <FontInspectorPanel
          family={payload.family}
          previewFontStack={previewFontStack}
          styles={payload.styles}
          activeStyle={activeStyle}
          italicPreview={italicPreview}
          selectedChar={selectedChar}
          fontSize={fontSize}
          lineHeight={lineHeight}
          letterSpacing={letterSpacing}
          paperMode={paperMode}
          textAlign={textAlign}
          licenseAudit={payload.licenseAudit}
          linkedArtifacts={linkedArtifacts}
          lockedItems={lockedItems}
          comments={detail.comments}
          highlightedCommentId={highlightedCommentId}
          isEmpty={isEmpty}
          locked={locked}
          busy={effectiveBusy}
          onSelectStyle={(styleId, italicOverride) => {
            setSelectedStyleId(styleId);
            setItalicPreview(italicOverride);
          }}
          onChangeFontSize={setFontSize}
          onChangeLineHeight={setLineHeight}
          onChangeLetterSpacing={setLetterSpacing}
          onChangePaperMode={setPaperMode}
          onChangeTextAlign={setTextAlign}
          onToggleGlyphLock={async (ch) => {
            await runGuarded(() => onToggleItemLock(ch));
          }}
          onDownloadFontFile={handleDownloadFontFile}
          onCopyFontCss={handleCopyFontCss}
          onExportPack={handleExportPack}
          onAddGlyphComment={handleAddGlyphComment}
          onOpenCommentsDrawer={onOpenCommentsDrawer}
        />
      </div>
    </div>
  );
};
