import * as Phaser from 'phaser';
import { onTouchControlsHidden, registerTouchControl } from './touchControlVisibility';

export type MagicTouchKind = 'left' | 'right' | 'up' | 'down' | 'action' | 'jump' | 'sail' | 'row';
const common: MagicTouchKind[] = ['left', 'right', 'up', 'down', 'action', 'jump'];

export function touchKey(kind: MagicTouchKind, pressed = false): string {
  return `magic-touch-${kind}-${pressed ? 'pressed' : 'idle'}`;
}

export function preloadMagicTouchControls(scene: Phaser.Scene, maritime = false): void {
  const kinds = maritime ? [...common, 'sail', 'row'] as MagicTouchKind[] : common;
  for (const kind of kinds) for (const pressed of [false, true]) {
    const key = touchKey(kind, pressed);
    if (!scene.textures.exists(key)) scene.load.image(key, `./assets/ui/touch/${kind}-${pressed ? 'pressed' : 'idle'}.webp`);
  }
}

/** Every texture shares a 256-square canvas; swapping state preserves the input bounds. */
export function createMagicTouchButton(scene: Phaser.Scene, x: number, y: number, diameter: number,
  kind: MagicTouchKind, interactive = true): Phaser.GameObjects.Image {
  const button = scene.add.image(x, y, touchKey(kind)).setDisplaySize(diameter, diameter);
  if (interactive) button.setInteractive(new Phaser.Geom.Circle(128, 128, 128), Phaser.Geom.Circle.Contains);
  return registerTouchControl(button);
}

export function setMagicTouchState(button: Phaser.GameObjects.Image, kind: MagicTouchKind, pressed: boolean): void {
  const key = touchKey(kind, pressed);
  if (button.texture.key !== key) button.setTexture(key);
}

export function bindMagicTouchFeedback(button: Phaser.GameObjects.Image, kind: MagicTouchKind): void {
  const restore = () => setMagicTouchState(button, kind, false);
  button.on('pointerdown', () => setMagicTouchState(button, kind, true));
  button.on('pointerup', restore).on('pointerupoutside', restore).on('pointerout', restore);
  button.once('destroy', onTouchControlsHidden(button.scene, restore));
}
