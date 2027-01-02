import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import type {
  MotionCompositionOutline,
  MotionInspectResult,
  MotionRenderFormat,
  MotionRenderQuality,
} from '@antielement/shared';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Switch } from '../../components/ui/switch';
import { useI18n } from '../../i18n';
import { MotionRenderReleasesSection } from './MotionRenderReleasesSection';
import {
  MOTION_FPS_OPTIONS,
  MOTION_RENDER_FORMATS,
  MOTION_RENDER_QUALITIES,
  type MotionThreeVersionRenderModel,
} from './motionTypes';

export interface MotionRenderPanelProps {
  renderModel: MotionThreeVersionRenderModel;
  compositions: readonly MotionCompositionOutline[];
  activeCompositionId: string;
  width: number;
  height: number;
  defaultFps: number;
  durationSec?: number;
  inspectResult: MotionInspectResult | null;
  locked: boolean;
  busy: boolean;
  getPreviewAssetUrl: (relPath: string) => string;
  onOpenToolchainDialog?: () => void;
  onInspect: (visualSweep: boolean) => Promise<void>;
  onStartRender: (params: {
    compositionId?: string;
    format: MotionRenderFormat;
    quality: MotionRenderQuality;
    fps: number;
    audioCodec?: 'aac' | 'pcm_s24le';
    pinReleaseOnComplete?: boolean;
    releaseLabel?: string;
  }) => Promise<void>;
  onCancelRender: (jobId: string) => Promise<void>;
  onPinRelease: (jobId: string | undefined, label: string) => Promise<void>;
  onRestoreRelease: (releaseId: string, label: string) => Promise<void>;
}

const PICK_CLS =
  'flex h-[31px] w-full min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12.5px] font-[480] text-[#181e29] transition-all hover:bg-[#e5e9f2] disabled:pointer-events-none disabled:opacity-50';

export const MotionRenderPanel: React.FC<MotionRenderPanelProps> = ({
  renderModel,
  compositions,
  activeCompositionId,
  width,
  height,
  defaultFps,
  durationSec = 12,
  locked,
  busy,
  getPreviewAssetUrl,
  onOpenToolchainDialog,
  onStartRender,
  onCancelRender,
  onPinRelease,
  onRestoreRelease,
}) => {
  const { t } = useI18n();
  const [format, setFormat] = useState<MotionRenderFormat>('mp4');
  const [quality, setQuality] = useState<MotionRenderQuality>('high');
  const [fps, setFps] = useState<number>(defaultFps || 30);
  const [scopeCompId, setScopeCompId] = useState<string>('__root__');
  const [usePcmAudio, setUsePcmAudio] = useState(false);
  const [autoPinRelease, setAutoPinRelease] = useState(false);
  const [autoReleaseLabel, setAutoReleaseLabel] = useState('');

  const [formatOpen, setFormatOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [fpsOpen, setFpsOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);

  const activeJob = renderModel.activeSnapshot?.job ?? null;

  const activeComp =
    compositions.find((c) => c.compositionId === activeCompositionId) ??
    compositions.find((c) => c.isRoot) ??
    compositions[0];
  const compTitle = activeComp?.isRoot
    ? t('motion.rootComposition')
    : activeComp?.title || activeCompositionId;
  const effectiveDuration = activeComp?.durationSec ?? durationSec;

  const qualityLabel = (q: MotionRenderQuality) =>
    q === 'high'
      ? t('motion.qualityHigh')
      : q === 'standard'
        ? t('motion.qualityStandard')
        : t('motion.qualityDraft');

  const currentFormatObj =
    MOTION_RENDER_FORMATS.find((f) => f.id === format) ?? MOTION_RENDER_FORMATS[0]!;

  return (
    <div className="ae-scroll-y flex min-h-0 flex-1 flex-col overflow-y-auto pt-3 text-[12px]">
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-slate-900/[0.06] pb-3.5">
        <div className="min-w-0">
          <b className="block truncate text-[14.5px] font-[650] tracking-[-0.01em] text-[#151923]">
            {t('motion.renderHeaderTitle')}
          </b>
          <small className="mt-0.5 block truncate text-[11.5px] text-[#858ea0] tabular-nums">
            {compTitle} · {width} × {height} · {effectiveDuration.toFixed(1)}s · rev #
            {renderModel.workingSource.revision}
          </small>
        </div>

        {onOpenToolchainDialog ? (
          <button
            type="button"
            onClick={onOpenToolchainDialog}
            className="inline-flex h-[26px] shrink-0 cursor-pointer items-center rounded-[7px] bg-[#eceff6] px-[9px] text-[11.3px] font-[540] text-[#4f596d] transition-colors hover:bg-[#e2e7f1] hover:text-[#151923]"
          >
            {t('motion.engineSettings')}
          </button>
        ) : null}
      </div>

      {/* Section 1: Output Settings (`输出设置`) */}
      <section className="shrink-0 border-b border-slate-900/[0.06] py-[15px]">
        <div className="mb-[11px] text-[13px] font-[620] tracking-[-0.005em] text-[#151923]">
          {t('motion.renderSecSettings')}
        </div>

        <div className="flex flex-col gap-2 pl-2.5">
          <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] font-[450] text-[#7c8494]">
              {t('motion.renderRowFormat')}
            </span>
            <Popover open={formatOpen} onOpenChange={setFormatOpen}>
              <PopoverTrigger asChild>
                <button type="button" disabled={busy} className={PICK_CLS}>
                  <span className="truncate">{currentFormatObj.label}</span>
                  <Icon
                    icon="vibit-solid:chevron-down"
                    className="h-3.5 w-3.5 shrink-0 text-[#858e9e]"
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-56 rounded-[11px] p-1.5">
                {MOTION_RENDER_FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFormat(f.id);
                      setFormatOpen(false);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] ${
                      f.id === format
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span>{f.label}</span>
                    {f.id === format ? (
                      <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                    ) : null}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] font-[450] text-[#7c8494]">
              {t('motion.renderRowSpec')}
            </span>

            <Popover open={qualityOpen} onOpenChange={setQualityOpen}>
              <PopoverTrigger asChild>
                <button type="button" disabled={busy} className={PICK_CLS}>
                  <span className="truncate">{qualityLabel(quality)}</span>
                  <Icon
                    icon="vibit-solid:chevron-down"
                    className="h-3.5 w-3.5 shrink-0 text-[#858e9e]"
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-40 rounded-[11px] p-1.5">
                {MOTION_RENDER_QUALITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setQuality(q);
                      setQualityOpen(false);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] ${
                      q === quality
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span>{qualityLabel(q)}</span>
                    {q === quality ? (
                      <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                    ) : null}
                  </button>
                ))}
              </PopoverContent>
            </Popover>

            <Popover open={fpsOpen} onOpenChange={setFpsOpen}>
              <PopoverTrigger asChild>
                <button type="button" disabled={busy} className={`${PICK_CLS} tabular-nums`}>
                  <span>{fps} fps</span>
                  <Icon
                    icon="vibit-solid:chevron-down"
                    className="h-3.5 w-3.5 shrink-0 text-[#858e9e]"
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-32 rounded-[11px] p-1.5">
                {MOTION_FPS_OPTIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setFps(f);
                      setFpsOpen(false);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] tabular-nums ${
                      f === fps
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span>{f} fps</span>
                    {f === fps ? <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" /> : null}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>

          {compositions.length > 1 ? (
            <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-2">
              <span className="text-[12px] font-[450] text-[#7c8494]">
                {t('motion.renderScope')}
              </span>
              <Popover open={scopeOpen} onOpenChange={setScopeOpen}>
                <PopoverTrigger asChild>
                  <button type="button" disabled={busy} className={PICK_CLS}>
                    <span className="truncate">
                      {scopeCompId === '__root__'
                        ? t('motion.renderScopeRoot')
                        : compositions.find((c) => c.compositionId === scopeCompId)?.title ||
                          scopeCompId}
                    </span>
                    <Icon
                      icon="vibit-solid:chevron-down"
                      className="h-3.5 w-3.5 shrink-0 text-[#858e9e]"
                    />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-56 rounded-[11px] p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setScopeCompId('__root__');
                      setScopeOpen(false);
                    }}
                    className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] ${
                      scopeCompId === '__root__'
                        ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                        : 'text-[#222937] hover:bg-[#f3f5f9]'
                    }`}
                  >
                    <span>{t('motion.renderScopeRoot')}</span>
                    {scopeCompId === '__root__' ? (
                      <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                    ) : null}
                  </button>
                  {compositions
                    .filter((c) => !c.isRoot)
                    .map((c) => (
                      <button
                        key={c.compositionId}
                        type="button"
                        onClick={() => {
                          setScopeCompId(c.compositionId);
                          setScopeOpen(false);
                        }}
                        className={`flex h-[30px] w-full cursor-pointer items-center justify-between rounded-[7.5px] px-2.5 text-[12px] ${
                          scopeCompId === c.compositionId
                            ? 'bg-[#e9f0ff] font-[560] text-[#2864eb]'
                            : 'text-[#222937] hover:bg-[#f3f5f9]'
                        }`}
                      >
                        <span className="truncate">{c.title || c.compositionId}</span>
                        {scopeCompId === c.compositionId ? (
                          <Icon icon="vibit-solid:check" className="h-3.5 w-3.5" />
                        ) : null}
                      </button>
                    ))}
                </PopoverContent>
              </Popover>
            </div>
          ) : null}

          {format === 'mov-prores4444' ? (
            <label className="mt-0.5 flex min-h-[28px] items-center justify-between gap-2 text-[12px] text-[#384152]">
              <span className="truncate">{t('motion.renderPcmAudio')}</span>
              <Switch checked={usePcmAudio} onCheckedChange={setUsePcmAudio} />
            </label>
          ) : null}

          <label className="mt-0.5 flex min-h-[28px] items-center justify-between gap-2 text-[12px] text-[#384152]">
            <span className="truncate">{t('motion.renderAutoPinShort')}</span>
            <Switch checked={autoPinRelease} onCheckedChange={setAutoPinRelease} />
          </label>

          {autoPinRelease ? (
            <input
              type="text"
              placeholder={t('motion.renderReleaseLabelPlaceholder')}
              value={autoReleaseLabel}
              onChange={(e) => setAutoReleaseLabel(e.target.value)}
              className="h-[31px] w-full rounded-[8.5px] bg-[#eceff6] px-2.5 text-[12px] text-[#181e29] outline-none focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb]"
            />
          ) : null}
        </div>

        <button
          type="button"
          disabled={busy || Boolean(activeJob)}
          onClick={() =>
            void onStartRender({
              ...(scopeCompId !== '__root__' ? { compositionId: scopeCompId } : {}),
              format,
              quality,
              fps,
              ...(format === 'mov-prores4444' && usePcmAudio ? { audioCodec: 'pcm_s24le' } : {}),
              ...(autoPinRelease
                ? {
                    pinReleaseOnComplete: true,
                    releaseLabel:
                      autoReleaseLabel.trim() ||
                      `v${renderModel.workingSource.revision}-${format}`,
                  }
                : {}),
            })
          }
          className="mt-3 ml-2.5 inline-flex h-[35px] w-[calc(100%-10px)] cursor-pointer items-center justify-center rounded-[9.5px] bg-[#2864eb] text-[12.5px] font-semibold text-white shadow-[0_3px_10px_-3px_rgba(40,100,235,0.4)] transition-colors hover:bg-[#2257cf] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t('motion.renderStartBtn')}
        </button>

        {activeJob ? (
          <div
            data-render-version="active-snapshot"
            className="mt-2.5 ml-2.5 rounded-[10.5px] bg-[#eef1f7] px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-[11.5px] font-[540] text-[#2b3446]">
              <span>
                {t('motion.renderActiveRunning')} · rev #{activeJob.revision}
              </span>
              <code className="font-mono text-[11px] font-[620] text-[#2864eb] tabular-nums">
                {activeJob.renderedFrames !== undefined && activeJob.totalFrames
                  ? `${activeJob.renderedFrames}/${activeJob.totalFrames}f`
                  : `${Math.round((activeJob.progressRatio ?? 0) * 100)}%`}
              </code>
            </div>
            <div className="my-[7px] h-[4.5px] overflow-hidden rounded-full bg-[#dce2ee]">
              <i
                style={{
                  width: `${Math.max(4, Math.min(100, Math.round((activeJob.progressRatio ?? 0) * 100)))}%`,
                }}
                className="block h-full rounded-full bg-[#2864eb] transition-all duration-200"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <small className="truncate text-[10.8px] text-[#818a9c]">
                {t('motion.renderActiveBgHint')}
              </small>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onCancelRender(activeJob.jobId)}
                className="shrink-0 cursor-pointer text-[11px] font-[560] text-[#596377] hover:text-[#151923]"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <MotionRenderReleasesSection
        renderModel={renderModel}
        locked={locked}
        busy={busy}
        getPreviewAssetUrl={getPreviewAssetUrl}
        onPinRelease={onPinRelease}
        onRestoreRelease={onRestoreRelease}
      />
    </div>
  );
};
