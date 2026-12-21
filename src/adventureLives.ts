import { observeVillageProgressReset, setVillageEnergy } from './villageProgress.ts';

export const MAX_ADVENTURE_LIVES = 3;
export const ADVENTURE_HEART_IDS = ['fire', 'island', 'mountain', 'river'] as const;
export type AdventureHeartId = typeof ADVENTURE_HEART_IDS[number];
export type AdventureLifeOutcome = 'retry' | 'game-over';

let lives: number = MAX_ADVENTURE_LIVES;
const claimed = new Set<AdventureHeartId>();
const listeners = new Set<(lives: number) => void>();

export function getAdventureLives(): number { return lives; }

export function observeAdventureLives(listener: (lives: number) => void): () => void {
  listeners.add(listener);
  listener(lives);
  return () => { listeners.delete(listener); };
}

function announceLives(): void {
  for (const listener of listeners) listener(lives);
}

export function resetAdventureLives(): void {
  lives = MAX_ADVENTURE_LIVES;
  claimed.clear();
  announceLives();
}

observeVillageProgressReset(resetAdventureLives);

/** Call once for a lethal hit; scene-specific collision/death latches prevent
 * stacked hits from costing multiple lives before the retry is ready. */
export function loseAdventureLife(): AdventureLifeOutcome {
  if (lives <= 0) return 'game-over';
  --lives;
  setVillageEnergy(lives > 0 ? 100 : 0);
  announceLives();
  return lives > 0 ? 'retry' : 'game-over';
}

export function hasClaimedAdventureHeart(id: AdventureHeartId): boolean {
  return claimed.has(id);
}

/** At full lives leave the collectible in the world; never claim it twice. */
export function claimAdventureHeart(id: AdventureHeartId): boolean {
  if (lives <= 0 || lives >= MAX_ADVENTURE_LIVES ||
    !ADVENTURE_HEART_IDS.includes(id) || claimed.has(id)) return false;
  claimed.add(id);
  ++lives;
  announceLives();
  return true;
}
