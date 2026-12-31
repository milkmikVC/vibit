import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  AiHostConnectionState,
  AiHostId,
  AiHostIntegrationStatus,
  AiHostsIntegrationStatus,
  DaemonDiagnostics,
} from '@antielement/shared';
import { APP_VERSION } from '@antielement/shared/version';
import { useI18n } from '../i18n';
import { isWindowsPlatform } from '../lib/platform';

interface AiHostsSetupDialogProps {
  open: boolean;
  hosts: AiHostsIntegrationStatus | null;
  diagnostics: DaemonDiagnostics | null;
  currentProjectName?: string | null;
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
): { dotClass: string; textClass: string; label: string; isOnline: boolean } {
  const state: AiHostConnectionState = status?.state ?? 'not-installed';
  if (state === 'connected') {
    return status?.pluginOutdated
      ? {
          dotClass: 'bg-amber-500',
          textClass: 'text-amber-700',
          label: t('setup.badgeConnected'),
          isOnline: true,
        }
      : {
          dotClass: 'bg-[#158755]',
          textClass: 'text-[#158755]',
          label: t('setup.badgeConnected'),
          isOnline: true,
        };
  }
  if (state === 'configured') {
    return status?.pluginOutdated
      ? {
          dotClass: 'bg-amber-500',
          textClass: 'text-amber-700',
          label: t('setup.badgeConnected'),
          isOnline: true,
        }
      : {
          dotClass: 'bg-[#158755]',
          textClass: 'text-[#158755]',
          label: t('setup.badgeConnected'),
          isOnline: true,
        };
  }
  if (state === 'needs-restart') {
    return {
      dotClass: 'bg-amber-500',
      textClass: 'text-amber-700',
      label: t('setup.badgeNeedsRestart'),
      isOnline: false,
    };
  }
  if (state === 'disabled') {
    return {
      dotClass: 'bg-amber-500',
      textClass: 'text-amber-700',
      label: t('setup.badgeDisabled'),
      isOnline: false,
    };
  }
  return {
    dotClass: 'bg-[#949db0]',
    textClass: 'text-[#767f90]',
    label: t('setup.badgeNotInstalled'),
    isOnline: false,
  };
}

export const AiHostsSetupDialog: React.FC<AiHostsSetupDialogProps> = ({
  open,
  hosts,
  diagnostics,
  currentProjectName = null,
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
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const [activeHost, setActiveHost] = useState<AiHostId>('codex');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [preparingCodexManual, setPreparingCodexManual] = useState(false);
  const [codexManualError, setCodexManualError] = useState<string | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);

  const agyStatus = hosts?.antigravity ?? null;
  const codexStatus = hosts?.codex ?? null;
  const isBusy =
    checking || installingHost !== null || uninstallingHost !== null || restartingDaemon;

  useEffect(() => {
    if (!open) return;
    setCopiedKey(null);
    setPreparingCodexManual(false);
    setCodexManualError(null);
    setDiagnosticsOpen(Boolean(diagnostics?.protocolOutdated));
  }, [open, diagnostics?.protocolOutdated]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !installingHost && !uninstallingHost && !restartingDaemon) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, installingHost, uninstallingHost, restartingDaemon, onClose]);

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
      // Clipboard unavailable
    }
  };

  const handleCopyCodexManualCli = async () => {
    if (preparingCodexManual) return;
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

  const daemonOnline = Boolean(diagnostics?.port && diagnostics.ownership !== 'disconnected');
  const activePrompts = activeHost === 'codex' ? codexPrompts : antigravityPrompts;
  const focusedStatus = activeHost === 'codex' ? codexStatus : agyStatus;
  const focusedState: AiHostConnectionState = focusedStatus?.state ?? 'not-installed';

  const hostRows: Array<{
    id: AiHostId;
    name: string;
    icon: string;
    tileClass: string;
    hostStatus: AiHostIntegrationStatus | null;
  }> = [
    {
      id: 'codex',
      name: 'Codex',
      icon: 'lucide:code-2',
      tileClass: 'bg-[#181b22] text-white',
      hostStatus: codexStatus,
    },
    {
      id: 'antigravity',
      name: 'Antigravity',
      icon: 'lucide:sparkles',
      tileClass: 'bg-[#edf2ff] text-[#2864eb]',
      hostStatus: agyStatus,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ae-hosts-dialog-title"
      onClick={() => {
        if (!installingHost && !uninstallingHost && !restartingDaemon) {
          onClose();
        }
      }}
      className="ae-no-drag ae-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/24 p-4 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in max-h-[90vh] w-[min(92vw,488px)] overflow-y-auto rounded-[22px] bg-white p-6 text-[#15171d] shadow-[0_24px_64px_-16px_rgba(15,26,48,0.22),0_2px_8px_rgba(15,23,42,0.06)]"
      >
        {/* Header: AI 宿主 + × */}
        <div className="flex items-center justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <h2
            id="ae-hosts-dialog-title"
            className="text-[18px] font-semibold tracking-[-0.02em] text-[#15171d]"
          >
            {isZh ? 'AI 宿主' : 'AI Hosts'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('setup.closeAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d]"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>

        {/* 1-Line Subtitle */}
        <p className="mt-3.5 text-[13px] leading-relaxed text-[#6c7585]">
          {isZh
            ? '通过已连接的宿主，在当前项目中创建和更新设计资产。'
            : 'Create and update design assets in the current project through connected AI hosts.'}
        </p>

        {/* Stacked Host Rows: Codex & Antigravity */}
        <div className="mt-2 divide-y divide-[#eef0f5]">
          {hostRows.map((row) => {
            const vis = getHostStateVisual(row.hostStatus, t);
            const rowState: AiHostConnectionState = row.hostStatus?.state ?? 'not-installed';
            const ver =
              row.hostStatus?.pluginInstalledVersion ||
              row.hostStatus?.pluginBundledVersion ||
              APP_VERSION;
            const isRowInstalling = installingHost === row.id;
            const canInstall =
              (rowState === 'not-installed' ||
                rowState === 'disabled' ||
                Boolean(row.hostStatus?.pluginOutdated)) &&
              Boolean(row.hostStatus?.pluginSourcePath);

            return (
              <div key={row.id} className="flex items-center gap-3.5 py-4">
                <span
                  className={`inline-grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[12px] ${row.tileClass}`}
                >
                  <Icon icon={row.icon} className="h-5 w-5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-semibold text-[#15171d]">
                    {row.name}
                  </div>
                  <div className="mt-0.5 truncate text-[12px] text-[#7a8292] tabular-nums">
                    {isZh ? 'Vibit 插件' : 'Vibit Plugin'}
                    {'  ·  '}
                    {ver}
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium ${vis.textClass}`}
                >
                  <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${vis.dotClass}`} />
                  <span>{vis.label}</span>
                </span>

                {canInstall ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setActiveHost(row.id);
                      void onInstallPlugin(row.id);
                    }}
                    className="h-8 shrink-0 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#242b38] transition-all duration-140 hover:bg-[#e8ecf4] active:scale-[0.98] disabled:opacity-45"
                  >
                    {isRowInstalling
                      ? row.hostStatus?.pluginOutdated
                        ? t('setup.updating')
                        : t('setup.installing')
                      : row.hostStatus?.pluginOutdated
                        ? t('setup.updateShort')
                        : t('setup.installPlugin')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setActiveHost(row.id);
                      void onRecheck();
                    }}
                    className="h-8 shrink-0 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#242b38] transition-all duration-140 hover:bg-[#e8ecf4] active:scale-[0.98] disabled:opacity-45"
                  >
                    {checking && activeHost === row.id
                      ? t('setup.checking')
                      : isZh
                        ? '检查连接'
                        : 'Check'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Local Service Summary Card (#f6f8fb) */}
        <div className="mt-2 space-y-2 rounded-[14px] bg-[#f6f8fb] px-4 py-3 text-[13px]">
          <div className="flex min-h-[26px] items-center justify-between gap-3">
            <span className="font-semibold text-[#15171d]">
              {isZh ? '本地服务' : 'Local Service'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium ${
                daemonOnline ? 'text-[#158755]' : 'text-amber-700'
              }`}
            >
              <span
                className={`h-[7px] w-[7px] rounded-full ${
                  daemonOnline ? 'bg-[#158755]' : 'bg-amber-500'
                }`}
              />
              <span>
                {daemonOnline
                  ? isZh
                    ? '运行中'
                    : 'Running'
                  : t('setup.diagnosticsOwnershipOffline')}
              </span>
            </span>
          </div>

          <div className="flex min-h-[26px] items-center justify-between gap-3">
            <span className="text-[#7a8292]">{isZh ? '当前项目' : 'Current Project'}</span>
            <span className="truncate font-medium text-[#15171d]">
              {currentProjectName || 'Antielement Design'}
            </span>
          </div>

          <div className="flex min-h-[26px] items-center justify-between gap-3">
            <span className="text-[#7a8292]">{isZh ? '服务范围' : 'Scope'}</span>
            <span className="font-medium text-[#15171d]">
              {isZh ? '仅此设备' : 'This device only'}
            </span>
          </div>
        </div>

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

        {/* Expandable Connection Diagnostics Drawer (opened only when ⇄ 连接诊断 is clicked) */}
        {diagnosticsOpen ? (
          <div className="ae-pane-in mt-3.5 space-y-3 rounded-[14px] border border-[#e6eaf2] bg-[#f8f9fc] p-3.5 text-[12px]">
            {diagnostics?.protocolOutdated ? (
              <div className="flex items-start justify-between gap-2.5 rounded-[10px] border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-800">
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

            {diagnostics ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-semibold text-[#15171d]">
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
                  <div className="mt-0.5 font-mono text-[11px] text-[#707784] tabular-nums">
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
                  className="inline-flex h-7.5 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] bg-white px-2.5 text-[11.5px] font-medium text-[#2b3342] shadow-2xs transition-colors hover:bg-[#eef3ff] disabled:opacity-45"
                >
                  <Icon
                    icon="heroicons:arrow-path"
                    className={`h-3.5 w-3.5 ${restartingDaemon ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {restartingDaemon ? t('setup.restartingDaemon') : t('setup.restartDaemon')}
                  </span>
                </button>
              </div>
            ) : null}

            {diagnostics ? (
              <div className="border-t border-[#e8ecf4] pt-2.5">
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
                          <span className="h-1.5 w-1.5 rounded-full bg-[#158755]" />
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
            ) : null}

            {/* Host Tools & Starter Prompts inside Diagnostics */}
            <div className="border-t border-[#e8ecf4] pt-2.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="inline-flex h-[28px] items-center rounded-[8px] bg-[#eceff5] p-[2px]">
                  {(['codex', 'antigravity'] as const).map((hId) => {
                    const active = activeHost === hId;
                    return (
                      <button
                        key={hId}
                        type="button"
                        onClick={() => setActiveHost(hId)}
                        className={`h-[24px] cursor-pointer rounded-[6px] px-2.5 text-[11.5px] transition-all ${
                          active
                            ? 'bg-white font-semibold text-[#151923] shadow-2xs'
                            : 'font-medium text-[#6c7586] hover:text-[#151923]'
                        }`}
                      >
                        {hId === 'codex' ? 'Codex' : 'Antigravity'}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {focusedState !== 'not-installed' && focusedStatus?.pluginSourcePath ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onInstallPlugin(activeHost)}
                      className="h-7 cursor-pointer rounded-[7px] bg-white px-2.5 text-[11px] font-medium text-[#3c4556] shadow-2xs hover:bg-[#eef3ff] hover:text-[#2864eb] disabled:opacity-45"
                    >
                      {t('setup.reinstallPlugin')}
                    </button>
                  ) : null}
                  {activeHost === 'codex' &&
                  focusedState !== 'not-installed' &&
                  codexStatus?.cliPath ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onUninstallPlugin('codex')}
                      className="h-7 cursor-pointer rounded-[7px] bg-white px-2.5 text-[11px] font-medium text-[#5c6577] shadow-2xs hover:bg-danger-soft hover:text-danger disabled:opacity-45"
                    >
                      {uninstallingHost === 'codex'
                        ? t('setup.uninstalling')
                        : t('setup.uninstallPlugin')}
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                {activePrompts.map((item) => {
                  const isCopied = copiedKey === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void copyText(item.id, item.prompt)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[9px] bg-white px-3 py-2 text-left shadow-2xs transition-colors hover:bg-[#eef3ff]/65"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-[#15171d]">{item.title}</div>
                        <div className="truncate text-[11px] text-[#707784]">{item.preview}</div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-0.5 text-[10.5px] font-medium ${
                          isCopied
                            ? 'bg-[#eef3ff] text-[#2864eb]'
                            : 'bg-[#f3f5f9] text-[#5c6577]'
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

              <div className="mt-2 pt-0.5">
                {activeHost === 'codex' ? (
                  <>
                    <button
                      type="button"
                      disabled={preparingCodexManual}
                      onClick={() => void handleCopyCodexManualCli()}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#6a717e] hover:text-[#2864eb] disabled:opacity-60"
                    >
                      <Icon
                        icon={
                          copiedKey === 'codex-manual-cli'
                            ? 'heroicons:check'
                            : 'heroicons:clipboard-document'
                        }
                        className="h-3.5 w-3.5"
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
                      <div className="mt-1 text-[11px] text-danger">{codexManualError}</div>
                    ) : null}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void copyText('manual-setup', antigravityManualPrompt)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#6a717e] hover:text-[#2864eb]"
                  >
                    <Icon
                      icon={
                        copiedKey === 'manual-setup'
                          ? 'heroicons:check'
                          : 'heroicons:clipboard-document'
                      }
                      className="h-3.5 w-3.5"
                    />
                    <span>
                      {copiedKey === 'manual-setup'
                        ? t('setup.manualSetupCopied')
                        : t('setup.manualSetupLink')}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* Footer: ⇄ 连接诊断 on left + [完成] on right */}
        <div className="mt-5 flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            aria-expanded={diagnosticsOpen}
            onClick={() => setDiagnosticsOpen((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[#2864eb] transition-opacity hover:opacity-80"
          >
            <Icon icon="lucide:sliders-horizontal" className="h-4 w-4 shrink-0" />
            <span>{isZh ? '连接诊断' : 'Diagnostics'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 cursor-pointer rounded-[10px] bg-[#15171c] px-4.5 text-[13px] font-medium text-white transition-all duration-140 hover:bg-[#2a2e38] active:scale-[0.98]"
          >
            {t('setup.done')}
          </button>
        </div>
      </div>
    </div>
  );
};
