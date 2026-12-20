import { addJewelShard, preloadJewelShard } from '../jewelShardArt';
import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets } from '../playableSceneUi';
import { createFishingState, fishIsPulling, fishingDifficulty, FROZEN_FISH_TARGET, updateFishing, type FishingState } from '../frozenFishing';
import { getVillageProgress } from '../villageProgress';

const FONT = 'IM Fell English, Georgia, serif';
const ICE_ROOM = 'frozen-fishing-igloo-interior';
const PAINTED_ICE_ROOM = 'frozen-fishing-painted-igloo';
const savedCatch = new WeakMap<object, number>();
const CX = 1120, CY = 649;
const TAU = Math.PI * 2;
const GOLD = 0xc8923a;
const GOLD_HIGHLIGHT = 0xffe6a8;
const INK = 0x10192a;
const PARCHMENT = '#ffebc1';
const SILVER_BLUE = '#d7e9f4';

function filigree(g:Phaser.GameObjects.Graphics,x:number,y:number,w:number,h:number):void{
  g.fillStyle(0x04070e,.70).fillRoundedRect(x+5,y+7,w,h,17);
  g.fillStyle(INK,.96).fillRoundedRect(x,y,w,h,17);
  g.lineStyle(3,GOLD,.95).strokeRoundedRect(x,y,w,h,17);
  g.lineStyle(1,GOLD_HIGHLIGHT,.55).strokeRoundedRect(x+5,y+5,w-10,h-10,13);
  for(const xx of [x+17,x+w-17]){
    for(const yy of [y+13,y+h-13]){
      const diamond=(a:number,b:number,c:number)=>{
        g.fillStyle(c).fillTriangle(xx-a,yy,xx,yy-b,xx+a,yy);
        g.fillTriangle(xx-a,yy,xx,yy+b,xx+a,yy);
      };
      diamond(11,8,GOLD);diamond(7,5,0x1d507d);diamond(3,2,0x9fe5ff);
    }
  }
}


function drawIceRoom(scene: Phaser.Scene): void {
  if (scene.textures.exists(ICE_ROOM)) return;
  const image = scene.textures.createCanvas(ICE_ROOM, 1440, 810);
  if (!image) return;
  const c = image.getContext();
  c.scale(.75,.75);
  const shaded = (x0:number,y0:number,x1:number,y1:number,stops:[number,string][]) => {
    const g=c.createLinearGradient(x0,y0,x1,y1);
    stops.forEach(([p,value])=>g.addColorStop(p,value));
    return g;
  };
  const oval = (x:number,y:number,rx:number,ry:number,fill:string|CanvasGradient) => {
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();
  };
  const poly = (p:number[][],fill:string|CanvasGradient) => {
    c.fillStyle=fill;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
  };
  c.fillStyle=shaded(0,0,0,1080,[[0,'#071526'],[.56,'#122c48'],[1,'#0e2031']]);c.fillRect(0,0,1920,1080);
  c.save();
  c.beginPath(); c.moveTo(-100,680);c.bezierCurveTo(-100,-365,2030,-365,2030,680);
  c.closePath();c.clip();
  c.fillStyle=shaded(0,10,1600,695,[[0,'#2d4863'],[.56,'#8dc1d2'],[1,'#304b66']]);c.fillRect(0,0,1920,700);
  let seed=3816; const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
  for(let row=0; row<8; row++){
    const y=row*95-29, w=189+row*16;
    for(let i=-1;i<13;i++){
      const x=i*w-row%2*w/2;
      const light= .12+rnd()*.15;
      c.beginPath();c.roundRect(x+4,y+4,w-8,87,14);
      c.fillStyle=shaded(x,y,x+w,y+87,[[0,'rgba(215,255,255,'+light+')'],[.49,'rgba(92,161,188,.12)'],[1,'rgba(9,43,76,.47)']]);c.fill();
      c.lineWidth=2;c.strokeStyle='#d2f6ff58';c.stroke();
      c.beginPath();c.moveTo(x+18,y+13);c.bezierCurveTo(x+w*.29,y+9,x+w*.58,y+27,x+w*.79,y+12);
      c.lineWidth=2;c.strokeStyle='#ecfcff40';c.stroke();
      for(let j=0;j<20;j++){
        oval(x+14+rnd()*(w-28),y+9+rnd()*67,2+rnd()*12,.7+rnd()*1.7,j%2?'#e7fbff31':'#15345125');
      }
    }
  }
  c.restore();
  // Backlit vent, icicles, and a drift at the base of the vaulted blockwork.
  let glow=c.createRadialGradient(1310,218,8,1310,218,365);
  glow.addColorStop(0,'#c7ffff80');glow.addColorStop(1,'#abd9ff00');
  oval(1310,218,365,340,glow);
  const opening=shaded(1295,120,1342,302,[[0,'#e1faff'],[1,'#94d4ee']]);
  c.fillStyle='#15364b';c.beginPath();c.roundRect(1244,107,132,205,[56,56,10,10]);c.fill();
  c.fillStyle=opening;c.beginPath();c.roundRect(1257,119,106,180,[49,49,6,6]);c.fill();
  c.fillStyle='#587a91';c.fillRect(1306,119,8,180);c.fillRect(1257,216,106,6);
  for(let j=0;j<42;j++){
    const x=rnd()*1920,y=380+rnd()*197,h=22+rnd()*61;
    poly([[x-12,y],[x+10,y-4],[x+2,y+h]],shaded(x,y,x,y+h,[[0,'#add9e56b'],[1,'#f1ffff40']]));
  }
  glow=c.createRadialGradient(945,728,70,945,728,1200); glow.addColorStop(0,'#8fbeca');glow.addColorStop(.63,'#365875');glow.addColorStop(1,'#152c44');
  oval(960,855,1195,316,glow);
  for(let i=0;i<2000;i++){
    const x=rnd()*1920,y=535+rnd()*545,rx=1+rnd()*14;
    if(((x-960)/1195)**2+((y-855)/316)**2<1)oval(x,y,rx,rx*.13,i%2?'#e7fbff21':'#16385521');
  }
  // Polygonal lip cut into the ice; no artwork embedded in the interaction HUD.
  const pit=[[491,655],[580,512],[829,439],[1247,434],[1544,503],[1711,630],[1576,742],[1225,844],[847,829],[639,761]];
  poly(pit.map(([x,y])=>[x,y+21]),'#24465c');
  poly(pit,'#b3dfe9');
  poly(pit.map(([x,y])=>[CX+(x-CX)*.952,CY+(y-CY)*.902]),'#284963');
  poly(pit.map(([x,y])=>[CX+(x-CX)*.908,CY+(y-CY)*.828]),
    shaded(0,457,0,810,[[0,'#142d54'],[.58,'#123f61'],[1,'#1e7384']]));
  for(let i=0;i<95;i++){
    const x=630+rnd()*935,y=475+rnd()*316;
    if(((x-1080)/540)**2+((y-630)/166)**2<1)oval(x,y,3+rnd()*23,.55+rnd()*1.3,'#c5fcff29');
  }
  // Lantern and hanging rope suggest a shelter built for winter fishers.
  for(const x of [271,1674]){
    c.fillStyle='#243c4f';c.fillRect(x-4,212,8,173);
    glow=c.createRadialGradient(x,418,14,x,418,156);glow.addColorStop(0,'#ffc58678');glow.addColorStop(1,'#ffc58600');oval(x,418,156,156,glow);
    c.fillStyle='#172c3c';c.beginPath();c.roundRect(x-32,383,64,76,13);c.fill();
    c.fillStyle=shaded(x,395,x,449,[[0,'#ffb35b'],[.51,'#fff0b5'],[1,'#fc8c42']]);
    c.beginPath();c.roundRect(x-22,394,44,55,7);c.fill();
    c.fillStyle='#32434a';c.fillRect(x-3,395,6,54);
  }
  const shade=c.createRadialGradient(960,530,360,960,530,1090);
  shade.addColorStop(.26,'#00000000');shade.addColorStop(1,'#050d23b0');
  c.fillStyle=shade;c.fillRect(0,0,1920,1080);
  image.refresh();
}

function drawFish(g:Phaser.GameObjects.Graphics,x:number,y:number,scale:number,dir:number,opacity=1):void {
  const x1=(dx:number)=>x+dx*scale*dir;
  const y1=(dy:number)=>y+dy*scale;
  const ellipse=(dx:number,dy:number,w:number,h:number,color:number,a=1)=>g.fillStyle(color,a*opacity).fillEllipse(x1(dx),y1(dy),w*scale,h*scale);
  const triangle=(v:number[],color:number,a=1)=>g.fillStyle(color,a*opacity).fillTriangle(x1(v[0]),y1(v[1]),x1(v[2]),y1(v[3]),x1(v[4]),y1(v[5]));
  ellipse(-1,4,70,32,0x0d3d64,.55);
  triangle([-23,0,-55,-18,-46,2],0xf5ffff);
  triangle([-23,0,-57,19,-46,-2],0xf5ffff);
  triangle([-23,0,-46,2,-44,7],0xa7cfe8);
  triangle([-14,-6,-3,-23,14,-7],0x36799e);
  ellipse(-4,0,64,31,0x31c8c0);
  ellipse(-6,-5,50,14,0x80e7d6,.75);
  ellipse(16,0,32,30,0xbc93e4);
  ellipse(19,-4,20,16,0xd4b9f4);
  triangle([13,5,-12,19,-9,7],0x267d96,.85);
  ellipse(25,-3,8,8,0x132745);
  ellipse(26,-5,3,3,0xffffff);
  g.lineStyle(Math.max(1,1.3*scale),0xf0ffff,.65*opacity).lineBetween(x1(-35),y1(-5),x1(-44),y1(-12));
}

export class FrozenFishingScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private fish!:FishingState;
  private art!:Phaser.GameObjects.Graphics;
  private tray!:Phaser.GameObjects.Graphics;
  private gauges!:Phaser.GameObjects.Graphics;
  private gaugeLabels:Phaser.GameObjects.Text[]=[];
  private gaugeValues:Phaser.GameObjects.Text[]=[];
  private tally!:Phaser.GameObjects.Text;
  private banner!:Phaser.GameObjects.Text;
  private hint!:Phaser.GameObjects.Text;
  private actionLabel!:Phaser.GameObjects.Text;
  private actionBg!:Phaser.GameObjects.Rectangle;
  private reward!:Phaser.GameObjects.Image;
  private player!:Phaser.GameObjects.Sprite;
  private activePointer:number|null=null;
  private space?:Phaser.Input.Keyboard.Key;
  private enter?:Phaser.Input.Keyboard.Key;
  private wasHeld=false;
  private queuedPress=false;
  private leaving=false;
  private isClaimed=false;
  private lastCount=-1;
  private lastPrompt='';

  constructor(){super('FrozenFishingScene');}

  init(data:{characterId?:CharacterId}={}):void{
    this.characterId=data.characterId??'tiana';
    const run=getVillageProgress();
    this.isClaimed=run.frozenFragmentObtained;
    this.fish=createFishingState(this.isClaimed?FROZEN_FISH_TARGET:savedCatch.get(run));
    this.activePointer=null;this.wasHeld=false;this.queuedPress=false;this.leaving=false;
    this.lastCount=-1;this.lastPrompt='';
  }

  preload():void {
    preloadPlayableUiAssets(this);
    this.load.image('fishing-skin-'+this.characterId,getCharacterAssets(this.characterId).side);
    preloadJewelShard(this, 'frozen');
    this.load.image(PAINTED_ICE_ROOM,'./assets/world/frozen-mountains/igloo-interior.webp');
  }

  create():void {
    if(!this.textures.exists(PAINTED_ICE_ROOM))drawIceRoom(this);
    this.add.image(960,540,this.textures.exists(PAINTED_ICE_ROOM)?PAINTED_ICE_ROOM:ICE_ROOM).setDisplaySize(1920,1080);
    this.art=this.add.graphics();
    this.add.ellipse(410,706,105,24,0x122b44,.33);
    const size = 178 * getCharacterDisplayScale(this.characterId);
    this.player=this.add.sprite(417,704,'fishing-skin-'+this.characterId)
      .setOrigin(.5,.94).setDisplaySize(size,size);
    const panels=this.add.graphics();
    filigree(panels,632,120,656,50);
    this.label(960,145,'El relicario se abre con cinco peces',27,PARCHMENT);
    filigree(panels,655,185,610,108);
    this.tally=this.label(960,211,'',26,PARCHMENT);
    this.tray=this.add.graphics();
    filigree(panels,235,882,1170,135);
    this.banner=this.label(820,925,'',38,PARCHMENT);
    this.hint=this.label(820,976,'',27,SILVER_BLUE);
    const exit=this.add.zone(1651,234,290,70).setInteractive({useHandCursor:true});
    filigree(panels,1506,199,290,70);
    this.label(1651,234,'‹ Volver a la montaña',27,PARCHMENT);
    exit.on('pointerdown',()=>this.exit());

    this.gauges=this.add.graphics();
    this.gaugeLabels=['Sedal recogido','Tensión del sedal','Fuerza del pez'].map((name,i)=>
      this.label(682+i*245,798,name,24,PARCHMENT));
    this.gaugeValues=this.gaugeLabels.map((_,i)=>this.label(682+i*245,851,'',22,SILVER_BLUE));
    this.actionBg=this.add.rectangle(1608,830,320,109,0x243b59,.98).setStrokeStyle(3,GOLD,.95).setInteractive({useHandCursor:true});
    const actionTrim=this.add.graphics();
    actionTrim.lineStyle(1,GOLD_HIGHLIGHT,.78).strokeRect(1455,783,306,95);
    actionTrim.lineBetween(1482,795,1734,795).lineBetween(1482,865,1734,865);
    this.actionLabel=this.label(1608,830,'',34,PARCHMENT);
    this.reward=addJewelShard(this, 'frozen', 1388,328,166).setVisible(false);
    this.tweens.add({targets:this.reward,y:344,duration:850,ease:'Sine.easeInOut',yoyo:true,repeat:-1});
    this.actionBg.on('pointerdown',(pointer:Phaser.Input.Pointer)=>{
      if(this.activePointer!==null)return;
      this.activePointer=pointer.id;
      this.queuedPress=true;
    });
    const release=(pointer:Phaser.Input.Pointer)=>{if(this.activePointer===pointer.id)this.activePointer=null;};
    this.input.on('pointerup',release);
    this.input.on('pointerupoutside',release);
    const blur=()=>{this.activePointer=null;this.queuedPress=false;};
    this.game.events.on(Phaser.Core.Events.BLUR,blur);
    this.events.on(Phaser.Scenes.Events.PAUSE,blur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.input.off('pointerup',release);this.input.off('pointerupoutside',release);
      this.game.events.off(Phaser.Core.Events.BLUR,blur);
      this.events.off(Phaser.Scenes.Events.PAUSE,blur);
    });
    this.space=this.input.keyboard?.addKey('SPACE');
    this.enter=this.input.keyboard?.addKey('ENTER');
    this.input.keyboard?.once('keydown-ESC',()=>this.exit());
    const name=characters.find(c=>c.id===this.characterId)?.name??'';
    const ui=createPlayableUi(this,this.characterId,name,getVillageProgress().energy,{controlsEnabled:false,carpetOwned:false});
    ui.updateUtilityItems({rod:true});
    ui.updateStatus('EL IGLÚ DE LOS CINCO PECES');
    this.cameras.main.fadeIn(410,13,35,52);
    this.refreshCopy();
    this.drawGauges();
  }

  update(time:number,delta:number):void{
    if(this.leaving)return;
    const held=!!(this.space?.isDown||this.enter?.isDown||this.activePointer!==null);
    const pressed=this.queuedPress||(held&&!this.wasHeld);
    this.queuedPress=false;this.wasHeld=held;
    if(pressed&&this.fish.phase==='complete'){
      if(!this.isClaimed){
        this.leaving=true;
        this.scene.start('FrozenJewelRevealScene',{characterId:this.characterId});
        return;
      }else this.exit();
    }
    const previous=this.fish.catches;
    this.fish=updateFishing(this.fish,delta/1000,pressed,held);
    if(this.fish.catches>previous){
      savedCatch.set(getVillageProgress(),this.fish.catches);
      this.tweens.add({targets:this.tally,scale:1.13,duration:170,ease:'Sine.easeOut',yoyo:true});
    }
    this.drawWater(time/1000,held);
    this.drawGauges();
    this.refreshCopy();
  }

  private drawWater(t:number,held:boolean):void{
    const g=this.art;g.clear();
    for(let i=0;i<5;i++){
      const x=800+((i*175+t*(15+i))%700);
      const y=550+i*29;
      g.lineStyle(2,0xd8ffff,.20+.11*Math.sin(t+i)).lineBetween(x-35,y,x+35,y);
    }
    const s=this.fish,pulling=fishIsPulling(s);
    for(let i=0;i<4;i++){
      const heading=(t*(.33+i*.04)+i*1.6);
      drawFish(g,CX+Math.cos(heading)*(205+i*47),613+Math.sin(heading)*(31+i*18),.64+i*.07,
        Math.sin(heading)>0?-1:1,.45+i*.07);
    }
    const lineOut=s.phase==='waiting'||s.phase==='bite'||s.phase==='reeling';
    const hookX=s.phase==='reeling'?693+531*s.distance+Math.sin(t*7)*(pulling?21:8):1224;
    const hookY=627+Math.sin(t*6)*4+(s.phase==='bite'?11:0);
    const tipX=630,tipY=482+(pulling?16:0);
    // Warm reed rod, curved line and bright float remain legible on dark water.
    g.lineStyle(9,0x2b3146).lineBetween(443,619,tipX,tipY);
    g.lineStyle(4,0xdcc48b).lineBetween(444,618,tipX,tipY);
    if(lineOut){
      g.lineStyle(2,pulling?0xffcbb5:0xe9f9e8,.92).beginPath().moveTo(tipX,tipY);
      g.lineTo(tipX+(hookX-tipX)*.54,(tipY+hookY)*.5+(pulling?1:26));
      g.lineTo(hookX,hookY);g.strokePath();
      const p=((t*(s.phase==='bite'?3.2:1.55))%1);
      g.lineStyle(3,0xc0fbff,1-p).strokeEllipse(hookX,hookY+4,18+79*p,9+32*p);
      g.fillStyle(0xfcf1d7).fillEllipse(hookX,hookY-6,16,17);
      g.fillStyle(0xe8875b).fillEllipse(hookX,hookY-2,16,9);
      if(s.phase==='reeling'){
        drawFish(g,hookX+28,hookY+15+(pulling?Math.sin(t*14)*6:3),1.25,1);

      }
    }
    this.player.setAngle(s.phase==='reeling'&&held?Math.sin(t*9)*1.5:0);
  }

  private drawGauges():void{
    const s=this.fish,show=s.phase==='reeling',g=this.gauges.clear();
    for(const label of [...this.gaugeLabels,...this.gaugeValues])label.setVisible(show);
    if(!show)return;
    const pulling=fishIsPulling(s);
    // Actual line state and current opposing fish pull are separate signals.
    const force=pulling?fishingDifficulty(s.catches).tensionRate/fishingDifficulty(FROZEN_FISH_TARGET-1).tensionRate:0;
    filigree(g,558,775,738,98);
    const meters=[
      {value:1-s.distance,color:0x50c5d6,text:Math.round((1-s.distance)*100)+' %'},
      {value:s.tension,color:s.tension>=.72?0xeb6058:s.tension>=.48?0xeeb35b:0x54b8db,text:s.tension>=.72?'¡Alta!':Math.round(s.tension*100)+' %'},
      {value:force,color:0xf5a349,text:pulling?'¡Tira! Suelta la caña':'En calma'},
    ];
    meters.forEach(({value,color,text},i)=>{
      const x=578+i*245,w=208,y=818,h=16;
      g.fillStyle(0x060b14).fillRoundedRect(x,y,w,h,6);
      if(value>0){
        const width=w*Phaser.Math.Clamp(value,0,1);
        g.fillStyle(color).fillRoundedRect(x,y,width,h,Math.min(6,width/2));
        if(width>8)g.lineStyle(2,0xfffcde,.63).lineBetween(x+4,y+3,x+width-4,y+3);
      }
      g.lineStyle(1,GOLD,.9).strokeRoundedRect(x,y,w,h,6);
      for(const division of [.25,.5,.75])g.lineStyle(1,0x10192a,.55).lineBetween(x+w*division,y+1,x+w*division,y+h-1);
      const label=this.gaugeValues[i];
      if(label.text!==text)label.setText(text);
      const labelColor=(i===2&&pulling)||(i===1&&s.tension>=.72)?'#ffcd79':SILVER_BLUE;
      if(label.style.color!==labelColor)label.setColor(labelColor);
    });
  }

  private refreshCopy():void{
    const s=this.fish,pulling=fishIsPulling(s);
    if(s.catches!==this.lastCount){
      this.lastCount=s.catches;
      this.tally.setText('PECES DEL HIELO  ·  '+s.catches+' / '+FROZEN_FISH_TARGET);
      this.tray.clear();
      for(let i=0;i<FROZEN_FISH_TARGET;i++){
        const x=760+i*100, filled=i<s.catches;
        this.tray.fillStyle(filled?0x19495f:0x202739).fillCircle(x,255,24);
        this.tray.lineStyle(filled?2:1,filled?GOLD_HIGHLIGHT:GOLD,filled?.96:.63).strokeCircle(x,255,24);
        if(filled)this.tray.lineStyle(1,0x30adc4,.85).strokeCircle(x,255,20);
        drawFish(this.tray,x+3,255,.44,1,filled?1:.23);
      }
    }
    const key=[s.phase,s.notice,pulling,this.isClaimed].join('/');
    if(this.lastPrompt===key)return;
    this.lastPrompt=key;
    let title='',hint='',action='',color=0x243b59;
    if(s.phase==='complete'){
      title=this.isClaimed?'¡Fragmento de las Montañas Heladas!':'Los cinco peces han abierto el relicario';
      hint=this.isClaimed?'El portajoyas ya guarda el fragmento. Continúa por el descenso.':'Recoge el fragmento de las Montañas Heladas antes de salir.';
      action=this.isClaimed?'Volver':'Recoger fragmento';
      color=0x245647;
    }else if(s.phase==='ready'){
      title=({
        ready:'El lago helado espera',early:'Todavía no había picado',missed:'El pez se ha comido el cebo',
        escaped:'El pez se escapó',snapped:'El sedal se ha roto',caught:'¡Un pez más en la cesta!'
      } as Record<string,string>)[s.notice]??'El lago helado espera';
      hint=s.notice==='ready'?'Pulsa Acción, Espacio o A del mando para lanzar.':'Puedes volver a lanzar. Los peces de la cesta no se pierden.';
      action='Lanzar';
    }else if(s.phase==='waiting'){
      title='Espera a que se hunda el flotador';hint='Suelta el botón y vuelve a pulsar cuando el pez pique.';action='Esperar…';
    }else if(s.phase==='bite'){
      title='¡Ha picado!';hint='Pulsa ahora para engancharlo.';action='¡Enganchar!';color=0x7d3b2b;
    }else{
      title=pulling?'¡Tira el pez! Suelta el botón':'Mantén pulsado para recoger sedal';
      hint=pulling?'Recoger mientras tira aumenta la tensión y puede romper el sedal.':'No lo dejes quieto demasiado tiempo cuando el sedal esté flojo.';
      action=pulling?'Soltar':'Recoger sedal';
      color=pulling?0x7d3b2b:0x245647;
    }
    this.banner.setText(title);
    this.hint.setText(hint);
    this.actionLabel.setText(action);
    this.actionBg.setFillStyle(color,.98);
    this.reward.setVisible(s.phase==='complete'&&!this.isClaimed);
  }

  private label(x:number,y:number,label:string,size:number,color:string):Phaser.GameObjects.Text{
    return this.add.text(x,y,label,{fontFamily:FONT,fontSize:size+'px',color,align:'center',stroke:'#0b2031',strokeThickness:2}).setOrigin(.5);
  }

  private exit():void{
    if(this.leaving)return;
    this.leaving=true;
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>{
      this.scene.start('FrozenMountainsScene',{characterId:this.characterId,returningFromIgloo:true});
    });
    this.cameras.main.fadeOut(320,12,29,46);
  }
}
