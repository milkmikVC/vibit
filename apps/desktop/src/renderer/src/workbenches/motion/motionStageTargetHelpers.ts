import type {
  CommentAnchor,
  MotionClipOutline,
  MotionCompositionOutline,
  MotionLocks,
  MotionPatchOp,
} from '@antielement/shared';
import {
  buildSpatiotemporalCommentAnchor,
  isMotionElementLocked,
  resolveCompositionSceneStartSec,
} from './motionModelHelpers';

export interface MotionSelectedTarget {
  compositionId: string;
  hfId: string;
  previewSelectId?: string;
}

export interface ResolvedMotionStageTarget {
  clip: MotionClipOutline;
  owningCompositionId: string;
  owningFilePath: string;
  sceneStartSec: number;
  previewSelectId: string;
}

function matchClipInComp(comp: MotionCompositionOutline, targetId: string) {
  return (
    comp.clips.find((c) => c.hfId === targetId) ??
    comp.clips.find((c) => c.clipId === targetId) ??
    comp.clips.find((c) => c.hfId.endsWith(`/${targetId}`))
  );
}

function findChildCompForMount(
  outline: readonly MotionCompositionOutline[],
  mountClip: MotionClipOutline,
) {
  return outline.find(
    (c) =>
      (Boolean(mountClip.subCompositionSrc) && c.filePath === mountClip.subCompositionSrc) ||
      c.compositionId === mountClip.hfId ||
      c.compositionId === mountClip.clipId,
  );
}

export function findClipAcrossOutline(params: {
  outline: readonly MotionCompositionOutline[];
  hfId: string;
  compositionId?: string | null;
  activeCompositionId?: string | null;
  currentTimeSec?: number;
}): {
  clip: MotionClipOutline;
  owningComposition: MotionCompositionOutline;
  sceneStartSec: number;
} | null {
  const cleanId = params.hfId.trim();
  if (!cleanId || params.outline.length === 0) return null;
  const toEntry = (clip: MotionClipOutline, comp: MotionCompositionOutline) => ({
    clip,
    owningComposition: comp,
    sceneStartSec: resolveCompositionSceneStartSec(
      params.outline,
      comp.compositionId,
      comp.filePath,
    ),
  });

  if (params.compositionId) {
    const comp = params.outline.find(
      (c) => c.compositionId === params.compositionId || c.filePath === params.compositionId,
    );
    if (!comp) return null;
    const leaf = cleanId.includes('/') ? cleanId.slice(cleanId.lastIndexOf('/') + 1) : cleanId;
    const clip = matchClipInComp(comp, cleanId) ?? matchClipInComp(comp, leaf);
    return clip ? toEntry(clip, comp) : null;
  }

  if (cleanId.includes('/')) {
    const resolved = resolveStageTargetAcrossOutline({
      rawHitId: cleanId,
      activeCompositionId: params.activeCompositionId ?? 'root',
      outline: params.outline,
      currentTimeSec: params.currentTimeSec,
    });
    const owningComp = resolved
      ? params.outline.find((c) => c.compositionId === resolved.owningCompositionId)
      : undefined;
    return resolved && owningComp
      ? { clip: resolved.clip, owningComposition: owningComp, sceneStartSec: resolved.sceneStartSec }
      : null;
  }

  const matches: Array<{ clip: MotionClipOutline; comp: MotionCompositionOutline }> = [];
  for (const comp of params.outline) {
    const clip = matchClipInComp(comp, cleanId);
    if (clip) matches.push({ clip, comp });
  }
  if (matches.length === 0) return null;
  if (matches.length === 1) return toEntry(matches[0]!.clip, matches[0]!.comp);

  if (params.activeCompositionId) {
    const inActive = matches.find((m) => m.comp.compositionId === params.activeCompositionId);
    if (inActive) return toEntry(inActive.clip, inActive.comp);
  }
  if (params.currentTimeSec !== undefined) {
    const t = params.currentTimeSec;
    const activeAtTime = matches.filter((m) => {
      const start = resolveCompositionSceneStartSec(
        params.outline,
        m.comp.compositionId,
        m.comp.filePath,
      );
      return t >= start - 1e-6 && t <= start + m.comp.durationSec + 1e-6;
    });
    if (activeAtTime.length === 1) return toEntry(activeAtTime[0]!.clip, activeAtTime[0]!.comp);
  }
  return null;
}

export function resolveStageTargetAcrossOutline(params: {
  rawHitId: string;
  activeCompositionId: string;
  outline: readonly MotionCompositionOutline[];
  currentTimeSec?: number;
}): ResolvedMotionStageTarget | null {
  const raw = params.rawHitId.trim();
  if (!raw || params.outline.length === 0) return null;

  const rootComp = params.outline.find((c) => c.isRoot) ?? params.outline[0]!;
  const activeComp =
    params.outline.find((c) => c.compositionId === params.activeCompositionId) ?? rootComp;
  const toTarget = (
    clip: MotionClipOutline,
    comp: MotionCompositionOutline,
    mountStartSec?: number,
  ): ResolvedMotionStageTarget => ({
    clip,
    owningCompositionId: comp.compositionId,
    owningFilePath: comp.filePath,
    sceneStartSec:
      mountStartSec ??
      resolveCompositionSceneStartSec(params.outline, comp.compositionId, comp.filePath),
    previewSelectId: raw,
  });

  const directActive = activeComp.clips.find(
    (c) => c.hfId === raw || (!raw.includes('/') && c.clipId === raw),
  );
  if (directActive) return toTarget(directActive, activeComp);

  const slashIdx = raw.indexOf('/');
  const mountHosts = activeComp === rootComp ? [activeComp] : [activeComp, rootComp];
  if (slashIdx > 0) {
    const prefix = raw.slice(0, slashIdx);
    const rest = raw.slice(slashIdx + 1);
    const leaf = raw.slice(raw.lastIndexOf('/') + 1);

    for (const hostComp of mountHosts) {
      const mountClip = hostComp.clips.find(
        (c) =>
          (c.hfId === prefix || c.clipId === prefix) &&
          Boolean(c.subCompositionSrc || findChildCompForMount(params.outline, c)),
      );
      const childComp = mountClip ? findChildCompForMount(params.outline, mountClip) : undefined;
      if (!mountClip || !childComp) continue;
      if (rest.includes('/')) {
        const nested = resolveStageTargetAcrossOutline({
          rawHitId: rest,
          activeCompositionId: childComp.compositionId,
          outline: params.outline,
          currentTimeSec: params.currentTimeSec,
        });
        if (nested) return { ...nested, previewSelectId: raw };
      }
      const clip = matchClipInComp(childComp, rest) ?? matchClipInComp(childComp, leaf);
      if (clip) return toTarget(clip, childComp, mountClip.startSec);
    }

    const byComp = params.outline.find(
      (c) =>
        c.compositionId === prefix ||
        c.filePath === prefix ||
        c.filePath.endsWith(`/${prefix}.html`),
    );
    if (byComp) {
      const clip = matchClipInComp(byComp, rest) ?? matchClipInComp(byComp, leaf);
      if (clip) return toTarget(clip, byComp);
    }
    const fallback = findClipAcrossOutline({
      outline: params.outline,
      hfId: leaf,
      activeCompositionId: activeComp.compositionId,
      currentTimeSec: params.currentTimeSec,
    });
    return fallback
      ? toTarget(fallback.clip, fallback.owningComposition, fallback.sceneStartSec)
      : null;
  }

  let best: {
    clip: MotionClipOutline;
    comp: MotionCompositionOutline;
    mountStartSec: number;
    score: number;
  } | null = null;
  for (const host of mountHosts) {
    for (const mc of host.clips) {
      if (!mc.subCompositionSrc) continue;
      const childComp = findChildCompForMount(params.outline, mc);
      const clip = childComp ? matchClipInComp(childComp, raw) : undefined;
      if (!childComp || !clip) continue;
      let score = 1;
      if (params.currentTimeSec !== undefined) {
        const t = params.currentTimeSec;
        const inMount = t >= mc.startSec - 1e-6 && t <= mc.endSec + 1e-6;
        const inClip =
          t - mc.startSec >= clip.startSec - 1e-6 && t - mc.startSec <= clip.endSec + 1e-6;
        score = inMount && inClip ? 3 : inMount ? 2 : 1;
      }
      if (!best || score > best.score) {
        best = { clip, comp: childComp, mountStartSec: mc.startSec, score };
      }
    }
  }
  if (best) return toTarget(best.clip, best.comp, best.mountStartSec);

  for (const comp of params.outline) {
    if (comp === activeComp) continue;
    const clip = matchClipInComp(comp, raw);
    if (clip) return toTarget(clip, comp);
  }
  return null;
}

export function isStageTargetLocked(params: {
  clip: MotionClipOutline;
  owningCompositionId: string;
  owningFilePath?: string;
  outline?: readonly MotionCompositionOutline[];
  locks?: MotionLocks;
  artifactLocked?: boolean;
}): boolean {
  if (params.artifactLocked || params.clip.locked) return true;
  const owningComp = params.outline?.find((c) => c.compositionId === params.owningCompositionId);
  if (owningComp?.locked || !params.locks) return Boolean(owningComp?.locked);
  const { clip, owningCompositionId, locks } = params;
  return (
    isMotionElementLocked(
      owningCompositionId,
      clip.hfId,
      clip.trackIndex,
      locks,
      params.artifactLocked,
      params.owningFilePath ?? owningComp?.filePath,
    ) ||
    (Boolean(clip.clipId) &&
      (locks.elements.includes(`${owningCompositionId}:${clip.clipId}`) ||
        locks.elements.includes(clip.clipId)))
  );
}

export function syncOutlineWithMotionLocks(
  outline: readonly MotionCompositionOutline[],
  locks: MotionLocks,
): MotionCompositionOutline[] {
  return outline.map((comp) => {
    const compLocked =
      Boolean(locks.artifact) ||
      locks.compositions.includes(comp.compositionId) ||
      locks.compositions.includes(comp.filePath);
    return {
      ...comp,
      locked: compLocked,
      clips: comp.clips.map((clip) => ({
        ...clip,
        locked:
          compLocked ||
          isMotionElementLocked(
            comp.compositionId,
            clip.hfId,
            clip.trackIndex,
            locks,
            false,
            comp.filePath,
          ) ||
          locks.elements.includes(`${comp.compositionId}:${clip.clipId}`) ||
          locks.elements.includes(clip.clipId),
      })),
    };
  });
}

function readAttrFromTag(tag: string, attrName: string): string | null {
  const m = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? null) : null;
}

export function readElementInlineStyleValue(
  html: string | undefined,
  hfId: string,
  cssProperty: string,
  clipId?: string,
): string | null {
  if (!html || !hfId) return null;
  const kebabProp = cssProperty.replace(/([a-z0-9])([A-Z])/g, '$1-$2').trim().toLowerCase();
  const tagRe = /<[a-zA-Z][a-zA-Z0-9-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html)) !== null) {
    const tag = match[0];
    const dataHf = readAttrFromTag(tag, 'data-hf-id');
    const domId = readAttrFromTag(tag, 'id');
    if (
      dataHf !== hfId &&
      (!clipId || dataHf !== clipId) &&
      domId !== hfId &&
      (!clipId || domId !== clipId)
    ) {
      continue;
    }
    const styleAttr = readAttrFromTag(tag, 'style');
    if (!styleAttr) return null;
    for (const decl of styleAttr.split(';')) {
      const idx = decl.indexOf(':');
      if (idx > 0 && decl.slice(0, idx).trim().toLowerCase() === kebabProp) {
        return decl.slice(idx + 1).trim() || null;
      }
    }
    return null;
  }
  return null;
}

export function resolveCompositionHtmlFromState(
  state: { html?: string; preparedPreviewHtml?: string } | null | undefined,
  owningCompositionId: string,
  activeCompositionId?: string | null,
): string | undefined {
  if (!state) return undefined;
  const htmlMap = (state as { compositionHtmlMap?: Record<string, string> }).compositionHtmlMap;
  if (htmlMap && typeof htmlMap[owningCompositionId] === 'string') {
    return htmlMap[owningCompositionId];
  }
  if (owningCompositionId === (activeCompositionId ?? 'root') && state.html) return state.html;
  return state.preparedPreviewHtml;
}

function resolveExplicitOrStageTarget(params: {
  rawTargetId: string;
  explicitCompositionId?: string;
  activeCompositionId: string;
  outline: readonly MotionCompositionOutline[];
  currentTimeSec?: number;
}): { owningCompositionId: string; hfId: string; clip?: MotionClipOutline } {
  if (params.explicitCompositionId) {
    const byComp = findClipAcrossOutline({
      outline: params.outline,
      compositionId: params.explicitCompositionId,
      hfId: params.rawTargetId,
      activeCompositionId: params.activeCompositionId,
      currentTimeSec: params.currentTimeSec,
    });
    if (byComp) {
      return {
        owningCompositionId: byComp.owningComposition.compositionId,
        hfId: byComp.clip.hfId,
        clip: byComp.clip,
      };
    }
  }
  const r = resolveStageTargetAcrossOutline({
    rawHitId: params.rawTargetId,
    activeCompositionId: params.activeCompositionId,
    outline: params.outline,
    currentTimeSec: params.currentTimeSec,
  });
  if (r) return { owningCompositionId: r.owningCompositionId, hfId: r.clip.hfId, clip: r.clip };
  const leaf = params.rawTargetId.includes('/')
    ? params.rawTargetId.slice(params.rawTargetId.lastIndexOf('/') + 1)
    : params.rawTargetId;
  return {
    owningCompositionId: params.explicitCompositionId ?? params.activeCompositionId,
    hfId: leaf,
  };
}

export function buildStageMovePatchPair(params: {
  rawTargetId: string;
  explicitCompositionId?: string;
  dx: number;
  dy: number;
  activeCompositionId: string;
  outline: readonly MotionCompositionOutline[];
  currentTimeSec?: number;
  previousHtml?: string;
}): {
  forwardPatch: MotionPatchOp;
  inversePatch: MotionPatchOp;
  owningCompositionId: string;
  hfId: string;
} {
  const target = resolveExplicitOrStageTarget(params);
  const prevTranslate = readElementInlineStyleValue(
    params.previousHtml,
    target.hfId,
    'translate',
    target.clip?.clipId,
  );
  const pxMatch = prevTranslate
    ? /^\s*(-?\d+(?:\.\d+)?)px(?:\s+(-?\d+(?:\.\d+)?)px)?\s*$/i.exec(prevTranslate)
    : null;
  const baseX = pxMatch ? Number(pxMatch[1]) || 0 : 0;
  const baseY = pxMatch && pxMatch[2] !== undefined ? Number(pxMatch[2]) || 0 : 0;
  const nextTranslate = `${Math.round(baseX + params.dx)}px ${Math.round(baseY + params.dy)}px`;
  return {
    owningCompositionId: target.owningCompositionId,
    hfId: target.hfId,
    forwardPatch: {
      op: 'set-style',
      compositionId: target.owningCompositionId,
      hfId: target.hfId,
      styles: { translate: nextTranslate },
    },
    inversePatch: {
      op: 'set-style',
      compositionId: target.owningCompositionId,
      hfId: target.hfId,
      styles: { translate: prevTranslate },
    },
  };
}

export function buildStageTextPatchPair(params: {
  rawTargetId: string;
  explicitCompositionId?: string;
  nextText: string;
  activeCompositionId: string;
  outline: readonly MotionCompositionOutline[];
  currentTimeSec?: number;
}): {
  forwardPatch: MotionPatchOp;
  inversePatch: MotionPatchOp;
  owningCompositionId: string;
  hfId: string;
  previousText: string;
} {
  const target = resolveExplicitOrStageTarget(params);
  const previousText = target.clip?.textContent ?? target.clip?.label ?? '';
  return {
    owningCompositionId: target.owningCompositionId,
    hfId: target.hfId,
    previousText,
    forwardPatch: {
      op: 'set-text',
      compositionId: target.owningCompositionId,
      hfId: target.hfId,
      text: params.nextText,
    },
    inversePatch: {
      op: 'set-text',
      compositionId: target.owningCompositionId,
      hfId: target.hfId,
      text: previousText,
    },
  };
}

export function buildStageNoteCommentAnchor(params: {
  xRatio: number;
  yRatio: number;
  hfId?: string;
  explicitCompositionId?: string;
  timeSec: number;
  activeCompositionId: string;
  outline: readonly MotionCompositionOutline[];
}): CommentAnchor {
  const resolved = params.hfId
    ? resolveExplicitOrStageTarget({
        rawTargetId: params.hfId,
        explicitCompositionId: params.explicitCompositionId,
        activeCompositionId: params.activeCompositionId,
        outline: params.outline,
        currentTimeSec: params.timeSec,
      })
    : {
        owningCompositionId: params.explicitCompositionId ?? params.activeCompositionId,
        hfId: undefined,
        clip: undefined,
      };
  const targetComp = params.outline.find((c) => c.compositionId === resolved.owningCompositionId);
  const compositionSrc = targetComp && !targetComp.isRoot ? targetComp.filePath : undefined;
  const sceneStartSec = resolveCompositionSceneStartSec(
    params.outline,
    resolved.owningCompositionId,
    compositionSrc,
  );
  return buildSpatiotemporalCommentAnchor({
    xRatio: params.xRatio,
    yRatio: params.yRatio,
    compositionId: resolved.owningCompositionId,
    ...(compositionSrc ? { compositionSrc } : {}),
    clip: resolved.clip,
    hfId: resolved.hfId,
    currentTimeSec: params.timeSec,
    sceneStartSec,
  });
}
