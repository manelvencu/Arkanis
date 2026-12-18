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
type Facing = 'up'|'down'|'side';

/** Safe playable landfall after the return voyage; full mountain adventure is future work. */
export class FrozenMountainsArrivalScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Ellipse;
  private ui!: PlayableUiController;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private facing: Facing = 'up';

  constructor() { super('FrozenMountainsArrivalScene'); }

  init(data: { characterId?: CharacterId } = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    this.facing = 'up';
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
    const caption=this.add.text(width/2,height-156,'LAS MONTAÑAS HELADAS\nHas alcanzado la costa del sudeste.\nTu aventura continuará en las montañas.',{
      fontFamily:'IM Fell English, Georgia, serif',fontSize:'36px',lineSpacing:10,align:'center',
      color:'#fff2d5',backgroundColor:'#182923da',padding:{x:28,y:14},stroke:'#16332d',strokeThickness:3
    }).setOrigin(.5).setScrollFactor(0).setAlpha(0).setDepth(1245);
    this.ui.showOnUiCamera(caption);
    this.tweens.add({targets:caption,alpha:1,duration:540,delay:480,hold:5000,yoyo:true,onComplete:()=>caption.destroy()});
    this.cursors=this.input.keyboard?.createCursorKeys();
  }

  update(_time: number, delta: number): void {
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
    // This is a safe landfall, not a finished fifth jewel adventure.
    if(this.player.y<440) this.ui.updateStatus('LAS MONTAÑAS HELADAS · Próxima aventura');
    else this.ui.updateStatus('LAS MONTAÑAS HELADAS · Llegada');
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
