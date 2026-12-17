import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { jewelHolderTexture, preloadJewelHolderAssets } from '../jewelHolder';
import { getCollectedFragmentCount, getVillageProgress, obtainFireFragment } from '../villageProgress';

/** A genuine reward: the fire piece goes exactly into the existing golden holder. */
export class FireJewelRevealScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private ready = false;
  private continuing = false;

  constructor() { super('FireJewelRevealScene'); }
  init(data: { characterId?: CharacterId } = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    this.ready = false;
    this.continuing = false;
  }
  preload(): void {
    preloadJewelHolderAssets(this);
    if (!this.textures.exists('fire-fragment-item')) this.load.image('fire-fragment-item', './assets/story/fire-fragment-item.webp');
  }
  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2, cy = height / 2 + 5;
    const progress = getVillageProgress();
    const before = jewelHolderTexture(progress.fireFragmentObtained, progress.desertFragmentObtained);
    const first = obtainFireFragment();
    const after = jewelHolderTexture();
    this.cameras.main.setBackgroundColor('#000000');
    this.cameras.main.fadeIn(350, 9, 5, 8);
    this.add.text(cx, 85, first ? '¡El corazón del fuego!' : 'El corazón del fuego', {
      fontFamily: 'Georgia, serif', fontSize: '56px', fontStyle: 'bold', color: '#ffdc91', stroke: '#4d170b', strokeThickness: 6
    }).setOrigin(0.5).setDepth(10);
    this.add.text(cx, 158, 'Has superado el volcán de las Tierras del Fuego', {
      fontFamily: 'Georgia, serif', fontSize: '31px', color: '#f0d7b8'
    }).setOrigin(0.5).setDepth(10);
    const size = Math.min(height * 0.59, width * 0.42);
    const aura = this.add.circle(cx, cy, size * 0.42, 0x9c2c14, 0.15);
    this.tweens.add({ targets: aura, scale: 1.14, alpha: 0.07, yoyo: true, repeat: -1, duration: 1700 });
    const holder = this.add.image(cx, cy, before).setDisplaySize(size, size).setAlpha(0);
    const assembled = this.add.image(cx, cy, after).setDisplaySize(size, size).setAlpha(0);
    const targetX = cx + size * 0.125, targetY = cy - size * 0.322;
    const shard = this.add.image(cx, cy, 'fire-fragment-item').setDisplaySize(size * 0.47, size * 0.47).setDepth(5).setAlpha(0);
    const hint = this.add.text(cx, height - 122,
      `${getCollectedFragmentCount()} / 8 fragmentos recuperados · La joya empieza a recuperar su poder`, {
        fontFamily: 'Georgia, serif', fontSize: '32px', color: '#f5cb6b', align: 'center'
      }).setOrigin(0.5).setAlpha(0);
    const button = this.add.text(cx, height - 55, 'Continuar  ›', {
      fontFamily: 'Georgia, serif', fontSize: '31px', color: '#fff3d4', backgroundColor: '#542417',
      padding: { left: 36, right: 36, top: 12, bottom: 12 }, fontStyle: 'bold'
    }).setOrigin(0.5).setAlpha(0);
    const finish = () => {
      holder.setAlpha(0); shard.setAlpha(0); assembled.setAlpha(1);
      this.tweens.add({ targets: [hint, button], alpha: 1, duration: 500 });
      this.ready = true; button.setInteractive({ useHandCursor: true });
    };
    if (first) {
      this.tweens.add({ targets: shard, alpha: 1, duration: 650 });
      this.time.delayedCall(800, () => {
        this.tweens.add({ targets: holder, alpha: 1, duration: 550 });
        this.tweens.add({ targets: shard, x: targetX, y: targetY, displayWidth: size * 0.36, displayHeight: size * 0.36,
          duration: 1350, ease: 'Cubic.easeInOut', onComplete: () => {
            for (let i = 0; i < 20; i++) {
              const angle = 2 * Math.PI * i / 20;
              const spark = this.add.circle(targetX, targetY, 3 + i % 4, i % 3 ? 0xffba39 : 0xff6c28, 1).setDepth(8);
              this.tweens.add({ targets: spark, x: targetX + Math.cos(angle) * (65 + i % 5 * 12),
                y: targetY + Math.sin(angle) * (65 + i % 5 * 12), alpha: 0, duration: 700, onComplete: () => spark.destroy() });
            }
            this.tweens.add({ targets: assembled, alpha: 1, duration: 650 });
            this.tweens.add({ targets: shard, alpha: 0, duration: 650, onComplete: finish });
          }
        });
      });
    } else finish();
    const go = () => {
      if (!this.ready || this.continuing) return;
      this.continuing = true;
      this.cameras.main.fadeOut(280, 9, 5, 8);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('FireLandsScene', { characterId: this.characterId, returnFromVolcano: true });
      });
    };
    button.on('pointerdown', go);
    this.input.keyboard?.on('keydown-SPACE', go);
    this.input.keyboard?.on('keydown-ENTER', go);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-SPACE', go);
      this.input.keyboard?.off('keydown-ENTER', go);
    });
  }
}
