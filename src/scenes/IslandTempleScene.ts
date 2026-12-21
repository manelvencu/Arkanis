import { createAdventureLivesBadge, preloadAdventureHeart } from '../adventureLifeArt';
import { addJewelShard, preloadJewelShard } from '../jewelShardArt';
import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { createCoinBadge, preloadCoinIcon } from '../coinWalletHud';
import {
  LIGHT_INITIAL, LIGHT_MIRRORS, LIGHT_SEALS, LIGHT_STONES, SUN_ALTAR, SUN_SOURCE, SUN_PRISM,
  moveLightSelection, rotateLightMirror, traceTempleLight, type LightCell, type MirrorFacing
} from '../islandLightPuzzle';
import { getVillageProgress } from '../villageProgress';

const FONT = 'IM Fell English, Georgia, serif';
const TEMPLE_ART='island-temple-room';
const DAIS_ART='island-temple-dais';
const resting = new WeakMap<object, MirrorFacing[]>();
const screenPoint = ({col,row}: LightCell) => ({x:436+150*col,y:267+111*row});

/** The chamber itself is the board: every mirror is a large direct touch target.
 * The beam and its reflections are rendered from the same pure rules as victory. */
export class IslandTempleScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private facings:MirrorFacing[]=[];
  private optics!:Phaser.GameObjects.Graphics;
  private ray!:Phaser.GameObjects.Graphics;
  private lensSprites:Phaser.GameObjects.Zone[]=[];
  private shard!:Phaser.GameObjects.Image;
  private status!:Phaser.GameObjects.Text;
  private reset!:Phaser.GameObjects.Text;
  private take!:Phaser.GameObjects.Text;
  private hint!:Phaser.GameObjects.Text;
  private selected=0;
  private claimed=false;
  private solved=false;
  private collectAt=Infinity;
  private leaving=false;
  private helpIndex=0;
  private pulse?:Phaser.Tweens.Tween;

  constructor(){super('IslandTempleScene');}
  init(data:{characterId?:CharacterId}={}):void{
    this.characterId=data.characterId??'tiana';
    const progress=getVillageProgress();
    this.claimed=progress.islandFragmentObtained;
    this.facings=resting.get(progress)??[...LIGHT_INITIAL];
    resting.set(progress,this.facings);
    this.selected=0;
    this.solved=false;
    this.collectAt=Infinity;
    this.leaving=false;
    this.helpIndex=0;
    this.lensSprites=[];
  }

  preload():void {
    this.load.image(TEMPLE_ART,'./assets/world/island-temple/temple-of-light.webp');
    this.load.image(DAIS_ART,'./assets/world/island-temple/mirror-dais.webp');
    preloadJewelShard(this, 'island');
    preloadCoinIcon(this);
    preloadAdventureHeart(this);
  }

  create():void {
    this.cameras.main.setBackgroundColor('#192b23').fadeIn(620,10,26,21);
    this.add.image(960,540,TEMPLE_ART).setDisplaySize(1920,1080);
    const frame = this.add.graphics();
    frame.fillStyle(0x0b201a,.84).fillRoundedRect(478,34,964,138,20);
    frame.lineStyle(2,0xae915d,.85).strokeRoundedRect(478,34,964,138,20);
    frame.fillStyle(0x10201a,.39).fillRoundedRect(344,202,1236,683,30);
    frame.lineStyle(3,0xbfa977,.77).strokeRoundedRect(344,202,1236,683,30);
    frame.lineStyle(1,0xdec991,.50).strokeRoundedRect(356,214,1212,659,23);
    this.center(960,82,'TEMPLO DE LA LUZ',53,'#fae3a7');
    this.center(960,136,'Ilumina el prisma. Lleva cada rayo a su sello y el dorado hasta el altar.',26,'#e5e3c9');
    createCoinBadge(this,1670,63,.93);
    createAdventureLivesBadge(this, 1540, 63, .92);
    for (const cell of [...LIGHT_MIRRORS,...LIGHT_SEALS,SUN_SOURCE,SUN_ALTAR,SUN_PRISM]) {
      const {x,y}=screenPoint(cell), big=cell===SUN_SOURCE||cell===SUN_ALTAR;
      this.add.ellipse(x,y+8,big?95:82,big?72:62,0x0b1911,.66);
      this.add.image(x,y+2,DAIS_ART).setDisplaySize(big?116:104,big?106:94);
    }
    this.ray=this.add.graphics();
    this.optics=this.add.graphics();
    for(let i=0;i<LIGHT_MIRRORS.length;i++){
      const p=screenPoint(LIGHT_MIRRORS[i]);
      const zone=this.add.zone(p.x,p.y,110,94).setInteractive({useHandCursor:true});
      zone.on('pointerdown',()=>this.turn(i));
      this.lensSprites.push(zone);
    }
    const altar=screenPoint(SUN_ALTAR);
    this.shard=addJewelShard(this, 'island', altar.x, altar.y-19, 135).setVisible(false);
    this.add.zone(altar.x,altar.y,112,94).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.collect());
    this.status=this.center(960,919,'',31,'#fff1c8');
    this.status.setBackgroundColor('#0d231ce8').setPadding(24,7);
    this.hint=this.center(960,1035,'Toca un espejo para girarlo · Cruceta o flechas para elegir, Acción o Espacio para girar.',24,'#e0e5c4');
    this.hint.setBackgroundColor('#0d231ce8').setPadding(17,5);
    this.button(453,978,'‹  Volver a la isla',()=>this.leave(false),'#2d4739');
    this.button(753,978,'Pista',()=>this.help(),'#2d4739');
    this.reset=this.button(1001,978,'Reiniciar',()=>this.resetPuzzle(),'#2d4739');
    this.take=this.button(1323,978,'Recoger fragmento',()=>this.collect(),'#765824').setVisible(false);
    this.take.disableInteractive();
    this.paint();
    const keys=this.input.keyboard;
    const listen=(e:KeyboardEvent)=>{
      if(e.repeat||this.leaving)return;
      if(e.code==='Escape'){this.leave(false);return;}
      if(e.code==='KeyR'){this.resetPuzzle();return;}
      if(e.code==='KeyH'){this.help();return;}
      if(e.code==='Space'||e.code==='Enter'||e.code==='KeyE'){
        if(this.solved) this.collect(); else this.turn(this.selected,e.shiftKey);
        return;
      }
      const d:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
        KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]};
      if(!d[e.code]||this.claimed||this.solved)return;
      this.selected=moveLightSelection(this.selected,...d[e.code]);
      this.paint();
    };
    keys?.on('keydown',listen);
    keys?.addCapture(['SPACE','UP','DOWN','LEFT','RIGHT']);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      keys?.off('keydown',listen);
      keys?.removeCapture(['SPACE','UP','DOWN','LEFT','RIGHT']);
    });
  }

  private center(x:number,y:number,text:string,size:number,color:string):Phaser.GameObjects.Text{
    return this.add.text(x,y,text,{fontFamily:FONT,fontSize:`${size}px`,color,align:'center',stroke:'#132018',strokeThickness:3}).setOrigin(.5);
  }
  private button(x:number,y:number,label:string,callback:()=>void,color:string):Phaser.GameObjects.Text{
    const b=this.center(x,y,label,27,'#fff1bc').setPadding(28,9).setBackgroundColor(color);
    b.setInteractive({useHandCursor:true}).on('pointerdown',callback)
      .on('pointerover',()=>b.setTint(0xffe6a2)).on('pointerout',()=>b.clearTint());
    return b;
  }

  private turn(index:number,reverse=false):void{
    if(this.claimed||this.solved||this.leaving||!rotateLightMirror(this.facings,index,reverse))return;
    this.selected=index;this.paint();
  }
  private resetPuzzle():void{
    if(this.claimed||this.solved||this.leaving)return;
    this.facings.splice(0,this.facings.length,...LIGHT_INITIAL);
    this.selected=0;this.helpIndex=0;this.paint();
  }
  private help():void {
    if(this.claimed||this.leaving)return;
    const tips=[
      'La luz nace en el disco de la izquierda. Empieza por el primer espejo que toca.',
      'Un espejo tiene tres posiciones. Si lo ves de canto, la luz lo atraviesa sin desviarse.',
      'La luz debe llegar al prisma desde arriba. El prisma separa los rayos dorado y turquesa.',
      'Los dos rayos comparten un espejo. Cada sello necesita luz de su propio color.'
    ];
    this.hint.setText(this.solved?'El altar está abierto. Recoge el fragmento antes de abandonar el templo.':tips[this.helpIndex++%tips.length]);
  }

  private paint():void{
    const result=traceTempleLight(this.facings);
    const g=this.optics.clear(), b=this.ray.clear();
    const reached = (c:LightCell) => result.points.some(p=>p.col===c.col&&p.row===c.row);
    for(const c of LIGHT_STONES){
      const {x,y}=screenPoint(c);
      g.fillStyle(0x0d1a16,.7).fillRoundedRect(x-35,y-30,76,71,9);
      g.fillStyle(0x354341).fillRoundedRect(x-38,y-37,76,69,9);
      g.fillStyle(0x667772).fillRoundedRect(x-38,y-37,76,49,9);
      g.lineStyle(2,0x89958d).strokeRoundedRect(x-32,y-31,64,37,8);
      g.lineStyle(2,0x31403c).lineBetween(x-31,y-20,x+24,y+9);
      g.fillStyle(0x47724d,.68).fillEllipse(x-23,y-33,38,10);
    }

    result.branches.forEach((path,i)=>{
      const active=path.map(cell=>{const {x,y}=screenPoint(cell);return new Phaser.Math.Vector2(x,y);});
      if(active.length<2)return;
      const cool=i===2;
      b.lineStyle(34,cool?0x37bfae:0xf7ba4e,.14).strokePoints(active);
      b.lineStyle(22,cool?0x56e5d6:0xffc957,.25).strokePoints(active);
      b.lineStyle(11,cool?0x9bf8eb:0xffe393,.72).strokePoints(active);
      b.lineStyle(4,cool?0xddfff9:0xfff9d1,1).strokePoints(active);
    });
    LIGHT_SEALS.forEach((c,i)=>{
      const {x,y}=screenPoint(c),live=result.seals[i];
      const ring=i===0?(live?0xffeab7:0xc2a674):(live?0xc0fff3:0x68a79e);
      g.fillStyle(i===0?0xd4a23f:0x5cd2c2,live?.53:.15).fillCircle(x,y,30);
      g.lineStyle(3,ring).strokeCircle(x,y,28);
      g.lineStyle(2,ring).strokeCircle(x,y,20);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        g.lineBetween(x+Math.cos(a)*11,y+Math.sin(a)*11,x+Math.cos(a)*17,y+Math.sin(a)*17);
      }
      g.fillStyle(ring,live?1:.5).fillCircle(x,y,9);
    });
    LIGHT_MIRRORS.forEach((c,i)=>{
      const {x,y}=screenPoint(c),on=reached(c),focused=i===this.selected&&result.status!=='solved'&&!this.claimed;
      g.lineStyle(3,focused?0xffe4a0:0xa98c55,.95).strokeEllipse(x,y,82,63);
      if(focused)g.lineStyle(2,0xffda73,.75).strokeEllipse(x,y,98,80);
      const d=this.facings[i]===2?0:this.facings[i]===0?-1:1;
      const offset=d*24, span=d===0?15:30, x1=x-span, x2=x+span;
      g.lineStyle(15,0x243b35).lineBetween(x1,y-offset+3,x2,y+offset+3);
      g.lineStyle(11,on?0xcff9ec:0x84b9b1).lineBetween(x1,y-offset,x2,y+offset);
      g.lineStyle(3,on?0xf9ffd5:0xcfe8db).lineBetween(x1,y-offset-3,x2,y+offset-3);
      if(on)g.fillStyle(0xfff4b7,.95).fillCircle(x,y,5);
    });
    const s=screenPoint(SUN_SOURCE),a=screenPoint(SUN_ALTAR);
    const p=screenPoint(SUN_PRISM), split=result.branches.length===3;
    g.fillStyle(split?0xe8fdd2:0x518a7d,split?.25:.12).fillCircle(p.x,p.y,45);
    g.fillStyle(0x244439).fillTriangle(p.x,p.y-36,p.x-34,p.y+23,p.x+35,p.y+23);
    g.fillStyle(split?0xffdf8c:0x9a8b59,.85).fillTriangle(p.x,p.y-35,p.x,p.y+23,p.x+34,p.y+23);
    g.fillStyle(split?0x82e6d9:0x618f87,.85).fillTriangle(p.x,p.y-35,p.x-34,p.y+23,p.x,p.y+23);
    g.lineStyle(3,split?0xfff3cf:0x96a890).strokeTriangle(p.x,p.y-36,p.x-34,p.y+23,p.x+35,p.y+23);
    g.fillStyle(0xf4af42,.27).fillCircle(s.x,s.y,47);
    g.fillStyle(0xffce68).fillCircle(s.x,s.y,27);
    g.lineStyle(4,0xfff0b4).strokeCircle(s.x,s.y,27);
    for(let i=0;i<12;i++){
      const d=i*Math.PI/6;
      g.lineBetween(s.x+Math.cos(d)*34,s.y+Math.sin(d)*34,s.x+Math.cos(d)*43,s.y+Math.sin(d)*43);
    }
    g.fillStyle(0x313e39,.55).fillRoundedRect(a.x-37,a.y-36,74,72,11);
    g.lineStyle(3,result.status==='solved'?0xffe380:0x9d8b63).strokeRoundedRect(a.x-39,a.y-38,78,76,9);
    g.strokeCircle(a.x,a.y,28);
    if(this.claimed){
      this.status.setText('El fragmento está a salvo en tu portajoyas.');
      this.reset.setAlpha(.48).disableInteractive();
      this.lensSprites.forEach(m=>m.disableInteractive());
    }else if(result.status==='solved'){
      this.solve();
    }else{
      const n=result.seals.filter(Boolean).length;
      this.status.setText(n===2?'Los dos sellos brillan. Falta que el rayo dorado alcance el altar.':
        `Sellos de sol: ${n} de 2 encendidos`);
    }
  }

  private solve():void{
    if(this.solved)return;
    this.solved=true;
    this.collectAt=this.time.now+500;
    this.status.setText('¡Los dos sellos brillan! El altar ha liberado el fragmento.');
    this.hint.setText('Pulsa Acción o toca el fragmento para guardarlo en el portajoyas.');
    this.shard.setVisible(true);
    this.pulse?.stop();
    this.pulse=this.tweens.add({targets:this.shard,y:this.shard.y-13,yoyo:true,repeat:-1,duration:740,ease:'Sine.easeInOut'});
    this.reset.setAlpha(.48).disableInteractive();
    this.lensSprites.forEach(m=>m.disableInteractive());
    this.take.setVisible(true).setInteractive({useHandCursor:true});
  }
  private collect():void {
    if(this.leaving||this.claimed||!this.solved||this.time.now<this.collectAt)return;
    this.leave(true);
  }
  private leave(reward:boolean):void {
    if(this.leaving)return;
    this.leaving=true;
    this.cameras.main.fadeOut(320,12,25,19);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>{
      if(reward) this.scene.start('IslandJewelRevealScene',{characterId:this.characterId});
      else this.scene.start('LostIslandScene',{characterId:this.characterId,returnFromTemple:true});
    });
  }
}
