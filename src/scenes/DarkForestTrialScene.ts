import { createAdventureHeader, preloadAdventureHeader } from '../adventureHud';
import { characters } from '../gameData';
import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { getDarkForestProgress, type ForestFood } from '../darkForestProgress';
import { forestTrialBackdrop, forestTrialPot, forestTrialGoblin } from '../darkForestTrialArt';
import {
  BALANCE_ROUNDS, FOREST_NOTES, FOREST_PAIR_NAMES, MELODY_LENGTHS, DUENDE_ROUND_COUNT,
  balanceWeight, createForestPairs, duendeRound, forestMelody, revealForestPair, type ForestPairs
} from '../darkForestTrials';

const W=1920,H=1080,CX=W/2, FONT='IM Fell English, Georgia, serif';
const PAINT_ROOT='./assets/world/dark-forest/';
const trialPaint=(item:string)=>'forest-trial-paint-'+item;
const trialProps=['pot','scale','branch','card','duende'] as const;
const KNOTS=[[602,530],[858,435],[1029,548],[1403,505]] as const;
const FIGURES=['❧','☾','♣','❦','♠','◈'] as const;
const trialInfo:Record<ForestFood,{ title:string; food:string; hint:string; color:number; flavor:number }> = {
  duende:{title:'El escondite del duende',food:'Higos dorados',hint:'Mira bajo qué vasija se esconde. Síguela mientras cambia de sitio.',color:0xe9a878,flavor:0},
  balanza:{title:'La balanza del guardián',food:'Raíz de miel',hint:'Toca piedras para ponerlas en el plato libre. Iguala el peso del otro lado.',color:0xb4d0a1,flavor:1},
  melodia:{title:'La melodía del árbol',food:'Bayas de luna',hint:'Escucha al pájaro o mira los símbolos. Después repite el orden en las ramas.',color:0xa8d4ed,flavor:2},
  parejas:{title:'Los sellos gemelos',food:'Nueces negras',hint:'Destapa dos sellos. Recuerda su dibujo y encuentra las seis parejas.',color:0xe2bfdd,flavor:3}
};
const plateColors=[0x9c8b70,0xb6a084,0x49847b,0x637b84,0x84708a,0x9f775e];
type Hotkey={art?:Phaser.GameObjects.Image;node:Phaser.GameObjects.Rectangle;label:Phaser.GameObjects.Text; press:()=>void; mode:'front'|'piece'; enabled:()=>boolean;};
type Jar = {root:Phaser.GameObjects.Container; slot:number};

export class DarkForestTrialScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private trial:ForestFood='duende';
  private info=trialInfo.duende;
  private focus=0;
  private buttons:Hotkey[]=[];
  private hint!:Phaser.GameObjects.Text;
  private rounds!:Phaser.GameObjects.Text;
  private round=0;
  private done=false;
  private leaving=false;
  private epoch=0;
  private keyListener?:(e:KeyboardEvent)=>void;
  private primary!:Hotkey;
  private back!:Hotkey;
  private jars:Jar[]=[];
  private goblin?:Phaser.GameObjects.Image;
  private answer=0;
  private jarPhase:'ready'|'moving'|'choice'|'result'='ready';
  private tokenSet=new Set<number>();
  private scaleBeam?:Phaser.GameObjects.Graphics;
  private scales?:Phaser.GameObjects.Image;
  private panWeights:Phaser.GameObjects.Image[]=[];
  private counterweight?:Phaser.GameObjects.Image;
  private weightScene?:Phaser.GameObjects.Graphics;
  private weightText?:Phaser.GameObjects.Text;
  private rack:Hotkey[]=[];
  private scaleAngle=0;
  private scaleTarget=0;
  private balanceLock=false;
  private notes:number[]=[];
  private played:number[]=[];
  private branches:Hotkey[]=[];
  private knotLights:Phaser.GameObjects.Arc[]=[];
  private birdNote?:Phaser.GameObjects.Text;
  private echoTrail?:Phaser.GameObjects.Text;
  private singing=false;
  private hasHeard=false;
  private songLock=false;
  private audio?: AudioContext;
  private cards!: ForestPairs;
  private cardButtons:Hotkey[]=[];

  constructor(){super('DarkForestTrialScene');}
  init({characterId='tiana',trial='duende'}:{characterId?:CharacterId;trial?:ForestFood}={}):void{
    this.characterId=characterId;this.trial=trial;this.info=trialInfo[trial];
    this.buttons=[];this.jars=[];this.rack=[];this.branches=[];this.cardButtons=[];this.knotLights=[];
    this.goblin=undefined;this.scaleBeam=undefined;this.scales=undefined;this.panWeights=[];this.counterweight=undefined;this.weightScene=undefined;this.weightText=undefined;this.birdNote=undefined;this.echoTrail=undefined;
    this.focus=0;this.round=0;this.done=false;this.leaving=false;this.epoch++;
    this.jarPhase='ready';this.answer=0;this.tokenSet.clear();this.balanceLock=false;
    this.scaleAngle=0;this.scaleTarget=0;this.notes=[];this.played=[];this.singing=false;this.hasHeard=false;this.songLock=false;
    this.cards=createForestPairs();
  }
  preload():void {
    preloadAdventureHeader(this);
    const loadPaint=(item:string,path=PAINT_ROOT+'trial-'+item+'.webp')=>{
      if(!this.textures.exists(trialPaint(item)))this.load.image(trialPaint(item),path);
    };
    loadPaint('room-'+this.trial);
    if(this.trial==='duende'){loadPaint(trialProps[0]);loadPaint(trialProps[4]);}
    if(this.trial==='balanza'){
      loadPaint(trialProps[1]);loadPaint('weight');
    }
    if(this.trial==='melodia')loadPaint(trialProps[2]);
    if(this.trial==='parejas')loadPaint(trialProps[3]);
  }
  create():void{
    const ink=this.add.graphics();
    const painted=trialPaint('room-'+this.trial);
    const bg=this.textures.exists(painted)?painted:'forest-trial-backdrop-'+this.trial;
    if(bg!==painted)forestTrialBackdrop(this,bg,this.info.flavor);
    this.add.image(CX,H/2,bg).setDisplaySize(W,H).setDepth(-10);
    this.add.rectangle(CX,H/2,W,H,0x08100d,.13).setDepth(-9);
    this.cameras.main.setBackgroundColor('#0b1520');
    // Stone jewel-frame, with more contrast around controls than behind the room.
    const header = createAdventureHeader(this,characters.find(c=>c.id===this.characterId)?.name??'');
    header.updateStatus(this.info.title.toLocaleUpperCase('es'));
    this.frame(ink,255,850,1410,165,0x182319,.92);
    this.rounds=this.label(CX,186,'',26,'#d7e5d6');
    this.hint=this.label(CX,879,this.info.hint,29,'#ffeccb').setWordWrapWidth(1310);
    this.back=this.button(470,961,326,76,'← Volver al bosque',()=>this.exit(),()=>true);
    this.primary=this.button(1445,961,326,76,'Empezar',()=>this.onPrimary(),()=>true);
    this.label(CX,1037,'Flechas: elegir  ·  Espacio: acción  ·  Esc: volver',24,'#b5c3bb');
    if(getDarkForestProgress().foods.has(this.trial)){
      this.showWin(true);
    }else{
      switch(this.trial){
        case 'duende':this.createDuende();break;
        case 'balanza':this.createBalance();break;
        case 'melodia':this.createMelody();break;
        case 'parejas':this.createPairs();break;
      }
    }
    this.defaultFocus();
    this.keyListener=(e:KeyboardEvent)=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Space','Escape'].includes(e.code))return;
      e.preventDefault();
      if(this.leaving||e.repeat)return;
      if(e.code==='Escape'){this.exit();return;}
      if(e.code==='Enter'||e.code==='Space'){this.invoke(this.buttons[this.focus]);return;}
      this.nav(e.code);
    };
    this.input.keyboard?.on('keydown',this.keyListener);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.epoch++;
      if(this.keyListener)this.input.keyboard?.off('keydown',this.keyListener);
      this.keyListener=undefined;
      const engine=this.audio;this.audio=undefined;
      if(engine)void engine.close().catch(()=>{});
    });
    this.cameras.main.fadeIn(330,10,17,18);
  }
  update(_time:number,delta:number):void{
    if(this.trial==='balanza'&&this.scaleBeam&&!this.done&&Math.abs(this.scaleAngle-this.scaleTarget)>.001){
      this.scaleAngle+=(this.scaleTarget-this.scaleAngle)*Math.min(1,delta*.013);
      this.paintBalance();
    }
  }

  private onPrimary():void{
    if(this.done){this.exit();return;}
    if(this.trial==='duende')this.beginSwap();
    else if(this.trial==='balanza')this.weigh();
    else if(this.trial==='melodia')this.sing();
    else if(!this.cards.showing.length&&!this.cards.matched.size){this.cards=createForestPairs();this.refreshCards();this.tell('Nuevo tablero. Busca la primera pareja.');}
    else if(this.cards.showing.length<2){this.cards.showing=[];this.refreshCards();this.tell('Los sellos ocultos vuelven a descansar.');}
  }
  private label(x:number,y:number,t:string,size:number,color='#ffe8b1'):Phaser.GameObjects.Text {
    return this.add.text(x,y,t,{fontFamily:FONT,fontSize:size+'px',color,align:'center',stroke:'#0b141a',strokeThickness:3}).setOrigin(.5);
  }
  private frame(g:Phaser.GameObjects.Graphics,x:number,y:number,w:number,h:number,fill:number,alpha:number):void {
    g.fillStyle(0x02060b,.65).fillRoundedRect(x+5,y+9,w,h,22);
    g.fillStyle(fill,alpha).fillRoundedRect(x,y,w,h,22);
    g.lineStyle(3,0xab844b,.95).strokeRoundedRect(x,y,w,h,22);
    g.lineStyle(1,0xe3c992,.58).strokeRoundedRect(x+7,y+7,w-14,h-14,16);
    for(const xx of [x+22,x+w-22])for(const yy of [y+20,y+h-20]){
      g.fillStyle(0x9b713f,1).fillTriangle(xx-13,yy,xx,yy+9,xx+13,yy).fillTriangle(xx-13,yy,xx,yy-9,xx+13,yy);
      g.fillStyle(this.info.color,1).fillCircle(xx,yy,4);
    }
  }
  private button(x:number,y:number,w:number,h:number,title:string,press:()=>void,enabled:()=>boolean,mode:'front'|'piece'='front'):Hotkey{
    const node=this.add.rectangle(x,y,w,h,0x283c42,.94).setInteractive({useHandCursor:true});
    const label=this.label(x,y,title,mode==='front'?29:37,'#ffe8b7');
    const b={node,label,press,mode,enabled};
    const i=this.buttons.push(b)-1;
    node.on('pointerdown',()=>{if(!b.enabled())return;this.focus=i;this.decorateButtons();this.invoke(b);}).on('pointerover',()=>{if(!b.enabled()||this.input.activePointer.wasTouch)return;this.focus=i;this.decorateButtons();});
    return b;
  }
  private invoke(b?:Hotkey):void{if(b?.enabled()&&!this.leaving)b.press();}
  private nav(dir:string):void{
    const selected=this.buttons[this.focus];if(!selected)return;
    const axis=dir==='ArrowLeft'||dir==='ArrowRight'?'x':'y', cross=axis==='x'?'y':'x';
    const sign=dir==='ArrowRight'||dir==='ArrowDown'?1:-1;
    const candidates=this.buttons.map((b,i)=>({i,b,along:sign*(b.node[axis]-selected.node[axis]),offset:Math.abs(b.node[cross]-selected.node[cross])}))
      .filter(c=>c.i!==this.focus&&c.b.enabled()&&c.along>12).sort((a,b)=>(a.along+2.6*a.offset)-(b.along+2.6*b.offset));
    if(candidates.length)this.focus=candidates[0].i;
    this.decorateButtons();
  }
  private defaultFocus():void{
    if(this.trial==='balanza'||this.trial==='parejas'){
      const find=this.buttons.findIndex(x=>x.mode==='piece'&&x.enabled());
      this.focus=find<0?1:find;
    }else this.focus=1;
    this.decorateButtons();
  }
  private decorateButtons():void {
    this.buttons.forEach((b,i)=>{
      const active=b.enabled();
      const selected=i===this.focus&&active;
      const emphasized=b.label.name==='marked';
      b.node.setStrokeStyle(selected?4:2,selected?0xffdc83:emphasized?this.info.color:0xb29466,selected?1:b.art?0:active?.82:.35);
      b.node.setFillStyle(emphasized?0x304c37:b.mode==='piece'?0x272b1a:0x34412c,b.art?(emphasized?.46:.02):active||emphasized?.98:.56);
      if(b.art)b.art.setTint(emphasized?0x92ad7f:0xffffff);

      b.label.setAlpha(active||emphasized?1:.58);
    });
  }
  private tell(t:string):void{this.hint.setText(t);}
  private setPrimary(t:string):void{this.primary.label.setText(t);}
  private status(t:string):void{this.rounds.setText(t);}
  private later(ms:number,fn:()=>void):void{
    const e=this.epoch;this.time.delayedCall(ms,()=>{if(this.epoch===e&&!this.leaving)fn();});
  }

  private createDuende():void{
    const art=this.textures.exists(trialPaint('pot'))?trialPaint('pot'):forestTrialPot(this);
    const goblin=this.textures.exists(trialPaint('duende'))?trialPaint('duende'):forestTrialGoblin(this);
    this.goblin=this.add.image(0,0,goblin).setVisible(false).setDepth(3);
    this.goblin.setScale(154/this.goblin.height);
    for(let i=0;i<3;i++){
      const mask=this.add.ellipse(0,101,252,31,0x081010,.67);
      const pot=this.add.image(0,0,art).setDisplaySize(243,272);
      const root=this.add.container(this.jarX(i),533,[mask,pot]).setDepth(5);
      const jar={root,slot:i};
      this.jars.push(jar);
      this.button(this.jarX(i),744,239,64,'Vasija '+(i+1),()=>this.chooseJar(i),()=>!this.done&&this.jarPhase==='choice','piece')
        .label.setFontSize(28);
      root.setSize(242,270).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.chooseJar(jar.slot));
    }
    this.status('RONDA 1 / '+DUENDE_ROUND_COUNT);
    this.setPrimary('Mostrar al duende');
    const button=this.primary;
    button.enabled=()=>this.done||this.jarPhase==='ready'||this.jarPhase==='result';
  }
  private jarX(i:number):number{return 540+i*420;}
  private beginSwap():void{
    if(this.jarPhase==='moving'||this.jarPhase==='choice')return;
    if(this.done)return;
    const planned=duendeRound(this.round);
    this.answer=planned.answer;
    this.jarPhase='moving';
    this.jars.forEach((j,i)=>{j.slot=i;j.root.setPosition(this.jarX(i),533);});
    this.goblin?.setPosition(this.jarX(planned.start),390).setVisible(true);
    this.tell('¡Mira bien al duende! Ahora se esconde.');
    this.setPrimary('Observa las vasijas');
    this.decorateButtons();
    this.later(1020,()=>{
      this.tweens.add({targets:this.goblin,y:530,alpha:.6,duration:185});
      this.later(200,()=>{
        this.goblin?.setVisible(false).setAlpha(1);
        this.runJarSwap(planned.swaps,0);
      });
    });
  }
  private runJarSwap(swaps:[number,number][],k:number):void{
    if(this.leaving)return;
    if(k===swaps.length){
      this.jarPhase='choice';this.tell('¿Dónde quedó? Toca la vasija o elige con la cruceta.');
      this.setPrimary('Elige una vasija');this.focus=this.buttons.findIndex(b=>b.mode==='piece');this.decorateButtons();return;
    }
    const [a,b]=swaps[k],j1=this.jars.find(j=>j.slot===a)!,j2=this.jars.find(j=>j.slot===b)!;
    const x1=this.jarX(a),x2=this.jarX(b),m={t:0};
    this.tweens.add({targets:m,t:1,duration:570-this.round*80,ease:'Sine.easeInOut',
      onUpdate:()=>{
        j1.root.setPosition(Phaser.Math.Linear(x1,x2,m.t),533-Math.sin(Math.PI*m.t)*89);
        j2.root.setPosition(Phaser.Math.Linear(x2,x1,m.t),533+Math.sin(Math.PI*m.t)*74);
      },onComplete:()=>{j1.slot=b;j2.slot=a;this.later(65,()=>this.runJarSwap(swaps,k+1));}
    });
  }
  private chooseJar(i:number):void{
    if(this.jarPhase!=='choice'||this.done)return;
    this.jarPhase='result';
    this.goblin?.setPosition(this.jarX(this.answer),390).setVisible(true);
    if(i===this.answer){
      this.round++;
      if(this.round>=DUENDE_ROUND_COUNT){this.showWin();return;}
      this.status('RONDA '+(this.round+1)+' / '+DUENDE_ROUND_COUNT);
      this.tell('¡Ahí estaba! El duende moverá las vasijas algo más deprisa.');
      this.setPrimary('Siguiente ronda');
    }else{
      this.tell('¡Te engañó! Mira dónde sale el duende. Puedes repetir esta ronda.');
      this.setPrimary('Repetir la ronda');
    }
    this.focus=1;this.decorateButtons();
  }

  private createBalance():void{
    this.scaleBeam=this.add.graphics().setDepth(-1);
    if(this.textures.exists(trialPaint('scale')))this.scales=this.add.image(CX,360,trialPaint('scale'))
      .setOrigin(.5,.22).setDisplaySize(850,375).setDepth(1);

    this.weightScene=this.add.graphics().setDepth(2);
    this.weightText=this.label(CX,681,'',29,'#ffe9b2').setDepth(4);
    if(this.textures.exists(trialPaint('weight'))){
      this.panWeights=Array.from({length:6},()=>this.add.image(0,0,trialPaint('weight'))
        .setDisplaySize(36,48).setDepth(3).setVisible(false));
      this.counterweight=this.add.image(0,0,trialPaint('weight')).setDisplaySize(75,90).setDepth(3);
    }
    for(let i=0;i<6;i++){
      const x=410+i*220;
      const weight=this.textures.exists(trialPaint('weight'))?this.add.image(x,752,trialPaint('weight'))
         .setDisplaySize(71+i*4,89+i*3).setAngle(i%2?-3:2):undefined;
      const button=this.button(x,750,174,115,'',()=>{
        if(this.tokenSet.has(i))this.tokenSet.delete(i);else this.tokenSet.add(i);
        this.refreshBalance();
      },()=>!this.balanceLock&&!this.done,'piece');
      button.art=weight;button.label.setDepth(4).setFontStyle('bold');
      this.rack.push(button);
    }
    this.primary.enabled=()=>this.done||(!this.balanceLock&&this.tokenSet.size>0);
    this.setPrimary('Comprobar el peso');
    this.refreshBalance();
  }
  private refreshBalance():void{
    const b=BALANCE_ROUNDS[this.round];
    const current=balanceWeight(b.weights,this.tokenSet);
    this.scaleTarget=Phaser.Math.Clamp((b.target-current)*.008,-.15,.15);
    this.status('BALANZA '+(this.round+1)+' / '+BALANCE_ROUNDS.length);
    this.rack.forEach((btn,i)=>{
      btn.label.setText(String(b.weights[i]));
      btn.label.setName(this.tokenSet.has(i)?'marked':'');
    });
    this.weightText?.setText('Tu plato: '+current+'       ◇       Contrapeso: '+b.target);
    this.paintBalance();this.decorateButtons();
  }
  private paintBalance():void{
    const g=this.scaleBeam,b=this.weightScene;if(!g||!b)return;
    g.clear();b.clear();
    const swing=this.scales?this.scaleAngle*.56:this.scaleAngle;
    const x0=this.scales?691:612,x1=this.scales?1229:1308,ym=this.scales?360:393;
    const y0=ym-Math.sin(swing)*(CX-x0),y1=ym+Math.sin(swing)*(x1-CX);
    g.fillStyle(0x0b1214,.8).fillEllipse(960,647,540,32);
    if(this.scales)this.scales.setRotation(swing);
    else {
      g.fillStyle(0x72583f,1).fillTriangle(883,597,960,373,1037,597);
      g.lineStyle(4,0xbe9b65,1).strokeTriangle(883,597,960,373,1037,597);
      g.lineStyle(13,0xb89564,1).lineBetween(x0,y0,x1,y1);
      g.fillStyle(0xf3cb84,1).fillCircle(960,ym,13);
      for(const [x,y] of [[x0,y0],[x1,y1]]){
        for(const d of [-112,112])g.lineStyle(5,0xa8804d,.92).lineBetween(x,y,x+d,y+133);
        g.fillStyle(0x483a28,1).fillEllipse(x,y+143,248,45);
        g.fillStyle(0x8b7250,1).fillEllipse(x,y+134,251,31);
        g.lineStyle(2,0xe8c98c,1).strokeEllipse(x,y+134,250,30);
      }
    }
    const moving=[...this.tokenSet].sort((a,b)=>a-b);
    this.panWeights.forEach((a,i)=>a.setVisible(i<moving.length));
    moving.forEach((token,i)=>{
      const xx=x0+((i%3)-1)*43,yy=y0+(this.scales?156:111)-Math.floor(i/3)*26;
      if(this.panWeights[i])this.panWeights[i].setPosition(xx,yy-2).setDisplaySize(33+token*2,44+token*2);
      else {
        b.fillStyle(plateColors[token],1).fillRoundedRect(xx-20,yy-24,40,42,10);
        b.lineStyle(2,0xe4ddbb,.76).strokeRoundedRect(xx-20,yy-24,40,42,10);
      }
    });
    const fixedY=y1+(this.scales?91:56);
    if(this.counterweight)this.counterweight.setPosition(x1,fixedY+35);
    else {
      b.fillStyle(0x627359,1).fillRoundedRect(x1-58,fixedY,116,69,20);
      b.lineStyle(3,0xb5b797,.8).strokeRoundedRect(x1-58,fixedY,116,69,20);
      b.lineStyle(4,0x364535,1).strokeCircle(x1,fixedY+34,19);
    }

  }
  private weigh():void{
    if(this.balanceLock||this.done||!this.tokenSet.size)return;
    const b=BALANCE_ROUNDS[this.round], diff=balanceWeight(b.weights,this.tokenSet)-b.target;
    if(diff!==0){this.tell(diff>0?'Tu plato pesa demasiado. Retira una piedra.':'A tu plato le falta peso. Añade o cambia una piedra.');return;}
    if(this.round===BALANCE_ROUNDS.length-1){this.scaleAngle=0;this.paintBalance();this.showWin();return;}
    this.balanceLock=true;this.tell('¡En equilibrio! Se abre el siguiente nicho.');
    this.decorateButtons();
    this.later(680,()=>{
      this.round++;this.balanceLock=false;this.tokenSet.clear();this.refreshBalance();
      this.tell('Nueva balanza, nuevos pesos. No tienes que usar todas las piedras.');
      this.defaultFocus();
    });
  }

  private createMelody():void{
    const painted=this.textures.exists(trialPaint('branch'));
    if(painted)this.add.image(CX,531,trialPaint('branch')).setDisplaySize(1200,361);
    else this.add.graphics().lineStyle(44,0x514735,1).lineBetween(445,590,1475,495);
    for(let i=0;i<4;i++){
      const [x,y]=KNOTS[i], n=FOREST_NOTES[i];
      const light=this.add.circle(x,y,33,0x9fe5ca,0).setBlendMode(Phaser.BlendModes.ADD);
      this.knotLights.push(light);
      this.label(x,y-48,n.symbol,31,'#def0be');
      this.branches.push(this.button(456+i*336,675,232,90,n.symbol+'  '+n.name,()=>this.playBranch(i),
        ()=>!this.done&&!this.singing&&this.hasHeard&&!this.songLock,'piece'));
    }
    this.birdNote=this.label(CX,370,'',98,'#e1f4dd');
    this.echoTrail=this.label(CX,788,'',36,'#d1eac9');
    this.notes=forestMelody(0);
    this.primary.enabled=()=>this.done||(!this.singing&&!this.songLock);
    this.setPrimary('Oír / ver la melodía');
    this.melodyStatus();
  }
  private lightKnot(i:number):void {
    const light=this.knotLights[i];
    if(!light)return;
    this.tweens.killTweensOf(light);
    light.setScale(.78).setAlpha(.82).setFillStyle(0x9fe5ca,1);
    this.tweens.add({targets:light,scale:1.55,alpha:0,duration:450,ease:'Sine.easeOut'});
  }
  private melodyStatus():void{
    this.status('MELODÍA '+(this.round+1)+' / '+MELODY_LENGTHS.length);
    this.echoTrail?.setText(this.notes.map((_,i)=>this.played[i]===undefined?'○':FOREST_NOTES[this.played[i]].symbol).join('     '));
    this.decorateButtons();
  }
  private warmSound():void{
    try{
      if(!this.audio && window.AudioContext)this.audio=new AudioContext();
      if(this.audio?.state==='suspended')void this.audio.resume().catch(()=>{});
    }catch{ /* symbols remain available even if sound is not */ }
  }
  private tone(i:number,voice:'bird'|'branch'):void {
    const engine=this.audio;if(!engine||engine.state!=='running')return;
    const t=engine.currentTime, f=FOREST_NOTES[i].hz, o=engine.createOscillator(), gain=engine.createGain();
    o.type=voice==='bird'?'sine':'triangle';o.frequency.setValueAtTime(voice==='bird'?f*1.04:f,t);
    if(voice==='bird'){o.frequency.linearRampToValueAtTime(f,t+.10);o.frequency.linearRampToValueAtTime(f*1.018,t+.24);}
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(voice==='bird'?.085:.12,t+.035);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
    o.connect(gain);gain.connect(engine.destination);o.start();o.stop(t+.34);
    o.onended=()=>{o.disconnect();gain.disconnect();};
  }
  private sing():void {
    if(this.singing||this.songLock||this.done)return;
    this.warmSound();
    this.singing=true;this.played=[];this.tell('Observa los símbolos uno a uno. Después serán tus ramas.');
    this.setPrimary('El pájaro está cantando');
    this.melodyStatus();
    this.notes.forEach((i,k)=>{
      this.later(350+k*680,()=>{this.tone(i,'bird');this.lightKnot(i);this.birdNote?.setText(FOREST_NOTES[i].symbol).setColor('#f6e2ad');});
      this.later(795+k*680,()=>this.birdNote?.setText('').setColor('#b2c5bd'));
    });
    this.later(350+this.notes.length*680,()=>{
      this.singing=false;this.hasHeard=true;this.setPrimary('Repetir la melodía');
      this.tell('Tu turno. Toca las ramas en el orden que recuerdas.');
      this.focus=this.buttons.findIndex(b=>b.mode==='piece');this.decorateButtons();
    });
  }
  private playBranch(i:number):void{
    if(this.singing||!this.hasHeard||this.songLock||this.done)return;
    this.warmSound();this.tone(i,'branch');this.lightKnot(i);
    if(i!==this.notes[this.played.length]){
      this.played=[];this.melodyStatus();this.tell('Ese símbolo no va ahí. Repite desde el principio o vuelve a oír la melodía.');return;
    }
    this.played.push(i);this.melodyStatus();
    if(this.played.length<this.notes.length)return;
    if(this.round===MELODY_LENGTHS.length-1){this.showWin();return;}
    this.songLock=true;this.tell('¡Secuencia correcta! Escucha ahora una melodía algo más larga.');
    this.decorateButtons();
    this.later(680,()=>{
      this.round++;this.songLock=false;this.hasHeard=false;this.notes=forestMelody(this.round);this.played=[];
      this.setPrimary('Oír / ver la melodía');this.focus=1;this.melodyStatus();
    });
  }

  private createPairs():void{
    for(let i=0;i<12;i++){
      const x=600+(i%4)*240,y=347+Math.floor(i/4)*176;
      const art=this.textures.exists(trialPaint('card'))?this.add.image(x,y,trialPaint('card'))
        .setDisplaySize(112,155):undefined;
      const button=this.button(x,y,119,155,'',()=>this.revealCard(i),()=>
        !this.done&&!this.cards.matched.has(i)&&!this.cards.showing.includes(i)&&this.cards.showing.length<2,'piece');
      button.art=art;
      this.cardButtons.push(button);
    }
    this.setPrimary('Barajar de nuevo');
    this.primary.enabled=()=>this.done||this.cards.showing.length===1||(!this.cards.showing.length&&!this.cards.matched.size);
    this.refreshCards();
  }
  private refreshCards():void{
    const s=this.cards;
    this.status('PAREJAS '+s.matched.size/2+' / 6');
    this.setPrimary(s.showing.length===1?'Tapar el sello':s.matched.size?'Sigue buscando':'Barajar de nuevo');
    this.cardButtons.forEach((b,i)=>{
      const open=s.matched.has(i)||s.showing.includes(i);
      const f=s.values[i];
      b.label.setName(open?'marked':'').setText(open?FIGURES[f]+'\n'+FOREST_PAIR_NAMES[f]:b.art?'':'◇').setFontSize(open?28:51);
    });
    this.decorateButtons();
  }
  private revealCard(i:number):void{
    const result=revealForestPair(this.cards,i);
    if(result==='ignored')return;
    if(result==='first'){this.tell('Destapa un segundo sello.');}
    if(result==='miss'){
      this.tell('No son pareja. Recuerda los dibujos antes de que se cierren.');
      this.later(1150,()=>{this.cards.showing=[];this.refreshCards();this.tell('Elige otros dos sellos.');});
    }
    if(result==='match')this.tell('¡Un sello gemelo! Va quedando menos.');
    this.refreshCards();
    if(result==='complete')this.showWin();
  }

  private showWin(already=false):void{
    if(this.done)return;
    this.done=true;this.epoch++;
    getDarkForestProgress().foods.add(this.trial);
    this.status(this.info.food.toLocaleUpperCase('es-ES')+'  ·  OFRENDA CONSEGUIDA');
    this.tell(already?'Ya llevas esta ofrenda para el guardián.':'Ya tienes una ofrenda para el gran guardián del bosque.');
    this.setPrimary('Continuar al bosque');
    this.focus=1;
    // Leave the solved scene recognizable behind a celebratory, but non-blocking, center plaque.
    const g=this.add.graphics().setDepth(100);
    this.frame(g,618,424,684,224,0x102723,.99);
    g.fillStyle(this.info.color,.19).fillEllipse(CX,493,206,113);
    this.label(CX,482,'✦',71,'#ffe9ae').setDepth(101);
    this.label(CX,552,this.info.food,49,'#ffecb8').setDepth(101);
    this.label(CX,608,'OFRENDA PARA EL GUARDIÁN',20,'#b4d7b8').setDepth(101);
    this.decorateButtons();
  }
  private exit():void{
    if(this.leaving)return;
    this.leaving=true;
    this.scene.start('DarkForestScene',{characterId:this.characterId,fromTrial:this.trial});
  }
}
