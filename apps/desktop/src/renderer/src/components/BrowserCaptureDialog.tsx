import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { DEFAULT_DAEMON_PORT, type ImportArtifactInput } from '@antielement/shared';
import { useI18n } from '../i18n';

export type CaptureDeviceChoice = 'desktop' | 'mobile';

interface BrowserCaptureDialogProps {
  open: boolean;
  daemonPort?: number;
  onAddCapture?: (input: ImportArtifactInput) => Promise<void>;
  onClose: () => void;
}

type CaptureGuideTab = 'extension' | 'bookmarklet';

export const BrowserCaptureDialog: React.FC<BrowserCaptureDialogProps> = ({
  open,
  daemonPort,
  onAddCapture,
  onClose,
}) => {
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const [urlInput, setUrlInput] = useState('https://vibit.design/');
  const [device, setDevice] = useState<CaptureDeviceChoice>('desktop');
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<CaptureGuideTab>('extension');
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

  const parsedHost = useMemo(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) return '';
    try {
      const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      return new URL(normalized).hostname;
    } catch {
      return '';
    }
  }, [urlInput]);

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
      setGuideOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  useEffect(() => {
    if (open && guideOpen && guideTab === 'extension' && !extDir && !extLoading) {
      void loadExtensionDir();
    }
  }, [open, guideOpen, guideTab]);

  useEffect(() => {
    if (open && guideOpen && guideTab === 'bookmarklet' && dragLinkRef.current) {
      dragLinkRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [open, guideOpen, guideTab, bookmarkletCode]);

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

  const handleRefreshPreview = () => {
    if (!urlInput.trim()) {
      setUrlInput('https://vibit.design/');
    }
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 320);
  };

  const handleAddToCanvas = async () => {
    if (!parsedHost || submitting) return;
    const cleanUrl = /^https?:\/\//i.test(urlInput.trim())
      ? urlInput.trim()
      : `https://${urlInput.trim()}`;
    if (!onAddCapture) {
      setGuideOpen(true);
      return;
    }
    const esc = (s: string) =>
      s.replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
      );
    const safeHost = esc(parsedHost);
    const safeUrl = esc(cleanUrl);
    const w = device === 'mobile' ? 390 : 1440;
    const h = device === 'mobile' ? 844 : 900;
    const content = `<!doctype html><html><head><meta charset="utf-8"><title>${safeHost}</title></head><body style="margin:0;background:#f8fafc;font-family:system-ui,sans-serif"><section data-ae-frame="${device}" data-ae-title="${safeHost}" style="width:${w}px;min-height:${h}px;display:grid;place-items:center;background:#fff;padding:48px;text-align:center"><div><h1 style="font-size:32px;margin:0 0 10px;color:#15171d">${safeHost}</h1><p style="margin:0;color:#6c7585;font-size:14px">${safeUrl}</p></div></section></body></html>`;
    setSubmitting(true);
    try {
      await onAddCapture({
        format: 'html',
        content,
        filename: `${parsedHost}.html`,
        title: parsedHost,
        kind: 'design',
        syncDesignSystem: false,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenExtensionDir = async () => {
    const openDir = window.antielement?.openBrowserExtensionDir;
    if (!openDir || extOpening) return;
    setExtOpening(true);
    setExtError(null);
    try {
      const res = await openDir();
      if (res.dir) setExtDir(res.dir);
      if (!res.ok) setExtError(res.error || t('captureDialog.extLoadError'));
    } catch (err) {
      setExtError(err instanceof Error ? err.message : t('captureDialog.extLoadError'));
    } finally {
      setExtOpening(false);
    }
  };

  const displayExtDir = extDir ?? 'packages/browser-extension';
  const isVibitDemo = !parsedHost || /vibit\.design$/i.test(parsedHost);

  return (
    <div
      className="ae-no-drag ae-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/24 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? '捕获页面' : 'Capture Page'}
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="ae-dialog-in max-h-[90vh] w-[min(92vw,540px)] overflow-y-auto rounded-[22px] bg-white p-6 text-[#15171d] shadow-[0_24px_64px_-16px_rgba(15,26,48,0.22),0_2px_8px_rgba(15,23,42,0.06)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: 捕获页面 + × */}
        <div className="flex items-center justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#15171d]">
            {isZh ? '捕获页面' : 'Capture Page'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            aria-label={t('common.close')}
            onClick={onClose}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
          >
            <Icon icon="vibit-solid:close" className="h-4 w-4" />
          </button>
        </div>

        {/* URL Input Bar (#f3f5f9) */}
        <label className="mt-4 flex h-10 items-center gap-2.5 rounded-[12px] bg-[#f3f5f9] px-3.5 transition-all focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]">
          <Icon icon="vibit-solid:link" className="h-4 w-4 shrink-0 text-[#6c7585]" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://vibit.design/"
            aria-label={isZh ? '页面网址' : 'Page URL'}
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[#15171d] outline-none placeholder:text-[#8e96a6]"
          />
          <button
            type="button"
            onClick={handleRefreshPreview}
            aria-label={isZh ? '刷新预览' : 'Refresh preview'}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#5c6577] transition-colors hover:bg-black/[0.06] hover:text-[#15171d]"
          >
            <Icon
              icon="vibit-solid:refresh"
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            />
          </button>
        </label>

        {/* Device Row: 设备  [🖥 桌面端 | 📱 移动端] */}
        <div className="mt-3.5 flex items-center justify-between gap-3">
          <span className="text-[13.5px] font-semibold text-[#15171d]">
            {isZh ? '设备' : 'Device'}
          </span>
          <div className="inline-flex h-[32px] items-center rounded-[9px] bg-[#eff1f6] p-[3px]">
            {(
              [
                {
                  id: 'desktop' as const,
                  icon: 'vibit-solid:desktop',
                  label: isZh ? '桌面端' : 'Desktop',
                },
                {
                  id: 'mobile' as const,
                  icon: 'vibit-solid:phone',
                  label: isZh ? '移动端' : 'Mobile',
                },
              ] as const
            ).map((opt) => {
              const active = device === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDevice(opt.id)}
                  className={`inline-flex h-[26px] cursor-pointer items-center gap-1.5 rounded-[7px] px-3 text-[12px] transition-all duration-140 ${
                    active
                      ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                      : 'font-medium text-[#6c7586] hover:text-[#151923]'
                  }`}
                >
                  <Icon icon={opt.icon} className="h-3.5 w-3.5 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dot-Grid Page Preview Stage */}
        <div
          className="mt-3 flex h-[232px] items-center justify-center overflow-hidden rounded-[14px] border border-[#e6eaf2] bg-[#f6f8fb] p-4 select-none"
          style={{
            background:
              'radial-gradient(#cfd5e2 0.85px, transparent 1px) center / 14px 14px, #f6f8fb',
          }}
        >
          {parsedHost ? (
            <div
              className={`relative flex flex-col justify-between overflow-hidden rounded-[10px] bg-white p-4 shadow-[0_12px_32px_-10px_rgba(15,26,48,0.14),0_0_0_1px_rgba(15,26,48,0.06)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                device === 'desktop' ? 'h-[196px] w-[348px]' : 'h-[198px] w-[108px] p-3'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#2864eb]" />
                  <span className="truncate text-[9.5px] font-bold tracking-tight text-[#15171d]">
                    {isVibitDemo ? 'vibit' : parsedHost}
                  </span>
                </div>
                {device === 'desktop' ? (
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-8 rounded-full bg-[#eef1f6]" />
                    <span className="h-1.5 w-8 rounded-full bg-[#eef1f6]" />
                    <span className="rounded-full bg-[#2864eb] px-2 py-0.5 text-[7px] font-semibold text-white">
                      {isZh ? '免费下载' : 'Download'}
                    </span>
                  </div>
                ) : (
                  <span className="h-2 w-3 rounded-[2px] bg-[#dfe4ee]" />
                )}
              </div>

              <div className="relative z-10 my-auto flex flex-col items-center text-center">
                {isVibitDemo ? (
                  <>
                    <div
                      className={`leading-tight font-bold tracking-[-0.03em] text-[#15171d] ${
                        device === 'desktop' ? 'text-[22px]' : 'text-[13px]'
                      }`}
                    >
                      Design,
                    </div>
                    <div
                      className={`font-serif leading-tight italic text-[#15171d] ${
                        device === 'desktop' ? 'text-[20px]' : 'text-[12px]'
                      }`}
                    >
                      just vibe it.
                    </div>
                    <div className="mt-1.5 text-[8px] text-[#6c7585]">
                      {isZh ? '属于自己的风格，一触即达。' : 'Your own craft, one vibe away.'}
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      className={`max-w-full truncate font-bold tracking-[-0.02em] text-[#15171d] ${
                        device === 'desktop' ? 'text-[16px]' : 'text-[11px]'
                      }`}
                    >
                      {parsedHost}
                    </div>
                    <div className="mt-1 max-w-full truncate font-mono text-[8.5px] text-[#7a8292]">
                      {urlInput.trim()}
                    </div>
                  </>
                )}
                <span className="mt-2.5 inline-flex h-4 items-center rounded-full bg-[#eef3ff] px-2.5 text-[7.5px] font-semibold text-[#2864eb]">
                  {isVibitDemo ? (isZh ? '下载 vibit' : 'Get vibit') : 'DOM Snapshot'}
                </span>
              </div>

              {device === 'desktop' ? (
                <>
                  <div className="pointer-events-none absolute top-9 left-3 h-24 w-20 rounded-full bg-gradient-to-br from-[#2864eb]/22 via-[#60a5fa]/15 to-transparent blur-[8px]" />
                  <div className="pointer-events-none absolute right-3 bottom-6 h-24 w-22 rounded-full bg-gradient-to-tl from-[#2864eb]/24 via-[#38bdf8]/16 to-transparent blur-[8px]" />
                </>
              ) : null}

              <div className="flex items-center justify-center gap-1.5 pt-1">
                <span className="h-1 w-8 rounded-full bg-[#eef1f6]" />
                <span className="h-1 w-5 rounded-full bg-[#eef1f6]" />
              </div>
            </div>
          ) : (
            <div className="text-[12.5px] text-[#7a8292]">
              {isZh ? '输入有效网址以预览捕获画板' : 'Enter a valid URL to preview artboard'}
            </div>
          )}
        </div>

        {/* Preview Caption Row: 页面预览   1440 × 900 */}
        <div className="mt-2 flex items-center justify-between text-[12px] text-[#7a8292]">
          <span>{isZh ? '页面预览' : 'Page Preview'}</span>
          <span className="font-mono tabular-nums">
            {device === 'desktop' ? '1440 × 900' : '390 × 844'}
          </span>
        </div>

        {/* Expandable Instructions Panel (`如何捕获页面?`) */}
        {guideOpen ? (
          <div className="ae-pane-in mt-3.5 space-y-3 rounded-[14px] border border-[#e6eaf2] bg-[#f8f9fc] p-3.5 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex h-[28px] items-center rounded-[8px] bg-[#eceff5] p-[2px]">
                <button
                  type="button"
                  aria-pressed={guideTab === 'extension'}
                  onClick={() => setGuideTab('extension')}
                  className={`h-[24px] cursor-pointer rounded-[6px] px-2.5 text-[11.5px] transition-all ${
                    guideTab === 'extension'
                      ? 'bg-white font-semibold text-[#151923] shadow-2xs'
                      : 'font-medium text-[#6c7586] hover:text-[#151923]'
                  }`}
                >
                  {t('captureDialog.tabExtension')}
                </button>
                <button
                  type="button"
                  aria-pressed={guideTab === 'bookmarklet'}
                  onClick={() => setGuideTab('bookmarklet')}
                  className={`h-[24px] cursor-pointer rounded-[6px] px-2.5 text-[11.5px] transition-all ${
                    guideTab === 'bookmarklet'
                      ? 'bg-white font-semibold text-[#151923] shadow-2xs'
                      : 'font-medium text-[#6c7586] hover:text-[#151923]'
                  }`}
                >
                  {t('captureDialog.tabBookmarklet')}
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 font-mono text-[10.5px] tabular-nums text-[#5c6577] shadow-2xs">
                <span className="h-1.5 w-1.5 rounded-full bg-[#158755]" />
                <span>{t('captureDialog.daemonEndpoint', { port: String(port) })}</span>
              </span>
            </div>

            {guideTab === 'extension' ? (
              <div className="space-y-2.5">
                <div className="divide-y divide-[#eaedf4] rounded-[11px] bg-white px-3 py-0.5 shadow-2xs">
                  {[
                    t('captureDialog.extStep1'),
                    t('captureDialog.extStep2'),
                    t('captureDialog.extStep3'),
                  ].map((stepText, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 py-2 text-[12px]">
                      <span className="mt-0.5 inline-grid h-5 w-5 shrink-0 place-items-center rounded-[6px] bg-[#eef3ff] text-[11px] font-semibold tabular-nums text-[#2864eb]">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed text-[#242b38]">{stepText}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 rounded-[9px] bg-white px-3 py-1.5 shadow-2xs">
                  <code
                    title={displayExtDir}
                    className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#181e29]"
                  >
                    {extLoading ? t('captureDialog.extPreparing') : displayExtDir}
                  </code>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={extLoading}
                      onClick={() => void copyText('ext-dir', displayExtDir)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] bg-[#f3f5f9] px-2 py-1 text-[11px] font-medium text-[#3c4556] hover:text-[#15171d] disabled:opacity-50"
                    >
                      <Icon
                        icon={copiedId === 'ext-dir' ? 'vibit-solid:check' : 'vibit-solid:copy'}
                        className="h-3 w-3"
                      />
                      <span>
                        {copiedId === 'ext-dir'
                          ? t('captureDialog.copied')
                          : t('captureDialog.copyPath')}
                      </span>
                    </button>
                    {window.antielement?.openBrowserExtensionDir ? (
                      <button
                        type="button"
                        disabled={extLoading || extOpening}
                        onClick={() => void handleOpenExtensionDir()}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] bg-[#eef3ff] px-2 py-1 text-[11px] font-medium text-[#2864eb] hover:opacity-85 disabled:opacity-50"
                      >
                        <Icon icon="vibit-solid:folder-open" className="h-3 w-3" />
                        <span>
                          {extOpening
                            ? t('captureDialog.extOpening')
                            : t('captureDialog.openFolder')}
                        </span>
                      </button>
                    ) : null}
                  </div>
                </div>

                {extError ? (
                  <div className="rounded-[8px] bg-danger-soft px-3 py-1.5 text-[11.5px] text-danger">
                    {extError}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="rounded-[11px] bg-white p-3 shadow-2xs">
                  <div className="text-[12px] text-[#5c6577]">{t('captureDialog.dragHint')}</div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <a
                      ref={dragLinkRef}
                      draggable
                      onClick={(e) => e.preventDefault()}
                      className="inline-flex h-8 cursor-grab items-center gap-1.5 rounded-full bg-[#2864eb] px-3.5 text-[12px] font-medium text-white shadow-xs active:cursor-grabbing"
                    >
                      <Icon icon="vibit-solid:fit" className="h-3.5 w-3.5" />
                      <span>{t('captureDialog.bookmarkLabel')}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void copyText('bookmarklet', bookmarkletCode)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#f3f5f9] px-2.5 text-[11.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4]"
                    >
                      <Icon
                        icon={copiedId === 'bookmarklet' ? 'vibit-solid:check' : 'vibit-solid:copy'}
                        className="h-3 w-3"
                      />
                      <span>
                        {copiedId === 'bookmarklet'
                          ? t('captureDialog.copied')
                          : t('captureDialog.copyBookmarklet')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText('console', consoleSnippet)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#f3f5f9] px-2.5 text-[11.5px] font-medium text-[#2b3342] hover:bg-[#e9edf4]"
                    >
                      <Icon
                        icon={copiedId === 'console' ? 'vibit-solid:check' : 'vibit-solid:copy'}
                        className="h-3 w-3"
                      />
                      <span>
                        {copiedId === 'console'
                          ? t('captureDialog.copied')
                          : t('captureDialog.consoleLabel')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* Footer: 如何捕获页面? on left + [取消] + [添加到画布] on right */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#eef0f5] pt-4">
          <button
            type="button"
            aria-expanded={guideOpen}
            onClick={() => setGuideOpen((prev) => !prev)}
            className="cursor-pointer text-[13px] font-medium text-[#2864eb] transition-opacity hover:opacity-80"
          >
            {isZh ? '如何捕获页面?' : 'How to capture?'}
          </button>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-9 cursor-pointer rounded-[10px] bg-[#f3f5f9] px-4 text-[13px] font-medium text-[#2b3342] transition-all duration-140 hover:bg-[#e9edf4] active:scale-[0.98] disabled:opacity-45"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={!parsedHost || submitting}
              onClick={() => void handleAddToCanvas()}
              className="h-9 cursor-pointer rounded-[10px] bg-[#15171c] px-4 text-[13px] font-medium text-white transition-all duration-140 hover:bg-[#2a2e38] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-38"
            >
              {isZh ? '添加到画布' : 'Add to Canvas'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
