import {
  computeApcaContrast as contrastApca,
  computeWcagContrast as contrastWcag,
  formatCssOklch,
  generateColorRamp,
  hexToOklch,
  oklchToHex as convertOklch,
} from '@antielement/shared';

export {
  DEFAULT_COLOR_RAMP_STEPS as RAMP_STEPS,
  type ColorRampStep as RampStep,
  type OklchColor,
  hexToOklch,
} from '@antielement/shared';

export function normalizeHex(input: string): string | null {
  const trimmed = (input || '').trim();
  const shortMatch = /^#?([0-9a-f]{3})$/i.exec(trimmed);
  if (shortMatch?.[1]) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const fullMatch = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(trimmed);
  if (fullMatch?.[1]) {
    return `#${fullMatch[1].toLowerCase()}`;
  }
  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(trimmed);
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, Number(rgbMatch[1])));
    const g = Math.min(255, Math.max(0, Number(rgbMatch[2])));
    const b = Math.min(255, Math.max(0, Number(rgbMatch[3])));
    return rgbToHex(r, g, b);
  }
  return null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
  const hexByte = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${hexByte(r)}${hexByte(g)}${hexByte(b)}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (normalizeHex(hex) ?? '#2864eb').slice(1);
  return {
    r: Number.parseInt(clean.slice(0, 2), 16) || 0,
    g: Number.parseInt(clean.slice(2, 4), 16) || 0,
    b: Number.parseInt(clean.slice(4, 6), 16) || 0,
  };
}

export function formatRgbCss(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const { r: rByte, g: gByte, b: bByte } = hexToRgb(hex);
  const r = rByte / 255;
  const g = gByte / 255;
  const b = bByte / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) {
    h = ((g - b) / d) % 6;
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h = Math.round(h * 60);
  if (h < 0) h += 360;
  return {
    h,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function formatHslCss(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  return `${h}°, ${s}%, ${l}%`;
}

export function oklchToHex(l: number, c: number, h: number): string {
  return convertOklch({ l, c, h });
}

export function formatOklchCss(hex: string): string {
  return formatCssOklch(hexToOklch(hex));
}

export function generateClientColorRamp(seedHex: string): Record<string, string> {
  return Object.fromEntries(generateColorRamp(seedHex).map((sw) => [sw.step, sw.hex]));
}

export function computeWcagContrast(fg: string, bg: string) {
  const result = contrastWcag(fg, bg);
  const level = result.aaaNormal
    ? 'AAA'
    : result.aaNormal
      ? 'AA'
      : result.aaLarge
        ? 'AA Large'
        : 'Low';
  return { ...result, level };
}

export function computeApcaContrast(fg: string, bg: string) {
  const result = contrastApca(fg, bg);
  return { ...result, passBody: result.bodyPass, passHeading: result.largePass };
}

export type WcagContrastResult = ReturnType<typeof computeWcagContrast>;
export type ApcaContrastResult = ReturnType<typeof computeApcaContrast>;

export function pickReadableTextOn(bgHex: string): '#111318' | '#f8fafc' {
  const onDark = computeWcagContrast('#f8fafc', bgHex).ratio;
  const onLight = computeWcagContrast('#111318', bgHex).ratio;
  return onDark >= onLight ? '#f8fafc' : '#111318';
}
