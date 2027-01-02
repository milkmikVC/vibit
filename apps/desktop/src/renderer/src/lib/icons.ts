import { addCollection } from '@iconify/react';
import {
  HEROICONS_SUBSET,
  LUCIDE_SUBSET,
  VIBIT_SOLID_COLLECTION,
} from './icons.generated';

addCollection(VIBIT_SOLID_COLLECTION);
addCollection(HEROICONS_SUBSET);
addCollection(LUCIDE_SUBSET);

function collectRegisteredNames(
  collection: typeof HEROICONS_SUBSET,
): string[] {
  const prefix = collection.prefix;
  const names = [
    ...Object.keys(collection.icons),
    ...Object.keys(collection.aliases ?? {}),
  ];
  return names.map((name) => `${prefix}:${name}`);
}

export const VIBIT_SOLID_ICON_NAMES: ReadonlySet<string> = new Set(
  collectRegisteredNames(VIBIT_SOLID_COLLECTION),
);

export const FALLBACK_ICON_NAMES: ReadonlySet<string> = new Set([
  ...collectRegisteredNames(HEROICONS_SUBSET),
  ...collectRegisteredNames(LUCIDE_SUBSET),
]);

export const REGISTERED_ICON_NAMES: ReadonlySet<string> = new Set([
  ...VIBIT_SOLID_ICON_NAMES,
  ...FALLBACK_ICON_NAMES,
]);
