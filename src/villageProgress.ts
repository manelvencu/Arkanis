import type { EmeraldShoreProgress } from './emeraldShore.ts';
import { claimCoins, getCoinBalance, hasCoinClaim, resetCoinWallet, spendCoins } from './coinWallet.ts';

export type VillageCabinKind = 'coins' | 'wine' | 'blessing';

export interface VillageProgress {
  npcMessageIndex: number;
  fragmentHolderReceived: boolean;
  readonly coins: number;
  energy: number;
  desertCarpetPurchased: boolean;
  desertCarpetUsedInMaze: boolean;
  desertFragmentObtained: boolean;
  fireFragmentObtained: boolean;
  seaFragmentObtained: boolean;
  islandFragmentObtained: boolean;
  frozenFragmentObtained: boolean;
  darkForestFragmentObtained: boolean;
  crocodileFragmentObtained: boolean;
  emeraldShore?: EmeraldShoreProgress;
}

function initialVillageProgress(): VillageProgress {
  return {
    npcMessageIndex: 0,
    fragmentHolderReceived: false,
    get coins() { return getCoinBalance(); },
    energy: 100,
    desertCarpetPurchased: false,
    desertCarpetUsedInMaze: false,
    desertFragmentObtained: false,
    fireFragmentObtained: false,
    seaFragmentObtained: false,
    islandFragmentObtained: false,
    frozenFragmentObtained: false,
    darkForestFragmentObtained: false,
    crocodileFragmentObtained: false
  };
}

let progress: VillageProgress = initialVillageProgress();
const resetListeners = new Set<() => void>();

export function observeVillageProgressReset(listener: () => void): () => void {
  resetListeners.add(listener);
  return () => { resetListeners.delete(listener); };
}


/** A character selection starts a new adventure (scene transitions do not). */
export function resetVillageProgress(): void {
  progress = initialVillageProgress();
  resetCoinWallet();
  for (const listener of resetListeners) listener();
}

export function getVillageProgress(): VillageProgress {
  return progress;
}

export function takeNextNpcMessage(): { message: string; deliveredHolder: boolean } | null {
  const messages = [
    'Hay ocho mundos que deberás ir visitando. En cada uno deberás conseguir un fragmento de la Joya de Arkanis.',
    'Cuando reúnas los ocho fragmentos de la Joya de Arkanis, los tienes que llevar a la torre más alta del Castillo de Arkanis.',
    'Visita la Vinería explorador, nuestro vino te dará energía'
  ] as const;

  if (progress.npcMessageIndex >= messages.length) return null;

  const index = progress.npcMessageIndex;
  progress.npcMessageIndex += 1;
  // Los NPC informan, pero solo el sacerdote puede entregar el contenedor.
  return { message: messages[index], deliveredHolder: false };
}

/** Entrega única del contenedor durante el encuentro con el sacerdote. */
export function grantFragmentHolderFromPriest(): boolean {
  if (progress.fragmentHolderReceived) return false;
  progress.fragmentHolderReceived = true;
  return true;
}

const villageCabinCoinId = (index: number): string => `aldea:cabin-coin-${index}`;
export function hasVillageCabinCoin(index: number): boolean {
  return hasCoinClaim(villageCabinCoinId(index));
}
export function collectVillageCabinCoin(index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < 10 && claimCoins(villageCabinCoinId(index), 1);
}

export function setVillageEnergy(value: number): void {
  progress.energy = Math.max(0, Math.min(100, value));
}

export function grantTempleReward(amount = 30): boolean {
  return claimCoins('desert:temple-king', amount);
}

export type DesertCarpetPurchaseResult = 'purchased' | 'owned' | 'insufficient';

export function purchaseDesertCarpet(price = 40): DesertCarpetPurchaseResult {
  if (progress.desertCarpetPurchased) return 'owned';
  if (!Number.isSafeInteger(price) || price <= 0 || getCoinBalance() < price) return 'insufficient';
  // Set ownership before notifying the balance observers of the charge.
  progress.desertCarpetPurchased = true;
  progress.desertCarpetUsedInMaze = false;
  spendCoins(price);
  return 'purchased';
}

export function hasUsableDesertCarpet(): boolean {
  return progress.desertCarpetPurchased && !progress.desertCarpetUsedInMaze;
}

export function useDesertCarpetInMaze(): boolean {
  if (!hasUsableDesertCarpet()) return false;
  progress.desertCarpetUsedInMaze = true;
  return true;
}

export function canEnterDesertMaze(): boolean {
  return hasUsableDesertCarpet() || progress.desertCarpetUsedInMaze || progress.desertFragmentObtained;
}

export function obtainDesertFragment(): boolean {
  if (progress.desertFragmentObtained) return false;
  progress.desertFragmentObtained = true;
  // The fragment restores energy only when it is first claimed.
  setVillageEnergy(100);
  return true;
}

/** The first world's shard can only be collected once per adventure. */
export function obtainFireFragment(): boolean {
  if (progress.fireFragmentObtained) return false;
  progress.fireFragmentObtained = true;
  return true;
}

/** Award only the Mar Esmeralda shard; repeat visits cannot duplicate it. */
export function obtainSeaFragment(): boolean {
  if (progress.seaFragmentObtained) return false;
  progress.seaFragmentObtained = true;
  return true;
}

/** Award only La Isla Perdida's fragment once; retain all earlier fragments and money. */
export function obtainIslandFragment(): boolean {
  if (progress.islandFragmentObtained) return false;
  progress.islandFragmentObtained = true;
  return true;
}

export function obtainFrozenFragment(): boolean {
  if (progress.frozenFragmentObtained) return false;
  progress.frozenFragmentObtained = true;
  return true;
}

export function obtainDarkForestFragment(): boolean {
  if (progress.darkForestFragmentObtained) return false;
  progress.darkForestFragmentObtained = true;
  return true;
}

export function obtainCrocodileFragment(): boolean {
  if (progress.crocodileFragmentObtained) return false;
  progress.crocodileFragmentObtained = true;
  return true;
}

/** Complete only the earlier chapters for a direct developer jump. Do not replay rewards. */
export function seedPriorFragmentsForDevJump(priorCount: 0 | 1 | 2 | 3 | 4 | 5 | 6): void {
  progress.fragmentHolderReceived = true;
  if (priorCount >= 1) progress.fireFragmentObtained = true;
  if (priorCount >= 2) progress.desertFragmentObtained = true;
  if (priorCount >= 3) progress.seaFragmentObtained = true;
  if (priorCount >= 4) progress.islandFragmentObtained = true;
  if (priorCount >= 5) progress.frozenFragmentObtained = true;
  if (priorCount >= 6) progress.darkForestFragmentObtained = true;
}

export function getCollectedFragmentCount(): number {
  return Number(progress.fireFragmentObtained) + Number(progress.desertFragmentObtained) + Number(progress.seaFragmentObtained) +
    Number(progress.islandFragmentObtained) + Number(progress.frozenFragmentObtained) + Number(progress.darkForestFragmentObtained) + Number(progress.crocodileFragmentObtained);
}
