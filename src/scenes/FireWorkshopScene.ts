import { workshopStepDuration } from '../interiorWalking';
import { raisedTouchY } from '../touchControlLayout';
import * as Phaser from 'phaser';
import { characters, type CharacterId } from '../gameData';
import { getCharacterAssets, getCharacterDisplayScale, getCharacterTrainingActionAssets } from '../characterAssets';
import { getVillageProgress } from '../villageProgress';
import { FIRE_ADVENTURE_REGISTRY_PREFIX, newFireAdventure, type FireAdventureProgress } from '../fireLandsAdventure';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import {
  WORKSHOP_START, WORKSHOP_PLATES, WORKSHOP_CHEST, WORKSHOP_REWARD, sameWorkshopCell,
  activeWorkshopPlateCount, newWorkshopProgress, resetWorkshopBlocks, moveWorkshopPlayer, claimWorkshopReward,
  type WorkshopCell, type WorkshopProgress
} from '../fireWorkshop';

const ROOT = './assets/world/fire-lands';
const WIDTH = 960;
const HEIGHT = 540;
const FLOOR_X = 200;
const FLOOR_Y = 223;
const CELL_X = 56;
const CELL_Y = 52;
const BLOCKED_RETRY_MS = 142;
const px = (cell: WorkshopCell): number => FLOOR_X + cell[0] * CELL_X;
const py = (cell: WorkshopCell): number => FLOOR_Y + cell[1] * CELL_Y;
type Facing = 'down' | 'up' | 'side';

export class FireWorkshopScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private ledger!: FireAdventureProgress;
  private puzzle!: WorkshopProgress;
  private player!: Phaser.GameObjects.Sprite;
  private cell: WorkshopCell = WORKSHOP_START;
  private facing: Facing = 'up';
  private ui!: PlayableUiController;
  private keys!: Phaser.Types.Input.Keyboard.CursorKeys;
  private blocks: Phaser.GameObjects.Image[] = [];
  private plates: Phaser.GameObjects.Image[] = [];
  private chest!: Phaser.GameObjects.Image;
  private hint!: Phaser.GameObjects.Text;
  private tileCounter!: Phaser.GameObjects.Text;
  private reset!: Phaser.GameObjects.Text;
  private quest!: Phaser.GameObjects.Text;
  private busy = false;
  private leaving = false;
  private actionRequested = false;
  private resetRequested = false;
  private notice = '';
  private noticeUntil = 0;
  private nextMoveAt = 0;
  private moveRequested?: WorkshopCell;

  constructor() { super('FireWorkshopScene'); }

  init(data: { characterId?: CharacterId } = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    const key = FIRE_ADVENTURE_REGISTRY_PREFIX + this.characterId;
    this.ledger = this.registry.get(key) as FireAdventureProgress ?? newFireAdventure();
    this.registry.set(key, this.ledger);
    this.puzzle = this.ledger.workshop ??= newWorkshopProgress();
    this.cell = WORKSHOP_START;
    this.facing = 'up';
    this.busy = this.leaving = this.actionRequested = this.resetRequested = false;
    this.notice = '';
    this.noticeUntil = this.nextMoveAt = 0;
    this.moveRequested = undefined;
    this.blocks = [];
    this.plates = [];
  }

  preload(): void {
    preloadPlayableUiAssets(this);
    for (const asset of ['interior', 'block', 'plate-idle', 'plate-lit']) {
      this.load.image(`workshop-${asset}`, `${ROOT}/workshop/${asset}.webp`);
    }
    this.load.image('workshop-chest-closed', `${ROOT}/adventure/cache-closed.webp`);
    this.load.image('workshop-chest-open', `${ROOT}/adventure/cache-open.webp`);
    this.load.image('workshop-frost', `${ROOT}/adventure/frost-tile.webp`);
    const sprites = {
      ...getCharacterAssets(this.characterId),
      ...Object.fromEntries(Object.entries(getCharacterTrainingActionAssets(this.characterId))
        .filter(([name]) => name.startsWith('push-')))
    };
    for (const [k,v] of Object.entries(sprites)) this.load.image(this.texture(k),v);
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#161013');
    this.cameras.main.setZoom(2).centerOn(WIDTH / 2, HEIGHT / 2);
    this.add.image(WIDTH / 2, HEIGHT / 2, 'workshop-interior').setDisplaySize(WIDTH, HEIGHT);

    for (const plate of WORKSHOP_PLATES) {
      this.plates.push(this.add.image(px(plate), py(plate) - 6, 'workshop-plate-idle')
        .setDisplaySize(51, 35).setDepth(2));
    }
    for (const block of this.puzzle.blocks) {
      this.blocks.push(this.add.image(px(block), py(block), 'workshop-block')
        .setOrigin(0.5, 1).setDisplaySize(48, 47).setDepth(py(block)));
    }
    this.chest = this.add.image(px(WORKSHOP_CHEST), py(WORKSHOP_CHEST), 'workshop-chest-closed')
      .setOrigin(0.5, 1).setDisplaySize(50, 37).setDepth(py(WORKSHOP_CHEST));
    this.player = this.add.sprite(px(this.cell), py(this.cell), this.texture('up'));
    this.pose('up');
    this.player.setDepth(py(this.cell) + .1);
    this.createAnimations();
    this.updatePuzzleVisuals();

    const playerData = characters.find(c => c.id === this.characterId) ?? characters[0];
    const progress = getVillageProgress();
    this.ui = createPlayableUi(this, this.characterId, playerData.name, progress.energy, { carpetOwned: false });
    this.ui.updateStatus('HERRERÍA DE LA CANTERA');
    const hud = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      this.ui.showOnUiCamera(object); return object;
    };
    const text = (x: number,y: number,label: string,size=25) =>
      hud(this.add.text(x,y,label,{
        fontFamily:'Georgia, serif',fontSize:`${size}px`,color:'#ffefd4',
        backgroundColor:'#20151bea', align:'center', padding:{x:16,y:8},
        wordWrap:{width:1090}
      }).setOrigin(.5).setScrollFactor(0).setDepth(1240));
    hud(this.add.image(1356,82,'workshop-frost').setDisplaySize(39,19).setScrollFactor(0).setDepth(1239));
    this.tileCounter = hud(this.add.text(1382,82,'',{
      fontFamily:'Arial',fontSize:'28px',fontStyle:'bold',color:'#174650'
    }).setOrigin(0,.5).setScrollFactor(0).setDepth(1240));
    this.quest = text(960,154,'');
    this.hint = text(960,1004,'',32);
    this.reset = text(1548,155,'R  ·  REINICIAR PUZLE').setInteractive({useHandCursor:true});
    this.reset.on('pointerdown',() => { this.resetRequested = true; });
    hud(this.add.text(1710,raisedTouchY(964),'ACCIÓN',{
      fontFamily:'Arial',fontSize:'22px',color:'#ffead2',fontStyle:'bold',stroke:'#211821',strokeThickness:5
    }).setOrigin(.5).setScrollFactor(0).setDepth(1241));

    this.keys = this.input.keyboard!.createCursorKeys();
    const keyboard = this.input.keyboard!;
    const askAction = (event: KeyboardEvent) => { if (!event.repeat) this.actionRequested = true; };
    const askReset = (event: KeyboardEvent) => { if (!event.repeat) this.resetRequested = true; };
    const askUp = (event: KeyboardEvent) => { if (!event.repeat) this.moveRequested = [0,-1]; };
    const askDown = (event: KeyboardEvent) => { if (!event.repeat) this.moveRequested = [0,1]; };
    const askLeft = (event: KeyboardEvent) => { if (!event.repeat) this.moveRequested = [-1,0]; };
    const askRight = (event: KeyboardEvent) => { if (!event.repeat) this.moveRequested = [1,0]; };
    keyboard.on('keydown-SPACE', askAction);
    keyboard.on('keydown-R', askReset);
    keyboard.on('keydown-UP', askUp);
    keyboard.on('keydown-DOWN', askDown);
    keyboard.on('keydown-LEFT', askLeft);
    keyboard.on('keydown-RIGHT', askRight);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,() => {
      keyboard.off('keydown-SPACE', askAction);
      keyboard.off('keydown-R', askReset);
      keyboard.off('keydown-UP', askUp);
      keyboard.off('keydown-DOWN', askDown);
      keyboard.off('keydown-LEFT', askLeft);
      keyboard.off('keydown-RIGHT', askRight);
    });
    this.time.delayedCall(0, () => {
      this.say(this.puzzle.claimed ? 'Ya has recogido las losetas de la herrería.' :
        'Empuja cada bloque de obsidiana sobre una placa de cobre.', 3500);
      this.updateHud();
    });
    this.updateHud();
    this.cameras.main.fadeIn(280, 24, 12, 9);
  }

  update(time: number): void {
    const touch = this.ui.consumeShootRequest();
    const action = this.actionRequested || touch;
    this.actionRequested = false;
    const reset = this.resetRequested;
    this.resetRequested = false;
    if (this.leaving || this.busy) return;
    if (reset) this.resetPuzzle();
    if (action) this.performAction();
    if (this.leaving) return;
    const d = this.ui.touchDirections;
    if (time >= this.nextMoveAt) {
      const tap = this.moveRequested;
      this.moveRequested = undefined;
      if (tap) this.tryStep(tap[0], tap[1], time);
      else if (this.keys.up.isDown || d.up) this.tryStep(0,-1,time);
      else if (this.keys.down.isDown || d.down) this.tryStep(0,1,time);
      else if (this.keys.left.isDown || d.left) this.tryStep(-1,0,time);
      else if (this.keys.right.isDown || d.right) this.tryStep(1,0,time);
    }
    this.updateHud();
  }

  private tryStep(dx: number,dy: number,time: number): void {
    this.nextMoveAt = time + BLOCKED_RETRY_MS;
    if (dy > 0 && sameWorkshopCell(this.cell,WORKSHOP_START)) {
      this.leave();
      return;
    }
    const step = moveWorkshopPlayer(this.puzzle,this.cell,dx,dy);
    this.facing = dx !== 0 ? 'side' : dy < 0 ? 'up' : 'down';
    this.player.setFlipX(dx<0);
    if (!step) { this.pose(this.facing); return; }
    this.cell = step.player;
    this.busy = true;
    const pushing = step.pushed >= 0;
    const duration = workshopStepDuration(dx * CELL_X, dy * CELL_Y, pushing);
    const actions = pushing ? 'push' : 'walk';
    this.pose(pushing ? `push-${this.facing}-01` : this.facing);
    this.player.play(this.animation(actions,this.facing));
    this.nextMoveAt = time + duration;
    if (pushing) {
      const block = this.blocks[step.pushed];
      const dest = this.puzzle.blocks[step.pushed];
      this.tweens.add({targets:block,x:px(dest),y:py(dest),duration,ease:'Sine.easeInOut',
        onUpdate:() => block.setDepth(block.y)});
    }
    this.tweens.add({targets:this.player,x:px(this.cell),y:py(this.cell),duration,ease:'Linear',
      onUpdate:() => this.player.setDepth(this.player.y + .1), onComplete:() => {
        this.pose(this.facing);
        this.updatePuzzleVisuals();
        if (step.justUnlocked) {
          this.say('¡Tres placas activadas! El arcón de la forja se ha desbloqueado.');
          this.cameras.main.flash(250,220,165,83,false);
          this.tweens.add({targets:this.chest, y:py(WORKSHOP_CHEST)-5, yoyo:true, duration:180});
        }
        this.busy = false;
        this.updateHud();
      }});
  }

  private nearChest(): boolean {
    return Math.abs(this.cell[0] - WORKSHOP_CHEST[0]) + Math.abs(this.cell[1] - WORKSHOP_CHEST[1]) === 1;
  }

  private performAction(): void {
    if (sameWorkshopCell(this.cell,WORKSHOP_START)) {
      this.leave();
    } else if (this.nearChest() && claimWorkshopReward(this.ledger)) {
      this.updatePuzzleVisuals();
      this.say(`+${WORKSHOP_REWARD} losetas de escarcha. Ya las llevas en tu inventario.`,4000);
      this.cameras.main.flash(250,140,214,228,false);
      const camera = this.cameras.main;
      const ox = camera.width * camera.originX, oy = camera.height * camera.originY;
      const startX = camera.x + ox + (this.chest.x - camera.scrollX - ox) * camera.zoom;
      const startY = camera.y + oy + (this.chest.y - 20 - camera.scrollY - oy) * camera.zoom;
      for (let i=0;i<WORKSHOP_REWARD;i++){
        const tile = this.add.image(startX,startY,'workshop-frost')
          .setDisplaySize(78,38).setScrollFactor(0).setDepth(1300).setAlpha(0);
        this.ui.showOnUiCamera(tile);
        const travel = { t:0 };
        this.tweens.add({targets:travel,t:1,duration:720,delay:i*145,ease:'Sine.easeInOut',
          onStart:()=>tile.setAlpha(1),
          onUpdate:()=>{
            const t=travel.t;
            tile.setPosition(Phaser.Math.Linear(startX,1356,t),Phaser.Math.Linear(startY,82,t)-Math.sin(Math.PI*t)*114);
            tile.setDisplaySize(Phaser.Math.Linear(78,39,t),Phaser.Math.Linear(38,19,t));
          },
          onComplete:()=>tile.destroy()});
      }
    } else if (this.nearChest() && !this.puzzle.unlocked) {
      this.say('El arcón está cerrado. Activa las tres placas a la vez.');
    }
  }

  private resetPuzzle(): void {
    if (this.puzzle.unlocked) return;
    resetWorkshopBlocks(this.puzzle);
    this.puzzle.blocks.forEach((block,i) => this.blocks[i].setPosition(px(block),py(block)).setDepth(py(block)));
    this.cell = WORKSHOP_START;
    this.player.setPosition(px(this.cell),py(this.cell)).setDepth(py(this.cell)+.1).setFlipX(false);
    this.facing='up';
    this.pose('up');
    this.updatePuzzleVisuals();
    this.say('Los bloques han vuelto a su posición inicial.');
    this.moveRequested = undefined;
    this.nextMoveAt = this.time.now + 160;
  }

  private updatePuzzleVisuals(): void {
    WORKSHOP_PLATES.forEach((plate,i) => {
      const active = this.puzzle.blocks.some(block => sameWorkshopCell(plate,block));
      this.plates[i].setTexture(active ? 'workshop-plate-lit' : 'workshop-plate-idle').setDisplaySize(51,35);
    });
    this.chest.setTexture(this.puzzle.claimed ? 'workshop-chest-open' : 'workshop-chest-closed')
      .setDisplaySize(50,this.puzzle.claimed?48:37);
    if (!this.puzzle.unlocked) this.chest.setTint(0xb9ac9d);
    else this.chest.clearTint();
  }

  private updateHud(): void {
    const status = this.puzzle.claimed ? 'Arcón recogido' : `Placas activas  ${activeWorkshopPlateCount(this.puzzle)} / 3`;
    if (this.quest.text !== status) this.quest.setText(status);
    const count = `× ${this.ledger.tiles}`;
    if (this.tileCounter.text !== count) this.tileCounter.setText(count);
    this.reset.setVisible(!this.puzzle.unlocked);
    let hint = this.notice && this.time.now < this.noticeUntil ? this.notice : '';
    if (!hint && this.nearChest()) hint = this.puzzle.claimed
      ? 'Arcón vacío'
      : this.puzzle.unlocked ? 'Espacio / ✦: abrir el arcón' : 'Activa las tres placas para abrir el arcón';
    if (!hint && sameWorkshopCell(this.cell,WORKSHOP_START)) hint = 'Abajo / Espacio / ✦: volver a la cantera';
    if (!hint && !this.puzzle.unlocked) hint = 'Empuja con las flechas o la cruceta · R: reiniciar';
    if (hint !== this.hint.text) this.hint.setText(hint).setVisible(hint !== '');
  }

  private say(notice:string,duration=2300): void {
    this.notice=notice;
    this.noticeUntil=this.time.now+duration;
  }

  private leave(): void {
    this.leaving=true;
    this.player.stop();
    this.cameras.main.once('camerafadeoutcomplete',()=>{
      this.scene.wake('FireLandsScene');
      this.scene.stop();
    });
    this.cameras.main.fadeOut(220,24,12,9);
  }

  private texture(key: string): string { return `fire-workshop-${this.characterId}-${key}`; }
  private animation(action: string, facing: Facing): string { return this.texture(`${action}-anim-${facing}`); }
  private pose(pose: string): void {
    this.player.stop().setTexture(this.texture(pose)).setDisplaySize(
      58*getCharacterDisplayScale(this.characterId),58*getCharacterDisplayScale(this.characterId)
    ).setOrigin(.5,pose.startsWith('push-') || this.characterId==='manel'||this.characterId==='cintia' ? .94 : .81);
  }
  private createAnimations(): void {
    for (const facing of ['down','up','side'] as const) {
      const create = (action: string,poses: string[],frameRate:number): void => {
        const key=this.animation(action,facing);
        if (!this.anims.exists(key)) this.anims.create({
          key,frames:poses.map(pose=>({key:this.texture(pose)})),frameRate,repeat:-1
        });
      };
      create('walk',[`${facing}1`,`${facing}2`],8);
      create('push',[`push-${facing}-01`,`push-${facing}-02`],6);
    }
  }
}
