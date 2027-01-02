import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FALLBACK_ICON_NAMES,
  REGISTERED_ICON_NAMES,
  VIBIT_SOLID_ICON_NAMES,
} from './icons.js';
import {
  kindToVibitRailIconName,
  renderVibitRailFrame,
} from '../components/VibitRailMotionIcon.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rendererSrcDir = path.resolve(__dirname, '..');

function collectRendererSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectRendererSourceFiles(full, acc);
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !entry.name.includes('.test.') &&
      !entry.name.endsWith('.generated.ts')
    ) {
      acc.push(full);
    }
  }
  return acc;
}

describe('icon subset & Vibit Solid registration', () => {
  it('registers every vibit-solid/heroicons/lucide icon referenced in desktop renderer source', () => {
    const referenced = new Set<string>([
      'lucide:align-left',
      'lucide:align-center',
      'lucide:align-right',
      'lucide:align-justify',
    ]);

    for (const file of collectRendererSourceFiles(rendererSrcDir)) {
      const content = fs.readFileSync(file, 'utf8');
      for (const match of content.matchAll(/(vibit-solid|heroicons|lucide):([a-z0-9-]+)/g)) {
        const name = match[2];
        if (!name || name.endsWith('-')) {
          continue;
        }
        referenced.add(match[0]);
      }
    }

    const missing = [...referenced].filter((icon) => !REGISTERED_ICON_NAMES.has(icon));
    expect(missing).toEqual([]);
  });

  it('registers the complete Vibit Solid set while keeping third-party fallback subsets compact', () => {
    expect(VIBIT_SOLID_ICON_NAMES.size).toBeGreaterThanOrEqual(80);
    expect(VIBIT_SOLID_ICON_NAMES.has('vibit-solid:library')).toBe(true);
    expect(VIBIT_SOLID_ICON_NAMES.has('vibit-solid:motion')).toBe(true);
    expect(FALLBACK_ICON_NAMES.size).toBeLessThan(100);
  });

  it('renders valid SVG frames across all 8 Vibit rail animated icons', () => {
    const kinds = [
      'all',
      'design',
      'design-system',
      'icon',
      'font',
      'palette',
      'logo',
      'motion',
    ] as const;

    for (const kind of kinds) {
      const railName = kindToVibitRailIconName(kind);
      const restStart = renderVibitRailFrame(railName, 0, 'testMask');
      const mid = renderVibitRailFrame(railName, 0.45, 'testMask');
      const restEnd = renderVibitRailFrame(railName, 1, 'testMask');

      expect(restStart).toContain('<path ');
      expect(restStart).toBe(restEnd);
      expect(mid).toContain('<path ');
      expect(mid).not.toBe(restStart);
    }
  });
});
