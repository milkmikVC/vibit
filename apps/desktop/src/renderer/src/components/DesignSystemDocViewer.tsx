import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { useI18n } from '../i18n';
import { renderMarkdownToSafeHtml } from '../lib/markdownRenderer';

export interface ActiveDesignSystemDoc {
  id: string;
  title: string;
  path: string;
  format: 'markdown' | 'code' | 'html' | 'svg' | 'binary';
  content: string;
  mimeType?: string;
  encoding?: 'utf8' | 'base64';
  frameId?: string;
  isProjectDesignMd?: boolean;
  loading?: boolean;
  error?: string | null;
}

interface DesignSystemDocViewerProps {
  doc: ActiveDesignSystemDoc;
  locked?: boolean;
  onUnlock?: () => void;
  onClose: () => void;
  onJumpToFrame?: (frameId: string) => void;
  onSaveDesignMd?: (nextContent: string) => Promise<void>;
  onRetryLoad?: () => void;
}

export const DesignSystemDocViewer: React.FC<DesignSystemDocViewerProps> = ({
  doc,
  locked = false,
  onUnlock,
  onClose,
  onJumpToFrame,
  onSaveDesignMd,
  onRetryLoad,
}) => {
  const { t } = useI18n();
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState(doc.content);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const [svgSourceMode, setSvgSourceMode] = useState(false);
  const [frontMatterOpen, setFrontMatterOpen] = useState(false);

  useEffect(() => {
    setEditMode(false);
    setDraft(doc.content);
    setSaveError(null);
    setSaveSuccess(false);
    setSvgSourceMode(false);
    setFrontMatterOpen(false);
  }, [doc.id, doc.path, doc.content]);

  useEffect(() => {
    if (locked && editMode) {
      setEditMode(false);
    }
  }, [locked, editMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !editMode) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editMode, onClose]);

  const renderedMd = useMemo(() => {
    if (doc.format !== 'markdown') return null;
    return renderMarkdownToSafeHtml(editMode ? draft : doc.content);
  }, [doc.format, doc.content, draft, editMode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editMode ? draft : doc.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  };

  const handleSave = async () => {
    if (!onSaveDesignMd || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      await onSaveDesignMd(draft);
      setSaveSuccess(true);
      setEditMode(false);
      window.setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('dsViewer.failedSaveDesignMd'));
    } finally {
      setSaving(false);
    }
  };

  const dirty = Boolean(doc.isProjectDesignMd && editMode && draft !== doc.content);

  return (
    <div className="ae-view-in absolute inset-0 z-20 flex flex-col bg-white text-[#15171d]">
      {/* Top Action Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#e9ebf0] bg-white px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#f3f5f9] px-2.5 text-[12px] font-medium text-[#273042] transition-colors hover:bg-[#e9edf5] hover:text-[#2864eb]"
          >
            <Icon icon="vibit-solid:chevron-left" className="h-3.5 w-3.5" />
            <span>{t('dsViewer.canvas')}</span>
          </button>
          <span className="text-[#c0c5ce]">/</span>
          <span className="truncate text-[13.5px] font-semibold text-[#151923]">{doc.title}</span>
          <span className="hidden rounded-[6.5px] bg-[#eff2f7] px-2 py-0.5 font-mono text-[11px] text-[#5c6577] sm:inline-block">
            {doc.path}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {doc.frameId && onJumpToFrame ? (
            <button
              type="button"
              onClick={() => onJumpToFrame(doc.frameId!)}
              className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#eef3ff] px-2.5 text-[12px] font-medium text-[#2864eb] transition-colors hover:bg-[#e1ebff]"
            >
              <Icon icon="vibit-solid:grid" className="h-3.5 w-3.5" />
              <span>{t('dsViewer.viewOnCanvas')}</span>
            </button>
          ) : null}

          {doc.format === 'svg' ? (
            <button
              type="button"
              onClick={() => setSvgSourceMode((v) => !v)}
              className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#f3f5f9] px-2.5 text-[12px] font-medium text-[#273042] transition-colors hover:bg-[#e9edf5]"
            >
              <Icon icon="vibit-solid:code" className="h-3.5 w-3.5" />
              <span>{svgSourceMode ? t('dsViewer.previewSvg') : t('dsViewer.viewSource')}</span>
            </button>
          ) : null}

          {doc.isProjectDesignMd && locked && !doc.loading && !doc.error ? (
            <div className="inline-flex h-[30px] items-center gap-1.5 rounded-[8.5px] bg-[#e8f0ff] px-2.5 text-[11.5px] font-medium text-[#2864eb]">
              <Icon icon="vibit-solid:lock" className="h-3.5 w-3.5" />
              <span>{t('common.locked')}</span>
              {onUnlock ? (
                <button
                  type="button"
                  onClick={onUnlock}
                  className="ml-1 cursor-pointer rounded-[5px] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#2864eb] shadow-2xs hover:bg-[#f6f9ff]"
                >
                  {t('common.unlock')}
                </button>
              ) : null}
            </div>
          ) : doc.isProjectDesignMd && onSaveDesignMd && !doc.loading && !doc.error ? (
            <>
              <div className="inline-flex h-[30px] items-center gap-0.5 rounded-[8.5px] bg-[#eff2f7] p-0.5">
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[11.5px] font-medium transition-all ${
                    !editMode
                      ? 'bg-white text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                      : 'text-[#687285] hover:text-[#151923]'
                  }`}
                >
                  {t('dsViewer.preview')}
                </button>
                <button
                  type="button"
                  onClick={() => setEditMode(true)}
                  className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[11.5px] font-medium transition-all ${
                    editMode
                      ? 'bg-white text-[#151923] shadow-[0_1px_2px_rgba(15,26,48,0.08)]'
                      : 'text-[#687285] hover:text-[#151923]'
                  }`}
                >
                  {t('dsViewer.edit')}
                </button>
              </div>
              {editMode ? (
                <button
                  type="button"
                  disabled={saving || !dirty}
                  onClick={() => void handleSave()}
                  className="inline-flex h-[30px] cursor-pointer items-center rounded-[8.5px] bg-[#2864eb] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#1f55d1] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {saving ? t('dsViewer.saving') : t('dsViewer.saveDesignMd')}
                </button>
              ) : null}
            </>
          ) : null}

          {doc.format !== 'binary' && !doc.loading && !doc.error ? (
            <button
              type="button"
              onClick={() => void handleCopy()}
              className={`inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[8.5px] px-2.5 text-[12px] font-medium transition-colors ${
                copied
                  ? 'bg-[#eef3ff] text-[#2864eb]'
                  : 'bg-[#f3f5f9] text-[#273042] hover:bg-[#e9edf5]'
              }`}
            >
              <Icon
                icon={copied ? 'vibit-solid:check' : 'vibit-solid:copy'}
                className="h-3.5 w-3.5"
              />
              <span>{copied ? t('common.copied') : t('common.copy')}</span>
            </button>
          ) : null}
        </div>
      </div>

      {saveError ? (
        <div className="flex items-center justify-between gap-2 border-b border-danger/30 bg-danger-soft px-5 py-2 text-[12px] text-danger">
          <span>{saveError}</span>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="cursor-pointer font-semibold underline"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : null}

      {saveSuccess ? (
        <div className="flex items-center gap-2 border-b border-[#d1fae5] bg-[#ecfdf5] px-5 py-2 text-[12px] font-medium text-[#15803d]">
          <Icon icon="vibit-solid:success" className="h-4 w-4" />
          <span>{t('dsViewer.savedDesignMd')}</span>
        </div>
      ) : null}

      {/* Content Area */}
      <div className="ae-scroll-y-centered min-h-0 flex-1">
        {doc.loading ? (
          <div className="flex h-full items-center justify-center p-10 text-[13px] text-[#707784]">
            {t('dsViewer.loadingDoc')}
          </div>
        ) : doc.error ? (
          <div className="mx-auto my-12 max-w-[460px] rounded-[16px] border border-danger/30 bg-danger-soft p-5 text-center">
            <div className="text-[13.5px] font-semibold text-danger">
              {t('dsViewer.failedLoadFile')}
            </div>
            <p className="mt-1 text-[12px] text-[#5c6577]">{doc.error}</p>
            {onRetryLoad ? (
              <button
                type="button"
                onClick={onRetryLoad}
                className="mt-3 inline-flex h-[32px] cursor-pointer items-center rounded-[8.5px] bg-[#2864eb] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1f55d1]"
              >
                {t('common.retry')}
              </button>
            ) : null}
          </div>
        ) : doc.isProjectDesignMd && editMode && !locked ? (
          <div className="mx-auto flex h-full max-w-[920px] flex-col p-6">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
              className="h-full min-h-[480px] w-full flex-1 resize-none rounded-[13px] bg-[#f6f8fb] p-4 font-mono text-[12.5px] leading-relaxed text-[#151923] shadow-[inset_0_0_0_1px_#e5e8f0] focus:bg-white focus:ring-2 focus:ring-[#2864eb] focus:outline-none"
            />
          </div>
        ) : doc.format === 'markdown' && renderedMd ? (
          <div className="mx-auto max-w-[780px] px-8 py-8">
            {!doc.content.trim() ? (
              <div className="rounded-[14px] border border-dashed border-[#c8d0dc] bg-[#f8f9fc] p-6 text-center text-[13px] text-[#707784]">
                {t('dsViewer.emptyDoc')}
              </div>
            ) : (
              <>
                {renderedMd.frontMatter ? (
                  <div className="mb-6 rounded-[13px] bg-[#f6f8fb] shadow-[inset_0_0_0_1px_#e9ebf0]">
                    <button
                      type="button"
                      onClick={() => setFrontMatterOpen((v) => !v)}
                      className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-[12px] font-medium text-[#5c6577] hover:text-[#151923]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon icon="vibit-solid:braces" className="h-3.5 w-3.5 text-[#2864eb]" />
                        <span>{t('dsViewer.frontMatterTitle')}</span>
                      </span>
                      <Icon
                        icon={frontMatterOpen ? 'vibit-solid:chevron-up' : 'vibit-solid:chevron-down'}
                        className="h-3.5 w-3.5"
                      />
                    </button>
                    {frontMatterOpen ? (
                      <pre className="max-h-[300px] overflow-auto border-t border-[#e9ebf0] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#181e29]">
                        {renderedMd.frontMatter}
                      </pre>
                    ) : null}
                  </div>
                ) : null}
                <article
                  className="ds-markdown-body"
                  dangerouslySetInnerHTML={{ __html: renderedMd.html }}
                />
              </>
            )}
          </div>
        ) : doc.format === 'svg' && !svgSourceMode ? (
          <div className="mx-auto flex max-w-[780px] flex-col items-center gap-4 px-8 py-10">
            <div className="flex min-h-[220px] w-full items-center justify-center rounded-[15px] bg-[#f3f7ff] p-8 shadow-[inset_0_0_0_1px_rgba(40,100,235,0.12)]">
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(doc.content)}`}
                alt={doc.title}
                className="max-h-[180px] max-w-[320px] object-contain"
              />
            </div>
            <div className="font-mono text-[11.5px] text-[#707784]">{doc.path}</div>
          </div>
        ) : doc.format === 'binary' ? (
          <div className="mx-auto flex max-w-[680px] flex-col items-center gap-3 px-8 py-12 text-center">
            {doc.mimeType?.startsWith('image/') && doc.encoding === 'base64' ? (
              <div className="flex min-h-[200px] w-full items-center justify-center rounded-[15px] bg-[#f6f8fb] p-6 shadow-[inset_0_0_0_1px_#e9ebf0]">
                <img
                  src={`data:${doc.mimeType};base64,${doc.content}`}
                  alt={doc.title}
                  className="max-h-[320px] max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="w-full rounded-[15px] bg-[#f6f8fb] p-8 shadow-[inset_0_0_0_1px_#e9ebf0]">
                <Icon icon="heroicons:document-text" className="mx-auto h-8 w-8 text-[#7c8596]" />
                <div className="mt-2 text-[13.5px] font-semibold text-[#151923]">{doc.title}</div>
                <div className="mt-1 font-mono text-[12px] text-[#707784]">
                  {t('dsViewer.binaryFile', {
                    mimeType: doc.mimeType ?? 'application/octet-stream',
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-[920px] p-6">
            <pre className="overflow-auto rounded-[13px] bg-[#f6f8fb] p-4 font-mono text-[12px] leading-relaxed text-[#181e29] shadow-[inset_0_0_0_1px_#e9ebf0]">
              <code>{doc.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
