import React, { useCallback, useEffect, useId, useMemo, useRef } from 'react';
import type { ArtifactKind } from '@antielement/shared';
import {
  VIBIT_RAIL_MOTION_ART,
  VIBIT_RAIL_STATIC_PATHS,
  type VibitRailIconName,
} from '../lib/vibitRailMotionData.generated';

export type { VibitRailIconName };

const RAIL_DURATIONS: Record<VibitRailIconName, number> = {
  library: 720,
  canvas: 930,
  system: 800,
  icons: 910,
  type: 1160,
  palette: 860,
  logo: 910,
  motion: 820,
};

export function kindToVibitRailIconName(
  kind: ArtifactKind | 'all' | 'library',
): VibitRailIconName {
  switch (kind) {
    case 'all':
    case 'library':
      return 'library';
    case 'design':
      return 'canvas';
    case 'design-system':
      return 'system';
    case 'icon':
      return 'icons';
    case 'font':
      return 'type';
    case 'palette':
      return 'palette';
    case 'logo':
      return 'logo';
    case 'motion':
      return 'motion';
  }
}

const clamp = (x: number): number => Math.max(0, Math.min(1, x));
const smooth = (x: number): number => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (x: number, a: number, b: number): number => smooth((x - a) / (b - a));
const wave = (x: number, a: number, b: number, c: number): number =>
  step(x, a, b) - step(x, b, c);

const P = (d: string, attrs = ''): string =>
  attrs ? `<path d="${d}" ${attrs}/>` : `<path d="${d}"/>`;
const G = (tr: string, shape: string, attrs = ''): string =>
  attrs ? `<g transform="${tr}" ${attrs}>${shape}</g>` : `<g transform="${tr}">${shape}</g>`;
const move = (x: number, y = 0): string => `translate(${x} ${y})`;
const turn = (a: number, x = 12, y = 12): string => `rotate(${a} ${x} ${y})`;
const scale = (s: number, x = 12, y = 12): string => `${move(x, y)} scale(${s}) ${move(-x, -y)}`;
const mask = (
  id: string,
  black: string,
  positive = '<rect x="-6" y="-6" width="36" height="36" fill="white"/>',
): string =>
  `<mask id="${id}" maskUnits="userSpaceOnUse" x="-6" y="-6" width="36" height="36" style="mask-type:luminance" mask-type="luminance">${positive}<g fill="black">${black}</g></mask>`;
const masked = (id: string, shape: string): string => `<g mask="url(#${id})">${shape}</g>`;

function samplePen(t: number): [number, number] {
  const a = VIBIT_RAIL_MOTION_ART.curve;
  const k = clamp(t) * (a.length - 1);
  const i = Math.min(a.length - 2, Math.floor(k));
  const f = k - i;
  return [mix(a[i]![0], a[i + 1]![0], f), mix(a[i]![1], a[i + 1]![1], f)];
}

function renderLibrary(t: number, d: readonly string[]): string {
  const books = [d[1]! + d[3]!, d[2]!, d[0]!];
  const dx = [-0.25, 0, 0.2];
  const dy = [3.1, 3.7, 2.5];
  const ang = [-8, -2, 16];
  const px = [5, 11.2, 19.35];
  return books
    .map((s, i) => {
      const u = (t - i * 0.118) / 0.764;
      const beat = wave(u, 0, 0.315, 0.72);
      const settle = wave(u, 0.72, 0.817, 1);
      const rise = beat - 0.13 * settle;
      return G(
        `${move(dx[i]! * beat, -dy[i]! * rise)} ${turn(ang[i]! * (beat - 0.16 * settle), px[i]!, 19.6)}`,
        P(s),
      );
    })
    .join('');
}

function renderCanvasPen(t: number, id: string): string {
  const draw = step(t, 0.23, 0.68);
  const reach = wave(t, 0, 0.23, 0.36) + step(t, 0.23, 0.36) - step(t, 0.68, 0.99);
  const press = wave(t, 0, 0.19, 0.32);
  const erase = step(t, 0.6, 0.903);
  const pos = samplePen(draw);
  const point = `${move((pos[0] - 9.96) * reach, (pos[1] - 9.02) * reach)} ${turn(8 * press - 6 * Math.sin(draw * Math.PI), 9.96, 9.02)}`;
  const nib = G(point, P(VIBIT_RAIL_MOTION_ART.nib));
  const crop = `<clipPath id="${id}c"><rect transform="rotate(-45)" x="${-8 + 11.25 * erase}" y="9" width="${Math.max(0, 11.25 * (draw - erase))}" height="11"/></clipPath>`;
  return (
    `<defs>${crop}${mask(id, nib + P(VIBIT_RAIL_MOTION_ART.ink, `clip-path="url(#${id}c)"`), P(VIBIT_RAIL_MOTION_ART.base, 'fill="white"'))}</defs>` +
    masked(id, '<rect width="24" height="24" fill="currentColor"/>')
  );
}

function renderSystem(t: number, d: readonly string[]): string {
  const h = step(t, 0.055, 0.86);
  const wind = -0.026 * wave(t, 0, 0.11, 0.32) + 0.025 * wave(t, 0.65, 0.86, 1);
  const hw = h + wind;
  const a = ((hw - (hw > 0.5 ? 1 : 0)) * Math.PI) / 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = 0.574;
  const top = G(
    `${move(12, 6.82)} matrix(${[c, s * k, -s / k, c, 0, 0].join(' ')}) ${move(-12, -6.82)}`,
    P(d[0]!),
  );
  const side = (dir: -1 | 1): string => {
    const dx = c - dir * s;
    const dy = k * (s + dir * (c - 1));
    if (dx < 0.002) return '';
    const tr = `${move(12 - 9 * s, 12.68 + 9 * k * (c - 1))} matrix(${[dx, dy, 0, 1, 0, 0].join(' ')}) ${move(-12, -12.68)}`;
    return G(tr, P(d[dir > 0 ? 2 : 1]!));
  };
  const up = wave(t, 0, 0.46, 0.955);
  return G(`${move(0, -1.1 * up)} ${scale(1 + 0.045 * up)}`, top + side(-1) + side(1));
}

function renderShapes(t: number, d: readonly string[]): string {
  const rotate =
    360 * step(t, 0.051, 0.928) - 8 * wave(t, 0, 0.114, 0.25) + 5 * wave(t, 0.81, 0.92, 1);
  const lift = wave(t, 0, 0.246, 0.87);
  const xs = [6.56, 17.44, 17.44, 6.56];
  const ys = [6.56, 6.56, 17.44, 17.44];
  const spins = [32, 0, 18, -22];
  return d
    .map((s, i) => {
      const x = xs[i]!;
      const y = ys[i]!;
      const u = wave(t, 0.04 + i * 0.083, 0.22 + i * 0.083, 0.65 + i * 0.083);
      const tr = `${turn(rotate)} ${move((x - 12) * 0.032 * lift, (y - 12) * 0.032 * lift)} ${turn(-rotate + u * spins[i]!, x, y)} ${scale(1 - lift * 0.17 - u * 0.095, x, y)}`;
      return G(tr, P(s));
    })
    .join('');
}

function renderLetter(t: number): string {
  const at = [0, 0.288, 0.364, 0.654, 0.714, 0.893, 1];
  const keys = [0, 1, 1, 2, 2, 3, 0];
  let i = 0;
  while (i < keys.length - 2 && t > at[i + 1]!) i++;
  const q = step(t, at[i]!, at[i + 1]!);
  const a = VIBIT_RAIL_MOTION_ART.glyphs[keys[i]!]!;
  const b = VIBIT_RAIL_MOTION_ART.glyphs[keys[i + 1]!]!;
  const d = a
    .map(
      (loop, k) =>
        'M' +
        loop
          .map((x, j) => {
            let v = mix(x, b[k]![j]!, q);
            if (k === 0 && (i === 0 || i === 2)) {
              const n = Math.floor(j / 2);
              const u = n > 90 ? n - loop.length / 2 : n;
              const bowl = Math.exp(-(((u + 18) / 8) ** 2));
              const tip = Math.exp(-(((u + 1) / 7) ** 2));
              const light = i === 0 ? q : 1 - q;
              v +=
                4 *
                q *
                (1 - q) *
                (1 - 0.63 * step(light, 0.25, 0.77)) *
                (j % 2
                  ? 2.72 * bowl - 0.84 * tip
                  : 1.16 * tip - 0.04 * bowl - 0.09 * Math.exp(-(((u + 10) / 6) ** 2)));
            }
            return v.toFixed(3);
          })
          .join(' ') +
        'Z',
    )
    .join('');
  return G(move(0, -0.56 * wave(t, 0.39, 0.59, 0.78)), P(d, 'fill-rule="evenodd"'));
}

function renderSwatches(t: number, id: string): string {
  const fold = wave(t, 0, 0.332, 0.79) - 0.092 * wave(t, 0.69, 0.8, 0.988);
  const middle = wave(t, 0.04, 0.35, 0.822) - 0.06 * wave(t, 0.737, 0.831, 1);
  const tilt = -31 * fold;
  const blade = (idx: number, r: number): string =>
    G(turn(r, 5.45, 18.55), P(VIBIT_RAIL_MOTION_ART.blades[idx]!));
  const back = blade(0, 66.8 * fold);
  const mid = blade(1, 32.8 * middle);
  const front = blade(2, 0);
  const cut = (s: string): string =>
    `<g stroke="black" stroke-width="2.08" stroke-linejoin="round">${s}</g>`;
  const defs = `<defs>${mask(id + 'b', cut(mid + front))}${mask(id + 'm', cut(front))}${mask(id + 'p', '<circle cx="5.45" cy="18.55" r="1.26"/>')}</defs>`;
  const fan = masked(id + 'b', back) + masked(id + 'm', mid) + masked(id + 'p', front);
  return defs + G(turn(tilt, 5.45, 18.55), fan);
}

function renderGem(t: number, d: readonly string[], id: string): string {
  const split = wave(t, 0, 0.234, 0.54);
  const bump = wave(t, 0.51, 0.605, 0.764);
  const top = G(move(0, -2.35 * split + 0.28 * bump), P(d[0]!));
  const wing = (n: -1 | 1, idx: number): string =>
    G(`${move(n * 1.97 * split, -0.24 * bump + 0.7 * split)} ${turn(-n * 8 * split, 12, 19.5)}`, P(d[idx]!));
  const gleam = step(t, 0.42, 0.803) * 32 - 3;
  const sparkle = wave(t, 0.58, 0.746, 1);
  const glint = G(
    `${move(20.5, 4.1)} ${turn(48 * (t - 0.746), 0, 0)} scale(${sparkle})`,
    P('M0 -4.1C.58 -1.24 .94 -.72 3.58 0C1.02 .52 .56 1.28 0 4.12C-.45 1.53 -1 .57 -3.58 0C-.95 -.64 -.47 -1.4 0 -4.1Z'),
  );
  return (
    `<defs>${mask(id, `<rect transform="skewX(-22)" x="${gleam}" y="-1" height="26" width="2.2" opacity=".72"/><circle cx="20.5" cy="4.1" r="${4.5 * sparkle}"/>`)}</defs>` +
    masked(id, top + wing(-1, 1) + wing(1, 2)) +
    glint
  );
}

function renderMotionFilm(t: number, d: readonly string[], id: string): string {
  const lift = wave(t, 0, 0.34, 0.92);
  const advance = step(t, 0.06, 0.88) * 12.4;
  const wind = -0.65 * wave(t, 0, 0.18, 0.34) + 0.75 * wave(t, 0.28, 0.52, 0.88);
  const pulse = 1 + 0.11 * wave(t, 0.28, 0.5, 0.86);
  const leftSprockets = d[1]! + d[2]!;
  const sprockets = [-12.4, 0, 12.4]
    .map((offset) => G(move(offset + advance, 0), P(leftSprockets)))
    .join('');
  const crop = `<clipPath id="${id}s"><rect x="3.4" y="4.2" width="17.2" height="15.6" rx="1.6"/></clipPath>`;
  const playCut = G(`${move(wind, 0)} ${scale(pulse, 13.1, 12)}`, P(d[5]!));
  const cutouts = `<g clip-path="url(#${id}s)">${sprockets}</g>${playCut}`;
  return (
    `<defs>${crop}${mask(id, cutouts, P(d[0]!, 'fill="white"'))}</defs>` +
    G(
      `${move(0, -0.85 * lift)} ${turn(-2.6 * wave(t, 0, 0.28, 0.74), 12, 12)}`,
      masked(id, '<rect width="24" height="24" fill="currentColor"/>'),
    )
  );
}

export function renderVibitRailFrame(
  name: VibitRailIconName,
  t: number,
  maskId: string,
): string {
  const parts = VIBIT_RAIL_STATIC_PATHS[name];
  if (t <= 0.001 || t >= 0.999) {
    const rule = name === 'motion' ? 'fill-rule="evenodd" clip-rule="evenodd"' : '';
    return P(parts.join(''), rule);
  }
  switch (name) {
    case 'library':
      return renderLibrary(t, parts);
    case 'canvas':
      return renderCanvasPen(t, maskId);
    case 'system':
      return renderSystem(t, parts);
    case 'icons':
      return renderShapes(t, parts);
    case 'type':
      return renderLetter(t);
    case 'palette':
      return renderSwatches(t, maskId);
    case 'logo':
      return renderGem(t, parts, maskId);
    case 'motion':
      return renderMotionFilm(t, parts, maskId);
  }
}

export interface VibitRailMotionIconProps {
  name: VibitRailIconName;
  className?: string;
  style?: React.CSSProperties;
  playSignal?: number;
  autoTriggerOnParent?: boolean;
}

export const VibitRailMotionIcon: React.FC<VibitRailMotionIconProps> = ({
  name,
  className,
  style,
  playSignal,
  autoTriggerOnParent = true,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stageRef = useRef<SVGGElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const nameRef = useRef(name);
  nameRef.current = name;

  const rawId = useId();
  const safeMaskId = useMemo(() => `vbRailFx_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawId]);
  const staticMarkup = useMemo(() => renderVibitRailFrame(name, 0, safeMaskId), [name, safeMaskId]);

  const stopAndReset = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    activeRef.current = false;
    if (stageRef.current) {
      stageRef.current.innerHTML = renderVibitRailFrame(nameRef.current, 0, safeMaskId);
    }
  }, [safeMaskId]);

  const play = useCallback(() => {
    if (activeRef.current || !stageRef.current) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const currentName = nameRef.current;
    const duration = RAIL_DURATIONS[currentName];
    const start = performance.now();
    activeRef.current = true;

    const tick = (now: number) => {
      const stage = stageRef.current;
      if (!stage || !stage.isConnected) {
        activeRef.current = false;
        rafRef.current = null;
        return;
      }
      const t = Math.max(0, now - start) / duration;
      if (
        t >= 1 ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        stage.innerHTML = renderVibitRailFrame(nameRef.current, 0, safeMaskId);
        activeRef.current = false;
        rafRef.current = null;
        return;
      }
      stage.innerHTML = renderVibitRailFrame(currentName, t, safeMaskId);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [safeMaskId]);

  useEffect(() => {
    stopAndReset();
  }, [name, stopAndReset]);

  useEffect(() => {
    if (playSignal && playSignal > 0) {
      play();
    }
  }, [playSignal, play]);

  useEffect(() => {
    if (!autoTriggerOnParent) return;
    const svg = svgRef.current;
    const host = svg?.closest<HTMLElement>('button, a, [data-rail-trigger]') ?? svg;
    if (!host) return;

    const onPointerEnter = (e: Event) => {
      if ((e as PointerEvent).pointerType === 'touch') return;
      play();
    };
    const onFocus = () => {
      if (host.matches(':focus-visible')) {
        play();
      }
    };
    const onClick = () => {
      play();
    };

    host.addEventListener('pointerenter', onPointerEnter);
    host.addEventListener('focus', onFocus);
    host.addEventListener('click', onClick);
    return () => {
      host.removeEventListener('pointerenter', onPointerEnter);
      host.removeEventListener('focus', onFocus);
      host.removeEventListener('click', onClick);
    };
  }, [autoTriggerOnParent, play]);

  useEffect(() => () => stopAndReset(), [stopAndReset]);

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      style={{ overflow: 'visible', pointerEvents: 'none', ...style }}
    >
      <g ref={stageRef} dangerouslySetInnerHTML={{ __html: staticMarkup }} />
    </svg>
  );
};
