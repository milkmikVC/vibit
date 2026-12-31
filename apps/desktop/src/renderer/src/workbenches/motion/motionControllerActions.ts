import type { MotionCompositionOutline, MotionPatchOp } from '@antielement/shared';
import { readFileAsText } from '../sharedWorkbenchTypes';
import type { MotionApiClient } from './motionApiClient';
import {
  findClipAcrossOutline,
  parseCaptionsToStudioSegments,
  readElementInlineStyleValue,
  resolveCompositionHtmlFromState,
} from './motionModelHelpers';
import type {
  MotionArtifactStateResponse,
  MotionCaptionSegmentItem,
  MotionWorkbenchMode,
} from './motionTypes';
import { detectMotionImportFileKind, importMediaWithNativeProbe } from './nativeMediaProbe';

export const STARTER_MOTION_ROOT_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>vibit Motion Composition</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #0d1021; color: #f8fafc; font-family: system-ui, sans-serif; }
    [data-composition-id="root"] { position: relative; width: 1920px; height: 1080px; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; }
    #hero-kicker { font-size: 24px; letter-spacing: 0.14em; text-transform: uppercase; color: #93c5fd; }
    #hero-title { font-size: 84px; font-weight: 700; letter-spacing: -0.03em; margin: 0; }
  </style>
</head>
<body>
  <div data-composition-id="root" data-width="1920" data-height="1080" data-start="0" data-duration="6">
    <div id="hero-kicker" data-hf-id="hero-kicker" data-start="0.2" data-duration="5.6" data-track-index="0">VIBIT MOTION STUDIO</div>
    <h1 id="hero-title" data-hf-id="hero-title" data-start="0.5" data-duration="5.3" data-track-index="1">Frame-Accurate Storycraft</h1>
  </div>
</body>
</html>`;

const sessionWorkbenchModeMap = new Map<string, MotionWorkbenchMode>();

export function getSavedMotionWorkbenchMode(
  projectId: string,
  artifactId: string,
): MotionWorkbenchMode {
  return sessionWorkbenchModeMap.get(`${projectId}:${artifactId}`) ?? 'simple';
}

export function setSavedMotionWorkbenchMode(
  projectId: string,
  artifactId: string,
  mode: MotionWorkbenchMode,
): void {
  sessionWorkbenchModeMap.set(`${projectId}:${artifactId}`, mode);
}

export function resetSavedMotionWorkbenchModes(): void {
  sessionWorkbenchModeMap.clear();
}

export async function fetchMotionStateWithAssets(params: {
  apiClient: MotionApiClient;
  compositionId: string;
  onCaptions: (segments: MotionCaptionSegmentItem[]) => void;
  onWaveform: (entries: Record<string, number[]>) => void;
}): Promise<MotionArtifactStateResponse> {
  const next = await params.apiClient.getMotionState({
    compositionId: params.compositionId,
    includeHtml: true,
  });

  if (next.files.some((f) => f.endsWith('transcript.json'))) {
    const transcriptObj = await params.apiClient.fetchPreviewJson<unknown>(
      'assets/captions/transcript.json',
    );
    if (transcriptObj) {
      const parsed = parseCaptionsToStudioSegments({
        rawText: JSON.stringify(transcriptObj),
        format: 'json',
        width: next.motionMeta.width,
        height: next.motionMeta.height,
        durationSec: next.motionMeta.durationSec,
      });
      params.onCaptions(parsed.segments);
    }
  }

  const waveformFiles = next.files.filter(
    (f) => f.startsWith('assets/waveforms/') && f.endsWith('.peaks.json'),
  );
  for (const wfPath of waveformFiles) {
    const data = await params.apiClient.fetchPreviewJson<
      number[] | { peaks?: number[]; assetRelPath?: string }
    >(wfPath);
    const peaks = Array.isArray(data) ? data : data?.peaks;
    if (Array.isArray(peaks) && peaks.length > 0) {
      const baseName = wfPath.replace(/^assets\/waveforms\//, '').replace(/\.peaks\.json$/, '');
      params.onWaveform({
        [`assets/media/${baseName}`]: peaks,
        ...(!Array.isArray(data) && data?.assetRelPath ? { [data.assetRelPath]: peaks } : {}),
      });
    }
  }

  return next;
}

export function deriveInverseMotionPatch(params: {
  patch: MotionPatchOp;
  explicitInverse?: MotionPatchOp;
  motionState: MotionArtifactStateResponse | null;
  activeCompositionId?: string | null;
  compositions: readonly MotionCompositionOutline[];
}): MotionPatchOp | undefined {
  if (params.explicitInverse) return params.explicitInverse;
  const { patch } = params;
  if (patch.op === 'set-style') {
    const compHtml = resolveCompositionHtmlFromState(
      params.motionState,
      patch.compositionId,
      params.activeCompositionId,
    );
    const found = findClipAcrossOutline({
      outline: params.compositions,
      compositionId: patch.compositionId,
      hfId: patch.hfId,
    });
    const prevStyles: Record<string, string | null> = {};
    for (const propKey of Object.keys(patch.styles)) {
      prevStyles[propKey] = readElementInlineStyleValue(
        compHtml,
        patch.hfId,
        propKey,
        found?.clip.clipId,
      );
    }
    return {
      op: 'set-style',
      compositionId: patch.compositionId,
      hfId: patch.hfId,
      styles: prevStyles,
    };
  }
  if (patch.op === 'set-text') {
    const found = findClipAcrossOutline({
      outline: params.compositions,
      compositionId: patch.compositionId,
      hfId: patch.hfId,
    });
    return {
      op: 'set-text',
      compositionId: patch.compositionId,
      hfId: patch.hfId,
      text: found?.clip.textContent ?? found?.clip.label ?? '',
    };
  }
  return undefined;
}

export async function executeMotionFileImport(params: {
  file: File;
  apiClient: MotionApiClient;
  widthVal: number;
  heightVal: number;
  durationVal: number;
  onCaptions: (segments: MotionCaptionSegmentItem[]) => void;
  onWaveform: (assetRelPath: string, peaks: number[]) => void;
  onOpenStudio: () => void;
  onRefresh: () => Promise<void>;
  onNeedsTierB: (fileName: string) => void;
  onSuccess: (fileName: string, durationSec: number) => void;
}): Promise<void> {
  const detected = detectMotionImportFileKind(params.file.name, params.file.type);
  if (detected.kind === 'unsupported') return;

  if (detected.kind === 'captions' && detected.captionFormat) {
    const content = await readFileAsText(params.file);
    await params.apiClient.manageMotionMedia({
      action: 'import_captions',
      format: detected.captionFormat,
      content,
    });
    const parsed = parseCaptionsToStudioSegments({
      rawText: content,
      format: detected.captionFormat,
      width: params.widthVal,
      height: params.heightVal,
      durationSec: params.durationVal,
    });
    params.onCaptions(parsed.segments);
    params.onOpenStudio();
    await params.onRefresh();
    return;
  }

  const outcome = await importMediaWithNativeProbe({
    file: params.file,
    apiClient: params.apiClient,
    insertToComposition: true,
  });
  if (outcome.probe.peaks.length > 0) {
    params.onWaveform(outcome.assetRelPath, outcome.probe.peaks);
  }
  params.onOpenStudio();
  await params.onRefresh();
  if (outcome.probe.requiresTierBTranscode) {
    params.onNeedsTierB(params.file.name);
  } else {
    params.onSuccess(params.file.name, outcome.probe.durationSec);
  }
}
