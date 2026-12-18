import type * as Phaser from 'phaser';
import { getVillageProgress } from './villageProgress.ts';

const ASSETS = {
  'jewel-holder-empty': './assets/story/holder-empty.webp',
  'jewel-holder-fire': './assets/story/holder-fire.webp',
  'jewel-holder-desert': './assets/story/Joya-trozos-4.webp',
  'jewel-holder-fire-desert': './assets/story/holder-fire-desert.webp',
  'jewel-holder-sea': './assets/story/holder-sea.webp',
  'jewel-holder-fire-sea': './assets/story/holder-fire-sea.webp',
  'jewel-holder-desert-sea': './assets/story/holder-desert-sea.webp',
  'jewel-holder-fire-desert-sea': './assets/story/holder-fire-desert-sea.webp',
  'jewel-holder-island': './assets/story/holder-island.webp',
  'jewel-holder-fire-island': './assets/story/holder-fire-island.webp',
  'jewel-holder-desert-island': './assets/story/holder-desert-island.webp',
  'jewel-holder-fire-desert-island': './assets/story/holder-fire-desert-island.webp',
  'jewel-holder-sea-island': './assets/story/holder-sea-island.webp',
  'jewel-holder-fire-sea-island': './assets/story/holder-fire-sea-island.webp',
  'jewel-holder-desert-sea-island': './assets/story/holder-desert-sea-island.webp',
  'jewel-holder-fire-desert-sea-island': './assets/story/holder-fire-desert-sea-island.webp'
} as const;
export type JewelHolderTexture = keyof typeof ASSETS;

/** Select the existing art by the actual fragments collected, not scene order. */
export function jewelHolderTexture(fire = getVillageProgress().fireFragmentObtained,
  desert = getVillageProgress().desertFragmentObtained,
  sea = getVillageProgress().seaFragmentObtained,
  island = getVillageProgress().islandFragmentObtained): JewelHolderTexture {
  if (island) {
    const earlier = jewelHolderTexture(fire, desert, sea, false);
    return (earlier === 'jewel-holder-empty' ? 'jewel-holder-island' : earlier + '-island') as JewelHolderTexture;
  }
  if (sea) return fire
    ? (desert ? 'jewel-holder-fire-desert-sea' : 'jewel-holder-fire-sea')
    : (desert ? 'jewel-holder-desert-sea' : 'jewel-holder-sea');
  return fire ? (desert ? 'jewel-holder-fire-desert' : 'jewel-holder-fire')
    : (desert ? 'jewel-holder-desert' : 'jewel-holder-empty');
}

export function preloadJewelHolderAssets(scene: Phaser.Scene, includeIslandReward = false): void {
  for (const [key, path] of Object.entries(ASSETS)) {
    if (key.endsWith("-island") && !includeIslandReward && !getVillageProgress().islandFragmentObtained) continue;
    if (!scene.textures.exists(key)) scene.load.image(key, path);
  }
}
