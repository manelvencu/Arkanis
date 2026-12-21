import { registerAdventureMapPosition } from '../adventurePause';
import * as Phaser from 'phaser';
import { addAdventureHeart, collectAdventureHeart, preloadAdventureHeart } from '../adventureLifeArt';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress, setVillageEnergy, type VillageProgress } from '../villageProgress';
import {
  RIVER_WIDTH, RIVER_HEIGHT, RIVER_TILE_HEIGHT, RIVER_BACKGROUND_TILES, RIVER_SPAWN,
  RIVER_WATERFALL, RIVER_FINISH_Y, RIVER_BANKS, RIVER_LIFE_REWARD, RIVER_LOGS, RIVER_ROCKS, RIVER_CROCODILES,
  RIVER_RAPIDS, RIVER_WHIRLPOOLS, RIVER_SECTIONS, RIVER_SCREENS, riverChannelAt, riverGroundAt, riverCurrentAt
} from '../crocodileRiverCourse';
import {
  CROCODILE_ATTACK_MS, CROCODILE_CROSS_WAKE_MS, CROCODILE_RECOVERY_MS, CROCODILE_WAKE_MS,
  enterRiverBank, leaveRiverBank, newRiverSwim, riverChallengePads, riverDistance, riverHeadingRow,
  riverRapidsStrength, retryRiverSwim, stepRiverSwim, type RiverBank, type RiverPoint, type RiverSwimState, type RiverSwimTerrain
} from '../crocodileSwim';

const FONT='IM Fell English, Georgia, serif';
const PATH='./assets/world/crocodile-river/';
const APPLE='./assets/world/dark-forest/red-apple.svg';
const LOG='./assets/world/lost-island/fallen-ceiba.webp';
const AUDIO='./assets/world/frozen-mountains/wind-gust.ogg';
const art=(name:string)=>'crocodile-river-'+name;
const W=1920,H=1080;
type SwimAvatar=Phaser.GameObjects.Sprite;
type WetActor=Phaser.GameObjects.Image;
type Crocodile={
  source:typeof RIVER_CROCODILES[number]; image:WetActor; phase:'patrol'|'warning'|'charge'|'rest';
  until:number; since:number; target:RiverPoint; origin:RiverPoint; direction:number; hit:boolean; index:number;
};
type FloatingLog={source:typeof RIVER_LOGS[number]; image:WetActor; index:number; lastHit:number};
type Run={apples:Set<string>; pads:Set<number>};
const progressByRun=new WeakMap<VillageProgress,Run>();
const terrain:RiverSwimTerrain={width:RIVER_WIDTH,height:RIVER_HEIGHT,view:RIVER_TILE_HEIGHT,finishY:RIVER_FINISH_Y,
  banks:RIVER_BANKS,groundAt:riverGroundAt,currentAt:riverCurrentAt,rapids:RIVER_RAPIDS};
const padNames=['La piedra del musgo','La piedra de la garza','La piedra del refugio'];
const pos=(x:number,y:number):RiverPoint=>({x,y});
const blend=(a:RiverPoint,b:RiverPoint,q:number):RiverPoint=>({x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q});
const near=(a:RiverPoint,b:RiverPoint,r:number)=>riverDistance(a,b)<r;
const wet=(x:number,y:number)=>{const ground=riverGroundAt(x,y);return ground==='water'||ground==='shallow';};

export class CrocodileRiverScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private run!:Run;
  private state!:RiverSwimState;
  private avatar!:SwimAvatar;
  private shadow!:Phaser.GameObjects.Ellipse;
  private splash!:Phaser.GameObjects.Graphics;
  private flows!:Phaser.GameObjects.Graphics;
  private wakes!:Phaser.GameObjects.Graphics;
  private crocs:Crocodile[]=[];
  private logs:FloatingLog[]=[];
  private appleImages=new Map<string,WetActor>();
  private heart?:Phaser.GameObjects.Image;
  private padGraphics:Phaser.GameObjects.Graphics[]=[];
  private markers:Phaser.GameObjects.GameObject[]=[];
  private background:WetActor[]=[];
  private ui!:PlayableUiController;
  private notice!:Phaser.GameObjects.Text;
  private prompt!:Phaser.GameObjects.Text;
  private segment!:Phaser.GameObjects.Text;
  private cursor?:Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?:Record<string,Phaser.Input.Keyboard.Key>;
  private actionAsked=false;
  private lastLand?:string;
  private lastDocked?:RiverBank;
  private safeInputAt=0;
  private hitUntil=0;
  private noteUntil=0;
  private worldClock=0;
  private finished=false;
  private lastPaint=-1;
  private audio?:Phaser.Sound.WebAudioSound|Phaser.Sound.HTML5AudioSound|Phaser.Sound.NoAudioSound;

  constructor(){super('CrocodileRiverScene');}

  init({characterId='tiana'}:{characterId?:CharacterId}={}):void {
    this.characterId=characterId;
    this.state=newRiverSwim(RIVER_SPAWN);
    this.crocs=[];this.logs=[];this.appleImages.clear();this.padGraphics=[];this.markers=[];this.background=[];
    this.lastLand=undefined;this.lastDocked=undefined;this.noteUntil=this.worldClock=this.hitUntil=this.safeInputAt=0;this.lastPaint=-1;
    this.finished=this.actionAsked=false;this.audio=undefined;this.heart=undefined;
    const run=getVillageProgress();
    this.run=progressByRun.get(run)??{apples:new Set(),pads:new Set()};
    progressByRun.set(run,this.run);
  }

  preload():void {
    preloadPlayableUiAssets(this);
    preloadAdventureHeart(this);
    for(const tile of RIVER_BACKGROUND_TILES)if(!this.textures.exists(tile.key))this.load.image(tile.key,tile.path + '?v=river-twenty');
    for(const name of ['crocodile','crocodile-charge'])if(!this.textures.exists(art(name)))this.load.image(art(name),PATH+name+'.webp');
    if(!this.textures.exists(art('log')))this.load.image(art('log'),LOG);
    if(!this.textures.exists(art('apple')))this.load.svg(art('apple'),APPLE);
    for(const name of ['shore-stone','shore-slot','shore-basket']){
      if(!this.textures.exists(art(name)))this.load.svg(art(name),PATH+name+'.svg');
    }
    if(!this.cache.audio.exists(art('current')))this.load.audio(art('current'),AUDIO);
    const sheet=art('swim-'+this.characterId);
    if(!this.textures.exists(sheet))this.load.spritesheet(sheet,PATH+'swim-'+this.characterId+'.webp',{frameWidth:192,frameHeight:192});
    for(const [pose,path] of Object.entries(getCharacterAssets(this.characterId))){
      const key=this.pose(pose);
      if(!this.textures.exists(key))this.load.image(key,path);
    }
  }

  create():void {
    this.cameras.main.setBackgroundColor('#102a2c').setBounds(0,0,RIVER_WIDTH,RIVER_HEIGHT).setZoom(W/RIVER_WIDTH);
    this.centerCamera();
    this.background=RIVER_BACKGROUND_TILES.map(t=>this.add.image(t.x,t.y,t.key).setOrigin(0).setDepth(-10));
    this.flows=this.add.graphics().setDepth(-1);
    this.wakes=this.add.graphics().setDepth(2);
    this.splash=this.add.graphics().setDepth(8);
    this.decorateBanks();
    const heart=RIVER_LIFE_REWARD;
    this.heart=addAdventureHeart(this,heart.id,heart.x,heart.y,42);
    this.heart?.setDepth(6);
    this.logs=RIVER_LOGS.map((source,index)=>({
      source,index,lastHit:0,image:this.add.image(source.x,source.y,art('log')).setDisplaySize(source.rx*2.35,source.ry*2.42).setDepth(4)
    }));
    this.crocs=RIVER_CROCODILES.map((source,index)=>({
      source,index,image:this.add.image(source.x,source.y,art('crocodile')).setDepth(5).setDisplaySize(116,28),
      phase:'patrol',until:0,since:0,target:pos(source.x,source.y),origin:pos(source.x,source.y),direction:0,hit:false
    }));
    const s=this.state;
    this.shadow=this.add.ellipse(s.x,s.y,28,12,0x0b282b,.46).setDepth(7);
    this.avatar=this.add.sprite(s.x,s.y,art('swim-'+this.characterId),12).setDepth(9);
    this.paintHero(false);
    const name=characters.find(c=>c.id===this.characterId)?.name??characters[0].name;
    registerAdventureMapPosition(this,()=>this.state);
    this.ui=createPlayableUi(this,this.characterId,name,getVillageProgress().energy,{carpetOwned:false});
    this.ui.updateStatus('RÍO DE LOS COCODRILOS');
    this.notice=this.label(960,892,27);
    this.prompt=this.label(960,1006,28);
    this.segment=this.label(960,145,23);
    this.cursor=this.input.keyboard?.createCursorKeys();
    this.wasd=this.input.keyboard?.addKeys('W,A,S,D,ENTER') as Record<string,Phaser.Input.Keyboard.Key>|undefined;
    const keyboard=this.input.keyboard;
    const action=(e:KeyboardEvent)=>{if(!e.repeat)this.actionAsked=true;this.ensureAudio();};
    keyboard?.on('keydown-SPACE',action).on('keydown-ENTER',action);
    const anyKey=()=>this.ensureAudio();
    keyboard?.on('keydown',anyKey);
    this.input.on('pointerdown',anyKey);
    const pauseAudio=()=>this.audio?.pause(),resumeAudio=()=>this.audio?.resume();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      keyboard?.off('keydown-SPACE',action).off('keydown-ENTER',action).off('keydown',anyKey);
      this.input.off('pointerdown',anyKey);
      this.events.off(Phaser.Scenes.Events.PAUSE,pauseAudio).off(Phaser.Scenes.Events.RESUME,resumeAudio);
      this.events.off('adventure-retry',this.retryAfterLife,this);
      this.audio?.destroy();
    });
    this.events.on(Phaser.Scenes.Events.PAUSE,pauseAudio).on(Phaser.Scenes.Events.RESUME,resumeAudio);
    this.events.on('adventure-retry',this.retryAfterLife,this);
    this.ensureAudio();
    this.say('La corriente te lleva al sur. Usa la cruceta para esquivar los peligros; las orillas son refugios.',5650);
    this.cameras.main.fadeIn(550,12,28,28);
  }

  private pose(pose:string){return art(this.characterId+'-'+pose);}
  private label(x:number,y:number,px:number){
    const t=this.add.text(x,y,'',{fontFamily:FONT,fontSize:px+'px',color:'#f9ebce',stroke:'#092022',
      strokeThickness:2,backgroundColor:'#132b29e8',align:'center',padding:{x:14,y:7},wordWrap:{width:1140}})
      .setOrigin(.5).setDepth(1211).setScrollFactor(0).setVisible(false);
    this.ui.showOnUiCamera(t);return t;
  }
  private setText(g:Phaser.GameObjects.Text,text:string){
    if(g.text!==text)g.setText(text);g.setVisible(!!text);
  }
  private say(text:string,ms=3000){this.setText(this.notice,text);this.noteUntil=this.worldClock+ms;}
  private centerCamera(){this.cameras.main.centerOn(RIVER_WIDTH*.5,this.state.viewTop+RIVER_TILE_HEIGHT*.5);}
  private ensureAudio(){
    if(this.finished||this.audio||this.sound.locked||!this.cache.audio.exists(art('current')))return;
    try{
      const sound=this.sound.add(art('current'),{loop:true,volume:0,rate:.73});
      this.audio=sound;sound.play();
    }catch{this.audio=undefined;}
  }
  private cookoff(){
    // The existing continuous foley is mixed like distant water, not a timed warning.
    if(this.audio){
      const loud=this.state.landed?0.015:.05+.20*riverRapidsStrength(this.state.y,RIVER_RAPIDS);
      this.audio.setVolume(loud);
    }
  }

  update(_time:number,delta:number):void {
    if(this.finished)return;
    const seconds=Math.min(.052,delta/1000);this.worldClock+=seconds*1000;
    const s=this.state,d=this.ui.touchDirections,k=this.cursor,a=this.wasd;
    const controlsReady=this.worldClock>=this.safeInputAt;
    const dx=controlsReady?Number(!!(d.right||k?.right.isDown||a?.D.isDown))-Number(!!(d.left||k?.left.isDown||a?.A.isDown)):0;
    const dy=controlsReady?Number(!!(d.down||k?.down.isDown||a?.S.isDown))-Number(!!(d.up||k?.up.isDown||a?.W.isDown)):0;
    const touch=this.ui.consumeShootRequest();
    const act=controlsReady&&(touch||this.actionAsked);this.actionAsked=false;
    const context=this.actionContext();
    if(act)context?.act();
    stepRiverSwim(s,terrain,dx,dy,seconds);
    if(s.finished){this.finishFlow();return;}
    this.centerCamera();
    this.paintHero(!!(dx||dy));
    this.updateLogs();
    if(!s.landed){
      this.updateCrocodiles();
      if(this.finished)return;
      if(s.hit==='rock')this.hurt(11,'¡Rocas! Busca agua despejada a un lado.');
      else if(s.hit==='lag')this.hurt(12,'La corriente te devuelve al cauce. No te quedes arriba.');
    }
    if(this.finished)return;
    if(s.landed?.id!==this.lastLand){
      this.lastLand=s.landed?.id;
      if(s.landed){
        this.lastDocked=s.landed;
        const shore=RIVER_BANKS.find(b=>b.id===s.landed!.id);
        this.say(shore?.challenge==='stones'?'Refugio · Pisa las tres piedras por orden para ganar energía.':
          shore?.challenge==='logs'?'Refugio · Descansa antes de los rápidos.':
          'Refugio · La manzana repone toda la energía.',4400);
      }else this.say('De vuelta a la corriente.',1900);
    }
    if(s.landed)this.updateChallenge(s.landed);
    this.paintWater();
    this.updateBankModels();
    this.updateHud();
    this.cookoff();
    if(this.worldClock>=this.noteUntil)this.notice.setVisible(false);
  }

  private decorateBanks(){
    for(const [i,bank] of RIVER_BANKS.entries()){
      const side=Math.sign(bank.x-bank.water.x) || 1;
      const sign=this.add.graphics().setPosition(bank.x+side*bank.rx*.50,bank.y-bank.ry*.58).setDepth(4);
      sign.fillStyle(0x291e16,.93).fillRoundedRect(-22,-45,44,28,7)
        .fillRect(-3,-21,6,26).lineStyle(2,0xb2915b,.88).strokeRoundedRect(-22,-45,44,28,7);
      const symbol=this.add.text(sign.x,sign.y-32,['I','II','III','IV','V'][i]??'·',{fontFamily:FONT,fontSize:'19px',color:'#ecce8b'})
        .setOrigin(.5).setDepth(5);
      this.markers.push(sign,symbol);
      if(bank.challenge!=='logs'){
        const p=this.applePoint(bank);
        this.add.ellipse(p.x,p.y+5,28,11,0x0b2018,.54).setDepth(3);
        this.add.image(p.x,p.y+1,art('shore-basket')).setDisplaySize(64,43).setDepth(4);
        const apple=this.add.image(p.x,p.y-11,art('apple')).setDisplaySize(36,36).setDepth(5);
        this.appleImages.set(bank.id,apple);
      }
      if(i===1){
        this.padGraphics=riverChallengePads(bank).map(p=>this.add.graphics().setPosition(p.x,p.y).setDepth(3));
        riverChallengePads(bank).forEach((p,j)=>{
          this.add.image(p.x,p.y+2,art('shore-slot')).setDisplaySize(77,51).setDepth(2.6);
          this.add.image(p.x,p.y-5,art('shore-stone')).setDisplaySize(56,44).setDepth(3.2).setAngle([-6,9,0][j]);
          this.add.text(p.x,p.y-5,['ᛁ','ᛉ','ᚦ'][j],{fontFamily:FONT,fontSize:'18px',color:'#f4e4ae',stroke:'#343a30',strokeThickness:3})
            .setOrigin(.5).setDepth(4);
        });
      }
      if(bank.challenge==='logs'){
        const p=pos(bank.x+side*28,bank.y-42);
        for(let l=0;l<6;l++){
          const dot=this.add.circle(p.x+Math.sin(l*2.4)*34,p.y+Math.cos(l*1.7)*17,1.3,0xe9f58c,.77).setDepth(5);
          this.tweens.add({targets:dot,x:dot.x+Math.cos(l*1.9)*14,y:dot.y-9,alpha:.15,duration:740+l*110,yoyo:true,repeat:-1});
        }
      }
    }
  }

  private applePoint(bank:RiverBank){
    return pos(bank.x+Math.sign(bank.x-bank.water.x)*bank.rx*.43,bank.y-bank.ry*.19);
  }
  private updateChallenge(bank:RiverBank){
    if(RIVER_BANKS[1]?.id!==bank.id||this.run.pads.size===3)return;
    const index=this.run.pads.size;
    if(near(this.state,riverChallengePads(bank)[index],29)){
      this.run.pads.add(index);
      this.say(index===2?'Has pisado las tres piedras. La manzana del refugio está a tu alcance.'
        :padNames[index]+' · '+this.run.pads.size+'/3',2450);
    }
  }
  private updateBankModels(){
    const bank=RIVER_BANKS[1];
    if(bank){
      this.padGraphics.forEach((g,i)=>{
        const reached=this.run.pads.has(i), next=this.run.pads.size===i;
        g.clear().lineStyle(2,reached?0xa9d498:next?0xf0d28a:0x798869,reached||next?.74:.33)
          .strokeEllipse(0,4,62,34);
        if(next)g.lineStyle(2,0xeccf86,.40+.27*Math.sin(this.worldClock*.006)).strokeEllipse(0,4,69,39);
      });
    }
    this.appleImages.forEach((image,id)=>{
      image.setVisible(!this.run.apples.has(id)&&(id!==bank?.id||this.run.pads.size===3));
    });
  }

  private actionContext():{text:string;act:()=>void}|undefined {
    const s=this.state;
    const b=s.landed;
    if(!b){
      if(RIVER_BANKS.some(bay=>near(s,bay.water,93))){
        return {text:'ACCIÓN / ESPACIO · Desembarcar en el refugio',
          act:()=>{enterRiverBank(s,terrain);}};
      }
      return undefined;
    }
    const heart=RIVER_LIFE_REWARD;
    if(this.heart?.active&&b.id===heart.bank&&near(s,heart,43)){
      return {text:'ACCIÓN / ESPACIO · Recoger corazón dorado',act:()=>{
        if(!collectAdventureHeart(heart.id,this.heart)){
          this.say('Ya tienes las tres vidas. Guarda este corazón para más tarde.');
          return;
        }
        this.heart=undefined;
        this.say('Corazón dorado · +1 vida');
        this.cameras.main.flash(240,232,187,86,false);
      }};
    }
    const apple=this.appleImages.get(b.id), where=this.applePoint(b);
    if(apple?.visible&&near(s,where,46)){
      return {text:'ACCIÓN / ESPACIO · Comer manzana',act:()=>{
        if(getVillageProgress().energy>=100){this.say('Tienes toda la energía. Guarda la manzana para más tarde.');return;}
        this.run.apples.add(b.id);apple.setVisible(false);
        setVillageEnergy(100);this.syncEnergy();
        this.say('Energía recuperada al 100 %.');this.cameras.main.flash(200,114,155,96,false);
      }};
    }
    if(near(s,b.water,154))return {text:'ACCIÓN / ESPACIO · Volver a nadar',act:()=>{leaveRiverBank(s,terrain);}};
    return undefined;
  }

  private updateLogs(){
    const t=this.state.clock;
    for(const log of this.logs){
      const o=log.source;
      const isVisible=this.onCamera(o.y,90);
      log.image.setVisible(isVisible);
      if(!isVisible)continue;
      const phase=t*.78+log.index*1.52;
      const swing='swing' in o?o.swing:18, displacement='swing' in o?24:46;
      const y=o.y+Math.cos(phase*.88)*17, channel=riverChannelAt(y);
      const x=Phaser.Math.Clamp(o.x+Math.sin(phase)*displacement,channel.left+33,channel.right-33);
      const angle=Math.sin(phase*1.17)*swing, rad=Phaser.Math.DegToRad(angle);
      log.image.setPosition(x,y).setAngle(angle);
      if(this.state.landed||t<log.lastHit||this.state.y>RIVER_FINISH_Y-156)continue;
      const dx=this.state.x-x,dy=this.state.y-y;
      const along=dx*Math.cos(rad)+dy*Math.sin(rad), across=dy*Math.cos(rad)-dx*Math.sin(rad);
      if((along/(o.rx+3))**2+(across/(o.ry+5))**2<1){
        log.lastHit=t+1.35;
        const sign=Math.sign(dx)||1,testX=this.state.x+sign*24;
        if(wet(testX,this.state.y))this.state.x=testX;
        this.hurt(12,'Tronco a la deriva. Rodéalo por el otro lado.');
      }
    }
  }

  private onCamera(y:number,margin=0){return y>=this.state.viewTop-margin&&y<=this.state.viewTop+RIVER_TILE_HEIGHT+margin;}

  private updateCrocodiles(){
    const s=this.state, now=s.clock*1000;
    for(const c of this.crocs){
      const img=c.image;
      const visible=this.onCamera(img.y,100);
      img.setVisible(visible);
      if(!visible){c.phase='patrol';c.hit=false;continue;}
      if(c.phase==='patrol'){
        const points=c.source.patrol, clock=s.clock*.48+c.index*.73;
        const k=Math.floor(clock),p=points[k%points.length],q=points[(k+1)%points.length];
        const w=clock-k,at=blend(p,q,w), angle=Math.atan2(q.y-p.y,q.x-p.x);
        img.setPosition(at.x,at.y).setAngle(Phaser.Math.RadToDeg(angle)).setTexture(art('crocodile')).setDisplaySize(116,28);
        const secluded=c.source.y<2950 && Math.min(img.x-riverChannelAt(img.y).left,riverChannelAt(img.y).right-img.x)<87;
        img.setAlpha(secluded?.60:.92);
        c.direction=angle;
        if(!this.onCamera(img.y,-50)||s.y>RIVER_FINISH_Y-156||s.y<img.y-165||s.y>img.y+72||riverDistance(img,s)>242||now<c.until)continue;
        c.origin=pos(img.x,img.y);c.since=now;c.hit=false;c.phase='warning';
        if('cross' in c.source){
          const y=img.y+(s.y<img.y-10?5:21),channel=riverChannelAt(y);
          const right=img.x<channel.center+(c.index%2?34:-27);
          c.target=pos(right?channel.right-52:channel.left+52,y);
          // The patrol may reach either bank. Choose the most distant end of the lane.
          if(Math.abs(c.target.x-c.origin.x)<130)c.target.x=right?channel.left+56:channel.right-56;
          c.until=now+CROCODILE_CROSS_WAKE_MS;
        }else{
          const lead=pos(s.x,s.y+62), length=Math.hypot(lead.x-img.x,lead.y-img.y)||1;
          const range=Math.min(245,length+29);
          const y=img.y+(lead.y-img.y)*range/length,channel=riverChannelAt(y);
          c.target=pos(Phaser.Math.Clamp(img.x+(lead.x-img.x)*range/length,channel.left+20,channel.right-20),y);
          c.until=now+CROCODILE_WAKE_MS;
        }
        const intended=c.target, intervals=Math.ceil(riverDistance(c.origin,intended)/5);
        let clear=c.origin;
        for(let i=1;i<=intervals;i++){
          const next=blend(c.origin,intended,i/intervals);
          if(!wet(next.x,next.y))break;
          clear=next;
        }
        if(riverDistance(c.origin,clear)<62){c.phase='patrol';c.until=now+750;continue;}
        c.target=clear;
        c.direction=Math.atan2(c.target.y-c.origin.y,c.target.x-c.origin.x);
      }else if(c.phase==='warning'){
        img.setAlpha(.69).setTexture(art('crocodile')).setDisplaySize(116,28);
        if(now>=c.until){c.phase='charge';c.since=now;c.until=now+CROCODILE_ATTACK_MS;}
      }else if(c.phase==='charge'){
        const phase=Phaser.Math.Clamp((now-c.since)/CROCODILE_ATTACK_MS,0,1);
        const point=blend(c.origin,c.target,Phaser.Math.Easing.Cubic.Out(phase));
        img.setAlpha(1).setPosition(point.x,point.y).setAngle(Phaser.Math.RadToDeg(c.direction))
          .setTexture(art('crocodile-charge')).setDisplaySize(127,30);
        const jaw=pos(img.x+Math.cos(c.direction)*39,img.y+Math.sin(c.direction)*39);
        if(!c.hit&&s.y<RIVER_FINISH_Y-156&&near(s,jaw,37)){
          c.hit=true;
          this.hurt('cross' in c.source?25:20,'¡Cocodrilo! Aléjate del lomo antes de la embestida.');
        }
        if(now>=c.until){c.phase='rest';c.since=now;c.until=now+CROCODILE_RECOVERY_MS;}
      }else{
        const phase=Phaser.Math.Clamp((now-c.since)/CROCODILE_RECOVERY_MS,0,1);
        const at=blend(c.target,c.source,phase*phase);
        img.setPosition(at.x,at.y).setTexture(art('crocodile')).setDisplaySize(116,28);
        if(now>=c.until){c.phase='patrol';c.until=now+1200;}
      }
      if(this.finished)return;
    }
  }

  private paintHero(moving:boolean){
    const s=this.state,row=riverHeadingRow(s.heading);
    const size=56*getCharacterDisplayScale(this.characterId);
    if(s.landed){
      const side=row===2||row===6||row===1||row===7||row===3||row===5;
      const direction=side?'side':row===0?'up':'down';
      const frame=moving?(['','1','','2'][Math.floor(this.worldClock/112)%4]):'';
      const key=this.pose(direction+frame);
      if(this.avatar.texture.key!==key)this.avatar.setTexture(key);
      this.avatar.setOrigin(.5,.94).setFlipX(row>=5&&row<=7).setDisplaySize(size,size).setPosition(s.x,s.y);
      this.shadow.setPosition(s.x,s.y).setDisplaySize(35,12).setAlpha(.46);
    }else{
      const gait=moving?8.7:5.2,stroke=Math.floor(s.clock*gait)%3;
      const key=art('swim-'+this.characterId),frame=row*3+stroke;
      if(this.avatar.texture.key!==key)this.avatar.setTexture(key,frame);
      else if(Number(this.avatar.frame.name)!==frame)this.avatar.setFrame(frame);
      this.avatar.setOrigin(.5,.625).setFlipX(false).setDisplaySize(size*1.35,size*1.35)
        .setPosition(s.x,s.y+Math.sin(s.clock*7.7)*1.5);
      this.shadow.setPosition(s.x,s.y+6).setDisplaySize(47,15).setAlpha(.23);
    }
    const flashing=this.worldClock<this.hitUntil&&Math.floor(this.worldClock/124)%2===0;
    this.avatar.setAlpha(flashing?.68:1);
  }

  private paintWater(){
    const s=this.state, now=this.worldClock/1000;
    if(this.lastPaint>=0&&this.worldClock-this.lastPaint<27)return;
    this.lastPaint=this.worldClock;
    const foam=this.flows.clear(),wakes=this.wakes.clear(),splash=this.splash.clear();
    for(let i=0;i<this.background.length;i++){
      const b=this.background[i];
      b.setVisible(b.y+RIVER_TILE_HEIGHT>=s.viewTop-4&&b.y<=s.viewTop+RIVER_TILE_HEIGHT+4);
    }
    const top=s.viewTop-15;
    for(let i=0;i<65;i++){
      const seeded=(i*173.037)%610;
      let y=top+(seeded+now*(31+(i%7)*3))%600;
      const spread=riverRapidsStrength(y,RIVER_RAPIDS);
      if(spread>.05)y=top+(seeded+now*(47+spread*90+(i%7)*3))%600;
      const band=riverChannelAt(y);
      const n=(Math.sin(i*12.712)+1)*.5;
      const x=band.left+22+(band.width-44)*n+Math.sin(now*1.3+i)*8;
      if(!wet(x,y))continue;
      const whiteout=Phaser.Math.Clamp((y-(RIVER_FINISH_Y-176))/158,0,1);
      const alpha=.12+.34*spread+.47*whiteout;
      const l=7+(i%6)*3+21*spread+whiteout*31;
      foam.lineStyle(1.25+spread*.9,whiteout>.45?0xe5ffec:0xd9ebe2,alpha)
        .lineBetween(x-2,y-l*.5,x+2+Math.sin(i)*4,y+l*.5);
      if(spread>.35||whiteout>.4)foam.fillStyle(0xd8f7ea,alpha*.67).fillEllipse(x,y+l*.1,6+3*whiteout,l*.75);
    }
    for(const rock of RIVER_ROCKS)if(this.onCamera(rock.y,83)){
      const pull=.48+.19*Math.sin(now*4+rock.x),y=rock.y+rock.ry*1.05;
      foam.lineStyle(1.4,0xc0ebe5,pull*.45)
        .lineBetween(rock.x-13,y,rock.x-6,y+14).lineBetween(rock.x+15,y,rock.x+8,y+13);
    }
    for(const eddy of RIVER_WHIRLPOOLS)if(this.onCamera(eddy.y,eddy.radius)){
      for(let arm=0;arm<3;arm++){
        for(let band=0;band<3;band++){
          const spin=now*.92*eddy.rotation+arm*Math.PI*2/3+band*.69;
          foam.lineStyle(1.7-band*.24,0xbbeade,.38-band*.073).beginPath();
          let started=false;
          for(let k=0;k<=14;k++){
            const angle=spin+k*.105, rad=(.26+band*.21+k*.014)*eddy.radius;
            const x=eddy.x+Math.cos(angle)*rad,y=eddy.y+Math.sin(angle)*rad*.73;
            if(!wet(x,y)){if(started)foam.strokePath();started=false;continue;}
            if(started)foam.lineTo(x,y);else{foam.beginPath().moveTo(x,y);started=true;}
          }
          if(started)foam.strokePath();
        }
      }
      foam.lineStyle(1.6,0xc0ebe5,.43).strokeEllipse(eddy.x,eddy.y,17+Math.sin(now*3)*4,9);
    }
    for(const log of this.logs)if(log.image.visible){
      foam.lineStyle(1.4,0xc9f0e2,.22).strokeEllipse(log.image.x,log.image.y+5,28,12);
    }
    for(const c of this.crocs)if(c.image.visible&&this.onCamera(c.image.y,91)){
      const x=c.image.x,y=c.image.y, flicker=.54+.17*Math.sin(now*9.5+c.index);
      if(c.phase==='charge'){
        this.drawWake(wakes,x,y,c.direction,1.43,flicker*.71);
      }else{
        // Only local disturbance around the actual animal, never a projected attack path.
        const pulse=c.phase==='warning'?1+.11*Math.sin(now*14):1;
        wakes.lineStyle(1.05,0xc8e8d8,.22*flicker*pulse)
          .strokeEllipse(x,y,48*pulse,20*pulse);
      }
    }
    if(!s.landed){
      this.drawWake(splash,s.x,s.y,s.heading,.69,.65);
      splash.lineStyle(1,0xace3dd,.48).strokeEllipse(s.x,s.y+3,39+Math.sin(now*10)*6,12);
    }
  }
  private drawWake(g:Phaser.GameObjects.Graphics,x:number,y:number,direction:number,scale:number,alpha:number){
    const dx=Math.cos(direction),dy=Math.sin(direction),px=-dy,py=dx;
    const n=19*scale,l=47*scale;
    g.lineStyle(Math.max(1,1.8*scale),0xd6f4ea,alpha).beginPath().moveTo(x-dx*l+px*n,y-dy*l+py*n)
      .lineTo(x-dx*13*scale,y-dy*13*scale).lineTo(x-dx*l-px*n,y-dy*l-py*n).strokePath();
    g.lineStyle(Math.max(1,1.2*scale),0x9de8db,alpha*.68)
      .lineBetween(x-dx*(l+12*scale)+px*n*1.15,y-dy*(l+12*scale)+py*n*1.15,x-dx*l+px*n,y-dy*l+py*n)
      .lineBetween(x-dx*(l+12*scale)-px*n*1.15,y-dy*(l+12*scale)-py*n*1.15,x-dx*l-px*n,y-dy*l-py*n);
  }

  private updateHud(){
    const s=this.state,bank=RIVER_BANKS.find(b=>b.id===s.landed?.id);
    const step=Math.min(RIVER_SCREENS,1+Math.floor(s.y/RIVER_TILE_HEIGHT));
    const section=[...RIVER_SECTIONS].reverse().find(p=>s.y>=p.from)?.name??RIVER_SECTIONS[0].name;
    const rapid=riverRapidsStrength(s.y,RIVER_RAPIDS)>.36;
    const title=bank?bank.name+(bank.id===RIVER_BANKS[1]?.id?` · Piedras ${this.run.pads.size}/3`:''):
      s.y>RIVER_FINISH_Y-171?'La gran catarata':`${section} · ${step}/${RIVER_SCREENS}`+(rapid?' · Rápidos':'');
    this.setText(this.segment,title);
    const act=this.actionContext()?.text;
    const warning=!s.landed&&s.drift>.15?'¡No te quedes arriba! La corriente sigue avanzando.':'';
    this.setText(this.prompt,act??warning);
  }
  private syncEnergy(){
    const e=getVillageProgress().energy;
    this.registry.set('arkanis.player.energy',e);this.ui.updateEnergy(e);
  }
  private hurt(amount:number,message:string){
    if(this.finished||this.state.finished||this.state.landed||this.worldClock<this.hitUntil)return;
    this.hitUntil=this.worldClock+1040;
    setVillageEnergy(getVillageProgress().energy-amount);this.syncEnergy();this.say(message,2900);
    this.cameras.main.shake(120,.0025);
    if(getVillageProgress().energy<=0){
      this.finished=true;
      this.scene.launch('GameOverScene',{characterId:this.characterId,sourceSceneKey:this.scene.key});
      this.scene.pause();
    }
  }
  private retryAfterLife():void {
    this.state=retryRiverSwim(RIVER_SPAWN,terrain,this.lastDocked);
    this.finished=false;this.actionAsked=false;this.safeInputAt=this.worldClock+360;
    this.hitUntil=this.worldClock+1850;
    this.lastLand=this.state.landed?.id;this.lastPaint=-1;
    this.input.keyboard?.resetKeys();
    for(const dir of ['left','right','up','down'] as const)this.ui.touchDirections[dir]=false;
    this.ui.consumeShootRequest();
    for(const croc of this.crocs){
      const at=pos(croc.source.x,croc.source.y);
      croc.phase='patrol';croc.since=0;croc.until=2200;croc.hit=false;
      croc.origin=croc.target=at;croc.direction=0;
      croc.image.setPosition(at.x,at.y).setAngle(0).setAlpha(.92)
        .setTexture(art('crocodile')).setDisplaySize(116,28);
    }
    for(const log of this.logs)log.lastHit=1.85;
    this.syncEnergy();
    this.centerCamera();this.paintHero(false);this.paintWater();this.updateBankModels();this.updateHud();
    this.say(this.state.landed?'Vuelves al último refugio con toda la energía.':'Vuelves al inicio del río con toda la energía.',3100);
  }

  private finishFlow(){
    this.finished=true;
    this.setText(this.prompt,'');this.setText(this.notice,'La corriente se precipita por la catarata.');
    this.audio?.stop();
    // The fall is a chapter transition: do not touch the player's energy or inventory.
    this.cameras.main.once('camerafadeoutcomplete',()=>this.scene.start('CrocodileFallsScene',{characterId:this.characterId}));
    this.cameras.main.fadeOut(320,202,229,224);
    this.tweens.add({targets:this.avatar,x:RIVER_WATERFALL.x,y:RIVER_WATERFALL.y+49,alpha:0,duration:280});
  }
}
