import type * as Phaser from 'phaser';
import { observeCoinBalance } from './coinWallet';

export function bindCoinCounter(text: Phaser.GameObjects.Text, onChange?:()=>void): void {
  text.setName('coin-balance');
  const stop = observeCoinBalance(balance => {text.setText(String(balance));onChange?.();});
  text.once('destroy', stop);
}

export function preloadCoinIcon(scene: Phaser.Scene): void {
  if (!scene.textures.exists('playable-coin'))
    scene.load.image('playable-coin', './assets/environment/coin-gold-01.png');
}

/** Compact balance for a scene with its own HUD, e.g. the platforming volcano. */
export function createCoinBadge(scene: Phaser.Scene, x: number, y: number, scale = 1): Phaser.GameObjects.Container {
  const panel = scene.add.rectangle(0, 0, 118 * scale, 49 * scale, 0x170f1c, 0.88)
    .setStrokeStyle(2 * scale, 0xa5794d, 0.8);
  const icon = scene.add.image(-34 * scale, 0, 'playable-coin').setDisplaySize(31 * scale, 31 * scale);
  const amount = scene.add.text(9 * scale, 0, '', {
    fontFamily: 'Arial, sans-serif', fontSize: `${23 * scale}px`, color: '#ffe6ad', fontStyle: 'bold'
  }).setOrigin(0.5);
  bindCoinCounter(amount);
  return scene.add.container(x, y, [panel, icon, amount]).setScrollFactor(0).setDepth(1100);
}
