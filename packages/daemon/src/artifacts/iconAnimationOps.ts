import {
  checkIconAnimationId, isIconLocked, validateIconAnimations, type IconAnimation,
} from '@antielement/shared';
import { StoreError } from '../store/shared.js';
import type { IconArtifactPayload } from './contractTypes.js';
import { iconCheck, normalizeIconKey } from './iconArtifactHelpers.js';

/** Merge by ID. All affected icons are committed in a single revision by the caller. */
export function updateIconAnimations(payload: IconArtifactPayload, changes: unknown, locks?: string[]) {
  iconCheck(Array.isArray(changes) && changes.length && changes.length <= 100, 'Provide 1–100 animationChanges.');
  const updated = new Map<string, IconAnimation[]>();
  for (const change of changes) {
    iconCheck(change && typeof change === 'object', 'Expected an animation change.');
    const name = normalizeIconKey(change.name);
    iconCheck(!updated.has(name), 'Duplicate animation change for ' + name);
    if (isIconLocked(name, locks)) throw new StoreError(423, 'Icon is locked: ' + name, 'ITEM_LOCKED');
    const entry = payload.icons[name];
    iconCheck(entry?.current && entry.svg?.trim().startsWith('<svg'), 'Approve an SVG before animating ' + name);
    const clips = validateIconAnimations(change.animations === undefined ? [] : change.animations);
    const remove: unknown = change.removeIds === undefined ? [] : change.removeIds;
    iconCheck(Array.isArray(remove) && remove.length <= 16 && (clips.length || remove.length), 'Provide animations or removeIds.');
    const existing = entry.animationsByVersion?.[entry.current] ?? [];
    const next = new Map(existing.map(clip => [clip.id, clip]));
    for (const id of remove) {
      checkIconAnimationId(id);
      iconCheck(!clips.some(c => c.id === id) && next.delete(id), 'Unknown or conflicting removal: ' + id);
    }
    for (const clip of clips) next.set(clip.id, clip);
    updated.set(name, validateIconAnimations([...next.values()]));
  }

  const now = new Date().toISOString();
  for (const [name, clips] of updated) {
    const entry = payload.icons[name]!;
    const map = { ...entry.animationsByVersion, [entry.current!]: clips };
    if (!clips.length) delete map[entry.current!];
    if (Object.keys(map).length) entry.animationsByVersion = map;
    else delete entry.animationsByVersion;
    entry.updatedAt = now;
  }
  return Array.from(updated, ([name, clips]) => ({ name, animationIds: clips.map(c => c.id) }));
}
