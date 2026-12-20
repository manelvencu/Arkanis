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
type EarlierHolderTexture = keyof typeof ASSETS;
type FrozenHolderTexture = 'jewel-holder-frozen' | `${Exclude<EarlierHolderTexture, 'jewel-holder-empty'>}-frozen`;
export type JewelHolderTexture = EarlierHolderTexture | FrozenHolderTexture;
const frozenTexture = (earlier: EarlierHolderTexture):FrozenHolderTexture =>
  earlier === 'jewel-holder-empty' ? 'jewel-holder-frozen' : `${earlier}-frozen`;

/** Select the existing art by the actual fragments collected, not scene order. */
export function jewelHolderTexture(fire = getVillageProgress().fireFragmentObtained,
  desert = getVillageProgress().desertFragmentObtained,
  sea = getVillageProgress().seaFragmentObtained,
  island = getVillageProgress().islandFragmentObtained,
  frozen = getVillageProgress().frozenFragmentObtained): JewelHolderTexture {
  if (frozen) return frozenTexture(jewelHolderTexture(fire,desert,sea,island,false) as EarlierHolderTexture);
  if (island) {
    const earlier = jewelHolderTexture(fire, desert, sea, false, false);
    return (earlier === 'jewel-holder-empty' ? 'jewel-holder-island' : earlier + '-island') as JewelHolderTexture;
  }
  if (sea) return fire
    ? (desert ? 'jewel-holder-fire-desert-sea' : 'jewel-holder-fire-sea')
    : (desert ? 'jewel-holder-desert-sea' : 'jewel-holder-sea');
  return fire ? (desert ? 'jewel-holder-fire-desert' : 'jewel-holder-fire')
    : (desert ? 'jewel-holder-desert' : 'jewel-holder-empty');
}

export function preloadJewelHolderAssets(scene: Phaser.Scene, includeIslandReward = false, includeFrozenReward = false): void {
  for (const [key, path] of Object.entries(ASSETS)) {
    if (key.endsWith("-island") && !includeIslandReward && !getVillageProgress().islandFragmentObtained) continue;
    if (!scene.textures.exists(key)) scene.load.image(key, path);
  }
  if (includeFrozenReward || getVillageProgress().frozenFragmentObtained) {
    // Load only combinations reachable from this session. Earlier world scenes
    // can still be revisited without inventing their fragments.
    const p=getVillageProgress();
    const earned=[p.fireFragmentObtained,p.desertFragmentObtained,p.seaFragmentObtained,p.islandFragmentObtained];
    for(let n=0;n<16;n++) {
      if(earned.some((value,i)=>value&&!(n&(1<<i))))continue;
      const key=jewelHolderTexture(!!(n&1),!!(n&2),!!(n&4),!!(n&8),true);
      if (!scene.textures.exists(key)) scene.load.image(key,`./assets/story/${key.replace('jewel-','')}.webp`);
    }
  }
}

const FOREST_INLAY = 'jewel-holder-forest-inlay';
/** The slot on the 1254 px original, cut from the artist's assembled six-piece reference. */
const inlay = { x: 750, y: 228, width: 470, height: 412, master: 1254 };

export function preloadForestHolderInlay(scene: Phaser.Scene): void {
  if (!scene.textures.exists(FOREST_INLAY)) scene.load.image(FOREST_INLAY, './assets/story/holder-forest-inlay.webp');
}

/** Add the independent layer without ever drawing an unearned neighbouring shard. */
export function addForestHolderInlay(scene: Phaser.Scene, x: number, y: number, size: number): Phaser.GameObjects.Image {
  return scene.add.image(x + size * (inlay.x / inlay.master - 0.5), y + size * (inlay.y / inlay.master - 0.5), FOREST_INLAY)
    .setOrigin(0)
    .setDisplaySize(size * inlay.width / inlay.master, size * inlay.height / inlay.master);
}


const CROCODILE_INLAY = 'jewel-holder-crocodile-inlay';
const riverInlay = { x: 58, y: 594, width: 403, height: 359, master: 1254 };

export function preloadCrocodileHolderInlay(scene: Phaser.Scene): void {
  if (!scene.textures.exists(CROCODILE_INLAY)) scene.load.image(CROCODILE_INLAY, './assets/story/holder-crocodile-inlay.webp');
}

/** Independent slot, cropped from the existing seven-fragment artist reference. */
export function addCrocodileHolderInlay(scene: Phaser.Scene, x: number, y: number, size: number): Phaser.GameObjects.Image {
  return scene.add.image(x+size*(riverInlay.x/riverInlay.master-.5),y+size*(riverInlay.y/riverInlay.master-.5),CROCODILE_INLAY)
    .setOrigin(0)
    .setDisplaySize(size*riverInlay.width/riverInlay.master,size*riverInlay.height/riverInlay.master);
}
