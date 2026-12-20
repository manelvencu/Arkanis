import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { addJewelShard, preloadJewelShard, presentJewelShard, shardScaleFor } from '../jewelShardArt';
import { addForestHolderInlay, jewelHolderTexture, preloadForestHolderInlay, preloadJewelHolderAssets } from '../jewelHolder';
import { getCollectedFragmentCount, getVillageProgress, obtainDarkForestFragment } from '../villageProgress';
import { guardianCanOpenCave } from '../darkForestProgress';

const FONT = 'IM Fell English, Georgia, serif';
export class DarkForestJewelRevealScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private ready = false;
  private leaving = false;

  constructor() { super('DarkForestJewelRevealScene'); }
  init({ characterId = 'tiana' }: {characterId?: CharacterId} = {}): void {
    this.characterId = characterId;
    this.ready = this.leaving = false;
  }
  preload(): void {
    preloadJewelHolderAssets(this);
    preloadForestHolderInlay(this);
    preloadJewelShard(this, 'forest');
  }
  create(): void {
    const progress = getVillageProgress();
    if (!progress.darkForestFragmentObtained && !guardianCanOpenCave()) {
      this.scene.start('DarkForestScene', {characterId: this.characterId, fromFinal: true});
      return;
    }
    const first = obtainDarkForestFragment();
    const cx = this.scale.width / 2, h = this.scale.height, cy = h * 0.49, size = h * 0.59;
    this.cameras.main.setBackgroundColor('#030907').fadeIn(340, 5, 14, 11);
    this.add.text(cx, 88, first ? '¡El fragmento del Bosque Oscuro!' : 'El fragmento del Bosque Oscuro', {
      fontFamily: FONT, fontSize: '56px', color: '#f5e1a4', stroke: '#081d13', strokeThickness: 6
    }).setOrigin(0.5).setDepth(10);
    this.add.text(cx, 153, 'Has cruzado el Sendero que Desaparece', {
      fontFamily: FONT, fontSize: '33px', color: '#cde4c8'
    }).setOrigin(0.5).setDepth(10);
    const aura = this.add.circle(cx, cy, size * 0.45, 0x55c580, 0.13);
    this.tweens.add({targets: aura, scale: 1.15, alpha: 0.055, duration: 1600, repeat: -1, yoyo: true});
    const holder = this.add.image(cx, cy, jewelHolderTexture()).setDisplaySize(size, size).setAlpha(first ? 0 : 1);
    const insert = addForestHolderInlay(this, cx, cy, size).setAlpha(first ? 0 : 1);
    const prompt = this.add.text(cx, h-136, `${getCollectedFragmentCount()} de 8 fragmentos recuperados`, {
      fontFamily: FONT, fontSize: '32px', color: '#f6d795'
    }).setOrigin(0.5).setAlpha(0);
    const button = this.add.text(cx, h-65, 'Volver al bosque  ›', {
      fontFamily: FONT, fontSize: '34px', color: '#fff0c7', backgroundColor: '#224331',
      padding: {x: 34, y: 12}
    }).setOrigin(0.5).setAlpha(0);
    const done = () => {
      this.ready = true;
      button.setInteractive({useHandCursor: true});
      this.tweens.add({targets: [prompt, button], alpha: 1, duration: 480});
    };

    if (first) {
      const jewel = addJewelShard(this, 'forest', cx, cy, h * 0.39).setDepth(5).setAlpha(0);
      presentJewelShard(this, jewel, 0x58cf83);
      this.time.delayedCall(1270, () => {
        this.tweens.add({targets: holder, alpha: 1, duration: 680});
        this.tweens.add({targets: jewel, x: cx + size * 0.286, y: cy - size * 0.155,
          scale: shardScaleFor('forest', size * 0.325), angle: 0, duration: 1260, ease: 'Cubic.easeInOut',
          onComplete: () => {
            this.cameras.main.flash(260, 41, 114, 75, false);
            this.tweens.add({targets: insert, alpha: 1, duration: 420});
            this.tweens.add({targets: jewel, alpha: 0, duration: 450, onComplete: () => { jewel.destroy(); done(); }});
          }});
      });
    } else done();
    const go = () => {
      if (!this.ready || this.leaving) return;
      this.leaving = true;
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        this.scene.start('DarkForestScene', {characterId: this.characterId, fromFinal: true}));
      this.cameras.main.fadeOut(300, 6, 14, 9);
    };
    button.on('pointerdown', go);
    this.input.keyboard?.on('keydown-SPACE', go).on('keydown-ENTER', go);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.input.keyboard?.off('keydown-SPACE', go).off('keydown-ENTER', go));
  }
}
