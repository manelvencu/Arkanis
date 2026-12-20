import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { addJewelShard, preloadJewelShard, presentJewelShard, shardScaleFor } from '../jewelShardArt';
import {
  addCrocodileHolderInlay, addForestHolderInlay, jewelHolderTexture,
  preloadCrocodileHolderInlay, preloadForestHolderInlay, preloadJewelHolderAssets
} from '../jewelHolder';
import { getCollectedFragmentCount, getVillageProgress, obtainCrocodileFragment } from '../villageProgress';

const FONT='IM Fell English, Georgia, serif';

export class CrocodileJewelRevealScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private ready=false;
  private leaving=false;
  constructor(){super('CrocodileJewelRevealScene');}

  init({characterId='tiana'}:{characterId?:CharacterId}={}):void {
    this.characterId=characterId;this.ready=this.leaving=false;
  }
  preload():void {
    preloadJewelHolderAssets(this);
    if(getVillageProgress().darkForestFragmentObtained)preloadForestHolderInlay(this);
    preloadCrocodileHolderInlay(this);
    preloadJewelShard(this,'crocodile');
  }
  create():void {
    const first=obtainCrocodileFragment(),p=getVillageProgress();
    const cx=this.scale.width/2,h=this.scale.height,cy=h*.49,size=h*.59;
    this.cameras.main.setBackgroundColor('#000').fadeIn(340,3,14,20);
    const title=(y:number,text:string,fontSize:number,color:string)=>
      this.add.text(cx,y,text,{fontFamily:FONT,fontSize:fontSize+'px',color,stroke:'#071417',strokeThickness:4}).setOrigin(.5).setDepth(8);
    title(88,first?'¡El fragmento del Río de los Cocodrilos!':'El fragmento del Río de los Cocodrilos',54,'#f8e3b2');
    title(154,'El Espíritu de la Cascada te ha dejado pasar',34,'#c7e9e9');
    const holder=this.add.image(cx,cy,jewelHolderTexture()).setDisplaySize(size,size).setAlpha(first?0:1);
    const forest=p.darkForestFragmentObtained?addForestHolderInlay(this,cx,cy,size).setAlpha(first?0:1):undefined;
    const inlay=addCrocodileHolderInlay(this,cx,cy,size).setAlpha(first?0:1);
    const footer=title(h-136,`${getCollectedFragmentCount()} de 8 fragmentos recuperados`,32,'#f9df9f').setAlpha(0);
    const button=this.add.text(cx,h-64,'Volver al mapa  ›',{
      fontFamily:FONT,fontSize:'33px',color:'#fff1c8',backgroundColor:'#254c53',padding:{x:34,y:12}
    }).setOrigin(.5).setAlpha(0);
    const revealButton=()=>{
      this.ready=true;
      button.setInteractive({useHandCursor:true});
      this.tweens.add({targets:[footer,button],alpha:1,duration:500});
    };

    if(first){
      const jewel=addJewelShard(this,'crocodile',cx,cy,h*.41).setDepth(5).setAlpha(0);
      presentJewelShard(this,jewel,0x6acdd0);
      this.time.delayedCall(1230,()=>{
        this.tweens.add({targets:forest?[holder,forest]:holder,alpha:1,duration:610});
        this.tweens.add({targets:jewel,x:cx-size*.295,y:cy+size*.109,angle:0,
          scale:shardScaleFor('crocodile',size*.325),duration:1300,ease:'Cubic.easeInOut',
          onComplete:()=>{
            this.cameras.main.flash(280,37,113,114,false);
            this.tweens.add({targets:inlay,alpha:1,duration:440});
            this.tweens.add({targets:jewel,alpha:0,duration:490,onComplete:()=>{jewel.destroy();revealButton();}});
          }});
      });
    }else revealButton();

    const go=()=>{
      if(!this.ready||this.leaving)return;
      this.leaving=true;
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>
        this.scene.start('WorldMapScene',{characterId:this.characterId,startAtMap:true,destination:'afterCrocodileRiver'}));
      this.cameras.main.fadeOut(300,7,18,23);
    };
    button.on('pointerdown',go);
    this.input.keyboard?.on('keydown-SPACE',go).on('keydown-ENTER',go);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.input.keyboard?.off('keydown-SPACE',go).off('keydown-ENTER',go));
  }
}
