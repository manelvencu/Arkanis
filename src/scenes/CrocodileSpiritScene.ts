import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';
import { addJewelShard, preloadJewelShard } from '../jewelShardArt';
import {
  SPIRIT_WIDTH, SPIRIT_HEIGHT, SPIRIT_ALTAR, SPIRIT_REFUGES, SPIRIT_REFUGE_RADIUS,
  SPIRIT_BLOCKS, SPIRIT_GALLERY_NAMES, SPIRIT_SCALES, SPIRIT_SPIKES, SPIRIT_SPIKE_DAMAGE,
  advanceSpirit, collectSpiritScale, newSpiritState, returnToSpiritRefuge, spiritCycle, spiritScaleCount, spiritTarget,
  spiritCurtainIsThick, type SpiritBlock
} from '../crocodileSpiritCourse';

const ART='./assets/world/crocodile-river/';
const CAVE_ART='spirit-painted-gallery';
const OPEN_EYE='spirit-reptilian-eye';
const CLOSED_EYE='spirit-reptilian-lid';
const SPIKES='spirit-basalt-teeth';
const COLUMN='spirit-blunt-column';
const REFUGE='spirit-flat-rock-refuge';
const SCALE='spirit-basalt-scale';
const FONT='IM Fell English, Georgia, serif';
type Facing='up'|'down'|'side';
type Direction='up'|'down'|'left'|'right';
const p=(x:number,y:number)=>new Phaser.Math.Vector2(x,y);

export class CrocodileSpiritScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private state=newSpiritState();
  private ui!:PlayableUiController;
  private actor!:Phaser.GameObjects.Image;
  private shadow!:Phaser.GameObjects.Ellipse;
  private eye!:Phaser.GameObjects.Graphics;
  private gaze!:Phaser.GameObjects.Image;
  private lid!:Phaser.GameObjects.Image;
  private reflection!:Phaser.GameObjects.Image;
  private scales:Phaser.GameObjects.Image[]=[];
  private sockets:Phaser.GameObjects.Image[]=[];
  private shard!:Phaser.GameObjects.Image;
  private cadence!:Phaser.GameObjects.Text;
  private curtains!:Phaser.GameObjects.Graphics;
  private beacons!:Phaser.GameObjects.Graphics;
  private hint!:Phaser.GameObjects.Text;
  private claim!:Phaser.GameObjects.Text;
  private cursor!:Phaser.Types.Input.Keyboard.CursorKeys;
  private alternate!:Record<Direction,Phaser.Input.Keyboard.Key>;
  private action=false;
  private leaving=false;
  private facing:Facing='side';
  private poseName='';
  private lastStatus='';
  private toast?:{text:string;until:number};
  private nextPaint=0;
  private breathing?: {level:GainNode;
    filter:BiquadFilterNode;noise:AudioBufferSourceNode;voice:OscillatorNode;voiceGain:GainNode};

  constructor(){super('CrocodileSpiritScene');}
  init({characterId='tiana'}:{characterId?:CharacterId}={}) {
    this.characterId=characterId;this.state=newSpiritState();
    this.leaving=this.action=false;this.facing='side';this.poseName='';this.lastStatus='';this.nextPaint=0;this.toast=undefined;this.scales=[];this.sockets=[];
  }
  preload() {
    preloadPlayableUiAssets(this);
    for(const [key,file] of [[CAVE_ART,'spirit-gallery-painted.webp'],[OPEN_EYE,'spirit-eye-open.webp'],
      [CLOSED_EYE,'spirit-eye-sleep.webp'],[SPIKES,'spirit-basalt-teeth.webp'],[COLUMN,'spirit-basalt-column.webp'],[REFUGE,'spirit-basalt-refuge.webp']]){
      if(!this.textures.exists(key))this.load.image(key,ART+file);
    }
    if(!this.textures.exists(SCALE))this.load.svg(SCALE,ART+'spirit-basalt-scale.svg');
    preloadJewelShard(this,'crocodile');
    for(const [pose,url] of Object.entries(getCharacterAssets(this.characterId)))
      if(!this.textures.exists(this.skin(pose)))this.load.image(this.skin(pose),url);
  }
  create() {
    const cam=this.cameras.main;
    cam.setBounds(0,0,SPIRIT_WIDTH,SPIRIT_HEIGHT).setBackgroundColor('#091618').setZoom(1);
    const backdropWidth=1494;
    for(let i=0;i<3;i++)this.add.image(i*backdropWidth,0,CAVE_ART).setOrigin(0)
      .setDisplaySize(backdropWidth,SPIRIT_HEIGHT).setFlipX(i===1);
    // Material repeats alternately flipped, joining ledge and water at matching edges.
    this.gaze=this.add.image(0,0,OPEN_EYE).setDepth(2);
    this.lid=this.add.image(0,0,CLOSED_EYE).setDepth(2);
    this.reflection=this.add.image(0,0,OPEN_EYE).setFlipY(true).setDepth(2).setTint(0xbfc6a2);
    const masonry=this.add.graphics().setDepth(5);
    for(const block of SPIRIT_BLOCKS)if(block.kind!=='curtain'){
      this.paintColumn(masonry,block);
      // A blunt painted basalt column, distinct from the white-tipped spikes.
      this.add.image(block.x+block.width/2,block.y+block.height,COLUMN)
        .setOrigin(.5,1).setDisplaySize(block.width*1.25,block.height*1.05).setAlpha(.97)
        .setTint(0xc5d5ce).setDepth(5).setFlipX(block.y>=530);
    }
    this.drawAltar();
    this.drawNiches();
    for(const [i,s] of SPIRIT_REFUGES.entries())this.add.image(s.x,s.y+8,REFUGE)
      .setDisplaySize(137+i%3*8,84).setDepth(3.9).setFlipX(i%2!==0).setAngle(i%3*7-7);
    this.beacons=this.add.graphics().setDepth(4);
    this.paintRefuges();
    this.curtains=this.add.graphics().setDepth(6);
    this.eye=this.add.graphics().setDepth(3);
    this.shadow=this.add.ellipse(this.state.x,this.state.y+3,45,17,0x071410,.69).setDepth(9);
    this.actor=this.add.image(this.state.x,this.state.y,this.skin('side')).setDepth(10);
    this.pose('side');
    cam.centerOn(this.state.x,540).startFollow(this.actor,true,.15,1);
    const char=characters.find(item=>item.id===this.characterId)??characters[0];
    this.ui=createPlayableUi(this,this.characterId,char.name,getVillageProgress().energy,{carpetOwned:false});
    this.cadence=this.label(960,117,'',24,true);
    this.hint=this.label(960,1006,'',29,true);
    this.claim=this.label(1686,548,'Recoger fragmento',26,true).setVisible(false);
    this.claim.on('pointerdown',()=>this.action=true);
    const keyboard=this.input.keyboard!;
    this.cursor=keyboard.createCursorKeys();
    this.alternate={down:keyboard.addKey('S'),up:keyboard.addKey('W'),left:keyboard.addKey('A'),right:keyboard.addKey('D')};
    const choose=(ev:KeyboardEvent)=>{if(!ev.repeat)this.action=true;};
    keyboard.on('keydown-SPACE',choose).on('keydown-ENTER',choose);
    const retry=()=>this.retryAtRefuge();
    this.events.on('adventure-retry',retry);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      keyboard.off('keydown-SPACE',choose).off('keydown-ENTER',choose);
      this.events.off('adventure-retry',retry);
    });
    this.updateLabels();
    this.paintEye(0);
    this.startBreathing();
    cam.fadeIn(520,5,21,24);
  }
  update(time:number,delta:number) {
    if(this.leaving)return;
    const touch=this.ui.consumeShootRequest();
    const action=this.action||touch;this.action=false;
    if(action){
      const target=spiritTarget(this.state);
      if(target?.kind==='altar'){this.finish();return;}
      if(target?.kind==='scale'&&collectSpiritScale(this.state)){
        const sprite=this.scales[target.index], halo=sprite.getData('halo') as Phaser.GameObjects.Ellipse;
        this.tweens.killTweensOf(halo);halo.destroy();
        this.tweens.add({targets:sprite,y:sprite.y-36,alpha:0,scale:sprite.scale*.58,duration:390,
          onComplete:()=>sprite.setVisible(false)});
        this.sockets[target.index].setTint(0xd7bb79).setAlpha(1);
        this.shard.setVisible(spiritScaleCount(this.state)===SPIRIT_SCALES.length);
        this.toast={text:SPIRIT_SCALES[target.index].label+' · '+spiritScaleCount(this.state)+'/3',until:this.time.now+1600};
      }
    }
    const active=(key:Direction)=>Boolean(this.cursor[key].isDown||this.alternate[key].isDown||this.ui.touchDirections[key]);
    const dx=Number(active('right'))-Number(active('left')),dy=Number(active('down'))-Number(active('up'));
    const result=advanceSpirit(this.state,delta/1000,dx,dy);
    if(result==='caught'||result==='spike'){
      if(result==='spike'){
        const energy=getVillageProgress().energy-SPIRIT_SPIKE_DAMAGE;
        setVillageEnergy(energy);
        this.registry.set('arkanis.player.energy',Math.max(0,energy));this.ui.updateEnergy(energy);
        this.toast={text:'Las puntas de basalto quitan energía. Vuelves al refugio.',until:this.time.now+2300};
        if(energy<=0){
          this.leaving=true;
          this.scene.launch('GameOverScene',{characterId:this.characterId,sourceSceneKey:this.scene.key});
          this.scene.pause();return;
        }
      } else {
        this.toast={text:'El espíritu te ha visto. Vuelves al refugio.',until:this.time.now+1850};
      }
      this.cameras.main.flash(260,result==='spike'?223:111,result==='spike'?140:200,204,false);
      this.cameras.main.shake(120,.003);
      this.cameras.main.centerOn(this.state.x,540);
      this.paintRefuges();
    }else if(result==='saved'){
      this.paintRefuges();
    }
    const moving=result==='move'||result==='saved';
    if(moving){
      this.facing=dx?'side':dy<0?'up':'down';
      this.actor.setFlipX(dx<0);
    }
    const frame=moving ? Math.floor(time/115)%3 : 0;
    this.pose(this.facing+(frame?String(frame):''));
    this.actor.setPosition(this.state.x,this.state.y);
    this.shadow.setPosition(this.state.x,this.state.y+3);
    if(time>=this.nextPaint){
      this.nextPaint=time+32;
      this.paintEye(time);
      this.paintCurtains(time);
      this.updateBreathing();
    }
    this.updateLabels();
  }

  private retryAtRefuge() {
    // Lives and energy are handled once by GameOverScene. Leave the gallery's
    // earned scales and altar preparations intact on this local retry.
    returnToSpiritRefuge(this.state);
    this.leaving=this.action=false;
    this.input.keyboard?.resetKeys();
    for(const direction of ['up','down','left','right'] as const)this.ui.touchDirections[direction]=false;
    this.ui.consumeShootRequest();
    const energy=getVillageProgress().energy;
    this.registry.set('arkanis.player.energy',energy);
    this.ui.updateEnergy(energy);
    this.actor.setPosition(this.state.x,this.state.y);
    this.shadow.setPosition(this.state.x,this.state.y+3);
    this.cameras.main.centerOn(this.state.x,540);
    this.nextPaint=0;
    this.toast={text:'De vuelta al refugio. Conservas las escamas.',until:this.time.now+2000};
    this.paintRefuges();
    this.updateLabels();
  }

  private skin(pose:string){return 'river-spirit-'+this.characterId+'-'+pose;}
  private pose(pose:string) {
    if(this.poseName===pose)return;
    this.poseName=pose;
    const size=92*getCharacterDisplayScale(this.characterId);
    this.actor.setTexture(this.skin(pose)).setDisplaySize(size,size)
      .setOrigin(.5,this.characterId==='manel'||this.characterId==='cintia' ? .94 : .81);
  }
  private label(x:number,y:number,content:string,size:number,panel=false){
    const t=this.add.text(x,y,content,{fontFamily:FONT,fontSize:size+'px',color:'#f9edc9',
      stroke:'#112427',strokeThickness:4,align:'center',...(panel?{backgroundColor:'#0b2628e8',padding:{x:18,y:8}}:{})
    }).setOrigin(.5).setScrollFactor(0).setDepth(1140);
    this.ui.showOnUiCamera(t);return t;
  }
  private updateLabels(){
    const s=this.state,phase=spiritCycle(s.clock,s.gallery).phase;
    const count=spiritScaleCount(s);
    const status=SPIRIT_GALLERY_NAMES[s.gallery].toUpperCase()+' · Escamas '+count+'/3';
    if(this.lastStatus!==status){
      this.lastStatus=status;
      this.ui.updateStatus(status);
      this.ui.updateUtilityItems({'basalt-scale':count});
    }
    const phaseName=phase==='awake'?'Ojo abierto · Quédate quieto':phase==='warning'?'El ojo se está abriendo':'Ojo cerrado · Avanza';
    if(phaseName!==this.cadence.text)this.cadence.setText(phaseName)
      .setColor(phase==='sleep'?'#d2eee2':phase==='warning'?'#ffeead':'#ffce87');
    const target=spiritTarget(s);
    const text=target?.kind==='altar'?'Espacio / Acción · Recoger el fragmento':
      target?.kind==='scale'?'Espacio / Acción · Recoger escama':
      target?.kind==='sealed'?'El altar se abre con las tres escamas de basalto.':
      this.toast&&this.toast.until>this.time.now?this.toast.text:
      s.x<373?'Busca tres escamas en la roca. Las puntas claras de las estalagmitas hacen daño.':'';
    if(text!==this.hint.text)this.hint.setText(text).setVisible(Boolean(text));
    const canClaim=target?.kind==='altar';
    if(canClaim!==this.claim.visible){
      this.claim.setVisible(canClaim);
      if(canClaim)this.claim.setInteractive({useHandCursor:true});
      else this.claim.disableInteractive();
    }
  }
  private paintRefuges(){
    const g=this.beacons.clear();
    SPIRIT_REFUGES.forEach((s,i)=>{
      const active=i===this.state.safe;
      const r=SPIRIT_REFUGE_RADIUS, bright=active?0xb7f8d8:0x90bcae;
      g.fillStyle(bright,active?.075:.03).fillEllipse(s.x,s.y,r*1.72,r*.91);
      for(const side of [-1,1]){
        const x=s.x+side*38,y=s.y-11+side*6;
        g.fillStyle(bright,active?.14:.05).fillEllipse(x,y,28,12);
        g.fillStyle(bright,active?.86:.40).fillEllipse(x,y,9,3.8);
      }
    });
  }
  private paintColumn(g:Phaser.GameObjects.Graphics,b:SpiritBlock){
    const {x,y,width:w,height:h}=b;
    g.fillStyle(0x0b161b,.55).fillEllipse(x+w/2+9,y+h-4,w*1.51,h*.31);
    g.fillStyle(0x18272a,.37).fillEllipse(x+w*.5,y+h-8,w*1.25,h*.22);
    g.lineStyle(2,0xa0c7ba,.35).lineBetween(x+7,y+h+5,x+w*.53,y+h+9);
  }
  private paintCurtains(time:number) {
    const g=this.curtains.clear();
    const cam=this.cameras.main;
    for(const b of SPIRIT_BLOCKS){
      if(b.kind!=='curtain'||b.x<cam.scrollX-95||b.x>cam.scrollX+2010)continue;
      const thick=spiritCurtainIsThick(b,this.state.clock);
      const x=b.x+b.width/2;
      if(thick){
        g.fillStyle(0x639f9a,.26).fillPoints([p(b.x+11,b.y),p(b.x+b.width-6,b.y+11),
          p(b.x+b.width*.78,b.y+b.height*.53),p(b.x+b.width+4,b.y+b.height-3),
          p(b.x-6,b.y+b.height),p(b.x+b.width*.12,b.y+b.height*.52)],true,true);
      }
      for(let i=0;i<10;i++){
        const sx=x+(i-4.5)*(thick?7:2.5);
        const t=(time*(.17+i*.01)+i*39)%b.height,y=b.y+t;
        g.lineStyle(thick?1.4+(i%3):1.2,0xc0ece1,thick?.25+(i%4)*.12:.17)
          .lineBetween(sx,y,sx-4,Math.min(b.y+b.height,y+142+i*3));
      }
      g.fillStyle(0x9bd6ce,thick?.46:.16).fillEllipse(x,b.y+b.height-5,thick?91:48,26);
    }
  }
  private paintEye(time:number){
    const g=this.eye.clear(), cam=this.cameras.main,s=this.state;
    // The barely drifting spirit hangs behind the back cascade, not above the player.
    const x=Phaser.Math.Clamp(cam.scrollX+951+Math.sin(time*.00017)*45,410,SPIRIT_WIDTH-410);
    const y=275, beat=spiritCycle(s.clock,s.gallery);
    const awake=beat.phase==='awake', warning=beat.phase==='warning';
    const open=awake?1:warning?.18+.66*beat.offset/beat.duration:0;
    this.gaze.setPosition(x,y).setDisplaySize(750,370).setAlpha(open*.99);
    this.lid.setPosition(x,y).setDisplaySize(750,370).setAlpha(1-open*.94);
    this.reflection.setPosition(x+Math.sin(time*.0014)*15,963).setDisplaySize(620,140)
      .setAlpha(.04+open*.39);
    const rim=open>.22?0xdfb07b:0x81b3af;
    const water=0xb3ded4;
    for(let i=0;i<6;i++) {
      const t=(time*.0011+i/6)%1, ry=921+t*125;
      const len=420*(1-t)+70;
      g.lineStyle(1.7,rim,(awake?.47:.19)*(1-t)).lineBetween(x-len*.5,ry,x+len*.5,ry);
    }
    // Paint the falling veil in front of the reptile, then back-wall spray.
    for(let i=0;i<29;i++){
      const dx=(i-14)*26+Math.sin(i*1.7+time*.0007)*9;
      const sy=84+(time*(.13+i%5*.016)+i*91)%375;
      const alpha=.10+(i%5)*.032;
      g.lineStyle(i%6===0?8:i%3===0?3.5:1.75,water,alpha)
        .lineBetween(x+dx,sy,x+dx-5,Math.min(508,sy+100+i%7*17));
    }
    g.fillStyle(0x9cded4,.095).fillEllipse(x,496,713,70);
    if(!awake&&!warning)for(let i=0;i<3;i++){
      const u=(beat.offset*.38+i/3)%1;
      g.lineStyle(1.85,0xbce7d7,.34*(1-u)).strokeEllipse(x,950+u*26,68+u*255,9+u*23);
    }
  }
  private startBreathing() {
    // Sound is atmospheric, not authoritative: the eye and the reflected
    // breath are visible even on muted devices or without Web Audio.
    const snd=this.sound;
    if(!(snd instanceof Phaser.Sound.WebAudioSoundManager))return;
    const c=snd.context;
    if(!c||!snd.destination)return;
    try{
      const data=c.createBuffer(1,Math.ceil(c.sampleRate*1.6),c.sampleRate);
      const samples=data.getChannelData(0);
      let seed=87327;
      for(let i=0;i<samples.length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)|0;
        samples[i]=seed/2147483648;
      }
      const noise=c.createBufferSource(),filter=c.createBiquadFilter(),level=c.createGain();
      const voice=c.createOscillator(),voiceGain=c.createGain();
      noise.buffer=data;noise.loop=true;
      filter.type='bandpass';filter.frequency.value=163;filter.Q.value=1.6;
      voice.type='triangle';voice.frequency.value=79;voiceGain.gain.value=.29;
      level.gain.value=0;
      noise.connect(filter).connect(level);
      voice.connect(voiceGain).connect(level);
      level.connect(snd.destination);
      noise.start();voice.start();
      this.breathing={level,filter,noise,voice,voiceGain};
      const hush=()=>level.gain.setTargetAtTime(0,c.currentTime,.045);
      this.events.on(Phaser.Scenes.Events.PAUSE,hush).on(Phaser.Scenes.Events.SLEEP,hush);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
        this.events.off(Phaser.Scenes.Events.PAUSE,hush).off(Phaser.Scenes.Events.SLEEP,hush);
        noise.stop();voice.stop();
        noise.disconnect();filter.disconnect();voice.disconnect();voiceGain.disconnect();level.disconnect();
        this.breathing=undefined;
      });
    }catch{this.breathing=undefined;}
  }
  private updateBreathing() {
    if(!this.breathing)return;
    const {level,filter,voice}=this.breathing,c=level.context;
    if(c.state!=='running')return;
    const beat=spiritCycle(this.state.clock,this.state.gallery),offset=beat.offset;
    const breath=Math.max(0,Math.sin(Math.PI*((offset%1.56)/1.56)))**1.8;
    const ending=Math.min(1,Math.max(0,(beat.duration-offset)*5));
    const rumble=.82+.18*Math.sin(offset*71);
    level.gain.setTargetAtTime(beat.phase==='sleep'?.105*breath*ending*rumble:0,c.currentTime,.045);
    filter.frequency.setTargetAtTime(138+85*breath,c.currentTime,.07);
    voice.frequency.setTargetAtTime(70+16*breath,c.currentTime,.07);
  }
  private drawNiches() {
    for(const s of SPIRIT_SPIKES){
      this.add.ellipse(s.x,s.y+2,s.radiusX*2.3,s.radiusY*1.5,0x102021,.64).setDepth(5);
      this.add.image(s.x,s.y+10,SPIKES).setOrigin(.5,1).setDisplaySize(64,96)
        .setDepth(8).setFlipX(s.x%3===0);
    }
    for(const [i,s] of SPIRIT_SCALES.entries()){
      this.add.ellipse(s.x,s.y+4,62,43,0x142823,.87).setDepth(5);
      this.add.ellipse(s.x,s.y+1,60,37,0x677468,.77).setDepth(5);
      const halo=this.add.ellipse(s.x,s.y-4,38,25,0xf2da90,.17).setDepth(6);
      this.tweens.add({targets:halo,alpha:.40,yoyo:true,repeat:-1,duration:820,delay:260*i});
      const sprite=this.add.image(s.x,s.y-7,SCALE).setDisplaySize(39,44).setDepth(7)
        .setAngle((i-1)*12).setData('halo',halo);

      this.scales.push(sprite);
    }
  }
  private drawAltar() {
    const {x,y}=SPIRIT_ALTAR;
    const g=this.add.graphics().setDepth(6);
    g.fillStyle(0x07191b,.78).fillEllipse(x,y+18,158,96);
    g.fillStyle(0x31403c,1).fillPoints([p(x-71,y-5),p(x-61,y+27),p(x+55,y+34),p(x+73,y+7)],true,true);
    g.fillStyle(0x697266,1).fillPoints([p(x-73,y-5),p(x-49,y-24),p(x+49,y-25),
      p(x+74,y+7),p(x+46,y+22),p(x-57,y+17)],true,true);
    g.lineStyle(2.4,0x92a294,.64).lineBetween(x-62,y-8,x+48,y-20);
    for(let i=0;i<SPIRIT_SCALES.length;i++){
      const sx=x-43+i*43;
      g.fillStyle(0x202c28,.88).fillEllipse(sx,y+5,35,18);
      this.sockets.push(this.add.image(sx,y+3,SCALE).setDisplaySize(29,32)
        .setDepth(7).setTint(0x40504a).setAlpha(.55));
    }
    this.add.image(x,y+6,SPIKES).setOrigin(.5,1).setDisplaySize(97,100).setDepth(5)
      .setTint(0x789688).setAlpha(.75);
    this.shard=addJewelShard(this,'crocodile',x,y-47,42).setVisible(false).setDepth(8);
    this.tweens.add({targets:this.shard,y:y-52,duration:950,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  }
  private finish(){
    if(this.leaving)return;
    this.leaving=true;
    const breath=this.breathing;
    if(breath)breath.level.gain.setTargetAtTime(0,breath.level.context.currentTime,.07);
    const cam=this.cameras.main;
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      ()=>this.scene.start('CrocodileJewelRevealScene',{characterId:this.characterId}));
    cam.fadeOut(360,9,24,27);
  }
}
