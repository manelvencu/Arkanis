import { getVillageProgress, type VillageProgress } from './villageProgress.ts';

export interface TrainingProgress {
  readChestIds: string[];
}

// Scene changes keep the same adventure object. Character selection creates
// a new object; old browser-local reads must not carry into that adventure.
const chestsByAdventure = new WeakMap<VillageProgress, Set<string>>();

export function getTrainingProgress(): TrainingProgress {
  return { readChestIds: [...(chestsByAdventure.get(getVillageProgress()) ?? [])] };
}

export function markTrainingChestRead(chestId: string): TrainingProgress {
  const adventure = getVillageProgress();
  let chests = chestsByAdventure.get(adventure);
  if (!chests) {
    chests = new Set();
    chestsByAdventure.set(adventure, chests);
  }
  chests.add(chestId);
  return { readChestIds: [...chests] };
}

export function getTrainingReadChestCount(): number {
  return chestsByAdventure.get(getVillageProgress())?.size ?? 0;
}
