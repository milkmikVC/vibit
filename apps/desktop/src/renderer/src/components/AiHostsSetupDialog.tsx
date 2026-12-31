import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  AiHostConnectionState,
  AiHostId,
  AiHostIntegrationStatus,
  AiHostsIntegrationStatus,
  DaemonDiagnostics,
} from '@antielement/shared';
import { useI18n } from '../i18n';
import { isWindowsPlatform } from '../lib/platform';

interface AiHostsSetupDialogProps {
  open: boolean;
  hosts: AiHostsIntegrationStatus | null;
  diagnostics: DaemonDiagnostics | null;
  checking: boolean;
  installingHost: AiHostId | null;
  uninstallingHost: AiHostId | null;
  restartingDaemon: boolean;
  checkError: string | null;
  installNotice: string | null;
  onRecheck: () => Promise<void>;
  onInstallPlugin: (host: AiHostId) => Promise<void>;
  onUninstallPlugin: (host: AiHostId) => Promise<void>;
  onRestartDaemon: () => Promise<void>;
  onClose: () => void;
}

interface QuickPromptRow {
  id: string;
  title: string;
  preview: string;
  prompt: string;
}

function getHostStateVisual(
  status: AiHostIntegrationStatus | null | undefined,
  t: ReturnType<typeof useI18n>['t'],
): { dotClass: string; textClass: string; pillClass: string; label: string } {
  const state: AiHostConnectionState = status?.state ?? 'not-installed';
  if (state === 'connected') {
    return status?.pluginOutdated
      ? {
          dotClass: 'bg-amber-500',
          textClass: 'text-amber-700',
          pillClass: 'bg-amber-500/10 text-amber-700',
          label: t('setup.badgeConnected'),
        }
      : {
          dotClass: 'bg-[#16804d]',
          textClass: 'text-[#16804d]',
          pillClass: 'bg-[#16804d]/10 text-[#16804d]',
          label: t('setup.badgeConnected'),
        };
  }
  if (state === 'configured') {
    return status?.pluginOutdated
      ? {
          dotClass: 'bg-amber-500',
          textClass: 'text-amber-700',
          pillClass: 'bg-amber-500/10 text-amber-700',
          label: t('setup.badgeReady'),
        }
      : {
          dotClass: 'bg-[#16804d]',
          textClass: 'text-[#16804d]',
          pillClass: 'bg-[#16804d]/10 text-[#16804d]',
          label: t('setup.badgeReady'),
        };
  }
  if (state === 'needs-restart') {
    return {
      dotClass: 'bg-amber-500',
      textClass: 'text-amber-700',
      pillClass: 'bg-amber-500/10 text-amber-700',
      label: t('setup.badgeNeedsRestart'),
    };
  }
  if (state === 'disabled') {
    return {
      dotClass: 'bg-amber-500',
      textClass: 'text-amber-700',
      pillClass: 'bg-amber-500/10 text-amber-700',
      label: t('setup.badgeDisabled'),
    };
  }
  return {
    dotClass: 'bg-[#2864eb]',
    textClass: 'text-[#767f90]',
    pillClass: 'bg-[#eef3ff] text-[#2864eb]',
    label: t('setup.badgeNotInstalled'),
  };
}

export const AiHostsSetupDialog: React.FC<AiHostsSetupDialogProps> = ({
  open,
  hosts,
  diagnostics,
  checking,
  installingHost,
  uninstallingHost,
  restartingDaemon,
  checkError,
  installNotice,
  onRecheck,
  onInstallPlugin,
  onUninstallPlugin,
  onRestartDaemon,
  onClose,
}) => {
  const { t } = useI18n();
  const [activeHost, setActiveHost] = useState<AiHostId>('antigravity');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [preparingCodexManual, setPreparingCodexManual] = useState(false);
  const [codexManualError, setCodexManualError] = useState<string | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);

  const agyStatus = hosts?.antigravity ?? null;
  const codexStatus = hosts?.codex ?? null;
  const status = activeHost === 'codex' ? codexStatus : agyStatus;
  const state: AiHostConnectionState = status?.state ?? 'not-installed';

  const isInstallingCurrent = installingHost === activeHost;
  const isUninstallingCurrent = uninstallingHost === activeHost;
  const isBusy =
    checking || installingHost !== null || uninstallingHost !== null || restartingDaemon;

  useEffect(() => {
    if (!open) {
      return;
    }
    setCopiedKey(null);
    setPreparingCodexManual(false);
    setCodexManualError(null);
    setDiagnosticsOpen(
      Boolean(diagnostics?.protocolOutdated || diagnostics?.ownership === 'disconnected'),
    );
    if (
      hosts &&
      !hosts.antigravity.pluginInstalled &&
      (hosts.codex.pluginInstalled || hosts.codex.cliPath)
    ) {
      setActiveHost('codex');
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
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

  const antigravityPrompts = useMemo<QuickPromptRow[]>(
    () => [
      {
        id: 'agy-layout',
        title: t('setup.presetExploreTitle'),
        preview: t('setup.presetExplorePreview'),
        prompt: t('setup.presetExplorePrompt'),
      },
      {
        id: 'agy-design-system',
        title: t('setup.presetDsTitle'),
        preview: t('setup.presetDsPreview'),
        prompt: t('setup.presetDsPrompt'),
      },
      {
        id: 'agy-comments',
        title: t('setup.presetCommentsTitle'),
        preview: t('setup.presetCommentsPreview'),
        prompt: t('setup.presetCommentsPrompt'),
      },
    ],
    [t],
  );

  const codexPrompts = useMemo<QuickPromptRow[]>(
    () => [
      {
        id: 'codex-layout',
        title: t('setup.presetExploreTitle'),
        preview: t('setup.codexPresetExplorePreview'),
        prompt: t('setup.codexPresetExplorePrompt'),
      },
      {
        id: 'codex-design-system',
        title: t('setup.presetDsTitle'),
        preview: t('setup.codexPresetDsPreview'),
        prompt: t('setup.codexPresetDsPrompt'),
      },
      {
        id: 'codex-comments',
        title: t('setup.presetCommentsTitle'),
        preview: t('setup.codexPresetCommentsPreview'),
        prompt: t('setup.codexPresetCommentsPrompt'),
      },
    ],
    [t],
  );

  const quickPrompts = activeHost === 'codex' ? codexPrompts : antigravityPrompts;

  const antigravityManualPrompt = useMemo(() => {
    const isWin = isWindowsPlatform();
    const pluginDir =
      agyStatus?.pluginInstallPath ??
      (isWin
        ? '%USERPROFILE%\\.gemini\\config\\plugins\\antielement-design'
        : '~/.gemini/config/plugins/antielement-design');
    if (agyStatus?.state === 'disabled') {
      return t('setup.disabledPrompt', { pluginDir });
    }
    return isWin
      ? t('setup.installPromptWin', { pluginDir })
      : t('setup.installPrompt', { pluginDir });
  }, [agyStatus?.pluginInstallPath, agyStatus?.state, t]);

  const codexManualCliCommand = useMemo(() => {
    const isWin = isWindowsPlatform();
    const marketplacePath =
      codexStatus?.marketplacePath ??
      (isWin ? '%USERPROFILE%\\.vibit\\codex-marketplace' : '~/.vibit/codex-marketplace');
    const pluginId = codexStatus?.pluginId ?? 'antielement-design@antielement-design';
    return `codex plugin marketplace add "${marketplacePath}" && codex plugin add ${pluginId}`;
  }, [codexStatus?.marketplacePath, codexStatus?.pluginId]);

  if (!open) {
    return null;
  }

  const copyText = async (key: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement('textarea');
        el.value = text;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Clipboard blocked or unavailable.
    }
  };

  const handleCopyCodexManualCli = async () => {
    if (preparingCodexManual) {
      return;
    }
    setCodexManualError(null);
    if (!window.antielement?.prepareCodexMarketplace) {
      await copyText('codex-manual-cli', codexManualCliCommand);
      return;
    }
    setPreparingCodexManual(true);
    try {
      const prepared = await window.antielement.prepareCodexMarketplace();
      if (!prepared?.ok || !prepared.marketplacePath) {
        setCodexManualError(t('setup.codexManualCliError'));
        return;
      }
      const pluginId =
        prepared.pluginId || codexStatus?.pluginId || 'antielement-design@antielement-design';
      const cmd = `codex plugin marketplace add "${prepared.marketplacePath}" && codex plugin add ${pluginId}`;
      await copyText('codex-manual-cli', cmd);
    } catch {
      setCodexManualError(t('setup.codexManualCliError'));
    } finally {
      setPreparingCodexManual(false);
    }
  };

  const activeBadge = getHostStateVisual(status, t);

  const renderQuickPromptsList = (hintText: string) => (
    <div className="space-y-2">
      <p className="text-[12px] text-[#707784]">{hintText}</p>
      <div className="space-y-1.5">
        {quickPrompts.map((item) => {
          const isCopied = copiedKey === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => void copyText(item.id, item.prompt)}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-[11px] bg-[#f5f7fb] px-3.5 py-2.5 text-left transition-colors hover:bg-[#eef3ff]/75"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#15171d]">{item.title}</div>
                <div className="mt-0.5 truncate text-[11.5px] text-[#707784]">{item.preview}</div>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-[7px] px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  isCopied
                    ? 'bg-[#eef3ff] text-[#2864eb]'
                    : 'bg-white text-[#5c6577] shadow-2xs group-hover:text-[#2864eb]'
                }`}
              >
                <Icon
                  icon={isCopied ? 'heroicons:check' : 'heroicons:clipboard-document'}
                  className="h-3 w-3"
                />
                <span>{isCopied ? t('common.copied') : t('common.copy')}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderVersionBanners = () => {
    if (status?.pluginOutdated && status.pluginSourcePath) {
      return (
        <div className="flex items-center justify-between gap-2.5 rounded-[11px] border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-800">
          <span className="truncate">
            {t('setup.outdatedNotice', {
              installed: status.pluginInstalledVersion ?? '',
              bundled: status.pluginBundledVersion ?? '',
            })}
          </span>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onInstallPlugin(activeHost)}
            className="h-7 shrink-0 cursor-pointer rounded-[8px] bg-white px-2.5 text-[11.5px] font-medium text-[#15171d] shadow-2xs hover:bg-[#f3f5f9] disabled:opacity-45"
          >
            {isInstallingCurrent ? t('setup.updating') : t('setup.updateShort')}
          </button>
        </div>
      );
    }
    if (status?.pluginAutoSyncedVersion) {
      return (
        <div className="flex items-center gap-2 rounded-[11px] bg-[#f5f7fb] px-3 py-2 text-[11.5px] text-[#5c6577]">
          <Icon icon="heroicons:information-circle" className="h-4 w-4 shrink-0 text-[#2864eb]" />
          <span>
            {activeHost === 'codex'
              ? t('setup.codexAutoSyncedNotice', { version: status.pluginAutoSyncedVersion })
              : t('setup.autoSyncedNotice', { version: status.pluginAutoSyncedVersion })}
          </span>
        </div>
      );
    }
    return null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ae-hosts-dialog-title"
      onClick={onClose}
      className="ae-fade-in ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/28 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in max-h-[90vh] w-full max-w-[508px] overflow-y-auto rounded-[20px] border border-[#0f172a]/[0.09] bg-white p-[22px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.20),0_3px_10px_rgba(15,23,42,0.06)]"
      >
        {/* Header (.dialoghead) */}
        <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <div className="flex items-center gap-2.5">
            <h2
              id="ae-hosts-dialog-title"
              className="text-[16.5px] font-semibold tracking-[-0.015em] text-[#15171d]"
            >
              {t('setup.dialogTitle')}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${activeBadge.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${activeBadge.dotClass}`} />
              <span>{activeBadge.label}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('setup.closeAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d]"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>

        {/* Frame 11 · AI 宿主 Host Rows Switcher (.vx-hostlist) */}
        <div
          role="tablist"
          aria-label={t('setup.dialogTitle')}
          className="mb-4 grid grid-cols-2 gap-2"
        >
          {(
            [
              {
                id: 'antigravity' as const,
                label: t('setup.tabAntigravity'),
                hostStatus: agyStatus,
                icon: 'lucide:sparkles',
                tileClass: 'bg-[#1d222d] text-white',
              },
              {
                id: 'codex' as const,
                label: t('setup.tabCodex'),
                hostStatus: codexStatus,
                icon: 'lucide:code-2',
                tileClass: 'bg-[#ebf1ff] text-[#2864eb]',
              },
            ] as const
          ).map((item) => {
            const selected = activeHost === item.id;
            const hostVis = getHostStateVisual(item.hostStatus, t);
            const ver = item.hostStatus?.pluginInstalledVersion;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveHost(item.id);
                  setCopiedKey(null);
                }}
                className={`flex cursor-pointer items-center gap-3 rounded-[13px] p-2.5 text-left transition-all ${
                  selected
                    ? 'bg-[#eef3ff]/75 shadow-[inset_0_0_0_1.5px_#2864eb]'
                    : 'bg-[#f5f7fb] hover:bg-[#eceff6]'
                }`}
              >
                <span
                  className={`inline-grid h-10 w-10 shrink-0 place-items-center rounded-[11px] ${item.tileClass}`}
                >
                  <Icon icon={item.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[13.5px] font-semibold text-[#15171d]">
                    {item.label}
                  </b>
                  <span
                    className={`mt-0.5 inline-flex items-center gap-1.5 text-[11.5px] ${hostVis.textClass}`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${hostVis.dotClass}`} />
                    <span className="truncate">
                      {hostVis.label}
                      {ver ? ` · v${ver}` : ''}
                    </span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Host Body */}
        <div>
          {activeHost === 'antigravity' ? (
            <>
              {state === 'not-installed' ? (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] leading-relaxed text-[#707784]">
                    {t('setup.notInstalledSubtitle')}
                  </p>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f5f7fb] px-3.5 py-3">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#15171d]">
                          {t('setup.installStep1Title')}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#707784]">
                          {t('setup.installStep1Desc')}
                        </div>
                      </div>
                      {status?.pluginSourcePath ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void onInstallPlugin('antigravity')}
                          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#15171c] px-3 text-[12px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
                        >
                          <Icon
                            icon={
                              isInstallingCurrent
                                ? 'heroicons:arrow-path'
                                : 'heroicons:arrow-down-tray'
                            }
                            className={`h-3.5 w-3.5 ${isInstallingCurrent ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {isInstallingCurrent ? t('setup.installing') : t('setup.installPlugin')}
                          </span>
                        </button>
                      ) : null}
                    </div>

                    <div className="rounded-[12px] bg-[#f5f7fb] px-3.5 py-2.5">
                      <div className="text-[12.5px] font-medium text-[#15171d]">
                        {t('setup.installStep2Title')}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#707784]">
                        {t('setup.installStep2Desc')}
                      </div>
                    </div>
                  </div>

                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={() => void copyText('manual-setup', antigravityManualPrompt)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium text-[#6a717e] transition-colors hover:text-[#2864eb]"
                    >
                      <Icon
                        icon={
                          copiedKey === 'manual-setup'
                            ? 'heroicons:check'
                            : 'heroicons:clipboard-document'
                        }
                        className={`h-3.5 w-3.5 ${copiedKey === 'manual-setup' ? 'text-[#2864eb]' : ''}`}
                      />
                      <span>
                        {copiedKey === 'manual-setup'
                          ? t('setup.manualSetupCopied')
                          : t('setup.manualSetupLink')}
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}

              {state === 'disabled' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f5f7fb] px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#15171d]">
                        {t('setup.disabledStep1Title')}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#707784]">
                        {t('setup.disabledStep1Desc')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText('disabled-help', antigravityManualPrompt)}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] bg-white px-3 text-[12px] font-medium text-[#2b3342] shadow-2xs hover:bg-[#eef3ff]"
                    >
                      <Icon
                        icon={
                          copiedKey === 'disabled-help'
                            ? 'heroicons:check'
                            : 'heroicons:clipboard-document'
                        }
                        className={`h-3.5 w-3.5 ${copiedKey === 'disabled-help' ? 'text-[#2864eb]' : ''}`}
                      />
                      <span>
                        {copiedKey === 'disabled-help'
                          ? t('common.copied')
                          : t('setup.copyHelpPrompt')}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f5f7fb] px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#15171d]">
                        {t('setup.disabledStep2Title')}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#707784]">
                        {t('setup.disabledStep2Desc')}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onRecheck()}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#15171c] px-3 text-[12px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
                    >
                      <Icon
                        icon="heroicons:arrow-path"
                        className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`}
                      />
                      <span>{checking ? t('setup.checking') : t('setup.recheck')}</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {state === 'needs-restart' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5 rounded-[11px] bg-[#f5f7fb] px-3.5 py-2.5 text-[12.5px] text-[#5c6577]">
                    <Icon icon="heroicons:check-circle" className="h-4 w-4 shrink-0 text-[#16804d]" />
                    <span>
                      {t('setup.pluginInstalledLabel')}
                      {status?.pluginInstalledVersion ? ` (v${status.pluginInstalledVersion})` : ''}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f5f7fb] px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#15171d]">
                        {t('setup.restartStep2Title')}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#707784]">
                        {t('setup.restartStep2Desc')}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onRecheck()}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#15171c] px-3 text-[12px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
                    >
                      <Icon
                        icon="heroicons:arrow-path"
                        className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`}
                      />
                      <span>{checking ? t('setup.checking') : t('setup.recheck')}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void copyText('test-prompt', antigravityPrompts[0]!.prompt)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-[11px] bg-[#f5f7fb] px-3.5 py-2.5 text-left transition-colors hover:bg-[#eef3ff]/75"
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-[#15171d]">
                        {t('setup.sendTestPrompt')}
                      </div>
                      <div className="mt-0.5 truncate text-[11.5px] text-[#707784]">
                        {antigravityPrompts[0]!.preview}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-[7px] px-2 py-0.5 text-[11px] font-medium ${
                        copiedKey === 'test-prompt'
                          ? 'bg-[#eef3ff] text-[#2864eb]'
                          : 'bg-white text-[#5c6577] shadow-2xs'
                      }`}
                    >
                      <Icon
                        icon={
                          copiedKey === 'test-prompt'
                            ? 'heroicons:check'
                            : 'heroicons:clipboard-document'
                        }
                        className="h-3 w-3"
                      />
                      <span>
                        {copiedKey === 'test-prompt' ? t('common.copied') : t('common.copy')}
                      </span>
                    </span>
                  </button>
                </div>
              ) : null}

              {state === 'connected' ? (
                <div className="space-y-3">
                  {renderVersionBanners()}
                  {renderQuickPromptsList(t('setup.quickPromptsHint'))}
                </div>
              ) : null}
            </>
          ) : (
            /* ChatGPT (Codex) Tab */
            <>
              {state === 'not-installed' ? (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] leading-relaxed text-[#707784]">
                    {t('setup.codexNotInstalledSubtitle')}
                  </p>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f5f7fb] px-3.5 py-3">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#15171d]">
                          {t('setup.codexInstallStep1Title')}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#707784]">
                          {t('setup.codexInstallStep1Desc')}
                        </div>
                      </div>
                      {status?.pluginSourcePath ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void onInstallPlugin('codex')}
                          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#15171c] px-3 text-[12px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
                        >
                          <Icon
                            icon={
                              isInstallingCurrent
                                ? 'heroicons:arrow-path'
                                : 'heroicons:arrow-down-tray'
                            }
                            className={`h-3.5 w-3.5 ${isInstallingCurrent ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {isInstallingCurrent ? t('setup.installing') : t('setup.installPlugin')}
                          </span>
                        </button>
                      ) : null}
                    </div>

                    <div className="rounded-[12px] bg-[#f5f7fb] px-3.5 py-2.5">
                      <div className="text-[12.5px] font-medium text-[#15171d]">
                        {t('setup.codexInstallStep2Title')}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#707784]">
                        {t('setup.codexInstallStep2Desc')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-0.5 text-[11.5px] text-[#707784]">
                    <Icon
                      icon={
                        codexStatus?.cliPath
                          ? 'heroicons:check-circle'
                          : 'heroicons:information-circle'
                      }
                      className={`h-3.5 w-3.5 shrink-0 ${
                        codexStatus?.cliPath ? 'text-[#16804d]' : 'text-amber-600'
                      }`}
                    />
                    <span>
                      {codexStatus?.cliPath
                        ? t('setup.codexCliDetected')
                        : t('setup.codexCliMissingHint')}
                    </span>
                  </div>

                  <div className="space-y-1 pt-0.5">
                    <button
                      type="button"
                      disabled={preparingCodexManual}
                      onClick={() => void handleCopyCodexManualCli()}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium text-[#6a717e] transition-colors hover:text-[#2864eb] disabled:opacity-60"
                    >
                      <Icon
                        icon={
                          preparingCodexManual
                            ? 'heroicons:arrow-path'
                            : copiedKey === 'codex-manual-cli'
                              ? 'heroicons:check'
                              : 'heroicons:clipboard-document'
                        }
                        className={`h-3.5 w-3.5 ${
                          preparingCodexManual
                            ? 'animate-spin'
                            : copiedKey === 'codex-manual-cli'
                              ? 'text-[#2864eb]'
                              : ''
                        }`}
                      />
                      <span>
                        {preparingCodexManual
                          ? t('setup.codexManualCliPreparing')
                          : copiedKey === 'codex-manual-cli'
                            ? t('setup.codexManualCliCopied')
                            : t('setup.codexManualCliLink')}
                      </span>
                    </button>
                    {codexManualError ? (
                      <div className="text-[11px] text-danger">{codexManualError}</div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {state === 'disabled' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f5f7fb] px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#15171d]">
                        {t('setup.codexDisabledStep1Title')}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#707784]">
                        {t('setup.codexDisabledStep1Desc')}
                      </div>
                    </div>
                    {status?.pluginSourcePath ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onInstallPlugin('codex')}
                        className="h-8 shrink-0 cursor-pointer rounded-[9px] bg-white px-3 text-[12px] font-medium text-[#2b3342] shadow-2xs hover:bg-[#eef3ff] disabled:opacity-45"
                      >
                        {isInstallingCurrent ? t('setup.updating') : t('setup.reinstallPlugin')}
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[#f5f7fb] px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#15171d]">
                        {t('setup.codexDisabledStep2Title')}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#707784]">
                        {t('setup.codexDisabledStep2Desc')}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onRecheck()}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#15171c] px-3 text-[12px] font-medium text-white hover:bg-[#2c303a] disabled:opacity-45"
                    >
                      <Icon
                        icon="heroicons:arrow-path"
                        className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`}
                      />
                      <span>{checking ? t('setup.checking') : t('setup.recheck')}</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {state === 'configured' || state === 'connected' ? (
                <div className="space-y-2.5">
                  {renderVersionBanners()}

                  <div className="flex items-start gap-2.5 rounded-[11px] bg-[#f5f7fb] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#5c6577]">
                    <Icon
                      icon="heroicons:check-circle"
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#16804d]"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-[#15171d]">
                        {t('setup.pluginInstalledLabel')}
                        {status?.pluginInstalledVersion ? ` (v${status.pluginInstalledVersion})` : ''}
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-[#707784]">
                        {state === 'connected'
                          ? t('setup.codexConnectedBanner')
                          : t('setup.codexReadyBanner')}
                      </p>
                    </div>
                  </div>

                  {renderQuickPromptsList(t('setup.codexQuickPromptsHint'))}
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Local Daemon Summary & Diagnostics (.vx-activity) */}
        {diagnostics ? (
          <div className="mt-4 rounded-[12px] bg-[#f5f7fb] px-3.5 py-2.5">
            {diagnostics.protocolOutdated ? (
              <div className="mb-2.5 flex items-start justify-between gap-2.5 rounded-[10px] border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-800">
                <div className="flex items-start gap-2">
                  <Icon
                    icon="heroicons:exclamation-triangle"
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  />
                  <span>
                    {t('setup.diagnosticsLegacyBanner', {
                      version: diagnostics.version ?? '?',
                      protocol: diagnostics.protocolVersion ?? 1,
                      expected: diagnostics.expectedProtocolVersion,
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onRestartDaemon()}
                  className="h-7 shrink-0 cursor-pointer rounded-[8px] bg-white px-2.5 text-[11px] font-medium text-[#15171d] shadow-2xs disabled:opacity-45"
                >
                  {restartingDaemon ? t('setup.restartingDaemon') : t('setup.restartDaemon')}
                </button>
              </div>
            ) : null}

            <button
              type="button"
              aria-expanded={diagnosticsOpen}
              onClick={() => setDiagnosticsOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 py-0.5 text-[12px] font-medium text-[#3c4556] transition-colors hover:text-[#2864eb]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon
                  icon={diagnosticsOpen ? 'heroicons:chevron-down' : 'heroicons:chevron-right'}
                  className="h-3.5 w-3.5 shrink-0 text-[#707784]"
                />
                <span>{t('setup.diagnosticsToggle')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#707784]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    diagnostics.port ? 'bg-[#16804d]' : 'bg-amber-500'
                  }`}
                />
                <span>
                  {diagnostics.port
                    ? `:${diagnostics.port}`
                    : t('setup.diagnosticsOwnershipOffline')}
                  {diagnostics.activeMcpClients.length > 0
                    ? ` · ${diagnostics.activeMcpClients.length} MCP`
                    : ''}
                </span>
              </span>
            </button>

            {diagnosticsOpen ? (
              <div className="mt-2.5 space-y-2 border-t border-[#e8ecf4] pt-2.5 text-[11.5px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-[#15171d]">
                      <span>{t('setup.diagnosticsDaemonLabel')}</span>
                      <span className="rounded-[6px] bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-[#5c6577] shadow-2xs">
                        {diagnostics.ownership === 'owned'
                          ? t('setup.diagnosticsOwnershipOwned')
                          : diagnostics.ownership === 'shared'
                            ? t('setup.diagnosticsOwnershipShared')
                            : diagnostics.ownership === 'legacy'
                              ? t('setup.diagnosticsOwnershipLegacy')
                              : t('setup.diagnosticsOwnershipOffline')}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#707784]">
                      {diagnostics.pid ? `PID ${diagnostics.pid}` : '—'}
                      {diagnostics.port ? ` · :${diagnostics.port}` : ''}
                      {diagnostics.version ? ` · v${diagnostics.version}` : ''}
                      {diagnostics.protocolVersion !== null
                        ? ` · ${t('setup.diagnosticsProtocolLabel', {
                            protocol: diagnostics.protocolVersion,
                          })}`
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onRestartDaemon()}
                    className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] bg-white px-2.5 text-[11px] font-medium text-[#2b3342] shadow-2xs hover:bg-[#eef3ff] disabled:opacity-45"
                  >
                    <Icon
                      icon="heroicons:arrow-path"
                      className={`h-3 w-3 ${restartingDaemon ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {restartingDaemon ? t('setup.restartingDaemon') : t('setup.restartDaemon')}
                    </span>
                  </button>
                </div>

                <div className="border-t border-[#e8ecf4] pt-2">
                  <div className="text-[11px] font-medium text-[#707784]">
                    {t('setup.diagnosticsActiveClients', {
                      count: diagnostics.activeMcpClients.length,
                    })}
                  </div>
                  {diagnostics.activeMcpClients.length === 0 ? (
                    <div className="mt-1 text-[11px] text-[#8a909b]">
                      {t('setup.diagnosticsNoClients')}
                    </div>
                  ) : (
                    <div className="mt-1.5 space-y-1">
                      {diagnostics.activeMcpClients.map((entry) => (
                        <div
                          key={`${entry.host}:${entry.instanceId}`}
                          className="flex items-center justify-between gap-2 rounded-[8px] bg-white px-2.5 py-1.5 font-mono text-[11px] shadow-2xs"
                        >
                          <span className="inline-flex items-center gap-1.5 font-sans font-medium text-[#15171d]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#16804d]" />
                            {entry.host === 'codex'
                              ? t('agent.hostCodex')
                              : t('agent.hostAntigravity')}
                          </span>
                          <span className="truncate text-[#707784]">
                            {entry.pid ? `PID ${entry.pid}` : entry.instanceId.slice(0, 8)}
                            {entry.version ? ` · v${entry.version}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {installNotice ? (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-success/30 bg-success-soft px-3 py-2 text-[12px] text-success">
            <Icon icon="heroicons:check-circle" className="h-4 w-4 shrink-0" />
            <span>{installNotice}</span>
          </div>
        ) : null}

        {checkError ? (
          <div className="mt-3 rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
            {checkError}
          </div>
        ) : null}

        {/* Footer (.vx-foot) */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#eef0f5] pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {state !== 'not-installed' && status?.pluginSourcePath ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onInstallPlugin(activeHost)}
                className="h-8 cursor-pointer rounded-[8.5px] px-2.5 text-[12px] font-medium text-[#5c6577] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
              >
                {isInstallingCurrent
                  ? t('setup.updating')
                  : status.pluginOutdated
                    ? t('setup.updatePlugin')
                    : t('setup.reinstallPlugin')}
              </button>
            ) : null}

            {activeHost === 'codex' && state !== 'not-installed' && codexStatus?.cliPath ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onUninstallPlugin('codex')}
                className="h-8 cursor-pointer rounded-[8.5px] px-2.5 text-[12px] font-medium text-[#5c6577] transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-45"
              >
                {isUninstallingCurrent ? t('setup.uninstalling') : t('setup.uninstallPlugin')}
              </button>
            ) : null}

            {state === 'connected' || state === 'configured' || state === 'not-installed' ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onRecheck()}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8.5px] bg-[#f3f5f9] px-3 text-[12px] font-medium text-[#2b3342] transition-colors hover:bg-[#e9edf4] disabled:opacity-45"
              >
                <Icon
                  icon="heroicons:arrow-path"
                  className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`}
                />
                <span>{checking ? t('setup.checking') : t('setup.recheck')}</span>
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8.5 cursor-pointer rounded-[9px] bg-[#15171c] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#2c303a]"
          >
            {state === 'connected' || state === 'configured' ? t('setup.done') : t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
