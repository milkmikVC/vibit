import React from 'react';
import { Icon } from '@iconify/react';
import type { AgentActivityState, ArtifactMeta, ProjectManifest } from '@antielement/shared';
import { ArtifactActionMenu } from '../components/ArtifactActionMenu';
import { useI18n } from '../i18n';
import {
  normalizeArtifactKind,
  type PolymorphicArtifactMeta,
} from '../workbenches/types';
import { ArtifactBespokeCover } from './ArtifactBespokeCovers';
import { HOME_KIND_SOLID_ICON, HomeSolidIcon } from './HomeSolidIcons';
import { ArchivedArtifactPreview, HtmlCanvasThumbnail } from './HtmlCanvasThumbnail';
import { formatRelativeTime, getHomeKindLabel } from './homeGrouping';

export interface ArtifactCoverCardProps {
  variant: 'grid' | 'list';
  showProjectName?: boolean;
  project: ProjectManifest;
  artifact: PolymorphicArtifactMeta;
  projects: ProjectManifest[];
  daemonBaseUrl?: string;
  daemonSessionToken?: string;
  fontFaceCss: string;
  agentActivity?: AgentActivityState | null;
  busyAction: boolean;
  trustedWorkspaces?: string[];
  deniedWorkspaces?: string[];
  onOpen: () => void;
  onTogglePin: () => Promise<void>;
  onToggleLock: () => Promise<void>;
  onToggleArchive: () => Promise<void>;
  onOpenRename: () => void;
  onDuplicate: () => Promise<void>;
  onCopyId: () => Promise<void>;
  onUpdateProjectWorkspaces: (nextPaths: string[], action: 'add' | 'remove') => Promise<void>;
  onToggleWorkspaceTrust?: (workspacePath: string, trusted: boolean) => Promise<void>;
  onMoveToProject: (targetProjectId: string) => Promise<void>;
  onOpenDelete: () => void;
}

export const ArtifactCoverCard: React.FC<ArtifactCoverCardProps> = ({
  variant,
  showProjectName = false,
  project,
  artifact,
  projects,
  daemonBaseUrl,
  daemonSessionToken,
  fontFaceCss,
  agentActivity,
  busyAction,
  trustedWorkspaces,
  deniedWorkspaces,
  onOpen,
  onTogglePin,
  onToggleLock,
  onToggleArchive,
  onOpenRename,
  onDuplicate,
  onCopyId,
  onUpdateProjectWorkspaces,
  onToggleWorkspaceTrust,
  onMoveToProject,
  onOpenDelete,
}) => {
  const { locale, t } = useI18n();
  const kind = normalizeArtifactKind(artifact.kind);
  const kindLabel = getHomeKindLabel(kind, locale, t);
  const isArchived = Boolean(artifact.archived);
  const isCardAgentWorking = Boolean(
    !isArchived &&
      agentActivity &&
      (agentActivity.phase === 'working' || agentActivity.phase === 'applying') &&
      agentActivity.projectId === project.id &&
      (!agentActivity.artifactId || agentActivity.artifactId === artifact.id),
  );

  const renderPreview = (compact: boolean) => {
    if (isArchived) return <ArchivedArtifactPreview artifact={artifact} compact={compact} />;
    if (kind !== 'design') {
      return <ArtifactBespokeCover kind={kind} artifact={artifact} compact={compact} />;
    }
    return (
      <HtmlCanvasThumbnail
        projectId={project.id}
        artifact={artifact}
        daemonBaseUrl={daemonBaseUrl}
        daemonSessionToken={daemonSessionToken}
        fontFaceCss={fontFaceCss}
        compact={compact}
      />
    );
  };

  if (variant === 'list') {
    return (
      <div
        onClick={onOpen}
        className={`group grid h-[72px] cursor-pointer grid-cols-[2.2fr_1.1fr_0.9fr_0.7fr_96px] items-center border-b border-[#e9ebf0] px-2 transition-colors last:border-b-0 hover:bg-[#f7f8fb] ${
          isArchived ? 'opacity-80' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-4 pr-3">
          <div className="relative aspect-[1.81] w-[84px] shrink-0 overflow-hidden rounded-[8px] bg-[#f7f8fa] shadow-[inset_0_0_0_1px_rgba(18,23,39,0.06)]">
            {renderPreview(true)}
          </div>
          <span
            className={`truncate text-[14.5px] font-semibold tracking-[-0.015em] ${
              isArchived ? 'text-[#7a8190]' : 'text-[#15171d]'
            }`}
          >
            {artifact.title}
          </span>
          {artifact.locked ? (
            <span title={t('common.locked')}>
              <Icon icon="vibit-solid:lock" className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            </span>
          ) : null}
          {artifact.pinned ? (
            <Icon icon="vibit-solid:pin" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
          ) : null}
        </div>

        <span className="truncate pr-2 text-[13px] text-[#7a8190]">{project.name}</span>

        <div>
          <span className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#f3f5f9] px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap text-[#4e5768]">
            <HomeSolidIcon
              name={HOME_KIND_SOLID_ICON[kind]}
              className="h-3 w-3 shrink-0 text-[#6a717e]"
            />
            <span>{kindLabel}</span>
          </span>
        </div>

        <span className="text-[12.5px] whitespace-nowrap tabular-nums text-[#7a8190]">
          {formatRelativeTime(artifact.updatedAt, t)}
        </span>

        <div className="flex items-center justify-end gap-1.5">
          <span className="text-[12px] font-medium whitespace-nowrap text-[#2864eb] opacity-0 transition-opacity group-hover:opacity-100">
            {isArchived ? t('home.restoreArrow') : t('home.openArrow')}
          </span>
          <ArtifactActionMenu
            variant="row"
            project={project}
            artifact={artifact as ArtifactMeta}
            projects={projects}
            busy={busyAction}
            onTogglePin={onTogglePin}
            onToggleLock={onToggleLock}
            onToggleArchive={onToggleArchive}
            onOpenRename={onOpenRename}
            onDuplicate={onDuplicate}
            onCopyId={onCopyId}
            onUpdateProjectWorkspaces={onUpdateProjectWorkspaces}
            trustedWorkspaces={trustedWorkspaces}
            deniedWorkspaces={deniedWorkspaces}
            onToggleWorkspaceTrust={onToggleWorkspaceTrust}
            onMoveToProject={onMoveToProject}
            onOpenDelete={onOpenDelete}
          />
        </div>
      </div>
    );
  }

  return (
    <article
      onClick={onOpen}
      className={`group relative flex min-w-0 cursor-pointer flex-col gap-[13px] ${
        isArchived ? 'opacity-85' : ''
      }`}
    >
      {/* 1.81 Aspect Ratio Rounded-15px Cover with Subtle Inset Ring & 220ms Hover Lift */}
      <div
        className={`relative isolate aspect-[1.81] w-full overflow-hidden rounded-[15px] bg-[#f7f8fa] transition-[transform,box-shadow] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 group-hover:shadow-[0_6px_16px_rgba(25,41,86,0.055),0_1px_3px_rgba(29,37,50,0.067)] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 ${
          isCardAgentWorking ? 'ring-3 ring-[#2864eb]/18' : ''
        }`}
      >
        {renderPreview(false)}
        <div
          className={`pointer-events-none absolute inset-0 z-[2] rounded-[15px] ${
            isCardAgentWorking
              ? 'shadow-[inset_0_0_0_1.5px_#2864eb]'
              : 'shadow-[inset_0_0_0_1px_rgba(18,23,39,0.055)]'
          }`}
        />
        {isCardAgentWorking ? (
          <div className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-[#15171d] shadow-[0_2px_8px_rgba(15,26,48,0.12)] backdrop-blur-sm">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2864eb]" />
            <span>{t('agent.homeWorkingBadge')}</span>
          </div>
        ) : null}
      </div>

      {/* Clean Caption Row Below Cover */}
      <div className="flex min-w-0 items-center justify-between gap-2 px-1">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <div
              className={`truncate text-[16px] leading-[22px] font-semibold tracking-[-0.24px] ${
                isArchived ? 'text-[#7a8190]' : 'text-[#15171d]'
              }`}
            >
              {artifact.title}
            </div>
            {artifact.locked ? (
              <span title={t('common.locked')}>
                <Icon icon="vibit-solid:lock" className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              </span>
            ) : null}
            {artifact.pinned ? (
              <Icon icon="vibit-solid:pin" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
            ) : null}
          </div>

          <div className="mt-1 flex items-center gap-[7px] text-[12.5px] font-normal text-[#7a8190]">
            <span className="shrink-0 whitespace-nowrap">{kindLabel}</span>
            {showProjectName ? (
              <>
                <i className="not-italic">·</i>
                <span className="truncate">{project.name}</span>
              </>
            ) : null}
            <i className="not-italic">·</i>
            <span className="shrink-0 whitespace-nowrap tabular-nums">
              {formatRelativeTime(artifact.updatedAt, t)}
            </span>
            {isArchived ? (
              <>
                <i className="not-italic">·</i>
                <span className="shrink-0 font-medium whitespace-nowrap text-[#5d6471]">
                  {t('common.archived')}
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className="shrink-0">
          <ArtifactActionMenu
            variant="card"
            project={project}
            artifact={artifact as ArtifactMeta}
            projects={projects}
            busy={busyAction}
            onTogglePin={onTogglePin}
            onToggleLock={onToggleLock}
            onToggleArchive={onToggleArchive}
            onOpenRename={onOpenRename}
            onDuplicate={onDuplicate}
            onCopyId={onCopyId}
            onUpdateProjectWorkspaces={onUpdateProjectWorkspaces}
            trustedWorkspaces={trustedWorkspaces}
            deniedWorkspaces={deniedWorkspaces}
            onToggleWorkspaceTrust={onToggleWorkspaceTrust}
            onMoveToProject={onMoveToProject}
            onOpenDelete={onOpenDelete}
          />
        </div>
      </div>
    </article>
  );
};
