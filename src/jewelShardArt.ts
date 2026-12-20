import type * as Phaser from 'phaser';

/** Frames around the visible pieces on the original 846×800 master PNGs.
 * A few pixels of margin preserve the translucent edge without including
 * low-alpha traces elsewhere on the master, notably in the ice original. */
export const JEWEL_SHARD_ART = {
  fire: ['fuego', 410, 34, 305, 269],
  desert: ['desierto', 426, 367, 416, 379],
  sea: ['mar', 534, 375, 273, 249],
  island: ['isla', 46, 140, 283, 245],
  frozen: ['hielo', 176, 32, 250, 262],
  forest: ['bosque', 517, 152, 325, 264],
  crocodile: ['cocodrilos', 4, 327, 325, 302]
} as const;
export type JewelShard = keyof typeof JEWEL_SHARD_ART;
const keyFor = (piece: JewelShard) => 'original-jewel-shard-' + piece;
const frameName = 'visible-jewel';

export function preloadJewelShard(scene: Phaser.Scene, piece: JewelShard): void {
  const key = keyFor(piece);
  if (!scene.textures.exists(key)) scene.load.image(key, './assets/story/trozo-' + JEWEL_SHARD_ART[piece][0] + '-arkanis.png');
}

/** Fit by the visible art, preserving aspect ratio at every scale. */
export function addJewelShard(scene: Phaser.Scene, piece: JewelShard, x: number, y: number, fit: number): Phaser.GameObjects.Image {
  const key = keyFor(piece), texture = scene.textures.get(key);
  const [, fx, fy, fw, fh] = JEWEL_SHARD_ART[piece];
  if (!texture.has(frameName)) texture.add(frameName, 0, fx, fy, fw, fh);
  return scene.add.image(x, y, key, frameName).setScale(fit / Math.max(fw, fh));
}

/** Present the actual engraved piece up close before moving it into its slot. */
export function presentJewelShard(scene: Phaser.Scene, shard: Phaser.GameObjects.Image, color: number): void {
  const finalScale = shard.scaleX;
  shard.setScale(finalScale * 0.78).setAngle(-8);
  scene.tweens.add({ targets: shard, scale: finalScale, alpha: 1, angle: -3, duration: 720, ease: 'Cubic.easeOut' });
  const radius = Math.max(shard.width, shard.height) * finalScale;
  const light = scene.add.container(shard.x, shard.y, [
    scene.add.circle(0, 0, radius * 0.58, color, 0.10),
    scene.add.circle(0, 0, radius * 0.44, color, 0.15),
    scene.add.ellipse(0, radius * 0.55, radius * 0.72, radius * 0.105, 0x050714, 0.6)
  ]).setAlpha(0).setDepth(shard.depth - 1);
  scene.tweens.add({ targets: light, alpha: { from: 0, to: 1 }, duration: 500, yoyo: true, hold: 800, onComplete: () => light.destroy() });
}

export function shardScaleFor(piece: JewelShard, fit: number): number {
  const [, , , w, h] = JEWEL_SHARD_ART[piece];
  return fit / Math.max(w, h);
}
