import * as Phaser from 'phaser';
import { characters, type CharacterId } from '../gameData';
import { FIRE_ADVENTURE_REGISTRY_PREFIX } from '../fireLandsAdventure';
import { getAdventureLives, loseAdventureLife } from '../adventureLives';
import { preloadAdventureHeart, createAdventureLivesBadge } from '../adventureLifeArt';
import { getActiveSaveTotem, restartAdventureAtSaveTotem, SAVE_TOTEM_NAMES } from '../adventureSaveTotem';

interface GameOverData {
  characterId: CharacterId;
  sourceSceneKey?: string;
  lifeAlreadyLost?: boolean;
}

export class GameOverScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private sourceSceneKey = 'TrainingScene';
  private restarting = false;
  private lifeAlreadyLost = false;

  constructor() {
    super('GameOverScene');
  }

  init(data: GameOverData): void {
    this.characterId = data.characterId ?? 'tiana';
    this.sourceSceneKey = data.sourceSceneKey ?? 'TrainingScene';
    this.restarting = false;
    this.lifeAlreadyLost = data.lifeAlreadyLost ?? false;
  }

  preload(): void {
    preloadAdventureHeart(this);
    this.load.image('game-over-image', './assets/ui/game-over.png');
  }

  create(): void {
    const result = this.lifeAlreadyLost
      ? (getAdventureLives() > 0 ? 'retry' : 'game-over')
      : loseAdventureLife();
    if (result === 'retry') {
      this.showLifeLost();
      return;
    }
    const { width, height } = this.scale;
    const centerX = width / 2;
    const centerY = height / 2;
    const imageSize = Math.min(width * 0.44, height * 0.76);

    // GameOverScene es una escena de interfaz independiente: no debe heredar
    // coordenadas lógicas ni zoom del mundo de entrenamiento.
    this.cameras.main.setZoom(1);
    this.cameras.main.setScroll(0, 0);

    this.add.rectangle(centerX, centerY, width, height, 0x000000, 0.58)
      .setScrollFactor(0)
      .setDepth(3000);

    const glow = this.add.image(centerX, centerY, 'game-over-image')
      .setDisplaySize(imageSize * 1.05, imageSize * 1.05)
      .setTint(0xff7a18)
      .setAlpha(0.2)
      .setScrollFactor(0)
      .setDepth(3001);

    const gameOver = this.add.image(centerX, centerY, 'game-over-image')
      .setDisplaySize(imageSize, imageSize)
      .setScrollFactor(0)
      .setDepth(3002);

    const baseScaleX = gameOver.scaleX;
    const baseScaleY = gameOver.scaleY;
    const glowScaleX = glow.scaleX;
    const glowScaleY = glow.scaleY;

    this.tweens.add({
      targets: gameOver,
      y: centerY - 10,
      scaleX: baseScaleX * 1.025,
      scaleY: baseScaleY * 0.985,
      alpha: 0.86,
      duration: 210,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    this.tweens.add({
      targets: glow,
      scaleX: glowScaleX * 1.08,
      scaleY: glowScaleY * 1.08,
      alpha: 0.08,
      duration: 145,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    if (this.sourceSceneKey !== 'TrainingScene') {
      const anchor = getActiveSaveTotem();
      const caption = anchor
        ? `Último tótem: ${SAVE_TOTEM_NAMES[anchor]} · Pierdes el botín y los fragmentos posteriores al guardado`
        : 'No has activado ningún tótem · Volverás al entrenamiento';
      this.add.text(centerX, height * .88, caption, {
        fontFamily: 'IM Fell English, Georgia, serif', fontSize: '32px',
        color: '#ffe6ad', stroke: '#17101b', strokeThickness: 6, align: 'center',
        wordWrap: { width: width * .8 }
      }).setOrigin(.5).setScrollFactor(0).setDepth(3003);
    }

    this.input.keyboard?.once('keydown-SPACE', () => this.restartAdventure());
    this.input.once('pointerdown', () => this.restartAdventure());
    this.time.delayedCall(60_000, () => this.restartAdventure());
  }

  private showLifeLost(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width/2,height/2,width,height,0x08110e,.48).setDepth(3000);
    this.add.rectangle(width/2,height/2,562,205,0x162923,.98)
      .setStrokeStyle(3,0xba9450).setDepth(3001);
    this.add.text(width/2,height/2-36,'Has perdido una vida',{
      fontFamily:'IM Fell English, Georgia, serif',fontSize:'42px',color:'#ffe5ae'
    }).setOrigin(.5).setDepth(3002);
    createAdventureLivesBadge(this,width/2,height/2+42,1.3).setDepth(3003);
    const proceed = ()=>{
      if(this.restarting)return;
      this.restarting=true;
      const source=this.scene.get(this.sourceSceneKey);
      if(source && source.events.listenerCount('adventure-retry')>0){
        this.registry.set('arkanis.player.energy',100);
        source.events.emit('adventure-retry');
        this.scene.resume(this.sourceSceneKey);
        this.scene.stop();
      }else{
        this.scene.stop(this.sourceSceneKey);
        this.scene.start(this.sourceSceneKey,{characterId:this.characterId});
      }
    };
    this.time.delayedCall(780,proceed);
  }

  private restartAdventure(): void {
    if (this.restarting) return;
    this.restarting = true;

    this.scene.stop(this.sourceSceneKey);
    this.scene.stop('TrainingScene');
    if (this.sourceSceneKey === 'MazeScene' && this.scene.isSleeping('DesertScene')) this.scene.stop('DesertScene');
    const anchor = restartAdventureAtSaveTotem();
    for (const { id } of characters) this.registry.remove(FIRE_ADVENTURE_REGISTRY_PREFIX + id);
    this.registry.set('arkanis.player.energy', 100);
    this.registry.remove('arkanis.player.desertCarpetPurchased');

    if (anchor === 'fire') {
      // The cabin loads independently; never wake a pre-defeat exterior.
      if (this.sourceSceneKey !== 'FireLandsScene') this.scene.stop('FireLandsScene');
      this.scene.start('FireSaveCabinScene', { characterId: this.characterId, resumed: true });
      return;
    }
    if (anchor === 'island') {
      this.scene.start('LostIslandScene', { characterId: this.characterId, resumeAtSaveTotem: true });
      return;
    }
    if (anchor === 'dark-forest') {
      this.scene.start('DarkForestScene', { characterId: this.characterId, resumeAtSaveTotem: true });
      return;
    }
    this.scene.start('TrainingScene', { characterId: this.characterId });
  }
}
