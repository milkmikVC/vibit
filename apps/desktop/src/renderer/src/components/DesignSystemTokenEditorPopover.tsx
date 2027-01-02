import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { DesignSystemTokenPatch, WorkspaceFontEntry } from '@antielement/shared';
import { useI18n } from '../i18n';
import { extractPrimaryFontName, formatFontFamilyCss } from '../lib/workspaceFonts';
import { FontPicker, type ExtraFontOption } from './FontPicker';
import { FloatingDismissLayer } from './ui/floating-layer';

export interface LinkedPaletteSwatch {
  label: string;
  hex: string;
  cssVar?: string;
}

export interface LinkedPaletteSnapshot {
  paletteTitle: string;
  swatches: LinkedPaletteSwatch[];
}

export interface ResolvedLinkedPaletteMatch {
  paletteTitle: string;
  label: string;
  hex: string;
}

let activeLinkedPaletteSnapshot: LinkedPaletteSnapshot | null = null;
const linkedPaletteListeners = new Set<() => void>();

export function setActiveDesignSystemLinkedPalette(snapshot: LinkedPaletteSnapshot | null): void {
  activeLinkedPaletteSnapshot = snapshot;
  for (const listener of linkedPaletteListeners) listener();
}

export function getActiveDesignSystemLinkedPalette(): LinkedPaletteSnapshot | null {
  return activeLinkedPaletteSnapshot;
}

export function useActiveDesignSystemLinkedPalette(): LinkedPaletteSnapshot | null {
  const [snap, setSnap] = useState<LinkedPaletteSnapshot | null>(() => activeLinkedPaletteSnapshot);
  useEffect(() => {
    setSnap(activeLinkedPaletteSnapshot);
    const onUpdate = () => setSnap(activeLinkedPaletteSnapshot);
    linkedPaletteListeners.add(onUpdate);
    return () => {
      linkedPaletteListeners.delete(onUpdate);
    };
  }, []);
  return snap;
}

function normalizeSixHex(input: string): string | null {
  const trimmed = (input || '').trim();
  const shortMatch = /^#?([0-9a-f]{3})$/i.exec(trimmed);
  if (shortMatch?.[1]) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const fullMatch = /^#?([0-9a-f]{6})$/i.exec(trimmed);
  return fullMatch?.[1] ? `#${fullMatch[1].toLowerCase()}` : null;
}

export function resolveLinkedPaletteSwatch(
  hex: string,
  alpha: number,
  linkedPalette: LinkedPaletteSnapshot | null | undefined,
  isUnlinked = false,
): ResolvedLinkedPaletteMatch | null {
  if (!linkedPalette || isUnlinked || alpha < 0.995 || linkedPalette.swatches.length === 0) return null;
  const target = normalizeSixHex(hex);
  if (!target) return null;
  const found = linkedPalette.swatches.find((sw) => normalizeSixHex(sw.hex) === target);
  return found ? { paletteTitle: linkedPalette.paletteTitle, label: found.label, hex: target.toUpperCase() } : null;
}

export interface DsEditorColorState {
  editorKind: 'color';
  tokenName: string;
  tokenLabel?: string;
  value: string;
  rect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
}

export interface DsEditorTypeState {
  editorKind: 'type';
  groupName: string;
  styleName: string;
  familyKey: string;
  familyLabel: string;
  families: Record<string, string>;
  fontSize: string;
  lineHeight: string;
  fontWeight: string;
  letterSpacing: string;
  rect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
}

export type DsEditorState = DsEditorColorState | DsEditorTypeState;

export interface DsTypeLiveView {
  groupName: string;
  styleName: string;
  familyKey: string;
  familyLabel: string;
  familyCss: string;
  fontSize: string;
  lineHeight: string;
  fontWeight: string;
  letterSpacing: string;
  preview?: boolean;
}

interface DesignSystemTokenEditorPopoverProps {
  editor: DsEditorState;
  stageWidth: number;
  stageHeight: number;
  linkedPalette?: LinkedPaletteSnapshot | null;
  workspaceFonts?: WorkspaceFontEntry[];
  pageFonts?: string[];
  systemFonts?: string[];
  fontsLoading?: boolean;
  onExportWorkspaceFont?: (font: WorkspaceFontEntry) => Promise<void> | void;
  onRemoveWorkspaceFont?: (font: WorkspaceFontEntry) => Promise<void> | void;
  onLiveUpdate: (patch: DesignSystemTokenPatch, typeView?: DsTypeLiveView) => void;
  onCommit: (patch: DesignSystemTokenPatch) => void;
  onClose: () => void;
}

interface Hsva { h: number; s: number; v: number; a: number; }

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function rgbaToHsva(r: number, g: number, b: number, a: number): Hsva {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max, a: clamp(a, 0, 1) };
}

function hsvaToRgba(h: number, s: number, v: number, a: number) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let [rp, gp, bp] = [0, 0, 0];
  if (h >= 0 && h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return { r: Math.round((rp + m) * 255), g: Math.round((gp + m) * 255), b: Math.round((bp + m) * 255), a: clamp(a, 0, 1) };
}

function rgbToHex(r: number, g: number, b: number): string {
  const hex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function formatColorValue(hsva: Hsva): string {
  const { r, g, b, a } = hsvaToRgba(hsva.h, hsva.s, hsva.v, hsva.a);
  return a >= 0.995 ? rgbToHex(r, g, b).toLowerCase() : `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`;
}

function parseColorToHsva(input: string): Hsva {
  const raw = input.trim();
  if (raw.startsWith('#')) {
    const clean = raw.slice(1);
    if (clean.length === 3) {
      const [r, g, b] = [parseInt(clean[0]! + clean[0]!, 16), parseInt(clean[1]! + clean[1]!, 16), parseInt(clean[2]! + clean[2]!, 16)];
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return rgbaToHsva(r, g, b, 1);
    }
    if (clean.length === 6 || clean.length === 8) {
      const [r, g, b] = [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
      const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return rgbaToHsva(r, g, b, a);
    }
  }
  const rgbMatch = raw.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
  if (rgbMatch) {
    const [r, g, b] = [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
    const a = rgbMatch[4] ? (rgbMatch[4].endsWith('%') ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4])) : 1;
    if ([r, g, b, a].every(Number.isFinite)) return rgbaToHsva(r, g, b, a);
  }
  if (typeof document !== 'undefined') {
    try {
      const probe = document.createElement('span');
      probe.style.color = raw;
      probe.style.display = 'none';
      document.body.appendChild(probe);
      const cs = window.getComputedStyle(probe).color;
      document.body.removeChild(probe);
      if (cs && cs !== raw) return parseColorToHsva(cs);
    } catch {
      // Ignore fallback failure.
    }
  }
  return { h: 222, s: 0.83, v: 0.92, a: 1 };
}

function splitNumUnit(raw: string, fallbackUnit: string): { num: string; unit: string } {
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*(px|rem|em|%)?$/i);
  return m?.[1] ? { num: m[1], unit: m[2] ?? fallbackUnit } : { num: raw.trim() || '14', unit: fallbackUnit };
}

const resolveInitialTypeFamilyCss = (editor: DsEditorTypeState) =>
  editor.families?.[editor.familyKey] || formatFontFamilyCss(editor.familyLabel || editor.familyKey || 'sans-serif');

export const DesignSystemTokenEditorPopover: React.FC<DesignSystemTokenEditorPopoverProps> = ({
  editor, stageWidth, stageHeight, linkedPalette, workspaceFonts = [], pageFonts = [],
  systemFonts = [], fontsLoading = false, onExportWorkspaceFont, onRemoveWorkspaceFont,
  onLiveUpdate, onCommit, onClose,
}) => {
  const { locale, t } = useI18n();
  const storeLinkedPalette = useActiveDesignSystemLinkedPalette();
  const activeLinkedPalette = linkedPalette !== undefined ? linkedPalette : storeLinkedPalette;

  const svRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  const alphaRef = useRef<HTMLDivElement | null>(null);

  const [hsva, setHsva] = useState<Hsva>(() =>
    editor.editorKind === 'color' ? parseColorToHsva(editor.value) : { h: 222, s: 0.83, v: 0.92, a: 1 },
  );
  const [hexDraft, setHexDraft] = useState(() => {
    if (editor.editorKind !== 'color') return '#2864EB';
    const parsed = parseColorToHsva(editor.value);
    const { r, g, b } = hsvaToRgba(parsed.h, parsed.s, parsed.v, parsed.a);
    return rgbToHex(r, g, b);
  });
  const [alphaPctDraft, setAlphaPctDraft] = useState(() =>
    editor.editorKind === 'color' ? String(Math.round(parseColorToHsva(editor.value).a * 100)) : '100',
  );
  const [unlinkedHex, setUnlinkedHex] = useState<string | null>(null);
  const [palettePickerOpen, setPalettePickerOpen] = useState(false);

  const [familyKey, setFamilyKey] = useState(editor.editorKind === 'type' ? editor.familyKey : 'sans');
  const [familyCss, setFamilyCss] = useState(() =>
    editor.editorKind === 'type' ? resolveInitialTypeFamilyCss(editor) : 'sans-serif',
  );
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [fontWeight, setFontWeight] = useState(editor.editorKind === 'type' ? String(editor.fontWeight || '500') : '500');
  const [fontSizeState, setFontSizeState] = useState(() =>
    editor.editorKind === 'type' ? splitNumUnit(editor.fontSize, 'px') : { num: '14', unit: 'px' },
  );
  const [lineHeightState, setLineHeightState] = useState(() =>
    editor.editorKind === 'type'
      ? splitNumUnit(editor.lineHeight || '20px', editor.lineHeight && !/[a-z]/i.test(editor.lineHeight) ? '' : 'px')
      : { num: '20', unit: 'px' },
  );
  const [letterSpacingState, setLetterSpacingState] = useState(() =>
    editor.editorKind === 'type' ? splitNumUnit(editor.letterSpacing || '0', 'em') : { num: '0', unit: 'em' },
  );

  const latestColorRef = useRef(editor.editorKind === 'color' ? editor.value : '');
  const activeTokenKeyRef = useRef(editor.editorKind === 'color' ? editor.tokenName : '');
  const typeCommitTimerRef = useRef<number | null>(null);
  const pendingPatchRef = useRef<DesignSystemTokenPatch | null>(null);

  useEffect(() => {
    if (typeCommitTimerRef.current !== null) {
      window.clearTimeout(typeCommitTimerRef.current);
      typeCommitTimerRef.current = null;
    }
    pendingPatchRef.current = null;
    if (editor.editorKind === 'color') {
      if (activeTokenKeyRef.current !== editor.tokenName) {
        activeTokenKeyRef.current = editor.tokenName;
        setUnlinkedHex(null);
        setPalettePickerOpen(false);
      }
      const parsed = parseColorToHsva(editor.value);
      const { r, g, b } = hsvaToRgba(parsed.h, parsed.s, parsed.v, parsed.a);
      setHsva(parsed);
      setHexDraft(rgbToHex(r, g, b));
      setAlphaPctDraft(String(Math.round(parsed.a * 100)));
      latestColorRef.current = editor.value;
    } else {
      setFamilyKey(editor.familyKey || 'sans');
      setFamilyCss(resolveInitialTypeFamilyCss(editor));
      setFontPickerOpen(false);
      setFontWeight(String(editor.fontWeight || '500'));
      setFontSizeState(splitNumUnit(editor.fontSize, 'px'));
      setLineHeightState(
        splitNumUnit(editor.lineHeight || '20px', editor.lineHeight && !/[a-z]/i.test(editor.lineHeight) ? '' : 'px'),
      );
      setLetterSpacingState(splitNumUnit(editor.letterSpacing || '0', 'em'));
    }
  }, [editor]);

  useEffect(
    () => () => {
      if (typeCommitTimerRef.current !== null) {
        window.clearTimeout(typeCommitTimerRef.current);
        typeCommitTimerRef.current = null;
      }
    },
    [],
  );

  const handleClose = () => {
    if (typeCommitTimerRef.current !== null) {
      window.clearTimeout(typeCommitTimerRef.current);
      typeCommitTimerRef.current = null;
    }
    if (pendingPatchRef.current) {
      const pending = pendingPatchRef.current;
      pendingPatchRef.current = null;
      onCommit(pending);
    }
    onClose();
  };

  const previewRgbForMatch = hsvaToRgba(hsva.h, hsva.s, hsva.v, 1);
  const previewHexForMatch = rgbToHex(previewRgbForMatch.r, previewRgbForMatch.g, previewRgbForMatch.b);
  const previewIsUnlinked =
    unlinkedHex !== null && unlinkedHex.toUpperCase() === previewHexForMatch.toUpperCase();
  const previewMatchedSwatch =
    editor.editorKind === 'color'
      ? resolveLinkedPaletteSwatch(previewHexForMatch, hsva.a, activeLinkedPalette, previewIsUnlinked)
      : null;
  const hasSwatchesRow = Boolean(
    editor.editorKind === 'color' &&
      activeLinkedPalette?.swatches.length &&
      (previewMatchedSwatch || palettePickerOpen),
  );
  const popWidth = editor.editorKind === 'color' ? 294 : 292;
  const popHeight = editor.editorKind === 'color' ? (hasSwatchesRow ? 336 : 252) : 236;
  const left = clamp(editor.rect.left, 16, Math.max(16, stageWidth - popWidth - 16));
  const fitsBelow = editor.rect.bottom + 8 + popHeight <= stageHeight - 12;
  const top = fitsBelow
    ? editor.rect.bottom + 8
    : clamp(editor.rect.top - popHeight - 8, 12, Math.max(12, stageHeight - popHeight - 12));

  const emitColor = (next: Hsva, shouldCommit: boolean, forceDetach = false) => {
    if (editor.editorKind !== 'color') return;
    setHsva(next);
    const { r, g, b } = hsvaToRgba(next.h, next.s, next.v, next.a);
    const nextHex = rgbToHex(r, g, b);
    setHexDraft(nextHex);
    setAlphaPctDraft(String(Math.round(next.a * 100)));
    if (forceDetach) {
      setUnlinkedHex(nextHex);
      setPalettePickerOpen(false);
    }
    const formatted = formatColorValue(next);
    latestColorRef.current = formatted;
    const patch: DesignSystemTokenPatch = { kind: 'color', name: editor.tokenName, value: formatted };
    onLiveUpdate(patch);
    if (shouldCommit) {
      pendingPatchRef.current = null;
      onCommit(patch);
    } else {
      pendingPatchRef.current = patch;
    }
  };

  const attachDrag =
    (el: HTMLDivElement | null, onMoveAt: (rx: number, ry: number, commit: boolean) => void) =>
    (e: React.PointerEvent) => {
      if (!el) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const calc = (clientX: number, clientY: number) => {
        const rect = el.getBoundingClientRect();
        return {
          rx: clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1),
          ry: clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1),
        };
      };
      const start = calc(e.clientX, e.clientY);
      onMoveAt(start.rx, start.ry, false);
      const onMove = (me: PointerEvent) => {
        const pt = calc(me.clientX, me.clientY);
        onMoveAt(pt.rx, pt.ry, false);
      };
      const onUp = (ue: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const pt = calc(ue.clientX, ue.clientY);
        onMoveAt(pt.rx, pt.ry, true);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

  const handleEyeDropper = async () => {
    const EyeDropperCtor = (
      window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }
    ).EyeDropper;
    if (!EyeDropperCtor) return;
    try {
      const res = await new EyeDropperCtor().open();
      if (res?.sRGBHex) {
        setUnlinkedHex(null);
        emitColor({ ...parseColorToHsva(res.sRGBHex), a: hsva.a }, true);
      }
    } catch {
      // User canceled eyedropper.
    }
  };

  const emitType = (
    nextVals: {
      familyKey?: string;
      familyCss?: string;
      fontWeight?: string;
      fontSize?: { num: string; unit: string };
      lineHeight?: { num: string; unit: string };
      letterSpacing?: { num: string; unit: string };
    },
    immediateCommit = false,
  ) => {
    if (editor.editorKind !== 'type') return;
    const fk = nextVals.familyKey ?? familyKey;
    const fw = nextVals.fontWeight ?? fontWeight;
    const fs = nextVals.fontSize ?? fontSizeState;
    const lh = nextVals.lineHeight ?? lineHeightState;
    const ls = nextVals.letterSpacing ?? letterSpacingState;
    const famCss = nextVals.familyCss ?? editor.families[fk] ?? familyCss;
    const famLabel = extractPrimaryFontName(famCss) || fk;
    const fsVal = fs.num ? `${fs.num}${fs.unit || 'px'}` : editor.fontSize;
    const lhVal = lh.num ? `${lh.num}${lh.unit}` : editor.lineHeight;
    const lsVal = ls.num ? `${ls.num}${ls.unit || 'em'}` : editor.letterSpacing;

    const patch: DesignSystemTokenPatch = {
      kind: 'type',
      groupName: editor.groupName,
      styleName: editor.styleName,
      family: fk,
      fontSize: fsVal,
      ...(lhVal ? { lineHeight: lhVal } : {}),
      fontWeight: /^\d+$/.test(fw) ? Number(fw) : fw,
      ...(lsVal ? { letterSpacing: lsVal } : {}),
    };
    onLiveUpdate(patch, {
      groupName: editor.groupName,
      styleName: editor.styleName,
      familyKey: fk,
      familyLabel: famLabel,
      familyCss: famCss,
      fontSize: fsVal,
      lineHeight: lhVal,
      fontWeight: fw,
      letterSpacing: lsVal,
    });

    if (typeCommitTimerRef.current !== null) {
      window.clearTimeout(typeCommitTimerRef.current);
      typeCommitTimerRef.current = null;
    }
    if (immediateCommit) {
      pendingPatchRef.current = null;
      onCommit(patch);
    } else {
      pendingPatchRef.current = patch;
      typeCommitTimerRef.current = window.setTimeout(() => {
        typeCommitTimerRef.current = null;
        pendingPatchRef.current = null;
        onCommit(patch);
      }, 240);
    }
  };

  if (editor.editorKind === 'color') {
    const pureHueRgb = hsvaToRgba(hsva.h, 1, 1, 1);
    const pureHueCss = `rgb(${pureHueRgb.r}, ${pureHueRgb.g}, ${pureHueRgb.b})`;
    const curRgb = hsvaToRgba(hsva.h, hsva.s, hsva.v, 1);
    const curHex = rgbToHex(curRgb.r, curRgb.g, curRgb.b);
    const curSolidCss = `rgb(${curRgb.r}, ${curRgb.g}, ${curRgb.b})`;
    const hasEyeDropper =
      typeof window !== 'undefined' && typeof (window as unknown as { EyeDropper?: unknown }).EyeDropper === 'function';

    const cssVarLabel = editor.tokenName.startsWith('--') ? editor.tokenName : `--${editor.tokenName}`;
    const isUnlinked = unlinkedHex !== null && unlinkedHex.toUpperCase() === curHex.toUpperCase();
    const matchedSwatch = resolveLinkedPaletteSwatch(curHex, hsva.a, activeLinkedPalette, isUnlinked);
    const paletteSwatches = activeLinkedPalette?.swatches.slice(0, 16) ?? [];
    const showPaletteSwatches =
      paletteSwatches.length > 0 && Boolean(activeLinkedPalette) && (Boolean(matchedSwatch) || palettePickerOpen);
    const isZh = locale === 'zh-CN';
    const headerTitle = editor.tokenLabel?.trim() || (isZh ? '色彩变量' : 'Color Token');

    const handleCopyValue = async () => {
      const textToCopy = matchedSwatch
        ? `var(--${matchedSwatch.label.toLowerCase().replace(/\s+/g, '-')}, ${matchedSwatch.hex})`
        : formatColorValue(hsva).toUpperCase();
      try {
        await navigator.clipboard?.writeText(textToCopy);
      } catch {
        // Ignore clipboard errors in restricted contexts.
      }
    };

    return (
      <FloatingDismissLayer
        onDismiss={handleClose}
        className="ae-pop-in absolute z-30 w-[294px] rounded-[15px] border border-[rgba(15,23,42,0.085)] bg-white/98 p-3.5 shadow-[0_18px_44px_-10px_rgba(15,26,48,0.18),0_2px_7px_rgba(15,23,42,0.06)] backdrop-blur-xl select-none"
        style={{ left: `${left}px`, top: `${top}px` }}
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-[13.5px] font-semibold text-[#151923]">
              {headerTitle}
            </span>
            <code className="truncate font-mono text-[11.5px] text-[#868e9e]">{cssVarLabel}</code>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={isZh ? '关闭颜色编辑器' : 'Close color editor'}
            className="inline-grid h-[25px] w-[25px] shrink-0 cursor-pointer place-items-center rounded-[7px] text-[#7c8596] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821]"
          >
            <Icon icon="vibit-solid:close" className="h-4 w-4" />
          </button>
        </div>

        <div
          ref={svRef}
          onPointerDown={attachDrag(svRef.current, (rx, ry, commit) => emitColor({ ...hsva, s: rx, v: 1 - ry }, commit, true))}
          className="relative h-[140px] w-full cursor-crosshair overflow-hidden rounded-[9.5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]"
          style={{ backgroundColor: pureHueCss }}
        >
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to right, #ffffff, transparent)' }} />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #000000, transparent)' }} />
          <div
            className="pointer-events-none absolute h-[13px] w-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(15,23,42,0.2),0_1px_4px_rgba(15,23,42,0.24)]"
            style={{ left: `${hsva.s * 100}%`, top: `${(1 - hsva.v) * 100}%`, backgroundColor: curSolidCss }}
          />
        </div>

        <div
          ref={hueRef}
          onPointerDown={attachDrag(hueRef.current, (rx, _ry, commit) => emitColor({ ...hsva, h: rx * 360 }, commit, true))}
          className="relative mt-2.5 h-[9px] w-full cursor-pointer rounded-full"
          style={{
            background: 'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
          }}
        >
          <div
            className="pointer-events-none absolute top-1/2 h-[13px] w-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(15,23,42,0.2),0_1px_4px_rgba(15,23,42,0.24)]"
            style={{ left: `${(hsva.h / 360) * 100}%`, backgroundColor: pureHueCss }}
          />
        </div>

        <div
          ref={alphaRef}
          onPointerDown={attachDrag(alphaRef.current, (rx, _ry, commit) => emitColor({ ...hsva, a: rx }, commit, rx < 0.995))}
          className="relative mt-2 h-[9px] w-full cursor-pointer overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #d8dde6 25%, transparent 25%), linear-gradient(-45deg, #d8dde6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d8dde6 75%), linear-gradient(-45deg, transparent 75%, #d8dde6 75%)',
            backgroundSize: '6px 6px',
            backgroundPosition: '0 0, 0 3px, 3px -3px, -3px 0',
          }}
        >
          <div className="absolute inset-0" style={{ background: `linear-gradient(to right, transparent, ${curSolidCss})` }} />
          <div
            className="pointer-events-none absolute top-1/2 h-[13px] w-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.2),0_1px_4px_rgba(15,23,42,0.24)]"
            style={{ left: `${hsva.a * 100}%` }}
          />
        </div>

        {/* Single Value Row: Copy/Rebind + either Linked Palette Bar (14_token.png) OR Custom Hex|Alpha Bar */}
        <div className="mt-2.5 flex items-center gap-1.5">
          <button type="button" onClick={() => void handleCopyValue()} title={isZh ? '复制变量值' : 'Copy token value'} aria-label={isZh ? '复制变量值' : 'Copy token value'}
            className="inline-grid h-[31px] w-[31px] shrink-0 cursor-pointer place-items-center rounded-[8.5px] bg-[#f3f5f9] text-[#6c7586] transition-colors hover:bg-[#e8ecf4] hover:text-[#181e29]">
            <Icon icon="vibit-solid:copy" className="h-3.5 w-3.5" />
          </button>

          {!matchedSwatch && paletteSwatches.length > 0 ? (
            <button type="button" onClick={() => setPalettePickerOpen((v) => !v)} title={isZh ? '关联至色板变量' : 'Bind to linked palette'} aria-label={isZh ? '关联至色板变量' : 'Bind to linked palette'}
              className={`inline-grid h-[31px] w-[31px] shrink-0 cursor-pointer place-items-center rounded-[8.5px] transition-colors ${palettePickerOpen ? 'bg-[#eef3ff] text-[#2864eb]' : 'bg-[#f3f5f9] text-[#6c7586] hover:bg-[#e8ecf4] hover:text-[#181e29]'}`}>
              <Icon icon="vibit-solid:palette" className="h-3.5 w-3.5" />
            </button>
          ) : hasEyeDropper && !matchedSwatch ? (
            <button type="button" onClick={() => void handleEyeDropper()} title={t('dsTokenEditor.pickColor')}
              className="inline-grid h-[31px] w-[31px] shrink-0 cursor-pointer place-items-center rounded-[8.5px] bg-[#f3f5f9] text-[#6c7586] transition-colors hover:bg-[#e8ecf4] hover:text-[#181e29]">
              <Icon icon="vibit-solid:pipette" className="h-3.5 w-3.5" />
            </button>
          ) : null}

          {matchedSwatch ? (
            <div data-linked-palette-ref={`${matchedSwatch.paletteTitle} · ${matchedSwatch.label}`}
              className="flex h-[31px] min-w-0 flex-1 items-center justify-between gap-1.5 rounded-[8.5px] bg-[#eef3ff] pr-1 pl-2 shadow-[inset_0_0_0_1px_rgba(40,100,235,0.18)]">
              <div className="flex min-w-0 items-center gap-1.5 text-[12px]">
                <span className="h-4 w-4 shrink-0 rounded-[4.5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]" style={{ backgroundColor: matchedSwatch.hex }} />
                <Icon icon="vibit-solid:link" className="h-3.5 w-3.5 shrink-0 text-[#2864eb]" />
                <span className="truncate text-[#6b768b]">
                  {matchedSwatch.paletteTitle} · <b className="font-semibold text-[#172133]">{matchedSwatch.label}</b>
                </span>
              </div>
              <button type="button" onClick={() => { setUnlinkedHex(curHex); setPalettePickerOpen(false); }}
                title={isZh ? '解除关联并手调独特颜色' : 'Unlink from palette swatch'} aria-label={isZh ? '解除色板关联' : 'Unlink from palette swatch'}
                className="inline-grid h-[23px] w-[23px] shrink-0 cursor-pointer place-items-center rounded-[6px] text-[#6f7b91] transition-colors hover:bg-white hover:text-[#181e29]">
                <Icon icon="vibit-solid:unlink" className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex h-[31px] min-w-0 flex-1 items-center rounded-[8.5px] bg-[#f3f5f9] px-2 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]">
              <span className="mr-1.5 h-[17px] w-[17px] shrink-0 rounded-[4.5px] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)]" style={{ backgroundColor: curSolidCss }} />
              <input type="text" value={hexDraft}
                onChange={(e) => {
                  const nextHex = e.target.value;
                  setHexDraft(nextHex);
                  if (/^#?[0-9a-f]{6}$/i.test(nextHex.trim())) {
                    const norm = nextHex.trim().startsWith('#') ? nextHex.trim() : `#${nextHex.trim()}`;
                    setPalettePickerOpen(false);
                    emitColor({ ...parseColorToHsva(norm), a: hsva.a }, false, true);
                  }
                }}
                onBlur={() => {
                  if (/^#?[0-9a-f]{6}$/i.test(hexDraft.trim())) {
                    const norm = hexDraft.trim().startsWith('#') ? hexDraft.trim() : `#${hexDraft.trim()}`;
                    emitColor({ ...parseColorToHsva(norm), a: hsva.a }, true, true);
                  }
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur(); }}
                className="min-w-0 flex-1 bg-transparent font-mono text-[12px] font-medium text-[#181e29] focus:outline-none"
                aria-label={t('dsTokenEditor.hexColorAria')} />
              <div className="mx-1.5 h-3.5 w-px bg-[rgba(15,23,42,0.1)]" />
              <input type="text" value={alphaPctDraft}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^\d]/g, '');
                  setAlphaPctDraft(val);
                  const num = Number(val);
                  if (val && Number.isFinite(num)) {
                    const nextAlpha = clamp(num / 100, 0, 1);
                    emitColor({ ...hsva, a: nextAlpha }, false, nextAlpha < 0.995);
                  }
                }}
                onBlur={() => emitColor(hsva, true)}
                className="w-7 bg-transparent text-right font-mono text-[12px] font-medium text-[#181e29] focus:outline-none"
                aria-label={t('dsTokenEditor.alphaPctAria')} />
              <span className="ml-0.5 text-[11px] text-[#7c8596]">%</span>
            </div>
          )}
        </div>

        {showPaletteSwatches && activeLinkedPalette ? (
          <div className="mt-2.5 border-t border-[#eef0f5] pt-2.5">
            <div className="mb-2 flex items-center justify-between gap-2 text-[11.5px] text-[#868e9e]">
              <span className="truncate">
                {matchedSwatch
                  ? (isZh ? `关联色板 · ${activeLinkedPalette.paletteTitle}` : `Linked Palette · ${activeLinkedPalette.paletteTitle}`)
                  : (isZh ? `选择色板引用 · ${activeLinkedPalette.paletteTitle}` : `Select Swatch · ${activeLinkedPalette.paletteTitle}`)}
              </span>
              {matchedSwatch ? <code className="shrink-0 font-mono text-[11px] text-[#7c8596]">{matchedSwatch.hex}</code> : null}
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {paletteSwatches.map((sw) => {
                const norm = normalizeSixHex(sw.hex) ?? sw.hex.toLowerCase();
                const isActive = Boolean(matchedSwatch && normalizeSixHex(matchedSwatch.hex) === norm);
                return (
                  <button key={`${sw.label}-${norm}`} type="button" aria-pressed={isActive}
                    title={`${activeLinkedPalette.paletteTitle} · ${sw.label} (${norm.toUpperCase()})`}
                    onClick={() => { setUnlinkedHex(null); setPalettePickerOpen(false); emitColor({ ...parseColorToHsva(norm), a: 1 }, true, false); }}
                    className={`aspect-square w-full cursor-pointer rounded-[5.5px] transition-transform hover:scale-106 ${isActive ? 'shadow-[0_0_0_1.5px_#ffffff,0_0_0_3px_#2864eb]' : 'shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)]'}`}
                    style={{ backgroundColor: norm }} />
                );
              })}
            </div>
          </div>
        ) : null}
      </FloatingDismissLayer>
    );
  }

  const weightOptions = [
    { value: '300', label: t('dsTokenEditor.weightLight') },
    { value: '400', label: t('dsTokenEditor.weightRegular') },
    { value: '500', label: t('dsTokenEditor.weightMedium') },
    { value: '600', label: t('dsTokenEditor.weightSemibold') },
    { value: '700', label: t('dsTokenEditor.weightBold') },
    { value: '800', label: t('dsTokenEditor.weightExtraBold') },
  ];

  const extraDsFonts: ExtraFontOption[] = Object.entries(editor.families || {}).map(([key, cssVal]) => ({
    key,
    family: extractPrimaryFontName(cssVal) || key,
    cssValue: cssVal,
    badge: key,
  }));

  const previewTypeFont = (previewCss: string | null) => {
    if (editor.editorKind !== 'type') return;
    const nextCss = previewCss ?? familyCss;
    const nextLabel = extractPrimaryFontName(nextCss) || familyKey;
    const fsVal = fontSizeState.num ? `${fontSizeState.num}${fontSizeState.unit || 'px'}` : editor.fontSize;
    const lhVal = lineHeightState.num ? `${lineHeightState.num}${lineHeightState.unit}` : editor.lineHeight;
    const lsVal = letterSpacingState.num ? `${letterSpacingState.num}${letterSpacingState.unit || 'em'}` : editor.letterSpacing;
    onLiveUpdate(
      { kind: 'type', groupName: editor.groupName, styleName: editor.styleName, family: familyKey },
      {
        groupName: editor.groupName, styleName: editor.styleName, familyKey, familyLabel: nextLabel,
        familyCss: nextCss, fontSize: fsVal, lineHeight: lhVal, fontWeight, letterSpacing: lsVal, preview: true,
      },
    );
  };

  const handleSelectTypeFont = (selectedCss: string) => {
    if (editor.editorKind !== 'type') return;
    const primary = extractPrimaryFontName(selectedCss);
    const matched = Object.entries(editor.families || {}).find(
      ([k, v]) => k === selectedCss || extractPrimaryFontName(v).toLowerCase() === primary.toLowerCase(),
    );
    const [nextKey, nextCss] = matched ? [matched[0], matched[1]] : [selectedCss, selectedCss];
    setFamilyKey(nextKey);
    setFamilyCss(nextCss);
    emitType({ familyKey: nextKey, familyCss: nextCss }, true);
  };

  return (
    <FloatingDismissLayer
      onDismiss={handleClose}
      dismissDisabled={fontPickerOpen}
      className="ae-pop-in absolute w-[292px] rounded-[16px] border border-[rgba(15,23,42,0.085)] bg-white/98 p-3.5 shadow-xl backdrop-blur-xl select-none"
      style={{ left: `${left}px`, top: `${top}px` }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[13.5px] font-semibold text-[#151923]">{t('dsTokenEditor.textHeading')}</span>
        <button
          type="button"
          onClick={handleClose}
          aria-label={t('dsTokenEditor.closeTypeAria')}
          className="inline-grid h-[25px] w-[25px] cursor-pointer place-items-center rounded-[7px] text-[#7c8596] transition-colors hover:bg-[#f2f4f8] hover:text-[#151821]"
        >
          <Icon icon="vibit-solid:close" className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-2.5">
        <FontPicker
          value={familyCss}
          extraFonts={extraDsFonts}
          workspaceFonts={workspaceFonts}
          pageFonts={pageFonts}
          systemFonts={systemFonts}
          loading={fontsLoading}
          side="bottom"
          align="start"
          ariaLabel={t('dsTokenEditor.fontFamilyAria')}
          triggerClassName="flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-[8.5px] bg-[#eceff6] px-3 text-left text-[12.5px] font-medium text-[#151923] outline-none transition-colors hover:bg-[#e3e7f1] focus:bg-white focus:ring-2 focus:ring-[#2864eb]"
          onOpenChange={setFontPickerOpen}
          onSelectFont={handleSelectTypeFont}
          onPreviewFont={previewTypeFont}
          onExportWorkspaceFont={onExportWorkspaceFont}
          onRemoveWorkspaceFont={onRemoveWorkspaceFont}
        />
      </div>

      <div className="mb-2.5 grid grid-cols-2 gap-2">
        <div className="relative">
          <select
            value={fontWeight}
            onChange={(e) => {
              const w = e.target.value;
              setFontWeight(w);
              emitType({ fontWeight: w }, true);
            }}
            className="h-9 w-full cursor-pointer appearance-none rounded-[8.5px] bg-[#eceff6] pr-7 pl-3 text-[12.5px] font-medium text-[#151923] focus:bg-white focus:ring-2 focus:ring-[#2864eb] focus:outline-none"
            aria-label={t('dsTokenEditor.fontWeightAria')}
          >
            {weightOptions.map((w) => (
              <option key={w.value} value={w.value}>{w.label}</option>
            ))}
          </select>
          <Icon
            icon="vibit-solid:chevron-down"
            className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8596]"
          />
        </div>

        <label className="flex h-9 items-center rounded-[8.5px] bg-[#eceff6] px-3 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]">
          <input
            type="text"
            inputMode="decimal"
            value={fontSizeState.num}
            onChange={(e) => {
              const next = { ...fontSizeState, num: e.target.value };
              setFontSizeState(next);
              if (/^-?\d+(?:\.\d+)?$/.test(e.target.value.trim())) emitType({ fontSize: next }, false);
            }}
            onBlur={() => emitType({ fontSize: fontSizeState }, true)}
            className="min-w-0 flex-1 bg-transparent font-mono text-[12.5px] font-medium text-[#151923] focus:outline-none"
            aria-label={t('dsTokenEditor.fontSizeAria')}
          />
          <span className="ml-1 text-[11.5px] text-[#7c8596]">{fontSizeState.unit || 'px'}</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex h-9 items-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]">
          <Icon icon="lucide:move-vertical" className="h-3.5 w-3.5 shrink-0 text-[#7c8596]" />
          <input
            type="text"
            inputMode="decimal"
            value={lineHeightState.num}
            onChange={(e) => {
              const next = { ...lineHeightState, num: e.target.value };
              setLineHeightState(next);
              if (/^-?\d+(?:\.\d+)?$/.test(e.target.value.trim())) emitType({ lineHeight: next }, false);
            }}
            onBlur={() => emitType({ lineHeight: lineHeightState }, true)}
            className="min-w-0 flex-1 bg-transparent font-mono text-[12.5px] font-medium text-[#151923] focus:outline-none"
            aria-label={t('dsTokenEditor.lineHeightAria')}
          />
          {lineHeightState.unit ? <span className="text-[11.5px] text-[#7c8596]">{lineHeightState.unit}</span> : null}
        </label>

        <label className="flex h-9 items-center gap-1.5 rounded-[8.5px] bg-[#eceff6] px-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2864eb]">
          <Icon icon="vibit-solid:text-size" className="h-3.5 w-3.5 shrink-0 text-[#7c8596]" />
          <input
            type="text"
            inputMode="decimal"
            value={letterSpacingState.num}
            onChange={(e) => {
              const next = { ...letterSpacingState, num: e.target.value };
              setLetterSpacingState(next);
              if (/^-?\d+(?:\.\d+)?$/.test(e.target.value.trim())) emitType({ letterSpacing: next }, false);
            }}
            onBlur={() => emitType({ letterSpacing: letterSpacingState }, true)}
            className="min-w-0 flex-1 bg-transparent font-mono text-[12.5px] font-medium text-[#151923] focus:outline-none"
            aria-label={t('dsTokenEditor.letterSpacingAria')}
          />
          <span className="text-[11.5px] text-[#7c8596]">{letterSpacingState.unit || 'em'}</span>
        </label>
      </div>
    </FloatingDismissLayer>
  );
};
