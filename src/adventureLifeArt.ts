import type * as Phaser from 'phaser';
import {
  claimAdventureHeart, hasClaimedAdventureHeart, observeAdventureLives, type AdventureHeartId
} from './adventureLives';

export const ADVENTURE_HEART_TEXTURE = 'adventure-life-golden-stone';
export const ADVENTURE_HEART_ART = './assets/ui/hud/life-heart-golden-stone.svg?v=oro';

export function preloadAdventureHeart(scene: Phaser.Scene): void {
  if (!scene.textures.exists(ADVENTURE_HEART_TEXTURE)) scene.load.svg(ADVENTURE_HEART_TEXTURE, ADVENTURE_HEART_ART);
}

/** Use scene coordinates; the scene owns collision/reach and camera selection. */
export function addAdventureHeart(scene: Phaser.Scene, id: AdventureHeartId, x: number, y: number, size = 54):
  Phaser.GameObjects.Image | undefined {
  if (hasClaimedAdventureHeart(id)) return undefined;
  const heart = scene.add.image(x, y, ADVENTURE_HEART_TEXTURE).setDisplaySize(size, size)
    .setName('Corazón de piedra: ' + id);
  scene.tweens.add({ targets: heart, y: y - 5, duration: 840, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
  return heart;
}

export function collectAdventureHeart(id: AdventureHeartId, image?: Phaser.GameObjects.Image): boolean {
  if (!claimAdventureHeart(id)) return false;
  if (image?.scene) {
    image.scene.tweens.killTweensOf(image);
    image.destroy();
  }
  return true;
}

/** Separate from the energy gauge, coins and local challenge protection. */
export function createAdventureLivesBadge(scene: Phaser.Scene, x: number, y: number, scale = 1, compact = false):
  Phaser.GameObjects.Container {
  const size = (compact ? 53 : 39) * scale;
  const icon = scene.add.image(-20 * scale, 0, ADVENTURE_HEART_TEXTURE).setDisplaySize(size, size);
  const number = scene.add.text(7 * scale, 0, '', {
    fontFamily: 'Georgia, Times New Roman, serif', fontSize: `${(compact ? 38 : 25) * scale}px`,
    color: compact ? '#301b10' : '#ffe4aa', fontStyle: 'bold',
    stroke: compact ? '#f5e6b7' : '#231319', strokeThickness: (compact ? 3 : 2) * scale
  }).setOrigin(0, .5).setName('Vidas restantes');
  const children: Phaser.GameObjects.GameObject[] = [icon, number];
  if (!compact) {
    const base = scene.add.rectangle(0, 0, 97 * scale, 49 * scale, 0x170f1c, .88)
      .setStrokeStyle(2 * scale, 0xa5794d, .8);
    children.unshift(base);
  }
  const group = scene.add.container(x, y, children).setDepth(compact ? 1005 : 1100).setScrollFactor(0)
    .setName('Vidas de la aventura');
  const stop = observeAdventureLives(n => number.setText(`×${n}`));
  group.once('destroy', stop);
  return group;
}
