import { StoreError } from './storeError.js';

export const ICON_ANIMATION_TRIGGERS = ['enter', 'hover', 'click'] as const;
export type IconAnimationTrigger = (typeof ICON_ANIMATION_TRIGGERS)[number];

export interface IconKeyframe {
  /** Normalized position in the clip. Unspecified transform components are identity. */
  at: number;
  x?: number;
  y?: number;
  rotate?: number;
  scale?: number;
  opacity?: number;
  d?: string;
}

export interface IconAnimationLayer {
  /** Omit to animate the approved artwork as a whole. */
  path?: string;
  paint?: 'primary' | 'accent' | 'cutout' | 'stroke';
  strokeWidth?: number;
  origin?: [number, number];
  frames: IconKeyframe[];
}

export interface IconAnimation {
  id: string;
  label: string;
  trigger: IconAnimationTrigger;
  durationMs: number;
  layers: IconAnimationLayer[];
}

export interface IconMotionSource {
  current: string | null;
  animationsByVersion?: Record<string, IconAnimation[]>;
}

function check(valid: unknown, message: string): asserts valid {
  if (!valid) throw new StoreError(400, message, 'INVALID_ICON_ANIMATION');
}

function record(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).every(key => keys.includes(key)), 'Unexpected icon animation field.');
}

function numberIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function checkPath(d: unknown): asserts d is string {
  check(typeof d === 'string' && d.length <= 32768 && /^[Mm][\s,0-9eE.+\-MmLlHhVvCcSsQqTtAaZz]+$/.test(d)
    && /\d/.test(d), 'Expected SVG path data only.');
}

export function checkIconAnimationId(id: unknown): asserts id is string {
  check(typeof id === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(id), 'Invalid animation id. Use a lowercase slug.');
}

export function checkIconAnimation(value: unknown): asserts value is IconAnimation {
  record(value, ['id', 'label', 'trigger', 'durationMs', 'layers']);
  checkIconAnimationId(value.id);
  check(typeof value.label === 'string' && value.label.trim() && value.label.length <= 64, 'Provide a short animation label.');
  check(ICON_ANIMATION_TRIGGERS.some(t => t === value.trigger), 'Use enter, hover or click.');
  check(numberIn(value.durationMs, 100, 10000) && Number.isInteger(value.durationMs), 'durationMs must be 100–10000 ms.');
  check(Array.isArray(value.layers) && value.layers.length >= 1 && value.layers.length <= 24, 'Use 1–24 animation layers.');
  let hasBase = false;
  for (const [i, layer] of value.layers.entries()) {
    record(layer, ['path', 'paint', 'strokeWidth', 'origin', 'frames']);
    if (layer.path === undefined) {
      check(!hasBase && layer.paint === undefined && layer.strokeWidth === undefined, 'Use the original graphic at most once, without paint.');
      hasBase = true;
    } else {
      checkPath(layer.path);
      check(layer.paint === undefined || ['primary', 'accent', 'cutout', 'stroke'].some(p => p === layer.paint), 'Invalid layer paint.');
      check(i > 0 || layer.paint !== 'cutout', 'A cutout requires an underlying layer.');
      check(layer.strokeWidth === undefined || numberIn(layer.strokeWidth, 0, 100), 'Invalid stroke width.');
    }
    if (layer.origin !== undefined) {
      check(Array.isArray(layer.origin) && layer.origin.length === 2 && layer.origin.every(v => numberIn(v, -10000, 10000)), 'Use [x,y] for origin.');
    }
    const frames = layer.frames;
    check(Array.isArray(frames) && frames.length >= 2 && frames.length <= 60, 'Use 2–60 frames per layer.');
    let previous = -1;
    let morph = false;
    for (const [index, frame] of frames.entries()) {
      record(frame, ['at', 'x', 'y', 'rotate', 'scale', 'opacity', 'd']);
      check(numberIn(frame.at, 0, 1) && frame.at > previous, 'Frame times must be strictly increasing.');
      previous = frame.at;
      for (const key of ['x', 'y', 'rotate']) {
        check(frame[key] === undefined || numberIn(frame[key], -10000, 10000), 'Invalid frame ' + key);
      }
      check(frame.scale === undefined || numberIn(frame.scale, 0, 100), 'Invalid frame scale.');
      check(frame.opacity === undefined || numberIn(frame.opacity, 0, 1), 'Invalid frame opacity.');
      if (index === 0) morph = frame.d !== undefined;
      check((frame.d !== undefined) === morph, 'Provide d on every frame of a morph.');
      if (morph) {
        check(layer.path !== undefined, 'Only path layers can morph.');
        checkPath(frame.d);
      }
    }
    check(frames[0].at === 0 && previous === 1, 'First and last frame times must be 0 and 1.');
  }
}

export function validateIconAnimations(input: unknown): IconAnimation[] {
  check(Array.isArray(input) && input.length <= 16, 'At most 16 animations per icon version.');
  const seen = new Set<string>();
  for (const animation of input) {
    checkIconAnimation(animation);
    check(!seen.has(animation.id), 'Duplicate animation id: ' + animation.id);
    seen.add(animation.id);
  }
  check(JSON.stringify(input).length <= 262144, 'Animation data exceeds 256K characters per version.');
  return input;
}

/** Treat malformed data in a local or older artifact as a static icon in the viewer. */
export function currentIconAnimations(entry: IconMotionSource): IconAnimation[] {
  if (!entry.current) return [];
  const clips = entry.animationsByVersion?.[entry.current];
  if (!clips) return [];
  try { return validateIconAnimations(clips); } catch { return []; }
}

/** Both generic PUT and domain operations pass through commitTypedPayload. */
export function validateStoredIconAnimations(payload: object): void {
  const { icons } = payload as { icons?: Record<string, IconMotionSource & { history?: string[] }> };
  if (!icons || typeof icons !== 'object') return;
  for (const entry of Object.values(icons)) {
    const map = entry?.animationsByVersion;
    if (map === undefined) continue;
    check(map && typeof map === 'object' && !Array.isArray(map), 'Invalid animationsByVersion.');
    for (const [version, clips] of Object.entries(map)) {
      check(version && (version === entry.current || (Array.isArray(entry.history) && entry.history.includes(version))),
        'Animations must belong to a known icon version.');
      validateIconAnimations(clips);
    }
  }
}
