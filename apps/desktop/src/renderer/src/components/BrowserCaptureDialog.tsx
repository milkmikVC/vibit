import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { DEFAULT_DAEMON_PORT } from '@antielement/shared';
import { useI18n } from '../i18n';

interface BrowserCaptureDialogProps {
  open: boolean;
  daemonPort?: number;
  onClose: () => void;
}

type CaptureTab = 'bookmarklet' | 'extension';

export const BrowserCaptureDialog: React.FC<BrowserCaptureDialogProps> = ({
  open,
  daemonPort,
  onClose,
}) => {
  const { t } = useI18n();
  const [tab, setTab] = useState<CaptureTab>('bookmarklet');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [extDir, setExtDir] = useState<string | null>(null);
  const [extLoading, setExtLoading] = useState(false);
  const [extOpening, setExtOpening] = useState(false);
  const [extError, setExtError] = useState<string | null>(null);
  const dragLinkRef = useRef<HTMLAnchorElement | null>(null);

  const port = daemonPort ?? DEFAULT_DAEMON_PORT;
  const pickerUrl = `http://127.0.0.1:${port}/capture-picker.js`;
  const bookmarkletCode = `javascript:(()=>{const s=document.createElement('script');s.src='${pickerUrl}?t='+Date.now();document.head.appendChild(s);})();`;
  const consoleSnippet = `fetch('${pickerUrl}').then(r=>r.text()).then(t=>new Function(t)())`;

  const loadExtensionDir = async () => {
    const getDir = window.antielement?.getBrowserExtensionDir;
    if (!getDir) {
      setExtDir('packages/browser-extension');
      return;
    }
    setExtLoading(true);
    setExtError(null);
    try {
      const res = await getDir();
      if (res.ok && res.dir) {
        setExtDir(res.dir);
      } else {
        setExtError(res.error || t('captureDialog.extLoadError'));
      }
    } catch (err) {
      setExtError(err instanceof Error ? err.message : t('captureDialog.extLoadError'));
    } finally {
      setExtLoading(false);
    }
  };

  useEffect(() => {
    if (!open) {
      setCopiedId(null);
      setExtError(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && tab === 'extension' && !extDir && !extLoading) {
      void loadExtensionDir();
    }
  }, [open, tab]);

  useEffect(() => {
    if (open && tab === 'bookmarklet' && dragLinkRef.current) {
      dragLinkRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [open, tab, bookmarkletCode]);

  if (!open) {
    return null;
  }

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleOpenExtensionDir = async () => {
    const openDir = window.antielement?.openBrowserExtensionDir;
    if (!openDir || extOpening) {
      return;
    }
    setExtOpening(true);
    setExtError(null);
    try {
      const res = await openDir();
      if (res.dir) {
        setExtDir(res.dir);
      }
      if (!res.ok) {
        setExtError(res.error || t('captureDialog.extLoadError'));
      }
    } catch (err) {
      setExtError(err instanceof Error ? err.message : t('captureDialog.extLoadError'));
    } finally {
      setExtOpening(false);
    }
  };

  const displayExtDir = extDir ?? 'packages/browser-extension';

  return (
    <div
      className="ae-fade-in ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/28 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('captureDialog.title')}
      onClick={onClose}
    >
      <div
        className="ae-dialog-in w-full max-w-[528px] overflow-hidden rounded-[20px] border border-[#0f172a]/[0.09] bg-white p-[22px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.20),0_3px_10px_rgba(15,23,42,0.06)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header (.dialoghead) */}
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <div>
            <h2 className="text-[16.5px] font-semibold tracking-[-0.015em] text-[#15171d]">
              {t('captureDialog.title')}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#707784]">{t('captureDialog.subtitle')}</p>
          </div>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d]"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Mode Switcher (.vx-seg) */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="inline-flex h-[30px] rounded-[8.5px] bg-[#f1f3f8] p-[2.5px]">
            <button
              type="button"
              aria-pressed={tab === 'bookmarklet'}
              onClick={() => setTab('bookmarklet')}
              className={`h-[25px] cursor-pointer rounded-[6.5px] px-3 text-[12px] transition-all ${
                tab === 'bookmarklet'
                  ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.085)]'
                  : 'font-medium text-[#6c7586] hover:text-[#151923]'
              }`}
            >
              {t('captureDialog.tabBookmarklet')}
            </button>
            <button
              type="button"
              aria-pressed={tab === 'extension'}
              onClick={() => setTab('extension')}
              className={`h-[25px] cursor-pointer rounded-[6.5px] px-3 text-[12px] transition-all ${
                tab === 'extension'
                  ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.085)]'
                  : 'font-medium text-[#6c7586] hover:text-[#151923]'
              }`}
            >
              {t('captureDialog.tabExtension')}
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f7fb] px-2.5 py-1 font-mono text-[11px] tabular-nums text-[#5c6577]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#16804d]" />
            <span>{t('captureDialog.daemonEndpoint', { port: String(port) })}</span>
          </span>
        </div>

        <div className="space-y-3.5 text-[13px] text-[#15171d]">
          {tab === 'bookmarklet' ? (
            <>
              {/* Crisp Framed Bookmarklet Stage (.vx-sitebox) */}
              <div
                className="rounded-[12px] p-4 shadow-[inset_0_0_0_1px_rgba(15,26,48,0.06)]"
                style={{
                  background:
                    'radial-gradient(#d5dce8 0.85px, transparent 1px) center / 14px 14px, #f5f6f8',
                }}
              >
                <div className="rounded-[11px] bg-white p-3.5 shadow-[0_6px_18px_-6px_rgba(15,26,48,0.08),inset_0_0_0_1px_rgba(15,26,48,0.055)]">
                  <div className="flex items-center gap-2 border-b border-[#eef0f5] pb-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#ff5f57]" />
                      <span className="h-2 w-2 rounded-full bg-[#febc2e]" />
                      <span className="h-2 w-2 rounded-full bg-[#28c840]" />
                    </div>
                    <div className="flex h-6 flex-1 items-center gap-1.5 rounded-[7px] bg-[#f3f5f9] px-2.5 font-mono text-[11px] text-[#6a717e]">
                      <Icon icon="lucide:link-2" className="h-3 w-3 text-[#2864eb]" />
                      <span className="truncate">{pickerUrl}</span>
                    </div>
                  </div>

                  <div className="mt-3 text-[12.5px] text-[#5c6577]">
                    {t('captureDialog.dragHint')}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <a
                      ref={dragLinkRef}
                      draggable
                      onClick={(e) => e.preventDefault()}
                      className="inline-flex h-8.5 cursor-grab items-center gap-2 rounded-full bg-[#2864eb] px-4 text-[12.5px] font-medium text-white shadow-[0_4px_12px_rgba(40,100,235,0.25)] transition-transform hover:brightness-105 active:cursor-grabbing"
                    >
                      <Icon icon="lucide:scan" className="h-3.5 w-3.5" />
                      <span>{t('captureDialog.bookmarkLabel')}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void copyText('bookmarklet', bookmarkletCode)}
                      className={`inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-medium transition-colors ${
                        copiedId === 'bookmarklet'
                          ? 'bg-[#eef3ff] text-[#2864eb]'
                          : 'bg-[#f3f5f9] text-[#2b3342] hover:bg-[#e9edf4]'
                      }`}
                    >
                      <Icon
                        icon={copiedId === 'bookmarklet' ? 'heroicons:check' : 'lucide:copy'}
                        className="h-3.5 w-3.5"
                      />
                      <span>
                        {copiedId === 'bookmarklet'
                          ? t('captureDialog.copied')
                          : t('captureDialog.copyBookmarklet')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Soft Borderless Console Well */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#5c6577]">
                    {t('captureDialog.consoleLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText('console', consoleSnippet)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-[7px] px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                      copiedId === 'console'
                        ? 'bg-[#eef3ff] text-[#2864eb]'
                        : 'text-[#6a717e] hover:bg-[#f3f5f9] hover:text-[#15171d]'
                    }`}
                  >
                    <Icon
                      icon={copiedId === 'console' ? 'heroicons:check' : 'lucide:copy'}
                      className="h-3.5 w-3.5"
                    />
                    <span>
                      {copiedId === 'console'
                        ? t('captureDialog.copied')
                        : t('captureDialog.copySnippet')}
                    </span>
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-[10px] bg-[#f3f5f9] px-3.5 py-2.5 font-mono text-[11.5px] text-[#181e29]">
                  {consoleSnippet}
                </pre>
              </div>

              <p className="text-[12px] leading-relaxed text-[#707784]">
                {t('captureDialog.bookmarkletLimit')}
              </p>
            </>
          ) : (
            <div className="space-y-3">
              {/* Numbered Extension Setup Steps (.vx-steps / .vx-bindrow) */}
              <div className="divide-y divide-[#e9ecf3] rounded-[12px] bg-[#f5f7fb] px-3.5 py-1">
                {[
                  t('captureDialog.extStep1'),
                  t('captureDialog.extStep2'),
                  t('captureDialog.extStep3'),
                ].map((stepText, idx) => (
                  <div key={idx} className="flex items-start gap-3 py-2.5 text-[12.5px]">
                    <span className="mt-0.5 inline-grid h-5.5 w-5.5 shrink-0 place-items-center rounded-[7px] bg-[#e8eefc] text-[11.5px] font-semibold tabular-nums text-[#2864eb]">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed text-[#242b38]">{stepText}</span>
                  </div>
                ))}
              </div>

              {/* Soft Borderless Path Bar */}
              <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[#f3f5f9] px-3 py-2">
                <code
                  title={displayExtDir}
                  className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-[#181e29]"
                >
                  {extLoading ? t('captureDialog.extPreparing') : displayExtDir}
                </code>
                <button
                  type="button"
                  disabled={extLoading}
                  onClick={() => void copyText('ext-dir', displayExtDir)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] font-medium transition-colors disabled:opacity-50 ${
                    copiedId === 'ext-dir'
                      ? 'bg-[#eef3ff] text-[#2864eb]'
                      : 'bg-white text-[#3c4556] shadow-2xs hover:text-[#15171d]'
                  }`}
                >
                  <Icon
                    icon={copiedId === 'ext-dir' ? 'heroicons:check' : 'lucide:copy'}
                    className="h-3.5 w-3.5"
                  />
                  <span>
                    {copiedId === 'ext-dir'
                      ? t('captureDialog.copied')
                      : t('captureDialog.copyPath')}
                  </span>
                </button>
              </div>

              {window.antielement?.openBrowserExtensionDir ? (
                <div>
                  <button
                    type="button"
                    disabled={extLoading || extOpening}
                    onClick={() => void handleOpenExtensionDir()}
                    className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium text-[#2b3342] transition-colors hover:bg-[#e9edf4] disabled:opacity-50"
                  >
                    <Icon icon="lucide:folder-open" className="h-3.5 w-3.5 text-[#2864eb]" />
                    <span>
                      {extOpening
                        ? t('captureDialog.extOpening')
                        : t('captureDialog.openFolder')}
                    </span>
                  </button>
                </div>
              ) : null}

              {extError ? (
                <div className="flex items-center justify-between gap-2 rounded-[9px] bg-danger-soft px-3 py-2 text-[12px] text-danger">
                  <span className="min-w-0 flex-1 truncate" title={extError}>
                    {extError}
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadExtensionDir()}
                    className="shrink-0 cursor-pointer font-medium underline"
                  >
                    {t('common.retry')}
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {/* Footer (.vx-foot) */}
          <div className="flex items-center justify-end border-t border-[#eef0f5] pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="h-8.5 cursor-pointer rounded-[9px] bg-[#15171c] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#2c303a]"
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
