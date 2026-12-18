import * as Phaser from 'phaser';
import {
  emeraldMosaicScramble, mosaicNeighbors, mosaicSlide, mosaicSlotAtDirection,
  mosaicSolved, MOSAIC_BLANK, MOSAIC_SIDE, type MosaicDirection, type MosaicState
} from './emeraldMosaic';

export const EMERALD_MOSAIC_KEY = 'emerald-sanctuary-mosaic';
const CELL = 151;
const BOARD_LEFT = 330, BOARD_TOP = 223;
const W = 1920, H = 1080;
const GOLD = 0xc3a267, MINT = 0x98ecd9;
type TileVisual = { node: Phaser.GameObjects.Container; rim:Phaser.GameObjects.Rectangle; number:Phaser.GameObjects.Text };
type Button = { node: Phaser.GameObjects.Text; onPress: ()=>void; muted:boolean };

function slotPosition(slot: number): { x:number; y:number } {
  return {x:BOARD_LEFT+(slot%MOSAIC_SIDE+0.5)*CELL, y:BOARD_TOP+(Math.floor(slot/MOSAIC_SIDE)+0.5)*CELL};
}

/** Exclusive altar overlay. The room remains visible, but its avatar is paused. */
export class EmeraldMosaicBoard {
  private root: Phaser.GameObjects.Container | undefined;
  private tiles = new Map<number,TileVisual>();
  private moving: Phaser.Tweens.Tween | undefined;
  private glow!: Phaser.GameObjects.Graphics;
  private count!: Phaser.GameObjects.Text;
  private controls!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private preview!: Phaser.GameObjects.Image;
  private collect!: Phaser.GameObjects.Text;
  private rewardShard!: Phaser.GameObjects.Image;
  private setupButtons: Phaser.GameObjects.Text[] = [];
  private buttons: Button[] = [];
  private numbers = false;
  private generation = 0;
  private state = emeraldMosaicScramble().state;

  constructor(
    private scene: Phaser.Scene,
    private closeBoard: () => void,
    private collectFragment: () => void
  ) {}

  get isOpen(): boolean { return !!this.root; }
  get solved(): boolean { return mosaicSolved(this.state); }

  show(): void {
    if (this.root) return;
    this.draw();
    this.scene.input.on('pointerdown',this.press);
    this.scene.input.on('pointermove',this.hover);
  }

  hide(): void {
    this.scene.input.off('pointerdown',this.press);
    this.scene.input.off('pointermove',this.hover);
    this.generation++;
    this.moving?.stop();
    this.moving = undefined;
    this.root?.destroy(true);
    this.root = undefined;
    this.tiles.clear();
    this.buttons = [];
  }

  moveByKey(direction: MosaicDirection): void {
    if (!this.root || this.moving || this.solved) return;
    const slot = mosaicSlotAtDirection(this.state,direction);
    if(slot!==undefined) this.slide(slot);
    else this.status.setText('El hueco ya está en el borde.');
  }

  actionByKey(): void {
    if (this.solved && !this.moving) this.claim();
  }

  private add<T extends Phaser.GameObjects.GameObject>(child: T): T {
    this.root!.add(child);
    return child;
  }

  private draw(): void {
    const s = this.scene;
    this.root = s.add.container(0,0).setDepth(9000);
    const overlay = this.add(s.add.rectangle(W/2,H/2,W,H,0x020d12,0.87)).setInteractive();
    overlay.on('pointerdown',()=>{});
    const frame = this.add(s.add.graphics());
    frame.fillStyle(0x0d292d).fillRoundedRect(257,61,1406,958,28);
    frame.lineStyle(3,GOLD,0.95).strokeRoundedRect(257,61,1406,958,28);
    frame.lineStyle(1.5,0xa88257,0.55).strokeRoundedRect(270,74,1380,932,17);
    frame.fillStyle(0x073135).fillRoundedRect(BOARD_LEFT-10,BOARD_TOP-10,CELL*4+20,CELL*4+20,10);
    frame.lineStyle(2,GOLD,0.8).strokeRoundedRect(BOARD_LEFT-10,BOARD_TOP-10,CELL*4+20,CELL*4+20,10);
    frame.lineStyle(1,0x75b1a3,0.68).strokeRoundedRect(1067,225,518,599,18);
    for(const x of [278,1642]) for(const y of [83,997]) {
      frame.fillStyle(GOLD).beginPath().moveTo(x-10,y).lineTo(x,y-10).lineTo(x+10,y).lineTo(x,y+10).closePath().fillPath();
      frame.fillStyle(MINT).fillCircle(x,y,3);
    }
    const title = this.add(s.add.text(BOARD_LEFT,102,'El mural de las mareas',{
      fontFamily:'Georgia, serif',fontSize:'54px',color:'#fce2aa',fontStyle:'bold'
    }));
    title.setOrigin(0);
    this.add(s.add.text(BOARD_LEFT,172,'Desliza las piezas adyacentes al hueco para recomponer el relieve.',{
      fontFamily:'Georgia, serif',fontSize:'26px',color:'#bfddd1'
    })).setOrigin(0);
    this.button(1515,117,'Cerrar ×',()=>this.closeBoard(),{small:true});

    for(let i=0;i<16;i++){
      const {x,y}=slotPosition(i);
      this.add(s.add.rectangle(x,y,CELL-3,CELL-3,0x082227)).setStrokeStyle(1,0x54756b,0.68);
    }
    this.glow=this.add(s.add.graphics());

    const tex=s.textures.get(EMERALD_MOSAIC_KEY);
    const art=tex.getSourceImage() as {width:number;height:number};
    const px=art.width/4,py=art.height/4;
    for(let tile=0;tile<15;tile++){
      const frameName=`piece-${tile}`;
      if(!tex.has(frameName)) tex.add(frameName,0,(tile%4)*px,Math.floor(tile/4)*py,px,py);
      const slot=this.state.slots.indexOf(tile),{x,y}=slotPosition(slot);
      const border=s.add.rectangle(0,0,CELL-4,CELL-4,0x1d3331)
        .setStrokeStyle(2,0xa89768,0.8);
      const drawn=s.add.image(0,0,EMERALD_MOSAIC_KEY,frameName).setDisplaySize(CELL-9,CELL-9);
      const number=s.add.text(-CELL/2+11,-CELL/2+10,String(tile+1),{
        fontFamily:'Arial, sans-serif',fontSize:'22px',fontStyle:'bold',color:'#fff3cb',
        backgroundColor:'#0b2f36',padding:{x:6,y:3}
      }).setVisible(this.numbers);
      const node=this.add(s.add.container(x,y,[border,drawn,number]));
      this.tiles.set(tile,{node,rim:border,number});
    }
    this.preview=this.add(s.add.image(BOARD_LEFT+CELL*2,BOARD_TOP+CELL*2,EMERALD_MOSAIC_KEY,'__BASE'))
      .setDisplaySize(CELL*4,CELL*4).setVisible(false);
    this.add(s.add.text(1326,256,'Relieve original',{
      fontFamily:'Georgia, serif',fontSize:'30px',color:'#fde8b9',fontStyle:'bold'
    })).setOrigin(0.5,0);
    this.add(s.add.rectangle(1326,486,327,327,0x132e30)).setStrokeStyle(2,GOLD);
    this.add(s.add.image(1326,486,EMERALD_MOSAIC_KEY,'__BASE')).setDisplaySize(315,315);
    this.count=this.add(s.add.text(1326,678,'',{
      fontFamily:'Georgia, serif',fontSize:'25px',color:'#b8e4d7'
    })).setOrigin(0.5);
    const numbersButton=this.button(1326,739,'Mostrar / ocultar números',()=>{
      this.numbers=!this.numbers;
      for(const tile of this.tiles.values()) tile.number.setVisible(this.numbers);
    },{small:true});
    const resetButton=this.button(1326,789,'Reiniciar',()=>this.reset(),{small:true,muted:true});
    this.setupButtons=[numbersButton,resetButton];
    this.rewardShard=this.add(s.add.image(1326,756,'emerald-sanctuary-shard')).setDisplaySize(116,102).setVisible(false);
    this.status=this.add(s.add.text(W/2,881,'',{
      fontFamily:'Georgia, serif',fontSize:'25px',color:'#ddedda'
    })).setOrigin(0.5);
    this.controls=this.add(s.add.text(W/2,949,'Toca una pieza vecina  ·  Flechas: mover el hueco  ·  Esc: volver',{
      fontFamily:'Arial, sans-serif',fontSize:'23px',color:'#97b8ae'
    })).setOrigin(0.5);
    this.collect=this.button(W/2,946,'Recoger el fragmento del mar',()=>this.claim(),{muted:false})
      .setVisible(false);
    this.paintState();
  }

  private button(x:number,y:number,label:string,callback:()=>void,opts:{small?:boolean;muted?:boolean}={}):Phaser.GameObjects.Text {
    const text=this.add(this.scene.add.text(x,y,label,{
      fontFamily:'Georgia, serif',fontSize:opts.small?'22px':'27px',fontStyle:'bold',
      color:opts.muted?'#f8e6bc':'#f3f5d6',backgroundColor:opts.muted?'#45402e':'#23675f',
      padding:{x:opts.small?14:20,y:opts.small?8:11}
    })).setOrigin(0.5);
    this.buttons.push({node:text,onPress:callback,muted:opts.muted??false});
    return text;
  }

  private slotAt(x:number,y:number): number {
    const col=Math.floor((x-BOARD_LEFT)/CELL),row=Math.floor((y-BOARD_TOP)/CELL);
    return col>=0&&col<MOSAIC_SIDE&&row>=0&&row<MOSAIC_SIDE ? col+row*MOSAIC_SIDE : -1;
  }

  private contains(button:Button,x:number,y:number): boolean {
    const n=button.node;
    return n.visible&&Math.abs(n.x-x)<=n.displayWidth/2&&Math.abs(n.y-y)<=n.displayHeight/2;
  }

  // Unprojected canvas coordinates are exactly those used to draw the board.
  // This avoids relying on child-list render order for newly reopened modals.
  private press = (pointer:Phaser.Input.Pointer): void => {
    if(!this.root)return;
    const button=this.buttons.find(b=>this.contains(b,pointer.x,pointer.y));
    if(button){button.onPress();return;}
    const slot=this.slotAt(pointer.x,pointer.y);
    if(slot>=0&&this.state.slots[slot]!==MOSAIC_BLANK)this.slide(slot);
  };

  private hover = (pointer:Phaser.Input.Pointer): void => {
    if(!this.root)return;
    const slot=this.slotAt(pointer.x,pointer.y);
    const tile=this.state.slots[slot];
    for(const [id,visual] of this.tiles)visual.rim.setStrokeStyle(tile===id?3:2,tile===id?MINT:0xa89768,tile===id?1:0.8);
    for(const button of this.buttons){
      const on=this.contains(button,pointer.x,pointer.y);
      button.node.setBackgroundColor(on?(button.muted?'#5c5037':'#37897a'):(button.muted?'#45402e':'#23675f'));
    }
  };

  private paintState(): void {
    this.count.setText(`${this.state.moves} ${this.state.moves===1?'movimiento':'movimientos'}`);
    this.glow.clear();
    if (this.solved) {
      this.preview.setVisible(true);
      this.status.setText('¡Las corrientes se han reunido! El altar abre su compartimento.');
      this.collect.setVisible(true);
      this.controls.setVisible(false);
      this.setupButtons.forEach(button=>button.setVisible(false));
      this.rewardShard.setVisible(true);
      return;
    }
    const blank=this.state.slots.indexOf(MOSAIC_BLANK);
    const {x,y}=slotPosition(blank);
    this.glow.fillStyle(0x0d3036,0.88).fillRoundedRect(x-CELL/2+5,y-CELL/2+5,CELL-10,CELL-10,8);
    this.glow.lineStyle(2,0x63968b,0.85).strokeRoundedRect(x-CELL/2+7,y-CELL/2+7,CELL-14,CELL-14,6);
    this.glow.lineStyle(2,0x5da89e,0.44).strokeCircle(x,y,25);
    this.glow.fillStyle(MINT,0.34).beginPath().moveTo(x-8,y).lineTo(x,y-8).lineTo(x+8,y).lineTo(x,y+8).closePath().fillPath();
    this.status.setText('Sin tiempo límite. Usa la imagen original si te pierdes.');
  }

  private slide(slot:number):void {
    if(this.moving||this.solved||!this.root)return;
    const blank=this.state.slots.indexOf(MOSAIC_BLANK);
    if(!mosaicNeighbors(blank).includes(slot)){
      this.status.setText('Solo se puede mover una pieza que toque el hueco por un lado.');
      const visual=this.tiles.get(this.state.slots[slot]);
      visual?.rim.setStrokeStyle(3,0xdd9662,1);
      return;
    }
    const move=mosaicSlide(this.state,slot);
    if(!move)return;
    const tile=this.tiles.get(move.tile)!;
    const {x,y}=slotPosition(move.to), generation=this.generation;
    this.glow.clear();
    this.moving=this.scene.tweens.add({
      targets:tile.node,x,y,duration:150,ease:'Sine.easeOut',
      onComplete:()=>{
        if(generation!==this.generation||!this.root)return;
        this.moving=undefined;
        this.paintState();
      }
    });
  }

  private reset():void {
    if(this.moving)return;
    this.state=emeraldMosaicScramble().state;
    for(const [id,tile] of this.tiles){
      const {x,y}=slotPosition(this.state.slots.indexOf(id));
      tile.node.setPosition(x,y); tile.rim.setStrokeStyle(2,0xa89768,0.8);
    }
    this.preview.setVisible(false);
    this.collect.setVisible(false);
    this.paintState();
  }

  private claim():void {
    if(!this.solved||this.moving||!this.root)return;
    this.collect.setVisible(false);
    this.collectFragment();
  }
}
