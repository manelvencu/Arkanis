import * as Phaser from 'phaser';
import { AldeaScene } from './scenes/AldeaScene';

const FOUNTAIN_X = 496;
const FOUNTAIN_Y = 320;
const FOUNTAIN_SIZE = 128;
const FOUNTAIN_ART = 'aldea-little-fountain-steady';
// Use the clean painted frame as one stable stone silhouette. All movement is
// the water overlay: no different crops or stone outlines flash between frames.
const FOUNTAIN_SOURCE_WIDTH = 704;
const FOUNTAIN_SOURCE_HEIGHT = 384;
const sourceX = (x: number) => FOUNTAIN_X + (x / FOUNTAIN_SOURCE_WIDTH - .5) * FOUNTAIN_SIZE;
const sourceY = (y: number) => FOUNTAIN_Y + (y / FOUNTAIN_SOURCE_HEIGHT - .5) * FOUNTAIN_SIZE;
const STREAMS = [
  { x: 347, top: 158, floor: 227, spread: 1.8, rate: 2.45, phase: .15 },
  { x: 290, top: 151, floor: 208, spread: 1.05, rate: 2.2, phase: .45 },
  { x: 400, top: 152, floor: 205, spread: 1.05, rate: 2.28, phase: .73 }
] as const;
const cycle = (n: number) => n - Math.floor(n);

function drawFountainWater(g: Phaser.GameObjects.Graphics, time: number): void {
  g.clear();
  const sec = time * .001;
  for (const jet of STREAMS) {
    const x = sourceX(jet.x), y = sourceY(jet.top), fy = sourceY(jet.floor);
    const side = Math.sign(jet.x - 347);
    const ribbonX = (p: number) => x + side * Math.sin(Math.PI * p * .5) * 1.15;
    // The full ribbon is always present, from spout to pool.
    const tip = ribbonX(1), middle = ribbonX(.46);
    g.lineStyle(jet.spread * 1.65, 0x4ea8d4, .72).beginPath().moveTo(x,y)
      .lineTo(middle,y+(fy-y)*.46).lineTo(tip,fy).strokePath();
    g.lineStyle(jet.spread * .72, 0xa2e9fa, .84).beginPath().moveTo(x-.2,y)
      .lineTo(middle-.3,y+(fy-y)*.46).lineTo(tip-.28,fy).strokePath();
    // Fine bright flecks flow down the attached ribbon, never selecting another sprite.
    for (let i=0; i<5; i++) {
      const t=cycle(sec*jet.rate+jet.phase+i/5);
      const next=Math.min(1,t+.09);
      const yy=y+(fy-y)*t, ny=y+(fy-y)*next;
      const alpha=Math.sin(t*Math.PI)*(.67+i%2*.22);
      g.lineStyle(i%2===0?.85:.57,0xe5faff,alpha)
        .lineBetween(ribbonX(t)-.35,yy,ribbonX(next)-.35,ny);
    }
    const inner = jet.x===347;
    for (let i=0;i<3;i++) {
      const r=cycle(sec*(inner?1.39:1.75)+jet.phase+i/3);
      const w=(inner?11:5)*r+2, h=(inner?6.6:4.1)*r+1.1;
      // Render only the front half of each ripple so the stone never gets overpainted.
      g.lineStyle(.75,0xc0effb,Math.sin(r*Math.PI)*.56)
        .beginPath().moveTo(tip-w*.5,fy+.45)
        .lineTo(tip-w*.37,fy+h*.34).lineTo(tip,fy+h*.56)
        .lineTo(tip+w*.36,fy+h*.34).lineTo(tip+w*.5,fy+.4).strokePath();
    }
    for (let i=0;i<4;i++) {
      const t=cycle(sec*3.4+jet.phase+i/4);
      const dx=(i-1.5)*t*(inner?2.45:1.5);
      const y=fy-4*t*(1-t)*(inner?3.8:2.5);
      g.fillStyle(0xdff7ff,(1-t)*.82).fillCircle(tip+dx,y,.33+(1-t)*.32);
    }
  }
}
// La referencia visual es la base de la fuente, no su centro geométrico.
// Al cruzar esta línea con los pies, cambiamos qué objeto queda delante.
const FOUNTAIN_FRONT_THRESHOLD_Y = FOUNTAIN_Y + FOUNTAIN_SIZE / 4;
const FOUNTAIN_DEPTH_BEHIND_PLAYER = 31;
const FOUNTAIN_DEPTH_IN_FRONT_OF_PLAYER = 18;

type AldeaRuntime = Phaser.Scene & {
  player: Phaser.Physics.Arcade.Sprite;
  __aldeaDepthSortedFountain?: Phaser.Physics.Arcade.Sprite;
  __aldeaFountainWater?: Phaser.GameObjects.Graphics;
  ui: {
    ignoreWorldObject: (object: Phaser.GameObjects.GameObject) => void;
  };
};

type AldeaPrototype = {
  __aldeaFountainRefinementInstalled?: boolean;
  preload: (this: AldeaRuntime) => void;
  create: (this: AldeaRuntime) => void;
  update: (this: AldeaRuntime, time: number, delta: number) => void;
};

export function installAldeaFountainRefinement(): void {
  const prototype = AldeaScene.prototype as unknown as AldeaPrototype;
  if (prototype.__aldeaFountainRefinementInstalled) return;
  prototype.__aldeaFountainRefinementInstalled = true;

  const originalPreload = prototype.preload;
  const originalCreate = prototype.create;
  const originalUpdate = prototype.update;

  prototype.preload = function preloadWithFountain(this: AldeaRuntime): void {
    originalPreload.call(this);
    this.load.image(FOUNTAIN_ART, './assets/environment/fountain/little-fountain-02.png');
  };

  prototype.create = function createWithFountain(this: AldeaRuntime): void {
    originalCreate.call(this);

    const fountain = this.physics.add.staticSprite(
      FOUNTAIN_X,
      FOUNTAIN_Y,
      FOUNTAIN_ART
    );

    fountain
      .setDisplaySize(FOUNTAIN_SIZE, FOUNTAIN_SIZE)
      .setDepth(FOUNTAIN_DEPTH_IN_FRONT_OF_PLAYER);

    fountain.refreshBody();
    const body = fountain.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(86, 54).setOffset(21, 66);

    // El movimiento del jugador en La Aldea se limita mediante el grid positivo.
    // No añadimos collider físico con la fuente para evitar contradicciones con celdas jugables.

    // La cámara del HUD se crea antes que este refinement. Hay que excluir
    // explícitamente la fuente para que no aparezca una segunda copia fija
    // en pantalla mientras la cámara del mundo sigue al personaje.
    const water=this.add.graphics().setName('aldea-fountain-water')
      .setDepth(FOUNTAIN_DEPTH_IN_FRONT_OF_PLAYER+.01);
    drawFountainWater(water,0);
    this.ui.ignoreWorldObject(fountain);
    this.ui.ignoreWorldObject(water);
    this.__aldeaDepthSortedFountain = fountain;
    this.__aldeaFountainWater = water;
  };

  prototype.update = function updateWithFountainDepth(this: AldeaRuntime, time: number, delta: number): void {
    originalUpdate.call(this, time, delta);
    const fountain = this.__aldeaDepthSortedFountain;
    if (!fountain?.active || !this.player?.active) return;
    // Jugador por encima de la base: fuente delante, ocultándolo parcialmente.
    // Jugador por debajo: fuente detrás del personaje.
    const playerFootY = this.player.y + 20;
    const depth=playerFootY < FOUNTAIN_FRONT_THRESHOLD_Y
      ? FOUNTAIN_DEPTH_BEHIND_PLAYER : FOUNTAIN_DEPTH_IN_FRONT_OF_PLAYER;
    if(fountain.depth!==depth)fountain.setDepth(depth);
    const water=this.__aldeaFountainWater;
    if(water?.active){
      if(water.depth!==depth+.01)water.setDepth(depth+.01);
      drawFountainWater(water,time);
    }
  };
}
