import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import {
  isFrozenLandfallWalkable, FROZEN_LANDFALL_WIDTH, FROZEN_LANDFALL_HEIGHT, FROZEN_LANDFALL_START
} from '../frozenMountainsLandfall';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress } from '../villageProgress';

const SHORE_ART = 'frozen-landfall-shore-art';
const MIST_ART = 'frozen-landfall-landfall-mist';
const WALK_SPEED = 172;
const PASS_TRIGGER={x:1165.5,y:526.5};
// Positions traced along the painted trail, in the original 1536 × 1024 artwork.
const PASS_ROUTE=[[799,329],[848,296],[901,273],[921,252],[901,236],[866,221],[843,208],
  [845,196],[873,181],[884,169],[870,151],[873,132]].map(([x,y])=>new Phaser.Math.Vector2(x*1.5,y*1.5));
type Facing = 'up'|'down'|'side';

/** Safe playable landfall after the return voyage; full mountain adventure is future work. */
export class FrozenMountainsArrivalScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Ellipse;
  private ui!: PlayableUiController;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private facing: Facing = 'up';
  private passStarted=false;

  constructor() { super('FrozenMountainsArrivalScene'); }

  init(data: { characterId?: CharacterId } = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    this.facing = 'up';
    this.passStarted=false;
  }

  preload(): void {
    preloadPlayableUiAssets(this);
    this.load.image(SHORE_ART, './assets/world/frozen-mountains-landfall.webp');
    for (const [pose, path] of Object.entries(getCharacterAssets(this.characterId))) {
      this.load.image(this.skin(pose), path);
    }
  }

  create(): void {
    const {x,y}=FROZEN_LANDFALL_START;
    this.add.image(0,0,SHORE_ART).setOrigin(0)
      .setDisplaySize(FROZEN_LANDFALL_WIDTH,FROZEN_LANDFALL_HEIGHT);
    this.createLandfallMist();

    this.shadow=this.add.ellipse(x,y-1,36,13,0x423629,.37).setDepth(5);
    this.player=this.add.sprite(x,y,this.skin('up')).setDepth(6);
    this.applyPose(this.facing);
    for(const direction of ['side','up','down'] as const) {
      const key=this.skin('walk-'+direction);
      if(!this.anims.exists(key))this.anims.create({
        key,repeat:-1,frameRate:8,
        frames:[direction+'1',direction,direction+'2',direction].map(pose=>({key:this.skin(pose)}))
      });
    }
    const camera=this.cameras.main;
    camera.setBackgroundColor('#173d38').setBounds(0,0,FROZEN_LANDFALL_WIDTH,FROZEN_LANDFALL_HEIGHT)
      .setZoom(1.37).centerOn(x,y-76).startFollow(this.player,true,.12,.12,0,76)
      .fadeIn(980,192,218,210);

    const playerData=characters.find(item=>item.id===this.characterId)??characters[0];
    this.ui=createPlayableUi(this,this.characterId,playerData.name,getVillageProgress().energy,{carpetOwned:false});
    this.ui.updateStatus('LAS MONTAÑAS HELADAS · Llegada');

    const {width,height}=this.scale;
    const caption=this.add.text(width/2,height-156,'LAS MONTAÑAS HELADAS\nSigue el camino hasta el arco.',{
      fontFamily:'IM Fell English, Georgia, serif',fontSize:'36px',lineSpacing:10,align:'center',
      color:'#fff2d5',backgroundColor:'#182923da',padding:{x:28,y:14},stroke:'#16332d',strokeThickness:3
    }).setOrigin(.5).setScrollFactor(0).setAlpha(0).setDepth(1245);
    this.ui.showOnUiCamera(caption);
    this.tweens.add({targets:caption,alpha:1,duration:540,delay:480,hold:5000,yoyo:true,onComplete:()=>caption.destroy()});
    this.cursors=this.input.keyboard?.createCursorKeys();
  }

  update(_time: number, delta: number): void {
    if(this.passStarted)return;
    if(Math.hypot((this.player.x-PASS_TRIGGER.x)/48,(this.player.y-PASS_TRIGGER.y)/35)<1){
      this.enterMountainPass();return;
    }
    const d=this.ui.touchDirections;
    this.ui.consumeShootRequest();
    const dx=Number(this.cursors?.right.isDown||d.right)-Number(this.cursors?.left.isDown||d.left);
    const dy=Number(this.cursors?.down.isDown||d.down)-Number(this.cursors?.up.isDown||d.up);
    if(!dx&&!dy) { this.applyPose(this.facing); return; }

    const facing:Facing=Math.abs(dx)>=Math.abs(dy)?'side':dy<0?'up':'down';
    if(this.facing!==facing) {
      this.facing=facing;
      this.applyPose(facing);
    }
    this.player.setFlipX(facing==='side'&&dx<0);
    const dist=WALK_SPEED*Math.min(50,delta)/1000/Math.hypot(dx,dy);
    const x0=this.player.x,y0=this.player.y;
    if(isFrozenLandfallWalkable(x0+dx*dist,y0))this.player.x+=dx*dist;
    if(isFrozenLandfallWalkable(this.player.x,y0+dy*dist))this.player.y+=dy*dist;
    if(this.player.x!==x0||this.player.y!==y0)this.player.anims.play(this.skin('walk-'+facing),true);
    else this.applyPose(facing);
    this.shadow.setPosition(this.player.x,this.player.y-1);
  }

  private enterMountainPass():void{
    this.passStarted=true;
    const camera=this.cameras.main;
    camera.stopFollow();
    const uiCamera=this.cameras.getCamera(`${this.scene.key}UICamera`);
    if(uiCamera)uiCamera.visible=false;
    const start=new Phaser.Math.Vector2(this.player.x,this.player.y);
    const path=new Phaser.Curves.Spline([start,...PASS_ROUTE]);
    const walk={p:0};
    const base=64*getCharacterDisplayScale(this.characterId);
    this.tweens.add({targets:walk,p:1,duration:5400,ease:'Quad.easeOut',onUpdate:()=>{
      const p=walk.p,point=path.getPointAt(p),ahead=path.getPointAt(Math.min(1,p+.006));
      const dx=ahead.x-point.x,dy=ahead.y-point.y;
      const facing:Facing=Math.abs(dx)>Math.abs(dy)*1.25?'side':'up';
      if(this.facing!==facing){this.facing=facing;this.applyPose(facing);}
      this.player.anims.play(this.skin('walk-'+facing),true);
      const depth=Phaser.Math.Clamp((start.y-point.y)/(start.y-PASS_ROUTE.at(-1)!.y),0,1);
      const scale=Phaser.Math.Linear(1,.14,depth);
      this.player.setPosition(point.x,point.y).setFlipX(facing==='side'&&dx<0)
        .setDisplaySize(base*scale,base*scale).setOrigin(.5,.94);
      this.shadow.setPosition(point.x,point.y-1).setScale(scale).setAlpha(.37*(1-depth*.55));
    },onComplete:()=>{
      this.player.anims.stop();
      const center=camera.worldView;
      const snow=this.add.image(center.centerX-440,center.centerY,MIST_ART).setDisplaySize(1830,790).setAlpha(0).setDepth(8);
      this.ui.ignoreWorldObject(snow);
      this.tweens.add({targets:snow,x:center.centerX+295,alpha:.96,duration:810,ease:'Cubic.easeOut'});
      camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>{
        if(this.scene.manager.keys.FrozenMountainsScene){
          this.scene.start('FrozenMountainsScene',{characterId:this.characterId});return;
        }
        snow.destroy();this.player.setVisible(false);this.shadow.setVisible(false);
        const label=this.add.text(center.centerX,center.centerY,'LAS MONTAÑAS HELADAS\nLa aventura continuará al otro lado del paso.',{
          fontFamily:'IM Fell English, Georgia, serif',fontSize:'32px',lineSpacing:10,align:'center',
          color:'#fff2d5',backgroundColor:'#182923da',padding:{x:28,y:14}
        }).setOrigin(.5).setDepth(10);
        this.ui.ignoreWorldObject(label);
        camera.fadeIn(800,233,246,255);
      });
      camera.fadeOut(850,233,246,255);
    }});
  }

  /** The bright sea mist peels back as the raft reaches shore. */
  private createLandfallMist(): void {
    if (!this.textures.exists(MIST_ART)) {
      const t=this.textures.createCanvas(MIST_ART,384,128);
      if (!t) return;
      const ctx=t.getContext();
      ctx.save();
      ctx.scale(3,1);
      const gradient=ctx.createRadialGradient(64,64,5,64,64,64);
      gradient.addColorStop(0,'rgba(230,242,250,0.93)');
      gradient.addColorStop(.52,'rgba(206,228,245,0.48)');
      gradient.addColorStop(1,'rgba(207,228,239,0)');
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,128,128);
      ctx.restore();
      t.refresh();
    }
    const wisps=[
      {x:510,y:1065,w:1200,h:305,shift:-210,alpha:.60},
      {x:1185,y:1130,w:1550,h:350,shift:200,alpha:.60},
      {x:1810,y:1060,w:1320,h:300,shift:180,alpha:.56},
      {x:1230,y:923,w:1210,h:320,shift:-140,alpha:.33}
    ];
    for (const [i,w] of wisps.entries()) {
      const mist=this.add.image(w.x,w.y,MIST_ART).setDisplaySize(w.w,w.h).setAlpha(w.alpha).setDepth(3);
      this.tweens.add({targets:mist,x:w.x+w.shift,alpha:0,duration:2650+i*220,
        ease:'Sine.easeOut',onComplete:()=>mist.destroy()});
    }
  }

  private skin(pose: string): string { return `frozen-landfall-${this.characterId}-${pose}`; }

  private applyPose(facing: Facing): void {
    this.player.anims.stop();
    const size=64*getCharacterDisplayScale(this.characterId);
    this.player.setTexture(this.skin(facing)).setDisplaySize(size,size).setOrigin(.5,.94);
  }
}
