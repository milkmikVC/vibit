import React from 'react';
import { Icon } from '@iconify/react';
import { useI18n } from '../i18n';
import type { ExtendedArtifactKind, PolymorphicArtifactMeta } from '../workbenches/types';

function svgToSafeDataUri(rawSvg?: string): string | null {
  if (!rawSvg || typeof rawSvg !== 'string') return null;
  const trimmed = rawSvg.trim();
  if (!trimmed.startsWith('<svg')) return null;
  const withXmlns = trimmed.includes('xmlns=')
    ? trimmed
    : trimmed.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return `data:image/svg+xml;utf8,${encodeURIComponent(withXmlns)}`;
}

function formatDurationClock(durationSec?: number): string {
  const safe = typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
    ? Math.round(durationSec)
    : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DEFAULT_PALETTE_STRIPS = [
  '#101e42',
  '#2864eb',
  '#83b0ff',
  '#d4e4ff',
  '#e2dcff',
  '#aa9bf1',
  '#8adfc9',
  '#d9f6ec',
] as const;

const DS_AZURE_SCALE = [
  '#DBEAFE',
  '#C2DBFF',
  '#94C0FF',
  '#609BFF',
  '#397AFF',
  '#2864EB',
  '#1E4ED4',
  '#1E3FA8',
  '#1B3683',
  '#132354',
] as const;

const FALLBACK_ICON_GRID: readonly string[] = [
  'heroicons:squares-2x2',
  'heroicons:rectangle-stack',
  'lucide:sparkles',
  'lucide:type',
  'lucide:pipette',
  'lucide:circle-dot',
  'lucide:film',
  'lucide:message-circle',
  'lucide:pencil',
  'lucide:mouse-pointer-2',
  'lucide:sliders-horizontal',
  'lucide:play',
  'heroicons:folder',
  'lucide:hand',
  'lucide:scan',
];

const VibitMarkSvg: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="currentColor" fillOpacity="0.14" />
    <path
      d="M7.2 8.2L11.35 16.4C11.62 16.93 12.38 16.93 12.65 16.4L16.8 8.2"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="16.9" cy="7.6" r="1.5" fill="currentColor" />
  </svg>
);

export const ArtifactBespokeCover: React.FC<{
  kind: Exclude<ExtendedArtifactKind, 'design'>;
  artifact: PolymorphicArtifactMeta;
  compact?: boolean;
}> = ({ kind, artifact, compact = false }) => {
  const { t } = useI18n();
  const summary = artifact.summary;

  if (kind === 'palette') {
    const palSummary = summary?.kind === 'palette' ? summary : null;
    const colors =
      palSummary && palSummary.primaryColors.length > 0
        ? palSummary.primaryColors.slice(0, 8)
        : DEFAULT_PALETTE_STRIPS;
    const isEmpty = Boolean(palSummary && palSummary.tokenCount === 0 && palSummary.primaryColors.length === 0);
    return (
      <div className="relative h-full w-full bg-[#eff3fc]">
        <div className={`absolute inset-0 flex ${isEmpty ? 'opacity-65' : ''}`}>
          {colors.map((hex, idx) => (
            <i
              key={`${hex}-${idx}`}
              className="block h-full flex-1"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'font') {
    const fontSummary = summary?.kind === 'font' ? summary : null;
    if (compact) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#f5f3f0] font-serif text-[16px] font-normal tracking-tight text-[#242326]">
          A<span className="ml-0.5 inline-block -skew-x-[9deg]">a</span>
        </div>
      );
    }
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#f5f3f0] px-4 text-[#242326] select-none">
        <div className="-mt-1 text-center">
          <span className="block font-serif text-[82px] leading-none font-normal tracking-[-0.04em] sm:text-[90px]">
            A<span className="ml-1.5 inline-block -skew-x-[9deg]">a</span>
          </span>
          <div className="mx-auto mt-2 max-w-[220px] truncate text-[12px] tracking-[0.03em] text-[#65615e]">
            {fontSummary?.family || artifact.title}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'icon') {
    const iconSummary = summary?.kind === 'icon' ? summary : null;
    if (compact) {
      return (
        <div
          className="flex h-full w-full items-center justify-center text-[#252b37]"
          style={{ background: 'linear-gradient(132deg, #f7f8fa, #f0f2f6)' }}
        >
          <Icon icon="lucide:sparkles" className="h-4 w-4" />
        </div>
      );
    }
    const svgs = (iconSummary?.previewSvgs ?? []).slice(0, 15);
    const hasCustomIcons = svgs.length > 0;
    const cells = Array.from({ length: 15 }, (_, idx) => ({
      uri: svgToSafeDataUri(svgs[idx]),
      fallbackIcon: FALLBACK_ICON_GRID[idx % FALLBACK_ICON_GRID.length]!,
    }));
    return (
      <div
        className="relative flex h-full w-full items-center justify-center"
        style={{ background: 'linear-gradient(132deg, #f7f8fa, #f0f2f6)' }}
      >
        <div className="grid h-[69%] w-[80%] grid-cols-5 grid-rows-3 place-items-center text-[#252b37]">
          {cells.map((cell, idx) =>
            cell.uri ? (
              <img
                key={idx}
                src={cell.uri}
                alt=""
                draggable={false}
                className="h-[22px] w-[22px] object-contain select-none"
              />
            ) : (
              <Icon
                key={idx}
                icon={cell.fallbackIcon}
                className={`h-[21px] w-[21px] ${hasCustomIcons ? 'opacity-25' : 'opacity-80'}`}
              />
            ),
          )}
        </div>
        {iconSummary?.pendingCandidates ? (
          <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-[#eef3ff] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-[#2864eb]">
            {t('home.coverCandidatesBadge', { count: iconSummary.pendingCandidates })}
          </span>
        ) : null}
      </div>
    );
  }

  if (kind === 'logo') {
    const logoSummary = summary?.kind === 'logo' ? summary : null;
    const primaryUri = svgToSafeDataUri(logoSummary?.primarySvg);
    if (compact) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#f2f6ff] text-[#2864eb]">
          {primaryUri ? (
            <img src={primaryUri} alt="" draggable={false} className="h-5 w-5 object-contain" />
          ) : (
            <VibitMarkSvg className="h-4.5 w-4.5" />
          )}
        </div>
      );
    }
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#f2f6ff] select-none">
        <div className="relative grid aspect-square w-[30%] place-items-center text-[#8baefa]">
          <span className="pointer-events-none absolute h-full w-[180%] border-y border-[#8baefa]/50" />
          <span className="pointer-events-none absolute h-[161%] w-full border-x border-[#8baefa]/50" />
          <span className="pointer-events-none absolute h-full w-full rounded-full border border-dashed border-[#8baefa]/55" />
          <i className="pointer-events-none absolute -top-[3px] -left-[3px] z-[1] h-[5.5px] w-[5.5px] border border-[#8baefa] bg-white" />
          <i className="pointer-events-none absolute -top-[3px] -right-[3px] z-[1] h-[5.5px] w-[5.5px] border border-[#8baefa] bg-white" />
          <i className="pointer-events-none absolute -right-[3px] -bottom-[3px] z-[1] h-[5.5px] w-[5.5px] border border-[#8baefa] bg-white" />
          <i className="pointer-events-none absolute -bottom-[3px] -left-[3px] z-[1] h-[5.5px] w-[5.5px] border border-[#8baefa] bg-white" />
          {primaryUri ? (
            <img
              src={primaryUri}
              alt=""
              draggable={false}
              className="relative z-[1] max-h-[82%] max-w-[82%] object-contain"
            />
          ) : (
            <VibitMarkSvg className="relative z-[1] h-[68%] w-[68%] text-[#2864eb]" />
          )}
        </div>
      </div>
    );
  }

  if (kind === 'design-system') {
    if (compact) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#182034] text-[10.5px] font-semibold tracking-tight text-white">
          DS
        </div>
      );
    }
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#182034] text-white select-none">
        <div className="flex h-[70%] w-[80%] flex-col items-start justify-between text-left">
          <span className="inline-flex items-center gap-1.5 text-[14px] leading-none font-semibold tracking-[-0.03em] text-white/95">
            <VibitMarkSvg className="h-4 w-4 text-white" />
            <span>vibit</span>
          </span>
          <div className="w-full min-w-0">
            <b className="block truncate text-[21px] leading-[1.2] font-medium tracking-[-0.025em] text-white">
              {artifact.title || 'Design System'}
            </b>
            <small className="mt-1 block text-[11.5px] text-[#b8c1d6]">
              {t('home.coverDsSubtitle')}
            </small>
          </div>
          <div className="flex h-[10px] w-full overflow-hidden rounded-[3px]">
            {DS_AZURE_SCALE.map((hex) => (
              <i key={hex} className="block h-full flex-1" style={{ backgroundColor: hex }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // kind === 'motion'
  const motionSummary = summary?.kind === 'motion' ? summary : null;
  const width = motionSummary?.width ?? 1920;
  const height = motionSummary?.height ?? 1080;
  const fps = motionSummary?.fps ?? 30;
  const durationSec = motionSummary?.durationSec ?? 12;
  const sceneCount = motionSummary?.sceneCount ?? 1;
  const revision = motionSummary?.revision ?? 1;

  if (compact) {
    return (
      <div
        className="flex h-full w-full items-center justify-center text-white"
        style={{ background: 'linear-gradient(138deg, #111423 0%, #191c34 54%, #262146 100%)' }}
      >
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/15 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]">
          <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-2.5 w-2.5 text-[#e2ddff]">
            <path d="M7 5.5v13l11-6.5-11-6.5z" />
          </svg>
        </span>
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden px-[15px] pt-[13px] pb-[12px] text-white select-none"
      style={{ background: 'linear-gradient(138deg, #111423 0%, #191c34 54%, #262146 100%)' }}
    >
      <svg
        viewBox="0 0 360 200"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="ae-motion-glow" cx="72%" cy="28%" r="65%">
            <stop offset="0%" stopColor="#3b78ff" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#7c5cff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#111423" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="200" fill="url(#ae-motion-glow)" />
        <path
          d="M-20 148 C 68 92, 146 176, 232 118 S 332 64, 388 92"
          stroke="#6d9bff"
          strokeOpacity="0.26"
          strokeWidth="1.4"
        />
        <path
          d="M-20 166 C 82 114, 162 188, 248 132 S 338 82, 390 108"
          stroke="#b6a4ff"
          strokeOpacity="0.18"
          strokeWidth="1.1"
        />
      </svg>

      <div className="relative z-[1] flex items-center justify-between text-[11px] text-[#e8ecff]/80">
        <span className="rounded-[6px] bg-white/10 px-2 py-0.5 font-mono text-[10.5px] tracking-[-0.01em] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.11)]">
          {width}×{height} · {fps}fps
        </span>
        <span className="font-mono text-[10.5px] tabular-nums">
          {formatDurationClock(durationSec)}
        </span>
      </div>

      <div className="relative z-[1] my-auto flex items-center gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.13] text-[#e2ddff] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22),0_6px_16px_rgba(8,10,22,0.28)] backdrop-blur-sm">
          <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-3.5 w-3.5">
            <path d="M7 5.5v13l11-6.5-11-6.5z" />
          </svg>
        </span>
        <div className="flex min-w-0 flex-col text-left leading-[1.14]">
          <strong className="truncate text-[16px] font-semibold tracking-[-0.02em] text-white">
            {artifact.title}
          </strong>
          <em className="font-serif text-[16px] italic text-[#c8d7ff]">just vibe it.</em>
        </div>
      </div>

      <div className="relative z-[1] flex items-center justify-between text-[10.5px] text-[#e8ecff]/75">
        <code className="font-mono">rev #{revision}</code>
        <span className="tabular-nums">{t('home.coverMotionScenes', { count: sceneCount })}</span>
      </div>
    </div>
  );
};
