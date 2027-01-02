import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { strFromU8, unzipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { currentIconAnimations, getArtifactLocksPath, type IconAnimation } from '@antielement/shared';
import { createProject, upsertArtifactPayload, writeFileAtomic } from '../store.js';
import { handleIconArtifactOp, type IconArtifactPayload } from './index.js';

const svg = '<svg viewBox="0 0 24 24"><path d="M1 2L9 3Z"/></svg>';
const name = 'custom:book';
const clip: IconAnimation = {
  id: 'open', label: '展开', trigger: 'hover', durationMs: 660,
  layers: [{ origin: [3, 12], frames: [{ at: 0 }, { at: .5, rotate: 20 }, { at: 1 }] }],
};
const enter = { ...clip, id: 'in', trigger: 'enter', label: '入场' } as const;
const slot = '<i data-ae-icon="@nav/custom:book" data-ae-motion="open"></i>';

describe('motion in versioned icon sets', () => {
  let home: string;
  const op = (action: string, args = {}) => handleIconArtifactOp('project', 'icons', action, args, home);
  const list = async () => await op('list') as IconArtifactPayload;
  const update = (expectedRevision: number, ...animationChanges: unknown[]) =>
    op('update-animations', { expectedRevision, animationChanges });
  beforeEach(async () => {
    home = await fs.mkdtemp(path.join(os.tmpdir(), 'vibit-icon-motion-'));
    await createProject({ id: 'project', name: 'Project' }, home);
    await op('import-svgs', { icons: [{ name, svg }, { name: 'custom:pen', svg }] });
  });
  afterEach(() => fs.rm(home, { force: true, recursive: true }));

  it('merges and removes by id, retains separate timelines across a drawing replacement and rollback', async () => {
    const versionId = (await list()).icons[name]!.current;
    await update(1, { name, animations: [enter, clip] });
    await update(2, { name, animations: [{ ...clip, durationMs: 450 }] });
    expect(currentIconAnimations((await list()).icons[name]!)).toEqual([enter, { ...clip, durationMs: 450 }]);
    await op('import-svgs', { icons: [{ name, svg }] });
    expect(currentIconAnimations((await list()).icons[name]!)).toEqual([]);
    await op('select', { expectedRevision: 4, changes: [{ name, versionId }] });
    await update(5, { name, removeIds: ['in'] });
    expect(currentIconAnimations((await list()).icons[name]!)).toEqual([{ ...clip, durationMs: 450 }]);
    await update(6, { name, removeIds: ['open'] });
    expect((await list()).icons[name]!.animationsByVersion).toBeUndefined();
  });

  it('enforces revision, item locks and all-or-nothing edits on both write paths', async () => {
    const first = { name, animations: [clip] };
    const before = await list();
    await expect(update(0, first)).rejects.toMatchObject({ statusCode: 409 });
    await expect(op('update-animations', { animationChanges: [first] })).rejects.toMatchObject({ statusCode: 400 });
    await expect(update(1, first, { name: 'missing', animations: [enter] })).rejects.toMatchObject({ statusCode: 400 });
    await writeFileAtomic(getArtifactLocksPath('project', 'icons', home), JSON.stringify({ items: ['pen'] }));
    await expect(update(1, first, { ...first, name: 'pen' })).rejects.toMatchObject({ statusCode: 423 });
    const payload = structuredClone(before);
    const pen = payload.icons['custom:pen']!;
    pen.animationsByVersion = { [pen.current!]: [clip] };
    const put = () => upsertArtifactPayload('project', 'icons', { kind: 'icon', payload: { ...payload } }, home);
    await expect(put()).rejects.toMatchObject({ statusCode: 423 });
    delete pen.animationsByVersion;
    const book = payload.icons[name]!;
    book.animationsByVersion = { [book.current!]: [{ ...clip, layers: [] }] };
    await expect(put()).rejects.toMatchObject({ statusCode: 400 });
    expect(await list()).toEqual(before);
  });

  it('keeps static slots unchanged, namespaces animation instances, and guards linked canvas sync', async () => {
    await update(1, { name, animations: [clip] });
    const sync = (targetHtml: string, locks = {}) => op('sync-canvas', { alias: 'nav', targetHtml, locks });
    const { html, updatedCount } = await sync('<span data-ae-icon="@nav/book"></span>' + slot + slot) as { html: string; updatedCount: number };
    expect(updatedCount).toBe(3);
    expect(html.split('</span>')[0]).not.toContain('animate');
    expect(html).toContain('prefers-reduced-motion');
    expect(html).toContain('hit.mouseover');
    expect(new Set([...html.matchAll(/id="(vbi\w+base)"/g)].map(m => m[1])).size).toBe(2);
    expect((await sync(html) as { updatedCount: number }).updatedCount).toBe(3);
    await expect(sync(slot.replace('open', 'unknown'))).rejects.toMatchObject({ statusCode: 400 });
    await expect(sync(slot + '<section data-ae-frame="locked">' + slot + '</section>', { frames: ['locked'] }))
      .rejects.toMatchObject({ statusCode: 423 });
  });

  it('ships replayable standalone SVGs alongside the existing static ZIP', async () => {
    const pack = async () => unzipSync((await op('export', { names: [name] }) as { zipBuffer: Buffer }).zipBuffer);
    const base = await pack();
    expect(base['animations.json']).toBeUndefined();
    await update(1, { name, animations: [enter, clip] });
    const files = await pack();
    expect(files['icons.json']).toEqual(base['icons.json']);
    expect(files['custom-book.svg']).toEqual(base['custom-book.svg']);
    const clips = JSON.parse(strFromU8(files['animations.json']!))[name];
    expect(clips.map((c: IconAnimation) => c.id)).toEqual(['in', 'open']);
    expect(strFromU8(files[clips[1].file]!)).toContain('begin="0s" dur="660ms"');
  });
});
