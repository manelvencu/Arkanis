import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress } from '../villageProgress';
import {
  SPIRIT_WIDTH, SPIRIT_HEIGHT, SPIRIT_ALTAR, SPIRIT_REFUGES, SPIRIT_REFUGE_RADIUS,
  SPIRIT_BLOCKS, SPIRIT_GALLERY_NAMES, advanceSpirit, newSpiritState, spiritCycle,
  spiritCurtainIsThick, spiritDistance, type SpiritBlock
} from '../crocodileSpiritCourse';

const CAVE_ART='spirit-cavern-art';
const FONT='IM Fell English, Georgia, serif';
type Facing='up'|'down'|'side';
type Direction='up'|'down'|'left'|'right';
const p=(x:number,y:number)=>new Phaser.Math.Vector2(x,y);
const WAVE_POINTS=11;

export class CrocodileSpiritScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private state=newSpiritState();
  private ui!:PlayableUiController;
  private actor!:Phaser.GameObjects.Image;
  private shadow!:Phaser.GameObjects.Ellipse;
  private eye!:Phaser.GameObjects.Graphics;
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
  private lastGallery=-1;
  private nextPaint=0;
  private breathing?: {level:GainNode;
    filter:BiquadFilterNode;noise:AudioBufferSourceNode;voice:OscillatorNode;voiceGain:GainNode};

  constructor(){super('CrocodileSpiritScene');}
  init({characterId='tiana'}:{characterId?:CharacterId}={}) {
    this.characterId=characterId;this.state=newSpiritState();
    this.leaving=this.action=false;this.facing='side';this.poseName='';this.lastGallery=-1;this.nextPaint=0;
  }
  preload() {
    preloadPlayableUiAssets(this);
    if(!this.textures.exists(CAVE_ART))this.load.svg(CAVE_ART,'./assets/world/crocodile-river/spirit-cavern.svg');
    for(const [pose,url] of Object.entries(getCharacterAssets(this.characterId)))
      if(!this.textures.exists(this.skin(pose)))this.load.image(this.skin(pose),url);
  }
  create() {
    const cam=this.cameras.main;
    cam.setBounds(0,0,SPIRIT_WIDTH,SPIRIT_HEIGHT).setBackgroundColor('#091618').setZoom(1);
    for(let i=0;i<3;i++)this.add.image(i*1494,0,CAVE_ART).setOrigin(0);
    const masonry=this.add.graphics().setDepth(5);
    for(const block of SPIRIT_BLOCKS)if(block.kind!=='curtain')this.paintColumn(masonry,block);
    this.drawAltar();
    this.beacons=this.add.graphics().setDepth(4);
    this.paintRefuges();
    this.curtains=this.add.graphics().setDepth(6);
    this.eye=this.add.graphics().setDepth(8);
    this.shadow=this.add.ellipse(this.state.x,this.state.y+3,45,17,0x071410,.69).setDepth(9);
    this.actor=this.add.image(this.state.x,this.state.y,this.skin('side')).setDepth(10);
    this.pose('side');
    cam.centerOn(this.state.x,540).startFollow(this.actor,true,.15,1);
    const char=characters.find(item=>item.id===this.characterId)??characters[0];
    this.ui=createPlayableUi(this,this.characterId,char.name,getVillageProgress().energy,{carpetOwned:false});
    this.hint=this.label(960,1006,'',29,true);
    this.claim=this.label(1686,548,'Recoger fragmento',26,true).setVisible(false);
    this.claim.on('pointerdown',()=>this.action=true);
    const keyboard=this.input.keyboard!;
    this.cursor=keyboard.createCursorKeys();
    this.alternate={down:keyboard.addKey('S'),up:keyboard.addKey('W'),left:keyboard.addKey('A'),right:keyboard.addKey('D')};
    const choose=(ev:KeyboardEvent)=>{if(!ev.repeat)this.action=true;};
    keyboard.on('keydown-SPACE',choose).on('keydown-ENTER',choose);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>keyboard.off('keydown-SPACE',choose).off('keydown-ENTER',choose));
    this.updateLabels();
    this.paintEye(0);
    this.startBreathing();
    cam.fadeIn(520,5,21,24);
  }
  update(time:number,delta:number) {
    if(this.leaving)return;
    const touch=this.ui.consumeShootRequest();
    const action=this.action||touch;this.action=false;
    const near=spiritDistance(this.state,SPIRIT_ALTAR)<74;
    if(near&&action){this.finish();return;}
    const active=(key:Direction)=>Boolean(this.cursor[key].isDown||this.alternate[key].isDown||this.ui.touchDirections[key]);
    const dx=Number(active('right'))-Number(active('left')),dy=Number(active('down'))-Number(active('up'));
    const result=advanceSpirit(this.state,delta/1000,dx,dy);
    if(result==='caught'){
      this.cameras.main.flash(260,111,200,204,false);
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
    const s=this.state,mark=this.lastGallery;
    if(s.gallery!==mark){
      this.lastGallery=s.gallery;
      this.ui.updateStatus('LA CASCADA · '+SPIRIT_GALLERY_NAMES[s.gallery]);
    }
    const near=spiritDistance(s,SPIRIT_ALTAR)<74;
    const text=near?'Espacio / Acción · Recoger el fragmento':
      s.x<373?'Cruza cuando duerme. Si abre el ojo, detente o escóndete en un refugio.':'';
    if(text!==this.hint.text)this.hint.setText(text).setVisible(Boolean(text));
    if(near!==this.claim.visible){
      this.claim.setVisible(near);
      if(near)this.claim.setInteractive({useHandCursor:true});
      else this.claim.disableInteractive();
    }
  }
  private paintRefuges(){
    const g=this.beacons.clear();
    SPIRIT_REFUGES.forEach((s,i)=>{
      const active=i===this.state.safe;
      const r=SPIRIT_REFUGE_RADIUS, bright=active?0xb7f8d8:0x90bcae;
      g.fillStyle(0x102425,.65).fillEllipse(s.x,s.y+8,r*2.15,r*1.58);
      g.fillStyle(0x405951,.9).fillEllipse(s.x,s.y,r*2,r*1.39);
      g.lineStyle(2.4,bright,active?.97:.66).strokeEllipse(s.x,s.y,r*1.93,r*1.34);
      g.lineStyle(1.2,0xd4e5cf,active?.68:.38).strokeEllipse(s.x,s.y-4,r*1.58,r*1.08);
      g.lineStyle(2.3,bright,.78).beginPath().moveTo(s.x-18,s.y)
        .lineTo(s.x,s.y-17).lineTo(s.x+18,s.y).lineTo(s.x,s.y+17).closePath().strokePath();
      g.fillStyle(bright,active?.96:.63).fillCircle(s.x,s.y,4);
      for(const side of [-1,1]){
        const x=s.x+side*41,y=s.y-17;
        g.fillStyle(0x263e39,1).fillEllipse(x,y+5,23,14);
        g.fillStyle(bright,active?.18:.10).fillCircle(x,y,18);
        g.fillStyle(bright,active?1:.75).fillCircle(x,y,4.4);
      }
    });
  }
  private paintColumn(g:Phaser.GameObjects.Graphics,b:SpiritBlock){
    const {x,y,width:w,height:h}=b;
    const dark=b.kind==='pillar';
    const pts=[p(x+13,y),p(x+w-16,y+5),p(x+w-3,y+22),p(x+w,y+h-32),
      p(x+w-12,y+h-9),p(x+12,y+h),p(x-5,y+h-20),p(x+3,y+34)];
    g.fillStyle(0x0b161b,.66).fillPoints(pts.map(v=>p(v.x+11,v.y+15)),true,true);
    g.fillStyle(dark?0x40524d:0x344c51,1).fillPoints(pts,true,true);
    g.fillStyle(dark?0x283835:0x243b42,1).fillPoints(
      [pts[1],pts[2],pts[3],pts[4],p(x+w*.58,y+h-22),p(x+w*.64,y+20)],true,true);
    g.fillStyle(dark?0x62746a:0x577478,1).fillPoints(
      [pts[0],pts[1],pts[2],p(x+w*.62,y+25),p(x+9,y+33)],true,true);
    g.lineStyle(2,dark?0x7d8f81:0x72918b,.65).strokePoints(pts,true,true);
    g.lineStyle(2.3,0x101e20,.73).beginPath().moveTo(x+w*.32,y+21)
      .lineTo(x+w*.43,y+h*.32).lineTo(x+w*.29,y+h*.52).lineTo(x+w*.48,y+h*.71).lineTo(x+w*.36,y+h-8).strokePath();
    for(let i=0;i<12;i++){
      const s=(i*369+x)%47;
      g.fillStyle(0x7d9e85,.10+(i%3)*.10).fillEllipse(x+9+s,y+15+(h-39)*i/12,11+i%3*3,3+i%3);
    }
    const sy=b.y<530 ? y+h : y;
    g.fillStyle(dark?0xc0ba84:0x9addc8,.83).fillCircle(x+w/2,sy+(b.y<530?-19:19),4);
  }
  private paintCurtains(time:number) {
    const g=this.curtains.clear();
    const cam=this.cameras.main;
    for(const b of SPIRIT_BLOCKS){
      if(b.kind!=='curtain'||b.x<cam.scrollX-95||b.x>cam.scrollX+2010)continue;
      const thick=spiritCurtainIsThick(b,this.state.clock);
      const x=b.x+b.width/2;
      if(thick)g.fillStyle(0x599a99,.32).fillRect(b.x,b.y,b.width,b.height);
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
    const x=Phaser.Math.Clamp(cam.scrollX+960,355,SPIRIT_WIDTH-355), y=348;
    const beat=spiritCycle(s.clock,s.gallery),warning=beat.phase==='warning',awake=beat.phase==='awake';
    const pulse=.5+Math.sin(time*.006)*.5;
    const rim=awake?0xbff5d9:warning?0xffd69a:0x83bdb0;
    const reflection=awake?0x55c6b8:warning?0xbf9456:0x3eaaa8;
    const open=awake?80:warning?22+32*beat.offset/beat.duration:9;
    for(let i=4;i>=0;i--)
      g.fillStyle(reflection,(awake?.11:warning?.085:.045)*(1-i*.11))
        .fillEllipse(x,y+39,550+i*66,177+i*25);
    for(let i=0;i<9;i++){
      const cy=y+44+i*9+Math.sin(time*.001+i)*6,width=440-i*24+Math.sin(time*.004+i)*42;
      g.lineStyle(1.25,reflection,(awake?.52:.32)*(1-i*.087)).lineBetween(x-width*.5,cy,x+width*.5,cy);
    }
    const stone=[p(x-285,y+11),p(x-244,y-44),p(x-194,y-55),p(x-132,y-101),p(x-57,y-81),
      p(x+16,y-101),p(x+95,y-74),p(x+151,y-90),p(x+236,y-44),p(x+275,y+14),
      p(x+227,y+68),p(x+155,y+49),p(x+82,y+88),p(x-41,y+72),p(x-113,y+93),p(x-194,y+56)];
    g.fillStyle(0x183037,awake?.80:.55).fillPoints(stone,true,true);
    g.lineStyle(2.4,rim,awake?.68:warning?.63:.36).strokePoints(stone,true,true);
    const almond:Array<Phaser.Math.Vector2>=[];
    for(const sign of [-1,1]) for(let i=0;i<=WAVE_POINTS;i++){
      const index=sign<0?i:WAVE_POINTS-i,t=index/WAVE_POINTS;
      almond.push(p(x-175+t*350,y+sign*Math.sin(Math.PI*t)*open));
    }
    g.fillStyle(awake?0x5fae9f:warning?0x557c7b:0x0e2830,.97).fillPoints(almond,true,true);
    g.lineStyle(awake?6:warning?5:3,rim,awake?1:warning?.76+.18*pulse:.62).strokePoints(almond,true,true);
    if(awake||warning){
      const look=Phaser.Math.Clamp((s.x-x)/50,-24,24), ry=awake?65:open*.80;
      g.fillStyle(awake?0x9fd2a1:0xefc685,.98).fillEllipse(x+look,y,ry*1.32,ry*1.66);
      g.fillStyle(0x143036,1).fillEllipse(x+look,y,ry*.36,ry*1.53);
      g.fillStyle(0xf6fff0,.98).fillEllipse(x+look-ry*.25,y-ry*.29,ry*.23,ry*.22);
    }else{
      // Slow breath crosses the water only while the eyelid is fully closed.
      for(let i=0;i<3;i++){
        const u=(beat.offset*.38+i/3)%1;
        g.lineStyle(1.65,rim,.40*(1-u)).strokeEllipse(x,y+38+u*26,68+u*255,9+u*23);
      }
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
  private drawAltar() {
    const {x,y}=SPIRIT_ALTAR,g=this.add.graphics().setDepth(7);
    g.fillStyle(0x0b282b,.88).fillEllipse(x,y+5,146,101);
    g.fillStyle(0x50665d,1).fillEllipse(x,y-7,146,100);
    g.lineStyle(3,0xb7d1b3,.87).strokeEllipse(x,y-7,143,96);
    g.lineStyle(1.8,0x9ce3ce,.82).strokeEllipse(x,y-7,105,66);
    g.fillStyle(0x54a59d,.22).fillCircle(x,y-64,45);
    g.fillStyle(0x8be4c8,.98).fillPoints([p(x,y-93),p(x+24,y-59),p(x+5,y-37),p(x-22,y-66)],true,true);
    g.lineStyle(3,0xf5ebbc,1).strokePoints([p(x,y-93),p(x+24,y-59),p(x+5,y-37),p(x-22,y-66)],true,true);
    g.lineStyle(1.8,0xe1ffdd,.87).lineBetween(x,y-93,x+5,y-37);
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
