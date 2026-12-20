import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import type { CharacterId } from '../gameData';
import { bindMagicTouchFeedback, createMagicTouchButton, preloadMagicTouchControls } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';

const W=1920,H=1080;
const SHORE='crocodile-after-falls';
const FONT='IM Fell English, Georgia, serif';
export const RIVER_SHORE_RECOVERY={x:850,y:790};
export const RIVER_CAVE_PATH=[{x:720,y:647},{x:600,y:550},{x:603,y:500}] as const;
type Phase='falling'|'shore'|'recovering'|'leaving';
const hash=(n:number)=>{const a=Math.sin(n*127.1)*43758.5453;return a-Math.floor(a);};

/** A forced fall does not touch energy, coins, checkpoints or the chapter reward. */
export class CrocodileFallsScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private phase:Phase='falling';
  private startTime=0;
  private avatar!:Phaser.GameObjects.Image;
  private spray!:Phaser.GameObjects.Graphics;
  private control?:Phaser.GameObjects.Image;
  private prompt?:Phaser.GameObjects.Text;
  private shadow?:Phaser.GameObjects.Ellipse;
  private awakeAt=0;

  constructor(){super('CrocodileFallsScene');}
  init({characterId='tiana'}:{characterId?:CharacterId}={}):void {
    this.characterId=characterId;this.phase='falling';
    this.control=undefined;this.prompt=undefined;this.shadow=undefined;
  }
  preload():void {
    preloadMagicTouchControls(this);
    if(!this.textures.exists(SHORE))this.load.image(SHORE,'./assets/world/crocodile-river/after-falls.webp');
    if(!this.textures.exists(this.swimKey()))this.load.spritesheet(this.swimKey(),
      './assets/world/crocodile-river/swim-'+this.characterId+'.webp',{frameWidth:192,frameHeight:192});
    const assets=getCharacterAssets(this.characterId);
    for(const k of ['side','up','up1','up2'] as const) {
      const key=this.skin(k);if(!this.textures.exists(key))this.load.image(key,assets[k]);
    }
  }
  create():void {
    this.startTime=this.time.now;
    this.cameras.main.setBackgroundColor('#142f36').setZoom(1).setScroll(0,0);
    this.spray=this.add.graphics().setDepth(4);
    this.avatar=this.add.image(W*.54,H*.30,this.swimKey(),12).setDepth(5).setOrigin(.5,.625);
    this.fitAvatar(113);
    const press=(e:KeyboardEvent)=>{if(!e.repeat)this.recover();};
    this.input.keyboard?.on('keydown-SPACE',press).on('keydown-ENTER',press);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.input.keyboard?.off('keydown-SPACE',press).off('keydown-ENTER',press));
    this.cameras.main.fadeIn(360,101,149,154);
  }
  update():void {
    if(this.phase==='falling'){
      const ms=this.time.now-this.startTime;
      const t=Phaser.Math.Clamp(ms/1800,0,1);
      const g=this.spray.clear();
      g.fillGradientStyle(0x244858,0x23515d,0x35687c,0x679aa4).fillRect(0,0,W,H);
      // A funnel of rough white water accelerates toward the edge.
      for(let i=0;i<70;i++){
        const a=hash(i+1),v=hash(i+89),y=((a*H+ms*(.82+v*.45))%(H+160))-80;
        const x=W*.5+(hash(i*7+89)-.5)*(W-280-y*.22);
        const length=40+v*126+t*165;
        g.lineStyle(2+v*6,i%4?0xbbd8e0:0xf2fbf9,.19+v*.52)
          .beginPath().moveTo(x,y).lineTo(x+Math.sin(v*20+y*.006)*15,y+length).strokePath();
        if(i%3===0)g.fillStyle(0xdff4ee,.10+v*.17).fillEllipse(x,y,46+v*74,9+v*18);
      }
      const lip=H*.72+t*H*.24;
      g.fillGradientStyle(0xc9edf1,0xc9edf1,0xdef9f8,0xebfcf9,.22,.21,.78,.85).fillRect(0,lip,W,Math.max(1,H-lip));
      const fall=Phaser.Math.Easing.Quadratic.In(t);
      this.avatar.setFrame(12+Math.floor(ms/138)%3).setPosition(W*.53+Math.sin(t*5)*105,H*.29+fall*H*.91)
        .setAngle(-28-t*t*286).setAlpha(1-Math.max(0,t-.86)*6.5);
      if(t>=1)this.land();
      return;
    }
    const t=(this.time.now-this.awakeAt)/1000,g=this.spray.clear();
    // Slow mist drifts over the distant waterfall, not over the interaction.
    for(let i=0;i<18;i++){
      const drift=(i*49+t*14)%760;
      g.fillStyle(0xd9f4e3,Math.max(0,.086-drift/11000)).fillEllipse(90+drift,395+(i%6)*12+Math.sin(t+i)*8,170+i%4*26,25+i%5*7);
    }
  }
  private land():void {
    this.phase='shore';this.awakeAt=this.time.now;
    this.add.image(W*.5,H*.5,SHORE).setDisplaySize(W,H).setDepth(0);
    this.shadow=this.add.ellipse(RIVER_SHORE_RECOVERY.x,RIVER_SHORE_RECOVERY.y-9,97,32,0x172b27,.43).setDepth(3);
    this.avatar.setTexture(this.skin('side')).setPosition(RIVER_SHORE_RECOVERY.x,RIVER_SHORE_RECOVERY.y-26).setAngle(-79).setAlpha(1).setOrigin(.5,.5);
    this.fitAvatar(124);
    this.cameras.main.flash(920,225,249,245,false);
    this.prompt=this.add.text(W/2,H-92,'ACCIÓN / ESPACIO · Levantarse',{
      fontFamily:FONT,fontSize:'36px',color:'#f9e9c2',stroke:'#122722',strokeThickness:4,
      backgroundColor:'#162a26ed',padding:{x:26,y:12}
    }).setOrigin(.5).setDepth(30).setInteractive({useHandCursor:true});
    this.prompt.on('pointerdown',()=>this.recover());
    this.control=createMagicTouchButton(this,1708,raisedTouchY(925),122,'action').setDepth(30);
    bindMagicTouchFeedback(this.control,'action');
    this.control.on('pointerdown',()=>this.recover());
  }
  private recover():void {
    if(this.phase!=='shore'||this.time.now-this.awakeAt<450)return;
    this.phase='recovering';
    this.prompt?.setVisible(false);
    this.control?.setVisible(false);
    this.tweens.add({targets:this.avatar,y:RIVER_SHORE_RECOVERY.y-2,angle:0,duration:540,ease:'Cubic.easeOut',
      onComplete:()=>{
        this.avatar.setOrigin(.5,.94).setTexture(this.skin('up'));this.fitAvatar(122);
        this.walkToCave(0);
      }});
  }
  private walkToCave(i:number):void {
    const next=RIVER_CAVE_PATH[i];
    if(!next){
      this.phase='leaving';
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>
        this.scene.start('CrocodileSpiritScene',{characterId:this.characterId}));
      this.cameras.main.fadeOut(560,5,19,21);
      return;
    }
    const duration=Math.max(500,Phaser.Math.Distance.Between(this.avatar.x,this.avatar.y,next.x,next.y)*4.3);
    this.tweens.add({targets:this.avatar,x:next.x,y:next.y,duration,ease:'Linear',
      onUpdate:()=>{
        const pose=['up','up1','up','up2'][Math.floor(this.time.now/142)%4];
        const key=this.skin(pose);
        if(this.avatar.texture.key!==key)this.avatar.setTexture(key);
        this.fitAvatar(Phaser.Math.Linear(121,98,(RIVER_SHORE_RECOVERY.y-this.avatar.y)/300));
        this.shadow?.setPosition(this.avatar.x,this.avatar.y-2).setDisplaySize(46,15);
      },onComplete:()=>this.walkToCave(i+1)});
  }
  private swimKey():string{return 'river-fall-swim-'+this.characterId;}
  private skin(pose:string):string{return 'river-fall-'+this.characterId+'-'+pose;}
  private fitAvatar(size:number):void {
    const fit=size*getCharacterDisplayScale(this.characterId)/Math.max(this.avatar.width,this.avatar.height);
    this.avatar.setDisplaySize(this.avatar.width*fit,this.avatar.height*fit);
  }
}
