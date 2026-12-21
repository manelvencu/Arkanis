import { createAdventureHeader, preloadAdventureHeader } from '../adventureHud';
import { characters } from '../gameData';
import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import type { CharacterId } from '../gameData';
import { bindMagicTouchFeedback, createMagicTouchButton, preloadMagicTouchControls } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';

const W=1920,H=1080;
const CHUTE='crocodile-fall-vertical-chute';
const SHORE='crocodile-fall-curtain-shore';
const ART='./assets/world/crocodile-river';
const FONT='IM Fell English, Georgia, serif';
const POSE={fallA:0,fallB:1,lying:2,brace:3,kneel:4} as const;
const FALL_MS=2250;
const GET_UP_MS=1230;
export const RIVER_SHORE_RECOVERY={x:850,y:820};
export const RIVER_CAVE_PATH=[
  {x:933,y:752},{x:957,y:678},{x:912,y:612},{x:825,y:567},
  {x:743,y:535},{x:677,y:520},{x:614,y:511},{x:577,y:505}
] as const;
type Phase='falling'|'shore'|'recovering'|'walking'|'leaving';
const hash=(n:number)=>{const a=Math.sin(n*127.1)*43758.5453;return a-Math.floor(a);};

/** A forced fall does not touch energy, coins, checkpoints or the chapter reward. */
export class CrocodileFallsScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private phase:Phase='falling';
  private startTime=0;
  private avatar!:Phaser.GameObjects.Image;
  private spray!:Phaser.GameObjects.Graphics;
  private veil!:Phaser.GameObjects.Graphics;
  private scenery!:Phaser.GameObjects.Image;
  private control?:Phaser.GameObjects.Image;
  private prompt?:Phaser.GameObjects.Text;
  private shadow?:Phaser.GameObjects.Ellipse;
  private awakeAt=0;
  private riseAt=0;
  private lastRecoveryFrame=-1;

  constructor(){super('CrocodileFallsScene');}
  init({characterId='tiana'}:{characterId?:CharacterId}={}):void {
    this.characterId=characterId;this.phase='falling';
    this.control=undefined;this.prompt=undefined;this.shadow=undefined;
    this.lastRecoveryFrame=-1;
  }
  preload():void {
    preloadAdventureHeader(this);
    preloadMagicTouchControls(this);
    if(!this.textures.exists(CHUTE))this.load.image(CHUTE,`${ART}/fall-vertical-chute.webp`);
    if(!this.textures.exists(SHORE))this.load.image(SHORE,`${ART}/fall-curtain-shore.webp`);
    if(!this.textures.exists(this.poseKey()))this.load.spritesheet(
      this.poseKey(),`${ART}/fall-poses-${this.characterId}.webp`,{frameWidth:224,frameHeight:224});
    const assets=getCharacterAssets(this.characterId);
    for(const k of ['up','up1','up2'] as const) {
      const key=this.skin(k);if(!this.textures.exists(key))this.load.image(key,assets[k]);
    }
  }
  create():void {
    this.startTime=this.time.now;
    this.cameras.main.setBackgroundColor('#142f36').setZoom(1).setScroll(0,0);
    this.scenery=this.add.image(W*.5,H*.5,CHUTE).setDisplaySize(W,H).setDepth(0);
    this.spray=this.add.graphics().setDepth(4);
    this.veil=this.add.graphics().setDepth(8);
    this.avatar=this.add.image(W*.5,H*.32,this.poseKey(),POSE.fallA).setDepth(5).setOrigin(.5,.50);
    this.fitAvatar(243);
    const press=(e:KeyboardEvent)=>{if(!e.repeat)this.recover();};
    this.input.keyboard?.on('keydown-SPACE',press).on('keydown-ENTER',press);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.input.keyboard?.off('keydown-SPACE',press).off('keydown-ENTER',press));
    this.cameras.main.fadeIn(350,48,96,109);
  }
  update():void {
    if(this.phase==='falling'){
      const ms=this.time.now-this.startTime;
      const t=Phaser.Math.Clamp(ms/FALL_MS,0,1);
      const g=this.spray.clear(),overlay=this.veil.clear();
      // The fixed painted chute establishes vertical depth; water has separate
      // layers so the hero passes visibly behind near droplets, not a flat wipe.
      for(let i=0;i<60;i++){
        const a=hash(i+1),v=hash(i+89),y=((a*H+ms*(.40+v*.49+t*.42))%(H+170))-85;
        const x=W*.5+(hash(i*7+89)-.5)*(W-410-y*.135);
        const length=39+v*109+t*91;
        g.lineStyle(1.3+v*4.5,i%4?0xbbd8e0:0xf2fbf9,.19+v*.24)
          .beginPath().moveTo(x,y).lineTo(x+Math.sin(v*20+y*.006)*8,y+length).strokePath();
        if(i%5===0)overlay.fillStyle(0xdff4ee,.09+v*.14).fillEllipse(x,y,21+v*34,7+v*11);
      }
      const fall=Phaser.Math.Easing.Cubic.In(t);
      this.avatar.setFrame(Math.floor(ms/143)%2===0?POSE.fallA:POSE.fallB)
        .setPosition(W*.509+Math.sin(t*7.7)*69,H*.31+fall*H*.82)
        .setAngle(Math.sin(t*13)*11-4)
        .setAlpha(1-Math.max(0,t-.86)*4.3);
      this.fitAvatar(243+t*54);
      if(t>.68){
        const foam=(t-.68)/.32;
        overlay.fillStyle(0xd1ebeb,foam*.21).fillEllipse(W*.52,H*(.94-foam*.16),W*(.54+foam*.55),H*(.07+foam*.33));
        for(let i=0;i<13;i++){
          const x=W*(.20+hash(i+31)*.62),y=H*(1.07-foam*.41+hash(i+119)*.30);
          overlay.fillStyle(0xe4f6ee,foam*.17).fillEllipse(x,y,45+hash(i+12)*192,21+hash(i+32)*52);
        }
      }
      if(t>=1)this.land();
      return;
    }
    const t=(this.time.now-this.awakeAt)/1000,g=this.spray.clear(),overlay=this.veil.clear();
    // Layer pale ribbons on the left-hand curtain; near the lip they overlap
    // the avatar, so the end of the walk is visibly behind the falling water.
    for(let i=0;i<33;i++){
      const y=(hash(i+67)*654+t*(210+hash(i+9)*240))%654-40;
      const tx=434+hash(i*13+1)*251-y*.116;
      g.lineStyle(1+hash(i+28)*2,i%5?0xc0ebe5:0xf2fff9,.10+hash(i+54)*.17)
        .lineBetween(tx,y,tx-9,y+44+hash(i+37)*76);
      if(i%4===0)overlay.lineStyle(2+hash(i+45)*5,0xe7fbf2,.13+hash(i+91)*.14)
        .lineBetween(tx,y,tx-11,y+39+hash(i+115)*95);
    }
    for(let i=0;i<15;i++){
      const drift=(i*43+t*18)%505;
      g.fillStyle(0xd9f4e3,Math.max(0,.15-drift/5600)).fillEllipse(480+drift,570+(i%6)*13+Math.sin(t+i)*11,130+i%4*32,22+i%5*7);
    }

    if(this.phase==='recovering')this.updateRecovery(this.time.now-this.riseAt);
  }
  private land():void {
    this.phase='shore';this.awakeAt=this.time.now;
    const header = createAdventureHeader(this,characters.find(c=>c.id===this.characterId)?.name??'');
    header.updateStatus('RÍO DE LOS COCODRILOS · LA CASCADA');
    this.scenery.setTexture(SHORE).setDisplaySize(W,H);
    this.shadow=this.add.ellipse(RIVER_SHORE_RECOVERY.x,RIVER_SHORE_RECOVERY.y-9,127,33,0x172b27,.43).setDepth(3);
    this.avatar.setPosition(RIVER_SHORE_RECOVERY.x,RIVER_SHORE_RECOVERY.y).setAngle(0).setAlpha(1).setOrigin(.5,.88);
    this.recoveryPose(POSE.lying);
    this.cameras.main.flash(860,225,249,245,false);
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
    this.phase='recovering';this.riseAt=this.time.now;
    this.prompt?.setVisible(false);
    this.control?.setVisible(false);
  }
  private updateRecovery(ms:number):void {
    if(ms<200){this.recoveryPose(POSE.lying);return;}
    if(ms<530){this.recoveryPose(POSE.brace);return;}
    if(ms<850){this.recoveryPose(POSE.kneel);return;}
    if(this.lastRecoveryFrame>=0){
      this.lastRecoveryFrame=-1;
      this.avatar.setOrigin(.5,.94).setTexture(this.skin('up'));this.fitAvatar(131);
      this.shadow?.setDisplaySize(47,15).setPosition(this.avatar.x,this.avatar.y-2);
    }
    if(ms>=GET_UP_MS){this.phase='walking';this.walkBehindWater(0);}
  }
  private recoveryPose(pose:number):void {
    if(this.lastRecoveryFrame===pose)return;
    this.lastRecoveryFrame=pose;
    this.avatar.setTexture(this.poseKey(),pose);this.fitAvatar(151);
    const dimensions=pose===POSE.lying?[127,33]:pose===POSE.brace?[106,28]:[70,21];
    this.shadow?.setDisplaySize(dimensions[0],dimensions[1]);
  }
  private walkBehindWater(i:number):void {
    const next=RIVER_CAVE_PATH[i];
    if(!next){
      this.phase='leaving';
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>
        this.scene.start('CrocodileSpiritScene',{characterId:this.characterId}));
      this.cameras.main.fadeOut(590,5,19,21);
      return;
    }
    const duration=Math.max(300,Phaser.Math.Distance.Between(this.avatar.x,this.avatar.y,next.x,next.y)*4.05);
    this.tweens.add({targets:this.avatar,x:next.x,y:next.y,duration,ease:'Linear',
      onUpdate:()=>{
        const pose=['up','up1','up','up2'][Math.floor(this.time.now/142)%4];
        const key=this.skin(pose);
        if(this.avatar.texture.key!==key)this.avatar.setTexture(key);
        const depth=Phaser.Math.Clamp((RIVER_SHORE_RECOVERY.y-this.avatar.y)/300,0,1);
        this.fitAvatar(Phaser.Math.Linear(131,105,depth));
        const water=Phaser.Math.Clamp((680-this.avatar.x)/105,0,1);
        this.avatar.setAlpha(1-water*.82).setTint(Phaser.Display.Color.GetColor(
          Math.round(255-109*water),Math.round(255-43*water),Math.round(255-34*water)));
        this.shadow?.setPosition(this.avatar.x,this.avatar.y-2).setDisplaySize(46,15).setAlpha(.43*(1-water));
      },onComplete:()=>this.walkBehindWater(i+1)});
  }
  private poseKey():string{return 'river-fall-poses-'+this.characterId;}
  private skin(pose:string):string{return 'river-fall-'+this.characterId+'-'+pose;}
  private fitAvatar(size:number):void {
    const fit=size*getCharacterDisplayScale(this.characterId)/Math.max(this.avatar.width,this.avatar.height);
    this.avatar.setDisplaySize(this.avatar.width*fit,this.avatar.height*fit);
  }
}
