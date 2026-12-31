import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  AiHostIntegrationStatus,
  AiHostsIntegrationStatus,
  AppUpdateState,
  ExportFormat,
  ExportProgressEvent,
  ProjectManifest,
} from '@antielement/shared';
import {
  LOCALE_OPTIONS,
  SUPPORTED_LOCALES,
  type LocalePreference,
} from '@antielement/shared/i18n';
import { APP_VERSION } from '@antielement/shared/version';
import { ArtifactExportPopover } from '../components/ArtifactExportPopover';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/ui/tooltip';
import { useI18n } from '../i18n';
import {
  isHtmlCanvasKind,
  normalizeArtifactKind,
  type ArtifactRef,
  type OutdatedArtifactRef,
  type PolymorphicArtifactDetail,
  type PolymorphicArtifactMeta,
} from '../workbenches/types';
import { LinkedArtifactsPopover } from './LinkedArtifactsPopover';

export interface StudioTopbarWorkbenchProps {
  currentProject: ProjectManifest | null;
  currentArtifactMeta: PolymorphicArtifactMeta | null;
  artifactDetail: PolymorphicArtifactDetail | null;
  outdatedRefs?: OutdatedArtifactRef[];
  syncingRefs?: boolean;
  busyAction?: boolean;
  isArtifactLocked: boolean;
  dsSidebarOpen?: boolean;
  onToggleDsSidebar?: () => void;
  onOpenArtifactTab: (projectId: string, artifactId: string) => void;
  onUpdateArtifactRefs: (nextRefs: ArtifactRef[]) => Promise<void>;
  onSyncOutdatedRef: (outdated: OutdatedArtifactRef) => Promise<void>;
  onSyncAllOutdatedRefs: (outdatedList: OutdatedArtifactRef[]) => Promise<void>;
  onToggleArtifactLock: () => void;
  framesCount: number;
  activeFrameLabel?: string;
  activeFrameWidth?: number;
  activeFrameHeight?: number;
  exporting: boolean;
  exportProgress: ExportProgressEvent | null;
  onExportCanvas: (format: ExportFormat) => Promise<void>;
  onExportCustomWorkbench?: () => Promise<void>;
  propertiesOpen?: boolean;
  hasTweaks?: boolean;
  overriddenTweaksCount?: number;
  hasTweakConflicts?: boolean;
  onToggleTweaks?: () => void;
  onToggleProperties?: () => void;
  notesOpen: boolean;
  openCommentsCount: number;
  showOpenComments: boolean;
  onToggleNotes: () => void;
}

export interface StudioTopbarActionsProps {
  wsConnected: boolean;
  daemonPort?: number;
  hostsStatus: AiHostsIntegrationStatus | null;
  updateState: AppUpdateState | null;
  workbench?: StudioTopbarWorkbenchProps | null;
  onOpenHostsGuide: () => void;
  onOpenChangelog: () => void;
}

export const StudioTopbarActions: React.FC<StudioTopbarActionsProps> = ({
  wsConnected,
  daemonPort,
  hostsStatus,
  updateState,
  workbench = null,
  onOpenHostsGuide,
  onOpenChangelog,
}) => {
  const { locale, preference, systemLocale, setPreference, t } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);

  const agyStatus = hostsStatus?.antigravity ?? null;
  const codexStatus = hostsStatus?.codex ?? null;
  const agyState = agyStatus?.state ?? 'not-installed';
  const codexState = codexStatus?.state ?? 'not-installed';
  const agyActive = agyState === 'connected';
  const codexActive = codexState === 'connected' || codexState === 'configured';
  const anyHostReady = agyActive || codexActive;
  const anyOutdated = Boolean(
    (agyStatus?.pluginInstalled && agyStatus.pluginOutdated) ||
      (codexStatus?.pluginInstalled && codexStatus.pluginOutdated),
  );

  const formatHostStateSummary = (s: AiHostIntegrationStatus | null): string => {
    const st = s?.state ?? 'not-installed';
    if (st === 'connected') {
      const base = t('home.hostStateConnected', {
        port: daemonPort ?? t('home.agyConnectedPortLive'),
      });
      return s?.pluginOutdated && s.pluginBundledVersion
        ? `${base} (${t('home.hostUpdateAvailable', { version: s.pluginBundledVersion })})`
        : base;
    }
    if (st === 'configured') {
      const base = t('home.hostStateReady');
      return s?.pluginOutdated && s.pluginBundledVersion
        ? `${base} (${t('home.hostUpdateAvailable', { version: s.pluginBundledVersion })})`
        : base;
    }
    if (st === 'needs-restart') return t('home.hostStateNeedsRestart');
    if (st === 'disabled') return t('home.hostStateDisabled');
    return t('home.hostStateNotInstalled');
  };

  const hostsPillLabel =
    agyActive && codexActive
      ? t('home.aiHosts')
      : agyActive
        ? t('home.antigravity')
        : codexActive
          ? t('home.codex')
          : agyState !== 'not-installed' && codexState === 'not-installed'
            ? t('home.antigravity')
            : codexState !== 'not-installed' && agyState === 'not-installed'
              ? t('home.codex')
              : t('home.connectAi');

  const hostsDotClass = !wsConnected
    ? 'bg-amber-500'
    : anyHostReady
      ? anyOutdated
        ? 'bg-amber-500'
        : 'bg-[#2ea56d]'
      : agyState === 'needs-restart' || agyState === 'disabled' || codexState === 'disabled'
        ? 'bg-amber-500'
        : 'bg-accent';

  const daemonTooltipLine = daemonPort
    ? t('canvas.daemonStatus', {
        status: wsConnected ? t('canvas.daemonLive') : t('canvas.daemonReconnecting'),
        port: daemonPort,
      })
    : t('canvas.daemonDisconnected');

  const hostsTitle = `${t('home.hostsTooltip', {
    antigravity: formatHostStateSummary(agyStatus),
    codex: formatHostStateSummary(codexStatus),
  })} · ${daemonTooltipLine}`;

  const hasUpdateBadge =
    updateState?.status === 'available' || updateState?.status === 'ready-to-install';

  const effectiveMeta = workbench?.artifactDetail?.meta ?? workbench?.currentArtifactMeta ?? null;
  const activeKind = normalizeArtifactKind(effectiveMeta?.kind);
  const isDesignSystem = activeKind === 'design-system';
  const isHtmlCanvas = isHtmlCanvasKind(activeKind);
  const systemLabel = LOCALE_OPTIONS[systemLocale].nativeName;
  const currentLocaleMeta = LOCALE_OPTIONS[locale];

  const chooseLocale = (next: LocalePreference) => {
    setPreference(next);
    setMoreOpen(false);
  };

  return (
    <div className="ae-no-drag flex shrink-0 items-center gap-2">
      {workbench ? (
        <>
          <div className="flex items-center gap-0.5">
            {isDesignSystem && workbench.onToggleDsSidebar ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={workbench.onToggleDsSidebar}
                    aria-label={t('canvas.toggleDsSidebarAria')}
                    className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] transition-colors ${
                      workbench.dsSidebarOpen && !workbench.propertiesOpen && !workbench.notesOpen
                        ? 'bg-accent-soft text-accent'
                        : 'text-[#5d6471] hover:bg-[#111827]/[0.045] hover:text-foreground dark:text-muted-foreground'
                    }`}
                  >
                    <Icon icon="lucide:panel-left" className="h-[17px] w-[17px]" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {workbench.dsSidebarOpen ? t('canvas.hideDsSidebar') : t('canvas.showDsSidebar')}
                </TooltipContent>
              </Tooltip>
            ) : null}

            {workbench.currentProject && effectiveMeta ? (
              <LinkedArtifactsPopover
                variant="icon"
                project={workbench.currentProject}
                artifact={effectiveMeta}
                outdatedRefs={workbench.outdatedRefs}
                locked={workbench.isArtifactLocked}
                busy={workbench.busyAction}
                syncing={workbench.syncingRefs}
                onUpdateRefs={workbench.onUpdateArtifactRefs}
                onSyncRef={workbench.onSyncOutdatedRef}
                onSyncAllRefs={workbench.onSyncAllOutdatedRefs}
                onOpenArtifactTab={workbench.onOpenArtifactTab}
              />
            ) : null}

            {workbench.artifactDetail && isHtmlCanvas ? (
              <ArtifactExportPopover
                artifactTitle={workbench.artifactDetail.meta.title}
                totalFrames={Math.max(1, workbench.framesCount)}
                activeFrameLabel={workbench.activeFrameLabel}
                activeFrameWidth={workbench.activeFrameWidth}
                activeFrameHeight={workbench.activeFrameHeight}
                exporting={workbench.exporting}
                progress={workbench.exportProgress}
                onExport={workbench.onExportCanvas}
              />
            ) : workbench.artifactDetail && workbench.onExportCustomWorkbench ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    disabled={workbench.exporting || workbench.busyAction}
                    onClick={() => void workbench.onExportCustomWorkbench?.()}
                    aria-label={t('tabs.exportWorkbench')}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] text-[#5d6471] transition-all duration-140 hover:bg-[#111827]/[0.045] hover:text-foreground active:scale-[0.96] disabled:cursor-default disabled:opacity-45 dark:text-muted-foreground"
                  >
                    <Icon icon="heroicons:arrow-up-tray" className="h-[17px] w-[17px]" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t('tabs.exportWorkbench')}</TooltipContent>
              </Tooltip>
            ) : null}

            {workbench.artifactDetail &&
            isHtmlCanvas &&
            workbench.hasTweaks &&
            workbench.onToggleTweaks ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={workbench.onToggleTweaks}
                    aria-label={t('tweaks.asideAria')}
                    className={`relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] transition-colors ${
                      workbench.propertiesOpen
                        ? 'bg-accent-soft text-accent'
                        : 'text-[#5d6471] hover:bg-[#111827]/[0.045] hover:text-foreground dark:text-muted-foreground'
                    }`}
                  >
                    <Icon icon="lucide:sliders-horizontal" className="h-[16px] w-[16px]" />
                    {workbench.hasTweakConflicts ? (
                      <span className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full border-[1.5px] border-background bg-danger" />
                    ) : (workbench.overriddenTweaksCount ?? 0) > 0 ? (
                      <span className="absolute -top-0.5 -right-0.5 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full border-[1.5px] border-background bg-accent px-1 text-[9.5px] font-bold text-white tabular-nums">
                        {workbench.overriddenTweaksCount}
                      </span>
                    ) : null}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t('tweaks.title')}</TooltipContent>
              </Tooltip>
            ) : null}

            {activeKind !== 'motion' ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={workbench.onToggleNotes}
                    aria-label={t('canvas.toggleCommentsAria')}
                    className={`relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] transition-colors ${
                      workbench.notesOpen
                        ? 'bg-accent-soft text-accent'
                        : 'text-[#5d6471] hover:bg-[#111827]/[0.045] hover:text-foreground dark:text-muted-foreground'
                    }`}
                  >
                    <Icon icon="lucide:message-circle-more" className="h-[17px] w-[17px]" />
                    {workbench.openCommentsCount > 0 ? (
                      <span
                        className={`absolute -top-0.5 -right-0.5 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full border-[1.5px] border-background px-1 text-[9.5px] font-bold text-white tabular-nums ${
                          workbench.showOpenComments ? 'bg-accent' : 'bg-muted-foreground/75'
                        }`}
                      >
                        {workbench.openCommentsCount}
                      </span>
                    ) : null}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t('canvas.commentsTooltip')}</TooltipContent>
              </Tooltip>
            ) : null}

            {workbench.isArtifactLocked ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={workbench.onToggleArtifactLock}
                    aria-label={t('canvas.unlockArtifactAria')}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] bg-accent-soft text-accent transition-colors hover:bg-accent/14"
                  >
                    <Icon icon="lucide:lock" className="h-[15px] w-[15px]" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {t(isDesignSystem ? 'canvas.unlockDsTooltip' : 'canvas.unlockArtifactTooltip')}
                </TooltipContent>
              </Tooltip>
            ) : null}
          </div>

          <span className="h-[17px] w-px shrink-0 bg-[#dcdfe5] dark:bg-border-strong" />
        </>
      ) : null}

      <button
        type="button"
        title={hostsTitle}
        onClick={onOpenHostsGuide}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-2 text-[12px] font-medium text-[#4c5361] transition-colors hover:bg-[#111827]/[0.045] hover:text-foreground dark:text-muted-foreground"
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${hostsDotClass}`} />
        <span>{hostsPillLabel}</span>
      </button>

      <span className="h-[17px] w-px shrink-0 bg-[#dcdfe5] dark:bg-border-strong" />

      <Popover open={moreOpen} onOpenChange={setMoreOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={t('tabs.moreActionsAria')}
                className={`relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] transition-colors ${
                  moreOpen
                    ? 'bg-accent-soft text-accent'
                    : 'text-[#5d6471] hover:bg-[#111827]/[0.045] hover:text-foreground dark:text-muted-foreground'
                }`}
              >
                <Icon icon="lucide:ellipsis" className="h-[18px] w-[18px]" />
                {hasUpdateBadge ? (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full border-[1.5px] border-background bg-accent" />
                ) : null}
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>{t('tabs.moreActionsTooltip')}</TooltipContent>
        </Tooltip>

        <PopoverContent align="end" className="w-[232px] rounded-2xl p-1.5">
          {workbench && workbench.currentProject && effectiveMeta ? (
            <>
              <button
                type="button"
                onClick={() => {
                  workbench.onToggleArtifactLock();
                  setMoreOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-foreground transition-colors hover:bg-accent-soft hover:text-accent"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon
                    icon={workbench.isArtifactLocked ? 'lucide:lock-open' : 'lucide:lock'}
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                  />
                  <span>
                    {workbench.isArtifactLocked
                      ? t('canvas.unlockArtifactAria')
                      : t('canvas.lockArtifactAria')}
                  </span>
                </span>
              </button>

              {isHtmlCanvas && workbench.onToggleProperties ? (
                <button
                  type="button"
                  onClick={() => {
                    workbench.onToggleProperties?.();
                    setMoreOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-foreground transition-colors hover:bg-accent-soft hover:text-accent"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      icon="lucide:sliders-horizontal"
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                    />
                    <span>{t('properties.title')}</span>
                  </span>
                  {workbench.propertiesOpen ? (
                    <Icon icon="heroicons:check" className="h-3.5 w-3.5 shrink-0 text-accent" />
                  ) : null}
                </button>
              ) : null}

              <div className="my-1 h-px bg-border" />
            </>
          ) : null}

          <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium text-muted-foreground">
            {t('language.switchLabel')} · {currentLocaleMeta.shortLabel}
          </div>

          <button
            type="button"
            onClick={() => chooseLocale('system')}
            className={`flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-1.5 text-left text-[12.5px] transition-colors hover:bg-surface-hover ${
              preference === 'system' ? 'font-semibold text-accent' : 'text-foreground'
            }`}
          >
            <span className="truncate">{t('language.systemOption', { locale: systemLabel })}</span>
            {preference === 'system' ? (
              <Icon icon="heroicons:check" className="h-3.5 w-3.5 shrink-0 text-accent" />
            ) : null}
          </button>

          {SUPPORTED_LOCALES.map((code) => {
            const opt = LOCALE_OPTIONS[code];
            const selected = preference === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => chooseLocale(code)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-1.5 text-left text-[12.5px] transition-colors hover:bg-surface-hover ${
                  selected ? 'font-semibold text-accent' : 'text-foreground'
                }`}
              >
                <span>{opt.nativeName}</span>
                {selected ? (
                  <Icon icon="heroicons:check" className="h-3.5 w-3.5 shrink-0 text-accent" />
                ) : null}
              </button>
            );
          })}

          <div className="my-1 h-px bg-border" />

          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              onOpenChangelog();
            }}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left text-[12.5px] text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
          >
            <span className="inline-flex items-center gap-2">
              <Icon
                icon={hasUpdateBadge ? 'lucide:circle-fading-arrow-up' : 'heroicons:information-circle'}
                className={`h-4 w-4 shrink-0 ${hasUpdateBadge ? 'text-accent' : ''}`}
              />
              <span className="tabular-nums">vibit · v{APP_VERSION}</span>
            </span>
            {hasUpdateBadge ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent">
                {updateState?.status === 'ready-to-install'
                  ? t('home.updateBadgeRestart')
                  : t('home.updateBadgeUpdate')}
              </span>
            ) : null}
          </button>
        </PopoverContent>
      </Popover>
    </div>
  );
};
