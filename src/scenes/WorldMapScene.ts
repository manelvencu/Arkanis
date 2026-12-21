import { createAdventureLivesBadge, preloadAdventureHeart } from '../adventureLifeArt';
import * as Phaser from 'phaser';
import { createCoinBadge, preloadCoinIcon } from '../coinWalletHud';

const MAP_TIMEOUT_MS = 60_000;
// Puntos centrales de los rótulos sobre arkanis-world-map.png.
// La Aldea: referencia histórica validada.
// El Desierto de Mil Soles: parametrizado a partir de la captura de referencia
// aportada por el usuario, apuntando al centro visual del nombre.
const MAP_TARGETS = {
  aldea: { x: 510 / 1220, y: 907 / 1567 },
  desert: { x: 125 / 1220, y: 755 / 1567 },
  // Centro del rótulo pintado «Las Tierras del Fuego», al suroeste del mapa.
  fire: { x: 315 / 1220, y: 1195 / 1567 },
  // Centro del rótulo pintado «Mar Esmeralda» sobre el mar.
  emeraldSea: { x: 481 / 1220, y: 510 / 1567 },
  // Centro del rótulo pintado «La Isla Perdida», en la isla noroeste.
  lostIsland: { x: 246 / 1220, y: 259 / 1567 },
  nextWorld: { x: 830 / 1220, y: 958 / 1567 },
  // Centro del rótulo pintado «Bosque Oscuro», al sur de la cordillera.
  afterFrozen: { x: 808 / 1220, y: 1377 / 1567 },
  crocodileRiver: { x: 1064 / 1220, y: 487 / 1567 },
  afterCrocodileRiver: { x: 797 / 1220, y: 214 / 1567 }
} as const;

type WorldMapDestination = keyof typeof MAP_TARGETS;

interface WorldMapData {
  characterId?: string;
  startAtMap?: boolean;
  destination?: WorldMapDestination;
}

export class WorldMapScene extends Phaser.Scene {
  private characterId = 'tiana';
  private startAtMap = false;
  private destination: WorldMapDestination = 'aldea';
  private mapContainer?: Phaser.GameObjects.Container;
  private mapImage?: Phaser.GameObjects.Image;
  private mapTimeout?: Phaser.Time.TimerEvent;
  private canContinue = false;
  private transitioning = false;

  constructor() {
    super('WorldMapScene');
  }

  init(data: WorldMapData): void {
    this.characterId = data.characterId ?? 'tiana';
    this.startAtMap = data.startAtMap ?? false;
    this.destination = data.destination ?? 'aldea';
    this.canContinue = false;
    this.transitioning = false;
  }

  preload(): void {
    preloadCoinIcon(this);
    preloadAdventureHeart(this);
    this.load.image('story-jewel-complete', './assets/story/joya-completa-arkanis.png');
    this.load.image('story-jewel-pieces', './assets/story/joya-trozos-arkanis.png');
    this.load.image('story-world-map', './assets/maps/arkanis-world-map.png');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#05040a');

    if (this.startAtMap) {
      this.showWorldMap();
      return;
    }

    const title = this.add.text(width / 2, height / 2,
      'El viaje por las Tierras de Arkanis\ncomienza ahora.', {
        fontFamily: 'IM Fell English, Georgia, serif',
        fontSize: '64px',
        color: '#f6df9d',
        align: 'center',
        stroke: '#24170d',
        strokeThickness: 5
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.tweens.add({
      targets: title,
      alpha: 1,
      duration: 900,
      hold: 3000,
      yoyo: true,
      onComplete: () => {
        title.destroy();
        this.showJewelSequence();
      }
    });
  }

  private showJewelSequence(): void {
    const { width, height } = this.scale;
    const complete = this.add.image(width / 2, height / 2 - 40, 'story-jewel-complete').setAlpha(0);
    this.fitInside(complete, width * 0.48, height * 0.62);

    const pieces = this.add.image(width / 2, height / 2 - 40, 'story-jewel-pieces')
      .setAlpha(0)
      .setScale(0.9);
    this.fitInside(pieces, width * 0.52, height * 0.64);
    pieces.setScale(pieces.scaleX * 0.9, pieces.scaleY * 0.9);

    this.tweens.add({
      targets: complete,
      alpha: 1,
      duration: 700,
      hold: 1500,
      onComplete: () => {
        this.cameras.main.flash(280, 255, 232, 160);
        this.cameras.main.shake(420, 0.008);
        this.tweens.add({
          targets: complete,
          alpha: 0,
          scaleX: complete.scaleX * 1.12,
          scaleY: complete.scaleY * 1.12,
          duration: 420,
          ease: 'Quad.easeOut'
        });
        this.tweens.add({
          targets: pieces,
          alpha: 1,
          scaleX: pieces.scaleX / 0.9,
          scaleY: pieces.scaleY / 0.9,
          duration: 650,
          ease: 'Back.easeOut',
          onComplete: () => this.showJewelMessage(pieces)
        });
      }
    });
  }

  private showJewelMessage(pieces: Phaser.GameObjects.Image): void {
    const { width, height } = this.scale;
    const message = this.add.text(width / 2, height - 120,
      'Ocho mundos guardan las piezas de la gran joya de Arkanis.', {
        fontFamily: 'IM Fell English, Georgia, serif',
        fontSize: '42px',
        color: '#f4d98c',
        align: 'center',
        stroke: '#1b120b',
        strokeThickness: 4,
        wordWrap: { width: width * 0.82 }
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.tweens.add({
      targets: message,
      alpha: 1,
      duration: 650,
      hold: 2300,
      onComplete: () => {
        this.tweens.add({ targets: [pieces, message], alpha: 0, duration: 650 });
        this.time.delayedCall(700, () => {
          pieces.destroy();
          message.destroy();
          this.showWorldMap();
        });
      }
    });
  }

  private showWorldMap(): void {
    const { width, height } = this.scale;
    createCoinBadge(this, width - 122, 60);
    createAdventureLivesBadge(this, width - 249, 60, .92);

    const background = this.add.image(width / 2, height / 2, 'story-world-map')
      .setTint(0x50485b)
      .setAlpha(0.42);
    this.fitCover(background, width, height);
    const fx = (background as unknown as { preFX?: { addBlur?: (quality?: number, x?: number, y?: number, strength?: number) => unknown } }).preFX;
    fx?.addBlur?.(1, 3, 3, 2);

    const veil = this.add.rectangle(width / 2, height / 2, width, height, 0x080711, 0.42);

    const map = this.add.image(0, 0, 'story-world-map');
    this.fitInside(map, width * 0.72, height * 0.94);

    const container = this.add.container(width / 2, height / 2, [map]).setAlpha(0);
    this.mapContainer = container;
    this.mapImage = map;

    const hint = this.add.text(width / 2, height - 44,
      'Pulsa cualquier tecla o toca la pantalla para comenzar', {
        fontFamily: 'IM Fell English, Georgia, serif',
        fontSize: '30px',
        color: '#f5dda0',
        stroke: '#130d09',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.tweens.add({
      targets: [container, hint],
      alpha: 1,
      duration: 900,
      onComplete: () => {
        this.canContinue = true;
        this.installContinueInput();
        if (this.destination === 'aldea') {
          this.mapTimeout = this.time.delayedCall(MAP_TIMEOUT_MS, () => this.beginMapTransition());
        }
      }
    });

    void veil;
  }

  private installContinueInput(): void {
    const go = (): void => this.beginMapTransition();
    this.input.keyboard?.once('keydown', go);
    this.input.once('pointerdown', go);
  }

  private beginMapTransition(): void {
    if (!this.canContinue || this.transitioning || !this.mapContainer || !this.mapImage) return;
    this.transitioning = true;
    this.mapTimeout?.remove(false);
    this.input.keyboard?.removeAllListeners('keydown');
    this.input.removeAllListeners('pointerdown');

    const { width, height } = this.scale;
    const local = this.destinationLocalPoint();
    const targetScale = 5.6;

    this.tweens.add({
      targets: this.mapContainer,
      scaleX: targetScale,
      scaleY: targetScale,
      x: width / 2 - local.x * targetScale,
      y: height / 2 - local.y * targetScale,
      duration: 3200,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.destination === 'afterCrocodileRiver') {
          this.showRuinsTeaser();
          return;
        }
        this.cameras.main.fadeOut(850, 3, 2, 8);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          if (this.destination === 'fire') {
            this.scene.start('FireLandsScene', { characterId: this.characterId });
          } else if (this.destination === 'desert') {
            this.scene.start('DesertScene', { characterId: this.characterId });
          } else if (this.destination === 'emeraldSea') {
            this.scene.start('EmeraldSeaScene', { characterId: this.characterId });
          } else if (this.destination === 'nextWorld') {
            this.scene.start('FrozenMountainsArrivalScene', { characterId: this.characterId });
          } else if (this.destination === 'crocodileRiver') {
            this.scene.start('CrocodileRiverScene', { characterId: this.characterId });
          } else if (this.destination === 'afterFrozen') {
            this.scene.start('DarkForestScene', { characterId: this.characterId });
          } else if (this.destination === 'lostIsland') {
            this.scene.start('LostIslandScene', { characterId: this.characterId });
          } else {
            this.scene.start('AldeaScene', { characterId: this.characterId });
          }
        });
      }
    });
  }

  private showRuinsTeaser(): void {
    const {width:w, height:h} = this.scale;
    const shade=this.add.rectangle(w/2,h/2,w,h,0x0d1520,.77).setAlpha(0);
    const title=this.add.text(w/2,h*.46,'LAS RUINAS DEL CASTILLO DE ARKANIS',{
      fontFamily:'IM Fell English, Georgia, serif',fontSize:'62px',color:'#f9e3a9',
      stroke:'#141e18',strokeThickness:5
    }).setOrigin(.5).setAlpha(0);
    const note=this.add.text(w/2,h*.56,'El séptimo fragmento está a salvo. La aventura continuará.',{
      fontFamily:'IM Fell English, Georgia, serif',fontSize:'34px',color:'#dce5d5'
    }).setOrigin(.5).setAlpha(0);
    this.tweens.add({targets:[shade,title,note],alpha:1,duration:900});
  }

  private destinationLocalPoint(): Phaser.Math.Vector2 {
    return this.targetLocalPoint(this.destination);
  }

  private targetLocalPoint(destination: WorldMapDestination): Phaser.Math.Vector2 {
    if (!this.mapImage) return new Phaser.Math.Vector2(0, 0);
    const target = MAP_TARGETS[destination];
    return new Phaser.Math.Vector2(
      (target.x - 0.5) * this.mapImage.displayWidth,
      (target.y - 0.5) * this.mapImage.displayHeight
    );
  }

  private fitInside(image: Phaser.GameObjects.Image, maxWidth: number, maxHeight: number): void {
    const source = image.texture.getSourceImage() as { width: number; height: number };
    const scale = Math.min(maxWidth / source.width, maxHeight / source.height);
    image.setDisplaySize(source.width * scale, source.height * scale);
  }

  private fitCover(image: Phaser.GameObjects.Image, targetWidth: number, targetHeight: number): void {
    const source = image.texture.getSourceImage() as { width: number; height: number };
    const scale = Math.max(targetWidth / source.width, targetHeight / source.height);
    image.setDisplaySize(source.width * scale, source.height * scale);
  }
}
