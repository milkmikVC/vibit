import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { animatedIconSvg, type IconAnimation } from '@antielement/shared';
import { useWorkbenchText } from '../workbenchMessages';
import { copyTextToClipboard } from '../sharedWorkbenchTypes';
import { CANDIDATE_COMPARE_SIZES, downloadIconSvgFile, type NormalizedIconEntry } from './iconHelpers';
import { IconPreviewGraphic } from './CandidateReviewStage';

type TileProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  item: NormalizedIconEntry;
  children: (svg: string) => React.ReactNode;
};

/** Only materialize the clip on demand. Large icon sets stay static at rest. */
export function IconTileButton({ item, children, onClick, ...props }: TileProps) {
  const { wt } = useWorkbenchText();
  const id = useId();
  const [playing, setPlaying] = useState<IconAnimation>();
  const play = (trigger: 'hover' | 'click') => {
    if (!item.animations.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const clip = item.animations.find(a => a.trigger === trigger) ?? (trigger === 'hover' ? item.animations[0] : undefined);
    if (clip) setPlaying(clip);
  };
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setPlaying(undefined), playing.durationMs + 40);
    return () => window.clearTimeout(timer);
  }, [playing]);
  const svg = useMemo(() => playing && item.animations.includes(playing)
    ? animatedIconSvg(item.currentSvg, playing, id, 'export')
    : item.currentSvg, [playing, item, id]);

  return (
    <button {...props}
      onPointerEnter={e => { if (e.pointerType !== 'touch') play('hover'); }}
      onFocus={e => { if (e.currentTarget.matches(':focus-visible')) play('hover'); }}
      onClick={e => { play('click'); onClick?.(e); }}
    >
      {item.animations.length > 0 && (
        <span
          className="absolute top-2 left-2 flex items-center gap-0.5 rounded-md bg-[#e8f0ff] px-1 py-0.5 text-[10px] font-semibold tabular-nums text-[#2864eb]"
          title={wt('wb.icon.motionCount', { count: item.animations.length })}
        >
          <Icon icon="vibit-solid:play" className="size-2.5 fill-current" />{item.animations.length}
        </span>
      )}
      {children(svg)}
    </button>
  );
}

interface PreviewProps {
  icon: NormalizedIconEntry;
  primaryColor: string;
  accentColor: string;
  isDarkSurface: boolean;
  showBlueprintGuides: boolean;
  prompt?: string;
  onNotify?: (message: string) => void;
}

export function IconMotionPreview({
  icon, primaryColor, accentColor, isDarkSurface, showBlueprintGuides, prompt, onNotify,
}: PreviewProps) {
  const { wt } = useWorkbenchText();
  const uid = useId();
  const stage = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const [time, setTime] = useState(0);
  const position = useRef(0);
  const seek = (ms: number) => {
    position.current = ms;
    setTime(Math.round(ms));
  };
  const clip = icon.animations.find(c => c.id === selected);
  const samples = useMemo(() => {
    const render = (size: number) => (
      <IconPreviewGraphic size={size} isRasterDataUri={icon.isRasterDataUri}
        svg={clip ? animatedIconSvg(icon.currentSvg, clip, uid + 'size' + size, 'preview') : icon.currentSvg}
        primaryColor={primaryColor} accentColor={accentColor} />
    );
    return { hero: render(112), strip: CANDIDATE_COMPARE_SIZES.map(px => (
      <div key={px} className="flex flex-col items-center gap-1.5">
        <div className="grid h-12 place-items-center">{render(px)}</div>
        <small className="font-mono text-[11px] tabular-nums text-[#7a8292]">{px}</small>
      </div>
    )) };
  }, [clip, icon.currentSvg, icon.isRasterDataUri, primaryColor, accentColor, uid]);

  // A paused native SVG clock lets the small inspector seek the same file that we export.
  useLayoutEffect(() => {
    if (!clip) return;
    stage.current?.querySelectorAll<SVGSVGElement>('[data-icon-sample] svg').forEach(svg => {
      if (!svg.animationsPaused()) svg.pauseAnimations();
      svg.setCurrentTime(time / 1000);
    });
  }, [samples, clip, time]);
  useEffect(() => {
    if (!playing || !clip) return;
    let previous = performance.now();
    let request: number;
    const tick = (now: number) => {
      seek(Math.min(clip.durationMs, position.current + Math.max(0, now - previous) * (slow ? .5 : 1)));
      previous = now;
      if (position.current >= clip.durationMs) setPlaying(false);
      else request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, slow, clip]);

  const choose = (next?: IconAnimation) => {
    setSelected(next?.id ?? null);
    seek(0);
    setPlaying(Boolean(next));
  };
  const toggle = () => {
    if (!clip) return;
    if (time >= clip.durationMs) seek(0);
    setPlaying(!playing);
  };
  const copyPrompt = async () => {
    if (prompt && await copyTextToClipboard(prompt)) onNotify?.(wt('wb.common.copiedPrompt'));
  };
  const tab = (active: boolean) => 'max-w-full cursor-pointer truncate rounded-[8px] px-2.5 py-1.5 text-[12px] font-medium ' +
    (active ? 'bg-[#2864eb] text-white' : 'bg-[#e9edf4] text-[#525e72] hover:bg-[#dfe7f4] dark:bg-surface-elevated dark:text-foreground');

  return (
    <div ref={stage} className="shrink-0">
      <div
        className={`relative grid aspect-square w-full shrink-0 place-items-center overflow-hidden rounded-[16px] border shadow-[0_2px_7px_-2px_rgba(15,26,48,0.035)] ${
          isDarkSurface ? 'border-white/10 bg-[#161a24]' : 'border-[#e7ebf3] bg-white'
        }`}
        style={
          showBlueprintGuides
            ? {
                backgroundImage:
                  'radial-gradient(circle, rgba(40,100,235,0.16) 0.85px, transparent 1px)',
                backgroundSize: '14px 14px',
                backgroundPosition: 'center',
              }
            : undefined
        }
      >
        {showBlueprintGuides ? (
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-[#b9cdf5]"
          >
            {/* Corner-to-corner diagonals & center crosshairs */}
            <line x1="0" y1="0" x2="100" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="100" y1="0" x2="0" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="50" y1="0" x2="50" y2="100" stroke="currentColor" strokeWidth="0.4" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" strokeWidth="0.4" />
            {/* Full-bleed keyline grid rails */}
            <line x1="25" y1="0" x2="25" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="75" y1="0" x2="75" y2="100" stroke="currentColor" strokeWidth="0.45" />
            <line x1="0" y1="25" x2="100" y2="25" stroke="currentColor" strokeWidth="0.45" />
            <line x1="0" y1="75" x2="100" y2="75" stroke="currentColor" strokeWidth="0.45" />
            {/* Outer & dashed inner keyline circles */}
            <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="0.48" />
            <circle
              cx="50"
              cy="50"
              r="21"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.45"
              strokeDasharray="1.8 1.8"
            />
          </svg>
        ) : null}

        <div className="relative z-10" data-icon-sample="hero">{samples.hero}</div>
        {clip && (
          <>
            <span className="absolute top-3 left-3 rounded-md bg-[#2864eb]/10 px-2 py-1 text-[11px] font-medium text-[#4982f0]">
              {wt(`wb.icon.${clip.trigger}`)}
            </span>
            <button type="button" aria-label={wt('wb.icon.motionDownload')} title={wt('wb.icon.motionDownload')}
              className="absolute top-3 right-3 cursor-pointer text-[#8793a7] hover:text-[#2864eb]"
              onClick={() => downloadIconSvgFile(animatedIconSvg(icon.currentSvg, clip, uid, 'export'),
                icon.name + '-' + clip.id, primaryColor, accentColor)}>
              <Icon icon="vibit-solid:download" className="size-4" />
            </button>
          </>
        )}
      </div>
      {(icon.animations.length > 0 || prompt) && (
        <section className="mt-3" aria-label={wt('wb.icon.motion')}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <strong className="text-[12.5px] font-semibold">{wt('wb.icon.motion')}</strong>
            {prompt && <button type="button" onClick={copyPrompt}
              className="flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-[#2864eb]">
              <Icon icon="vibit-solid:spark" className="size-3.5" />{wt('wb.icon.motionPrompt')}
            </button>}
          </div>
          {icon.animations.length ? (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" aria-pressed={!clip} className={tab(!clip)} onClick={() => choose()}>
                {wt('wb.icon.motionStatic')}
              </button>
              {icon.animations.map(c => (
                <button type="button" key={c.id} aria-pressed={c === clip} className={tab(c === clip)}
                  title={c.label + ' · ' + wt(`wb.icon.${c.trigger}`) + ' · ' + c.durationMs + ' ms · ' + c.id}
                  onClick={() => choose(c)}>{c.label}</button>
              ))}
            </div>
          ) : <p className="text-[12px] text-[#747f93]">{wt('wb.icon.motionEmpty')}</p>}
          {clip && (
            <div className="mt-3 flex h-7 items-center gap-2 text-[11px] text-[#65728a] dark:text-muted-foreground">
              <button type="button" onClick={toggle} className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full bg-[#2864eb] text-white"
                aria-label={wt(playing ? 'wb.icon.motionPause' : time >= clip.durationMs ? 'wb.icon.motionReplay' : 'wb.icon.motionPlay')}>
                <Icon icon={playing ? 'lucide:pause' : time >= clip.durationMs ? 'vibit-solid:refresh' : 'vibit-solid:play'} className="size-3.5" />
              </button>
              <input type="range" min={0} max={clip.durationMs} step={1} value={time} aria-label={wt('wb.icon.motionSeek')}
                onChange={e => { setPlaying(false); seek(e.currentTarget.valueAsNumber); }}
                className="h-1 min-w-0 flex-1 cursor-pointer accent-[#2864eb]" />
              <span className="font-mono tabular-nums">{(time / 1000).toFixed(2)} / {(clip.durationMs / 1000).toFixed(2)}s</span>
              <button type="button" aria-label={wt('wb.icon.motionSlow')} aria-pressed={slow} onClick={() => setSlow(!slow)}
                className="h-6 w-9 cursor-pointer rounded-md bg-[#e9edf4] font-semibold text-[#4c5b75] aria-pressed:text-[#2864eb]">{slow ? '0.5×' : '1×'}</button>
            </div>
          )}
        </section>
      )}
      <div data-icon-sample="sizes" className="flex items-end justify-between border-b border-[#e8ebf2] px-1 pt-5 pb-5 dark:border-border">{samples.strip}</div>
    </div>
  );
}
