import { useEffect, useState } from 'react';
import type { MotionClipOutline } from '@antielement/shared';
import {
  opacityToPercentString,
  parseCssPxNumber,
  parseTranslateXY,
  readElementInlineStyleValue,
} from './motionModelHelpers';
import { MOTION_EASE_PRESETS } from './motionTypes';

export function useMotionInspectorDrafts(
  selectedClip: MotionClipOutline | null,
  selectedClipHtml?: string,
) {
  const readStyle = (prop: string) =>
    selectedClip
      ? readElementInlineStyleValue(selectedClipHtml, selectedClip.hfId, prop, selectedClip.clipId)
      : null;

  const [textDraft, setTextDraft] = useState(
    () => selectedClip?.textContent ?? selectedClip?.label ?? '',
  );
  const [startDraft, setStartDraft] = useState(() => String(selectedClip?.startSec ?? 0));
  const [durationDraft, setDurationDraft] = useState(() => String(selectedClip?.durationSec ?? 1));
  const [colorDraft, setColorDraft] = useState(() => {
    const c = readStyle('color');
    return c && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : '#ffffff';
  });
  const [fontSizeDraft, setFontSizeDraft] = useState(() => parseCssPxNumber(readStyle('font-size')));
  const [fontFamilyDraft, setFontFamilyDraft] = useState(
    () => (readStyle('font-family') ?? 'Inter').replace(/['"]/g, '').split(',')[0]!.trim(),
  );
  const [fontWeightDraft, setFontWeightDraft] = useState(() => readStyle('font-weight') ?? '400');
  const [opacityPctDraft, setOpacityPctDraft] = useState(() =>
    opacityToPercentString(readStyle('opacity')),
  );
  const [offsetXDraft, setOffsetXDraft] = useState(() =>
    String(parseTranslateXY(readStyle('translate')).x),
  );
  const [offsetYDraft, setOffsetYDraft] = useState(() =>
    String(parseTranslateXY(readStyle('translate')).y),
  );
  const [easeId, setEaseId] = useState<string>(MOTION_EASE_PRESETS[0]!.id);
  const [volumeDraft, setVolumeDraft] = useState(1);
  const [audioMuted, setAudioMuted] = useState(false);

  useEffect(() => {
    if (!selectedClip) return;
    const rd = (prop: string) =>
      readElementInlineStyleValue(selectedClipHtml, selectedClip.hfId, prop, selectedClip.clipId);
    setTextDraft(selectedClip.textContent ?? selectedClip.label ?? '');
    setStartDraft(String(selectedClip.startSec));
    setDurationDraft(String(selectedClip.durationSec));
    const prevColor = rd('color');
    setColorDraft(prevColor && /^#[0-9a-fA-F]{3,8}$/.test(prevColor) ? prevColor : '#ffffff');
    setFontSizeDraft(parseCssPxNumber(rd('font-size')));
    setFontFamilyDraft(
      (rd('font-family') ?? 'Inter').replace(/['"]/g, '').split(',')[0]!.trim() || 'Inter',
    );
    setFontWeightDraft(rd('font-weight') ?? '400');
    setOpacityPctDraft(opacityToPercentString(rd('opacity')));
    const xy = parseTranslateXY(rd('translate'));
    setOffsetXDraft(String(xy.x));
    setOffsetYDraft(String(xy.y));
  }, [selectedClip, selectedClipHtml]);

  return {
    textDraft,
    setTextDraft,
    startDraft,
    setStartDraft,
    durationDraft,
    setDurationDraft,
    colorDraft,
    setColorDraft,
    fontSizeDraft,
    setFontSizeDraft,
    fontFamilyDraft,
    setFontFamilyDraft,
    fontWeightDraft,
    setFontWeightDraft,
    opacityPctDraft,
    setOpacityPctDraft,
    offsetXDraft,
    setOffsetXDraft,
    offsetYDraft,
    setOffsetYDraft,
    easeId,
    setEaseId,
    volumeDraft,
    setVolumeDraft,
    audioMuted,
    setAudioMuted,
  };
}
