import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@iconify/react';
import {
  directArtifactRefs as normalizeEffectiveArtifactRefs,
  type ProjectManifest,
} from '@antielement/shared';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/ui/tooltip';
import { useI18n, type DesktopMessageKey } from '../i18n';
import { ARTIFACT_KIND_VISUALS } from '../workbenches/registry';
import {
  ALLOWED_REF_LIMITS,
  EXTENDED_ARTIFACT_KINDS,
  normalizeArtifactKind,
  type ArtifactRef,
  type ExtendedArtifactKind,
  type OutdatedArtifactRef,
  type PolymorphicArtifactMeta,
} from '../workbenches/types';

export interface LinkedArtifactsPopoverProps {
  project: ProjectManifest;
  artifact: PolymorphicArtifactMeta;
  outdatedRefs?: OutdatedArtifactRef[];
  locked: boolean;
  busy?: boolean;
  syncing?: boolean;
  variant?: 'icon' | 'pill';
  onUpdateRefs: (nextRefs: ArtifactRef[]) => Promise<void>;
  onSyncRef?: (outdated: OutdatedArtifactRef) => Promise<void>;
  onSyncAllRefs?: (outdatedList: OutdatedArtifactRef[]) => Promise<void>;
  onOpenArtifactTab: (projectId: string, artifactId: string) => void;
}

export { normalizeEffectiveArtifactRefs };

export function generateUniqueRefAlias(
  targetId: string,
  existingRefs: ArtifactRef[],
): string {
  const cleanBase =
    targetId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'asset';
  const taken = new Set(existingRefs.map((r) => r.alias.toLowerCase()));
  if (!taken.has(cleanBase)) {
    return cleanBase;
  }
  let suffix = 2;
  while (taken.has(`${cleanBase}-${suffix}`)) {
    suffix += 1;
  }
  return `${cleanBase}-${suffix}`;
}

export function toggleArtifactReference(
  currentRefs: ArtifactRef[],
  sourceKind: ExtendedArtifactKind,
  target: PolymorphicArtifactMeta,
): ArtifactRef[] {
  const targetKind = normalizeArtifactKind(target.kind);
  const maxAllowed = ALLOWED_REF_LIMITS[sourceKind][targetKind] ?? 0;
  if (maxAllowed <= 0) {
    return currentRefs;
  }

  const alreadyBound = currentRefs.some((r) => r.artifactId === target.id);
  if (alreadyBound) {
    return currentRefs.filter((r) => r.artifactId !== target.id);
  }

  const baseRefs =
    maxAllowed === 1
      ? currentRefs.filter((r) => r.kind !== targetKind)
      : [...currentRefs];

  const nextRef: ArtifactRef = {
    artifactId: target.id,
    kind: targetKind,
    alias: generateUniqueRefAlias(target.id, baseRefs),
  };

  return [...baseRefs, nextRef];
}

const KIND_SUBTITLE_KEYS: Record<ExtendedArtifactKind, DesktopMessageKey> = {
  design: 'common.design',
  'design-system': 'common.kindDesignSystem',
  icon: 'home.typeIcon',
  font: 'common.kindFont',
  palette: 'common.kindPalette',
  logo: 'common.kindLogo',
  motion: 'common.kindMotion',
};

function areRefListsEqual(a: readonly ArtifactRef[], b: readonly ArtifactRef[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b.map((r) => r.artifactId));
  return a.every((r) => setB.has(r.artifactId));
}

export const LinkedArtifactsPopover: React.FC<LinkedArtifactsPopoverProps> = ({
  project,
  artifact,
  outdatedRefs = [],
  locked,
  busy = false,
  syncing = false,
  variant = 'icon',
  onUpdateRefs,
  onSyncRef,
  onSyncAllRefs,
  onOpenArtifactTab,
}) => {
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stagedRefs, setStagedRefs] = useState<ArtifactRef[]>([]);

  const sourceKind = normalizeArtifactKind(artifact.kind);
  const allowedLimits = ALLOWED_REF_LIMITS[sourceKind];
  const allowedTargetKinds = useMemo(
    () => EXTENDED_ARTIFACT_KINDS.filter((kind) => (allowedLimits[kind] ?? 0) > 0),
    [allowedLimits],
  );

  const currentRefs = useMemo(() => normalizeEffectiveArtifactRefs(artifact), [artifact]);

  useEffect(() => {
    if (open) {
      setStagedRefs(currentRefs);
    }
  }, [open, currentRefs]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !syncing) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, syncing]);

  const projectArtifacts = useMemo(
    () => (project.artifacts as PolymorphicArtifactMeta[]).filter((a) => !a.archived),
    [project.artifacts],
  );

  const artifactById = useMemo(
    () => new Map<string, PolymorphicArtifactMeta>(projectArtifacts.map((a) => [a.id, a])),
    [projectArtifacts],
  );

  const inboundReferencingArtifacts = useMemo(
    () =>
      projectArtifacts.filter((candidate) => {
        if (candidate.id === artifact.id) return false;
        const refs = normalizeEffectiveArtifactRefs(candidate);
        return refs.some((r) => r.artifactId === artifact.id);
      }),
    [projectArtifacts, artifact.id],
  );

  const outdatedById = useMemo(
    () => new Map<string, OutdatedArtifactRef>(outdatedRefs.map((o) => [o.artifactId, o])),
    [outdatedRefs],
  );

  const candidateRows = useMemo(() => {
    const allowedSet = new Set<ExtendedArtifactKind>(allowedTargetKinds);
    const items = projectArtifacts.filter(
      (candidate) =>
        candidate.id !== artifact.id &&
        allowedSet.has(normalizeArtifactKind(candidate.kind)),
    );
    const currentSet = new Set(currentRefs.map((r) => r.artifactId));
    return [...items].sort((a, b) => {
      const aOutdated = outdatedById.has(a.id) ? 1 : 0;
      const bOutdated = outdatedById.has(b.id) ? 1 : 0;
      if (aOutdated !== bOutdated) return bOutdated - aOutdated;
      const aBound = currentSet.has(a.id) ? 1 : 0;
      const bBound = currentSet.has(b.id) ? 1 : 0;
      if (aBound !== bBound) return bBound - aBound;
      return 0;
    });
  }, [allowedTargetKinds, projectArtifacts, artifact.id, currentRefs, outdatedById]);

  const hasOutdated = outdatedRefs.length > 0;
  const totalBadgeCount = currentRefs.length || inboundReferencingArtifacts.length;
  const isDirty = !areRefListsEqual(stagedRefs, currentRefs);
  const interactionDisabled = locked || busy || saving || syncing;

  const outdatedBannerText = useMemo(() => {
    if (!hasOutdated) return '';
    const first = outdatedRefs[0]!;
    const refTitle = artifactById.get(first.artifactId)?.title ?? first.alias;
    if (outdatedRefs.length === 1) {
      return isZh ? `${refTitle} 有一个新版本` : `${refTitle} has a new version`;
    }
    return isZh
      ? `${refTitle} 等 ${outdatedRefs.length} 项资产有新版本`
      : `${outdatedRefs.length} linked assets have new versions`;
  }, [hasOutdated, outdatedRefs, artifactById, isZh]);

  const handleToggleCandidate = (target: PolymorphicArtifactMeta) => {
    if (interactionDisabled) return;
    setStagedRefs((prev) => toggleArtifactReference(prev, sourceKind, target));
  };

  const handleSaveLinks = async () => {
    if (saving || syncing || busy) return;
    if (!isDirty || locked) {
      setOpen(false);
      return;
    }
    setSaving(true);
    try {
      await onUpdateRefs(stagedRefs);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleImmediateSync = async () => {
    if (interactionDisabled || !hasOutdated) return;
    if (onSyncAllRefs) {
      await onSyncAllRefs(outdatedRefs);
    } else if (onSyncRef && outdatedRefs[0]) {
      await onSyncRef(outdatedRefs[0]);
    }
  };

  const triggerButton =
    variant === 'icon' ? (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('refs.buttonAria')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] transition-all duration-140 active:scale-[0.96] ${
          open || hasOutdated
            ? 'bg-accent-soft text-accent'
            : currentRefs.length > 0
              ? 'text-foreground hover:bg-[#111827]/[0.045]'
              : 'text-[#5d6471] hover:bg-[#111827]/[0.045] hover:text-foreground dark:text-muted-foreground'
        }`}
      >
        <Icon
          icon={hasOutdated ? 'vibit-solid:refresh' : 'vibit-solid:link'}
          className="h-[17px] w-[17px]"
        />
        {hasOutdated ? (
          <span className="absolute top-1 right-1 h-2 w-2 rounded-full border-[1.5px] border-background bg-accent" />
        ) : totalBadgeCount > 0 ? (
          <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-accent/80" />
        ) : null}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('refs.buttonAria')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[12.5px] font-medium transition-all duration-140 active:scale-[0.98] ${
          hasOutdated
            ? 'border-accent/30 bg-accent-soft text-accent hover:bg-accent/14'
            : currentRefs.length > 0
              ? 'border-border-strong bg-surface text-foreground shadow-2xs hover:bg-surface-elevated'
              : 'border-border bg-surface/70 text-muted-foreground hover:border-border-strong hover:bg-surface hover:text-foreground'
        }`}
      >
        <Icon
          icon={hasOutdated ? 'vibit-solid:refresh' : 'vibit-solid:link'}
          className={`h-3.5 w-3.5 shrink-0 ${hasOutdated ? 'text-accent' : ''}`}
        />
        <span>{t('refs.buttonLabel')}</span>
        {totalBadgeCount > 0 ? (
          <span
            className={`rounded-full px-1.5 py-0.25 text-[10.5px] font-semibold tabular-nums ${
              hasOutdated
                ? 'bg-accent/15 text-accent'
                : 'bg-black/[0.06] text-foreground/80'
            }`}
          >
            {currentRefs.length > 0 ? currentRefs.length : inboundReferencingArtifacts.length}
          </span>
        ) : null}
      </button>
    );

  const modalNode = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? '管理关联' : 'Manage Links'}
      onClick={() => {
        if (!saving && !syncing) setOpen(false);
      }}
      className="ae-no-drag ae-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/24 p-4 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in w-[min(92vw,468px)] rounded-[22px] bg-white p-6 text-[#15171d] shadow-[0_24px_64px_-16px_rgba(15,26,48,0.22),0_2px_8px_rgba(15,23,42,0.06)]"
      >
        {/* Header: 管理关联 + × */}
        <div className="flex items-center justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#15171d]">
              {isZh ? '管理关联' : 'Manage Links'}
            </h2>
            {locked ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3ff] px-2 py-0.5 text-[11px] font-medium text-[#2864eb]">
                <Icon icon="vibit-solid:lock" className="h-3 w-3" />
                <span>{t('common.locked')}</span>
              </span>
            ) : null}
          </div>
          <button
            type="button"
            disabled={saving || syncing}
            onClick={() => setOpen(false)}
            aria-label={t('common.close')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
          >
            <Icon icon="vibit-solid:close" className="h-4 w-4" />
          </button>
        </div>

        {/* Subtitle: {artifact.title}  /  {project.name} */}
        <div className="mt-3.5 flex items-center gap-2 text-[13px] text-[#6c7585]">
          <span className="truncate">{artifact.title}</span>
          <span className="text-[#c0c7d4]">/</span>
          <span className="truncate">{project.name}</span>
        </div>

        {/* Outdated Upstream Sync Banner */}
        {hasOutdated ? (
          <div className="mt-3.5 flex items-center justify-between gap-3 rounded-[12px] bg-[#eef3ff] px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-[#2864eb]">
              <Icon
                icon="vibit-solid:refresh"
                className={`h-4 w-4 shrink-0 text-[#2864eb] ${syncing ? 'animate-spin' : ''}`}
              />
              <span className="truncate">{outdatedBannerText}</span>
            </div>
            {(onSyncAllRefs || onSyncRef) && !locked ? (
              <button
                type="button"
                disabled={interactionDisabled}
                onClick={() => void handleImmediateSync()}
                className="shrink-0 cursor-pointer text-[13px] font-semibold text-[#2864eb] transition-opacity hover:opacity-80 disabled:opacity-45"
              >
                {syncing ? t('refs.syncing') : isZh ? '立即同步' : 'Sync Now'}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Candidate Artifact Rows */}
        {candidateRows.length > 0 ? (
          <div className="ae-scroll-y mt-2 max-h-[332px] divide-y divide-[#eef0f5]">
            {candidateRows.map((candidate) => {
              const candKind = normalizeArtifactKind(candidate.kind);
              const visual = ARTIFACT_KIND_VISUALS[candKind];
              const checked = stagedRefs.some((r) => r.artifactId === candidate.id);
              const initiallyBound = currentRefs.some((r) => r.artifactId === candidate.id);
              const isOutdated = outdatedById.has(candidate.id);

              return (
                <div
                  key={candidate.id}
                  role="checkbox"
                  aria-checked={checked}
                  tabIndex={interactionDisabled ? -1 : 0}
                  onClick={() => handleToggleCandidate(candidate)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      handleToggleCandidate(candidate);
                    }
                  }}
                  className={`flex items-center gap-3.5 py-3.5 transition-colors select-none ${
                    interactionDisabled
                      ? 'cursor-default opacity-65'
                      : 'cursor-pointer hover:bg-[#fafbfd]'
                  }`}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#f3f5f9] text-[#576379]">
                    <Icon icon={visual.icon} className="h-[18px] w-[18px]" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold text-[#15171d]">
                      {candidate.title}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#7a8292]">
                      {t(KIND_SUBTITLE_KEYS[candKind])}
                    </div>
                  </div>

                  {checked && isOutdated ? (
                    <span className="shrink-0 rounded-[6px] bg-[#f1f3f8] px-2 py-0.5 text-[11.5px] font-medium text-[#5c6577]">
                      {isZh ? '待同步' : 'Outdated'}
                    </span>
                  ) : checked && initiallyBound ? (
                    <span className="shrink-0 rounded-[6px] bg-[#f3f5f9] px-2 py-0.5 text-[11.5px] font-medium text-[#6c7585]">
                      {isZh ? '已关联' : 'Linked'}
                    </span>
                  ) : checked ? (
                    <span className="shrink-0 rounded-[6px] bg-[#eef3ff] px-2 py-0.5 text-[11.5px] font-medium text-[#2864eb]">
                      {isZh ? '待保存' : 'Selected'}
                    </span>
                  ) : null}

                  <span
                    className={`inline-grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[6px] transition-all duration-140 ${
                      checked
                        ? 'bg-[#2864eb] text-white shadow-[0_1px_2px_rgba(40,100,235,0.28)]'
                        : 'border border-[#d5dbe6] bg-white'
                    }`}
                  >
                    {checked ? <Icon icon="vibit-solid:check" className="h-3 w-3 stroke-[2.5]" /> : null}
                  </span>
                </div>
              );
            })}
          </div>
        ) : inboundReferencingArtifacts.length > 0 ? (
          <div className="mt-4 rounded-[14px] bg-[#f6f8fb] p-4">
            <div className="mb-2 text-[12px] font-medium text-[#6c7585]">
              {t('refs.referencedBySection', { count: inboundReferencingArtifacts.length })}
            </div>
            <div className="space-y-1">
              {inboundReferencingArtifacts.map((consumer) => {
                const visual = ARTIFACT_KIND_VISUALS[normalizeArtifactKind(consumer.kind)];
                return (
                  <button
                    key={consumer.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenArtifactTab(project.id, consumer.id);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] bg-white px-3 py-2 text-left text-[13px] font-medium text-[#15171d] shadow-2xs transition-colors hover:bg-[#eef3ff] hover:text-[#2864eb]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon icon={visual.icon} className="h-4 w-4 shrink-0 text-[#576379]" />
                      <span className="truncate">{consumer.title}</span>
                    </span>
                    <Icon icon="vibit-solid:chevron-right" className="h-3.5 w-3.5 shrink-0 text-[#8a93a4]" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-[14px] bg-[#f6f8fb] px-4 py-6 text-center text-[12.5px] text-[#6c7585]">
            {allowedTargetKinds.length === 0
              ? t('refs.leafTierNotice', { kind: t(ARTIFACT_KIND_VISUALS[sourceKind].labelKey) })
              : t('refs.noAvailableTargets')}
          </div>
        )}

        {/* Footer: [取消] + [保存关联] */}
        <div className="mt-3 flex items-center justify-end gap-2.5 border-t border-[#eef0f5] pt-4">
          <button
            type="button"
            disabled={saving || syncing}
            onClick={() => setOpen(false)}
            className="h-9 cursor-pointer rounded-[10px] bg-[#f3f5f9] px-4 text-[13px] font-medium text-[#2b3342] transition-all duration-140 hover:bg-[#e9edf4] active:scale-[0.98] disabled:opacity-45"
          >
            {t('common.cancel')}
          </button>
          {candidateRows.length > 0 && !locked ? (
            <button
              type="button"
              disabled={saving || syncing || busy}
              onClick={() => void handleSaveLinks()}
              className="h-9 cursor-pointer rounded-[10px] bg-[#15171c] px-4 text-[13px] font-medium text-white transition-all duration-140 hover:bg-[#2a2e38] active:scale-[0.98] disabled:opacity-40"
            >
              {saving ? t('common.saving') : isZh ? '保存关联' : 'Save Links'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      {variant === 'icon' ? (
        <Tooltip>
          <TooltipTrigger asChild>{triggerButton}</TooltipTrigger>
          <TooltipContent>{t('refs.buttonLabel')}</TooltipContent>
        </Tooltip>
      ) : (
        triggerButton
      )}
      {modalNode
        ? typeof document !== 'undefined'
          ? createPortal(modalNode, document.body)
          : modalNode
        : null}
    </>
  );
};
