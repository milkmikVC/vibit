import type { MotionResolvedPinView } from './motionTypes';

export function clampMotionTime(sec: number, durationSec: number): number {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (!Number.isFinite(sec) || sec <= 0) return 0;
  return Math.min(safeDuration, Math.round(sec * 1000) / 1000);
}

export function stepFrameTime(
  currentTimeSec: number,
  deltaFrames: number,
  fps: number,
  durationSec: number,
): number {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  return clampMotionTime(
    (Math.round(currentTimeSec * safeFps) + deltaFrames) / safeFps,
    durationSec,
  );
}

/** Frame-accurate `MM:SS.FF` timecode (`00:08.15`). */
export function formatMotionTimecode(sec: number, fps = 30): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const totalFrames = Math.floor(safe * safeFps + 1e-6);
  const totalSecs = Math.floor(totalFrames / safeFps);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const frames = totalFrames % safeFps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(frames).padStart(2, '0')}`;
}

/** Compact `MM:SS` clock for Simple Mode (`00:03`, `00:12`). */
export function formatMotionClockShort(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  const totalSec = Math.floor(safe + 1e-6);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Pro transport `MM:SS:FF` colon-delimited frame timecode (`00:03:12`). */
export function formatMotionClockFrames(sec: number, fps = 30): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const totalFrames = Math.floor(safe * safeFps + 1e-6);
  const totalSecs = Math.floor(totalFrames / safeFps);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const frames = totalFrames % safeFps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function formatMotionBytes(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMotionCommentClock(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function resolveAspectShortLabel(width: number, height: number): string {
  if (height > width) return '9:16';
  if (width === height) return '1:1';
  return '16:9';
}

export function parseTranslateXY(raw: string | null | undefined): { x: number; y: number } {
  if (!raw) return { x: 0, y: 0 };
  const m = /^\s*(-?\d+(?:\.\d+)?)px(?:\s+(-?\d+(?:\.\d+)?)px)?\s*$/i.exec(raw);
  if (!m) return { x: 0, y: 0 };
  return {
    x: Math.round(Number(m[1]) || 0),
    y: Math.round(m[2] !== undefined ? Number(m[2]) || 0 : 0),
  };
}

export function parseCssPxNumber(raw: string | null | undefined, fallback = ''): string {
  if (!raw) return fallback;
  const m = /^\s*(-?\d+(?:\.\d+)?)(?:px)?\s*$/i.exec(raw);
  return m?.[1] ?? raw.trim();
}

export function opacityToPercentString(raw: string | null | undefined): string {
  if (!raw) return '100';
  const num = Number(raw);
  if (!Number.isFinite(num)) return '100';
  const normalized = num > 1 ? Math.min(100, Math.max(0, num)) : Math.min(100, Math.max(0, num * 100));
  return String(Math.round(normalized));
}

export function percentStringToOpacity(raw: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) return '1';
  const clamped = Math.max(0, Math.min(100, num));
  return String(Math.round(clamped) / 100);
}

export function formatMotionNotesForAi(params: {
  title: string;
  projectId: string;
  artifactId: string;
  pins: readonly MotionResolvedPinView[];
  fps: number;
}): string {
  const targetPins = params.pins.filter((p) => p.commentStatus === 'open');
  const effectivePins = targetPins.length > 0 ? targetPins : params.pins;
  const header = `/motion-video Apply spatiotemporal review notes on "${params.title}" (projectId="${params.projectId}", artifactId="${params.artifactId}"):`;
  if (effectivePins.length === 0) {
    return `${header}\n- Inspect current timeline pacing and refine composition transitions.`;
  }
  const lines = effectivePins.map((pin, idx) => {
    const tc = formatMotionClockFrames(pin.pinTimeSec, params.fps);
    const target = pin.hfId ? ` [${pin.compositionId}#${pin.hfId}]` : ` [${pin.compositionId}]`;
    return `${idx + 1}. @ ${tc}${target} (${pin.displayLabel}): ${pin.body}`;
  });
  return `${header}\n${lines.join('\n')}`;
}
