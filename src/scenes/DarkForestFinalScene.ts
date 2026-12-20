import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress } from '../villageProgress';
import { raisedTouchY } from '../touchControlLayout';
import {
  MEMORY_COLUMNS, MEMORY_ROWS, MEMORY_ROUTES, MEMORY_PREVIEW_MS, MEMORY_RETRY_MS,
  beginMemoryCrossing, memoryAltar, memoryKey, memoryPosition, memoryRefuge,
  memoryStart, moveMemoryPath, newMemoryPath, recoverMemoryFall,
  type MemoryCell, type MemoryMove
} from '../darkForestMemoryPath';

const ART = 'dark-forest-memory-cavern';
const FONT = 'IM Fell English, Georgia, serif';
const COL_W = 92, ROW_H = 86;
const BOARD_X = 408, BOARD_Y = 273;
const toWorld = ([col,row]: MemoryCell) => ({ x: BOARD_X + col * COL_W, y: BOARD_Y + row * ROW_H });
const cooldown = 214;
const touchCenter = {x:224,y:raisedTouchY(864)};
const tint = {
  gold: 0xc49950, paleGold: 0xf3da9f, mint: 0x94f8c3, glow: 0x58ecc4, dark: 0x0d2928,
  teal: 0x427977, quartz: 0x1d3335, dimLine: 0x3f5150
};
const positions = Array.from({ length: MEMORY_ROWS }, (_,row) =>
  Array.from({ length: MEMORY_COLUMNS }, (_,col) => [col,row] as const)).flat();
type Direction = 'left' | 'right' | 'up' | 'down';
const vectors = { left: [-1,0], right: [1,0], up: [0,-1], down: [0,1] } as const;

export class DarkForestFinalScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private state = newMemoryPath();
  private ui!: PlayableUiController;
  private tiles!: Phaser.GameObjects.Graphics;
  private motes!: Phaser.GameObjects.Graphics;
  private progressBar!: Phaser.GameObjects.Graphics;
  private actor!: Phaser.GameObjects.Image;
  private actorShadow!: Phaser.GameObjects.Ellipse;
  private info!: Phaser.GameObjects.Text;
  private remaining!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private claim!: Phaser.GameObjects.Text;
  private keys!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyboardMap!: Record<Direction, Phaser.Input.Keyboard.Key>;
  private previewStart = 0;
  private previewEnd = 0;
  private nextMove = 0;
  private holding?: Direction;
  private buffered?: {direction:Direction; until:number};
  private directionArmed = false;
  private actionRequested = false;
  private exitRequested = false;
  private leaving = false;
  private facing: 'side' | 'up' | 'down' = 'up';
  private lastSecond = -1;
  private lastTimeSegment = -1;

  constructor() { super('DarkForestFinalScene'); }
  init(data: { characterId?: CharacterId } = {}) {
    this.characterId = data.characterId ?? 'tiana';
    this.state = newMemoryPath();
    this.leaving = this.actionRequested = this.exitRequested = this.directionArmed = false;
    this.holding = this.buffered = undefined;
    this.previewStart = this.previewEnd = this.nextMove = 0;
    this.facing = 'up';
    this.lastSecond = this.lastTimeSegment = -1;
  }

  preload() {
    preloadPlayableUiAssets(this);
    if (!this.textures.exists(ART)) this.load.svg(ART, './assets/world/dark-forest/memory-cave.svg');
    for (const [pose, path] of Object.entries(getCharacterAssets(this.characterId))) {
      if (!this.textures.exists(this.skin(pose))) this.load.image(this.skin(pose), path);
    }
  }

  create() {
    this.cameras.main.setBackgroundColor('#070f10');
    this.add.image(960,540,ART).setDisplaySize(1920,1080);
    this.tiles = this.add.graphics().setDepth(10);
    this.motes = this.add.graphics().setDepth(18);

    const center = toWorld(memoryRefuge);
    this.add.ellipse(center.x, center.y+5, 135, 106, 0x0b1915, .82).setDepth(3);
    const start = toWorld(memoryStart);
    const end = toWorld(memoryAltar);
    this.drawMarks(start, end);

    this.actorShadow = this.add.ellipse(start.x,start.y+8,44,15,0x020705,.8).setDepth(30);
    this.actor = this.add.image(start.x,start.y+7,this.skin('up')).setDepth(31);
    this.pose('up');

    const char = characters.find(c => c.id === this.characterId) ?? characters[0];
    this.ui = createPlayableUi(this, this.characterId, char.name, getVillageProgress().energy, { carpetOwned:false });
    this.ui.updateStatus('BOSQUE OSCURO · LA GRAN CUEVA');

    this.banner = this.label(960,139,'',32,'#f2dfad',1100);
    this.remaining = this.label(960,186,'',25,'#f6d395',1100);
    this.progressBar=this.add.graphics().setScrollFactor(0).setDepth(1100);
    this.ui.showOnUiCamera(this.progressBar);
    this.info = this.label(960,1015,'',29,'#eef5df',1100,true);
    const exit = this.label(1734,167,'Volver al guardián',24,'#dfce9e',1110,true)
      .setInteractive({useHandCursor:true});
    exit.on('pointerdown', () => {this.exitRequested=true;});
    this.claim = this.label(1698,558,'Recoger fragmento',25,'#fff0c1',1199,true).setVisible(false);
    this.claim.on('pointerdown', () => {this.actionRequested=true;});

    this.keys = this.input.keyboard!.createCursorKeys();
    const keyboard = this.input.keyboard!;
    this.keyboardMap = {
      left:keyboard.addKey('A'), right:keyboard.addKey('D'),
      up:keyboard.addKey('W'), down:keyboard.addKey('S')
    };
    const action = (event: KeyboardEvent) => {if (!event.repeat) this.actionRequested=true;};
    const back = (event: KeyboardEvent) => {if (!event.repeat) this.exitRequested=true;};
    const capture = (event: KeyboardEvent) => {
      if(event.repeat)return;
      const code=event.code;
      const direction:Direction|undefined=code==='ArrowLeft'||code==='KeyA'?'left':
        code==='ArrowRight'||code==='KeyD'?'right':code==='ArrowUp'||code==='KeyW'?'up':
        code==='ArrowDown'||code==='KeyS'?'down':undefined;
      if(direction)this.buffer(direction);
    };
    const tap = (pointer: Phaser.Input.Pointer) => {
      const dx=pointer.x-touchCenter.x, dy=pointer.y-touchCenter.y;
      if(Math.hypot(dx,dy)>163 || (Math.abs(dx)>36)===(Math.abs(dy)>36))return;
      this.buffer(Math.abs(dx)>36 ? dx<0?'left':'right' : dy<0?'up':'down');
    };
    this.input.on('pointerdown',tap);
    keyboard.on('keydown',capture).on('keydown-SPACE',action).on('keydown-ENTER',action).on('keydown-ESC',back);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown',tap);
      keyboard.off('keydown',capture).off('keydown-SPACE',action).off('keydown-ENTER',action).off('keydown-ESC',back);
    });

    this.startPreview(MEMORY_PREVIEW_MS[0]);
    this.cameras.main.fadeIn(430,5,12,13);
  }

  update(time: number) {
    if (this.leaving) return;
    const touchAction = this.ui.consumeShootRequest();
    const action = touchAction || this.actionRequested;
    this.actionRequested=false;
    if (this.exitRequested && this.state.phase !== 'falling' && this.state.phase !== 'lost') {
      this.leave(false);
      return;
    }
    const held = this.readDirection(), physicalInput=this.hasInput();
    if(this.buffered && (this.buffered.until < this.time.now || (physicalInput&&!held)))
      this.buffered=undefined;
    const direction=held ?? this.buffered?.direction;
    if (!held && !physicalInput) {
      this.directionArmed = true;
      this.holding = undefined;
    }
    if (this.state.phase === 'preview') {
      const ms = this.previewEnd - this.time.now;
      if (ms <= 0) {
        beginMemoryCrossing(this.state);
        this.holding = undefined;
        this.redrawTiles();
        this.setUi();
      } else {
        const second=Math.ceil(ms/1000);
        if (second!==this.lastSecond) {
          this.lastSecond=second;
          this.info.setText('Memoriza solo las losas iluminadas · '+second+' s');
        }
        const segment=Math.max(0,Math.ceil(ms/(this.previewEnd-this.previewStart)*48));
        if(segment!==this.lastTimeSegment){this.lastTimeSegment=segment;this.paintCountdown(segment/48);}
      }
    } else if (this.state.phase === 'crossing') {
      if (direction && this.directionArmed && (time >= this.nextMove ||
          (!this.holding && time >= this.nextMove - 84))) {
        this.holding = held;
        this.buffered=undefined;
        this.nextMove = time + cooldown;
        const [dx,dy]=vectors[direction];
        const move = moveMemoryPath(this.state,dx,dy);
        this.handleMove(move,direction);
      }
    } else if (this.state.phase === 'altar' && action) this.leave(true);
    this.drawMotes(time);
  }

  private buffer(direction: Direction) {
    if(this.state.phase==='crossing' && this.directionArmed){
      if(this.buffered && this.buffered.direction!==direction && this.buffered.until-this.time.now>204){
        this.buffered=undefined;
        return;
      }
      this.buffered={direction,until:this.time.now+224};
    }
  }
  private readDirection(): Direction | undefined {
    const pressed = (Object.keys(vectors) as Direction[]).filter(key => this.keyDown(key));
    return pressed.length === 1 ? pressed[0] : undefined;
  }
  private keyDown(key: Direction): boolean {
    return Boolean(this.keys[key].isDown || this.keyboardMap[key].isDown || this.ui.touchDirections[key]);
  }
  private hasInput(): boolean { return (Object.keys(vectors) as Direction[]).some(key=>this.keyDown(key)); }
  private startPreview(duration: number) {
    this.previewStart=this.time.now;
    this.previewEnd=this.previewStart+duration;
    this.directionArmed=false;
    this.buffered=undefined;
    this.lastSecond=this.lastTimeSegment=-1;
    this.redrawTiles();
    this.setUi();
  }

  private handleMove(move: MemoryMove, direction: Direction) {
    if (move.kind === 'ignored') return;
    this.facing=direction==='left'||direction==='right'?'side':direction;
    this.actor.setFlipX(direction==='left');
    const destination=toWorld(move.cell);
    this.tweens.killTweensOf([this.actor,this.actorShadow]);
    const isFall=move.kind==='fall'||move.kind==='lost';
    this.pose(this.facing+'1');
    this.tweens.add({
      targets:this.actor, x:destination.x, y:destination.y+7, duration:147, ease:'Sine.easeOut',
      onComplete:() => isFall ? this.animateFall(move.kind==='lost') : this.pose(this.facing)
    });
    this.tweens.add({targets:this.actorShadow,x:destination.x,y:destination.y+8,duration:147,ease:'Sine.easeOut'});
    if (isFall) {
      this.redrawTiles(move.cell);
      this.setUi();
    } else if (move.kind === 'refuge') {
      this.startPreview(MEMORY_PREVIEW_MS[1]);
    } else {
      this.redrawTiles();
      this.setUi();
    }
  }

  private animateFall(last: boolean) {
    this.cameras.main.shake(220,.004,true);
    this.actorShadow.setAlpha(0);
    this.tweens.add({targets:this.actor,y:'+=30',alpha:0,scaleX:'*=0.58',scaleY:'*=0.58',
      duration:365,ease:'Quad.easeIn',onComplete:() => {
        if(last) this.time.delayedCall(1030,()=>this.leave(false));
        else this.time.delayedCall(340,()=>{
          recoverMemoryFall(this.state);
          const safe=toWorld(memoryPosition(this.state));
          this.facing='up';
          this.actor.setPosition(safe.x,safe.y+7).setAlpha(1).setFlipX(false);
          this.pose('up');
          this.actorShadow.setPosition(safe.x,safe.y+8).setAlpha(1);
          this.startPreview(MEMORY_RETRY_MS);
        });
      }
    });
  }

  private setUi() {
    const s=this.state;
    const caption=s.phase==='altar'?'El altar de la memoria':s.stage===0?'Primer tramo · Las losas dormidas':'Segundo tramo · Más allá del refugio';
    if(this.banner.text!==caption) this.banner.setText(caption);
    this.remaining.setText('Intentos: '+s.tries+' de 3');
    const hint=s.phase==='preview'?'Memoriza las losas antes de que se apaguen.':
      s.phase==='crossing'?'Cruza con la cruceta o las flechas. Avanza una losa por paso.':
      s.phase==='falling'?'La losa cedió. Volverás al comienzo de este tramo.':
      s.phase==='lost'?'Se agotaron los intentos. El guardián te espera; conservas las cuatro ofrendas.':
      'Has reconstruido el sendero · Espacio / Acción para recoger el fragmento.';
    this.info.setText(hint);
    this.claim.setVisible(s.phase==='altar');
    if(s.phase==='altar') this.claim.setInteractive({useHandCursor:true});
    if(s.phase!=='preview') this.progressBar.clear();
  }

  private label(x:number,y:number,text:string,size:number,color:string,depth:number,chip=false) {
    const label=this.add.text(x,y,text,{
      fontFamily:FONT,fontSize:size+'px',color,stroke:'#091315',strokeThickness:4,
      align:'center',wordWrap:{width:1200},...(chip?{backgroundColor:'#091719ee',padding:{x:18,y:8}}:{})
    }).setOrigin(.5).setScrollFactor(0).setDepth(depth);
    this.ui.showOnUiCamera(label);
    return label;
  }
  private paintCountdown(fraction:number) {
    const g=this.progressBar;
    g.clear().fillStyle(0x102326,.97).fillRoundedRect(820,214,280,8,4)
      .fillStyle(0x85e6b9,.93).fillRoundedRect(820,214,280*fraction,8,4);
  }
  private skin(pose:string) {return 'dark-memory-'+this.characterId+'-'+pose;}
  private pose(pose:string) {
    const anchor=(this.characterId==='manel'||this.characterId==='cintia') ? .94 : .81;
    const size=90*getCharacterDisplayScale(this.characterId);
    this.actor.setTexture(this.skin(pose)).setDisplaySize(size,size).setOrigin(.5,anchor);
  }

  private redrawTiles(broken?: MemoryCell) {
    const s=this.state;
    const active=MEMORY_ROUTES[s.stage];
    const visiblePath=new Set(s.phase==='preview' ? active.map(memoryKey) : []);
    const claimed=new Set(active.slice(0,s.furthest+1).map(memoryKey));
    const keyBroken=broken && memoryKey(broken);
    const landmark = new Set([memoryKey(memoryStart),memoryKey(memoryRefuge),memoryKey(memoryAltar)]);
    const g=this.tiles.clear();
    for(const cell of positions){
      const k=memoryKey(cell),p=toWorld(cell),lit=visiblePath.has(k),
        remembered=claimed.has(k),mark=landmark.has(k),gone=k===keyBroken;
      const [c,r]=cell, v=(c*17+r*29)%7; const l=p.x-42,x2=p.x+42,t=p.y-35,b=p.y+37;
      const shape=[new Phaser.Math.Vector2(l+6+v,t),new Phaser.Math.Vector2(x2-8,t+v*.49),new Phaser.Math.Vector2(x2,t+13),new Phaser.Math.Vector2(x2-5,b-7),new Phaser.Math.Vector2(x2-20,b),new Phaser.Math.Vector2(l+11,b-2),new Phaser.Math.Vector2(l,b-16),new Phaser.Math.Vector2(l+1,t+12)];
      if(gone){
        g.fillStyle(0x040808,1).fillEllipse(p.x,p.y+9,83,56);
        g.lineStyle(2,0xa96a47,.74).strokeEllipse(p.x,p.y+9,82,55);
        continue;
      }
      if(lit) g.fillStyle(tint.glow,.11).fillEllipse(p.x,p.y+7,109,91);
      g.fillStyle(0x050c0e,.9).fillPoints(shape.map(q=>new Phaser.Math.Vector2(q.x,q.y+9)),true,true);
      g.fillStyle(mark ? 0x304841 : lit ? 0x35675c : 0x172b2c + v*0x010101,1).fillPoints(shape,true,true);
      g.lineStyle(lit?2.8:1.55,mark?tint.gold:lit?tint.mint:remembered?tint.teal:tint.dimLine,mark||lit?.86:.72)
        .strokePoints(shape,true,true);
      g.lineStyle(1.05,lit ? tint.mint : 0x455b52,lit ? .43 : .39)
        .lineBetween(l+15,t+10,p.x+15+v,t+8).lineBetween(l+11,b-6,p.x-8,b-8);
      g.lineStyle(1.4,lit?0x2a5752:0x102327,.55).beginPath().moveTo(l+v+18,p.y-17)
        .lineTo(p.x-8,p.y-2).lineTo(p.x+7,p.y-5).lineTo(x2-12,p.y+17).strokePath();
      if(lit||mark||remembered){
        const glyphColor=mark?tint.paleGold:lit?tint.mint:0x75af9a;
        g.lineStyle(lit?2.2:1.4,glyphColor,lit||mark?.97:.56)
          .beginPath().moveTo(p.x-9,p.y-1).lineTo(p.x,p.y-12).lineTo(p.x+9,p.y-1).lineTo(p.x,p.y+10).closePath().strokePath();
        g.fillStyle(glyphColor,lit||mark?.96:.61).fillCircle(p.x,p.y-1,2.4);
      }
    }
  }

  private drawMarks(start:{x:number;y:number},end:{x:number;y:number}) {
    const g=this.add.graphics().setDepth(11);
    g.lineStyle(2,tint.gold,.75).lineBetween(start.x-40,start.y+42,start.x+40,start.y+42)
      .lineBetween(end.x-36,end.y-43,end.x+36,end.y-43);
    g.fillStyle(tint.gold,.72).fillCircle(start.x-40,start.y+42,3).fillCircle(start.x+40,start.y+42,3)
      .fillCircle(end.x-36,end.y-43,3).fillCircle(end.x+36,end.y-43,3);
    const write=(x:number,y:number,t:string)=>this.add.text(x,y,t,{fontFamily:FONT,fontSize:'22px',
      color:'#cdbf97',stroke:'#0b1719',strokeThickness:4}).setOrigin(.5).setDepth(12);
    write(start.x,start.y+63,'Entrada');
    write(end.x,end.y-64,'Altar');
  }

  private drawMotes(time:number) {
    this.motes.clear();
    for(let i=0;i<18;i++){
      const side=i%2===0;
      const x=(side?250:1662)+(i*47)%110+Math.sin(time*.0009+i)*8;
      const y=250+(i*141)%640+Math.cos(time*.00066+i)*12;
      const alpha=.17+(Math.sin(time*.003+i)+1)*.20;
      this.motes.fillStyle(i%3===0?0xc0ad76:0x8dd3b6,alpha).fillCircle(x,y,1.3+(i%3)*.65);
    }
    if(this.state.phase==='altar'){
      const {x,y}=toWorld(memoryAltar),pulse=.48+Math.sin(time*.004)*.20;
      this.motes.fillStyle(0x71edb7,.12+pulse*.16).fillEllipse(x,y-1,102,76);
      this.motes.lineStyle(2,0x9deac6,pulse).strokeEllipse(x,y-1,91,67,40);
    }
  }
  private leave(reward:boolean){
    if(this.leaving)return;
    this.leaving=true;
    const camera=this.cameras.main;
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>{
      if(reward) this.scene.start('DarkForestJewelRevealScene',{characterId:this.characterId});
      else this.scene.start('DarkForestScene',{characterId:this.characterId,fromFinal:true});
    });
    camera.fadeOut(310,5,12,13);
  }
}
