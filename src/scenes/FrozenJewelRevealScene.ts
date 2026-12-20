import { addJewelShard, preloadJewelShard, presentJewelShard, shardScaleFor } from '../jewelShardArt';
import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { jewelHolderTexture, preloadJewelHolderAssets } from '../jewelHolder';
import { getCollectedFragmentCount, getVillageProgress, obtainFrozenFragment } from '../villageProgress';

/** The mountain reward: the ice piece goes exactly into the existing golden holder. */
export class FrozenJewelRevealScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private ready = false;
  private continuing = false;

  constructor() { super('FrozenJewelRevealScene'); }
  init(data: { characterId?: CharacterId } = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    this.ready = false;
    this.continuing = false;
  }
  preload(): void {
    preloadJewelHolderAssets(this, false, true);
    preloadJewelShard(this, 'frozen');
  }
  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2, cy = height / 2 + 5;
    const progress = getVillageProgress();
    const before = jewelHolderTexture(progress.fireFragmentObtained, progress.desertFragmentObtained, progress.seaFragmentObtained, progress.islandFragmentObtained, false);
    const first = obtainFrozenFragment();
    const after = jewelHolderTexture();
    this.cameras.main.setBackgroundColor('#000000');
    this.cameras.main.fadeIn(350, 9, 5, 8);
    this.add.text(cx, 85, first ? '¡El fragmento del hielo!' : 'El fragmento del hielo', {
      fontFamily: 'Georgia, serif', fontSize: '56px', fontStyle: 'bold', color: '#b0ecee', stroke: '#0e3943', strokeThickness: 6
    }).setOrigin(0.5).setDepth(10);
    this.add.text(cx, 158, 'Has completado el reto de los cinco peces', {
      fontFamily: 'Georgia, serif', fontSize: '31px', color: '#d7eae5'
    }).setOrigin(0.5).setDepth(10);
    const size = Math.min(height * 0.59, width * 0.42);
    const aura = this.add.circle(cx, cy, size * 0.42, 0x6097cb, 0.15);
    this.tweens.add({ targets: aura, scale: 1.14, alpha: 0.07, yoyo: true, repeat: -1, duration: 1700 });
    const holder = this.add.image(cx, cy, before).setDisplaySize(size, size).setAlpha(0);
    const assembled = this.add.image(cx, cy, after).setDisplaySize(size, size).setAlpha(0);
    const targetX = cx - size * 0.134, targetY = cy - size * 0.291;
    const shard = addJewelShard(this, 'frozen', cx, cy, Math.min(height * 0.42, width * 0.4)).setDepth(5).setAlpha(0);
    const hint = this.add.text(cx, height - 122,
      `${getCollectedFragmentCount()} / 8 fragmentos recuperados · Ya puedes descender por la otra ladera`, {
        fontFamily: 'Georgia, serif', fontSize: '32px', color: '#f5cb6b', align: 'center'
      }).setOrigin(0.5).setAlpha(0);
    const button = this.add.text(cx, height - 55, 'Continuar  ›', {
      fontFamily: 'Georgia, serif', fontSize: '31px', color: '#fff3d4', backgroundColor: '#21525c',
      padding: { left: 36, right: 36, top: 12, bottom: 12 }, fontStyle: 'bold'
    }).setOrigin(0.5).setAlpha(0);
    const finish = () => {
      holder.setAlpha(0); shard.setAlpha(0); assembled.setAlpha(1);
      this.tweens.add({ targets: [hint, button], alpha: 1, duration: 500 });
      this.ready = true; button.setInteractive({ useHandCursor: true });
    };
    if (first) {
      presentJewelShard(this, shard, 0x6097cb);
      this.time.delayedCall(1360, () => {
        this.tweens.add({ targets: holder, alpha: 1, duration: 550 });
        this.tweens.add({ targets: shard, x: targetX, y: targetY, angle: 0, scale: shardScaleFor('frozen', size * 0.32),
          duration: 1350, ease: 'Cubic.easeInOut', onComplete: () => {
            for (let i = 0; i < 20; i++) {
              const angle = 2 * Math.PI * i / 20;
              const spark = this.add.circle(targetX, targetY, 3 + i % 4, i % 3 ? 0xb5eaff : 0xe9c87a, 1).setDepth(8);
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
        this.scene.start('FrozenMountainsScene', { characterId: this.characterId, returningFromIgloo: true });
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
