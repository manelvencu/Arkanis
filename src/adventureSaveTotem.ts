import { getVillageProgress, resetVillageProgress } from './villageProgress.ts';
import type { VillageProgress } from './villageProgress.ts';

export type SaveTotemId = 'fire' | 'island' | 'dark-forest';

export const SAVE_TOTEM_NAMES: Record<SaveTotemId, string> = {
  fire: 'Tierras del Fuego',
  island: 'La Isla Perdida',
  'dark-forest': 'El Bosque Oscuro'
};

type SavedStory = Pick<VillageProgress, 'fragmentHolderReceived' | 'fireFragmentObtained' |
  'desertFragmentObtained' | 'seaFragmentObtained' | 'islandFragmentObtained' | 'frozenFragmentObtained' | 'darkForestFragmentObtained' | 'crocodileFragmentObtained'>;
type SaveAnchor = Readonly<{ id: SaveTotemId; story: Readonly<SavedStory> }>;

// Only the anchor and story flags are saved. The wallet and all other objects
// are intentionally omitted, including those held at activation.
const anchors = new WeakMap<VillageProgress, SaveAnchor>();

export function activateSaveTotem(id: SaveTotemId): void {
  const run = getVillageProgress();
  if (anchors.get(run)?.id === id) return;
  const { fragmentHolderReceived, fireFragmentObtained, desertFragmentObtained,
    seaFragmentObtained, islandFragmentObtained, frozenFragmentObtained, darkForestFragmentObtained, crocodileFragmentObtained } = run;
  anchors.set(run, { id, story: { fragmentHolderReceived, fireFragmentObtained, desertFragmentObtained,
    seaFragmentObtained, islandFragmentObtained, frozenFragmentObtained, darkForestFragmentObtained, crocodileFragmentObtained } });
}

export function getActiveSaveTotem(): SaveTotemId | undefined {
  return anchors.get(getVillageProgress())?.id;
}

/** Roll the story back to the last activated totem and restart with no loot. */
export function restartAdventureAtSaveTotem(): SaveTotemId | undefined {
  const anchor = anchors.get(getVillageProgress());
  resetVillageProgress();
  if (!anchor) return undefined;
  const fresh = getVillageProgress();
  Object.assign(fresh, anchor.story);
  anchors.set(fresh, anchor);
  return anchor.id;
}
