import { registerAdventureMapPosition } from '../adventurePause';
import * as Phaser from 'phaser';
import { getCharacterDisplayScale, getCharacterPlatformAssets } from '../characterAssets';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { characters, type CharacterId } from '../gameData';
import { createMagicTouchButton, bindMagicTouchFeedback, type MagicTouchKind } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { onTouchControlsHidden, registerTouchControl } from '../touchControlVisibility';
import { getAdventureLives, loseAdventureLife } from '../adventureLives';
import { addAdventureHeart, collectAdventureHeart, preloadAdventureHeart } from '../adventureLifeArt';
import { claimCoins, hasCoinClaim } from '../coinWallet';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';
import { paintIcicle, paintLooseIce, paintMountainCairn, paintRollingSnow, paintRopeBridge } from '../frozenMountainVisuals';
import {
  createMountainState, advanceMountain, mountainWind, mountainSection, mountainHazardView,
  MOUNTAIN_WIDTH, MOUNTAIN_HEIGHT, MOUNTAIN_TERRAIN, MOUNTAIN_GATE, MOUNTAIN_COVERS,
  MOUNTAIN_CLIMBS, MOUNTAIN_LOGS, MOUNTAIN_IGLOO, MOUNTAIN_CHECKPOINTS, ROD_PARTS,
  MOUNTAIN_SECTIONS, MOUNTAIN_HAZARDS, MOUNTAIN_BONUS_COINS, MOUNTAIN_RECOVERY_HEART,
  type MountainState, type SnowSolid,
} from '../frozenMountainCourse';

const ROOT='./assets/world/frozen-mountains/';
const SKINS=['forest','cliffs','descent','bear-walk-1','bear-walk-2','bear-attack',
  'penguin-walk-1','penguin-walk-2','penguin-slide','pine','rock','log','igloo','rope','ladder'] as const;
const tex=(s:string):string=>'ice-mountain-'+s;
type Pose=keyof ReturnType<typeof getCharacterPlatformAssets>|'climb-1'|'climb-2';
const polygon=(g:Phaser.GameObjects.Graphics, points:{x:number;y:number}[])=>
  g.fillPoints(points.map(p=>new Phaser.Math.Vector2(p.x,p.y)),true);
const label={fontFamily:'Georgia, serif',fontStyle:'bold',color:'#e4f6ff'};
interface MountainStart {characterId?:CharacterId; returningFromIgloo?:boolean; }

export class FrozenMountainsScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private state!:MountainState;
  private avatar!:Phaser.GameObjects.Image;
  private creatures:Phaser.GameObjects.Image[]=[];
  private logs:Phaser.GameObjects.Image[]=[];
  private parts:Phaser.GameObjects.Container[]=[];
  private checkpoints:Phaser.GameObjects.Graphics[]=[];
  private plates:Phaser.GameObjects.Image[]=[];
  private gate!:Phaser.GameObjects.Graphics;
  private liveTerrain!:Phaser.GameObjects.Graphics;
  private bonusCoins:Phaser.GameObjects.Image[]=[];
  private sectionIndex=-1;
  private staticViews:{objects:Phaser.GameObjects.GameObject[]; minX:number; maxX:number; shown:boolean}[]=[];
  private lastCullX=Number.NaN;
  private snow!:Phaser.GameObjects.Graphics;
  private cursor?:Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?:Record<string,Phaser.Input.Keyboard.Key>;
  private touch=new Map<MagicTouchKind,Set<number>>();
  private touchJump=false;
  private touchAction=false;
  private leaving=false;
  private centerX=480;
  private centerY=940;
  private actionHint!:Phaser.GameObjects.Text;
  private materials!:Phaser.GameObjects.Text;
  private ui!:PlayableUiController;
  private lastWind='calm';
  private lastFall=0;
  private lastDeath=0;
  private recoveryHeart?:Phaser.GameObjects.Image;

  constructor(){super('FrozenMountainsScene');}

  init(data:MountainStart={}):void{
    this.characterId=data.characterId??'tiana';
    const progress=getVillageProgress();
    this.state=createMountainState(progress.energy,progress.frozenFragmentObtained,data.returningFromIgloo);
    this.creatures=[]; this.logs=[]; this.parts=[]; this.checkpoints=[]; this.plates=[]; this.touch.clear();
    this.touchJump=this.touchAction=this.leaving=false;
    this.centerX=Phaser.Math.Clamp(this.state.x+135,480,MOUNTAIN_WIDTH-480);
    this.centerY=Phaser.Math.Clamp(this.state.feet-122,270,MOUNTAIN_HEIGHT-270);
    this.sectionIndex=-1;this.bonusCoins=[];this.staticViews=[];this.lastCullX=Number.NaN;
    this.lastWind='calm';this.lastFall=this.lastDeath=0;this.recoveryHeart=undefined;
  }

  preload():void{
    preloadPlayableUiAssets(this);
    preloadAdventureHeart(this);
    if(!this.textures.exists(tex('stone-source')))
      this.load.image(tex('stone-source'),'./assets/world/fire-lands/volcano/basalt.webp');
    for(const s of SKINS)if(!this.textures.exists(tex(s)))this.load.image(tex(s),ROOT+s+'.webp');
    if(!this.cache.audio.exists(tex('wind')))this.load.audio(tex('wind'),ROOT+'wind-gust.ogg');
    for(const [pose,path] of Object.entries(getCharacterPlatformAssets(this.characterId))){
      const k=this.pose(pose);
      if(!this.textures.exists(k))this.load.image(k,path);
    }
    for(const frame of [1,2]){
      const k=this.pose('climb-'+frame);
      if(!this.textures.exists(k))this.load.image(k,ROOT+'climb-'+this.characterId+'-'+frame+'.webp');
    }
  }

  create():void{
    const {width:w,height:h}=this.scale, camera=this.cameras.main;
    if(this.input.manager.pointers.length<3)this.input.addPointer(3-this.input.manager.pointers.length);
    camera.setBackgroundColor('#48667e').setZoom(w/960).centerOn(this.centerX,this.centerY);
    for(const plate of ['forest','cliffs','descent']){
      const img=this.add.image(this.centerX,this.centerY,tex(plate))
        .setDisplaySize(1100,650).setDepth(-20);
      this.plates.push(img);
    }
    this.drawTerrain();
    this.decorate();
    this.prepareBridgeSkin();
    this.gate=this.add.graphics().setDepth(4);
    this.drawGate();
    this.liveTerrain=this.add.graphics().setDepth(3.2);
    this.snow=this.add.graphics().setDepth(9);
    this.bonusCoins=MOUNTAIN_BONUS_COINS.map(c=>this.add.image(c.x,c.y,'playable-coin')
      .setDisplaySize(27,27).setDepth(5).setVisible(!hasCoinClaim(c.id)));
    const heart=MOUNTAIN_RECOVERY_HEART;
    this.recoveryHeart=addAdventureHeart(this,heart.id,heart.x,heart.y-29,36);
    this.recoveryHeart?.setDepth(6.6);
    this.avatar=this.add.image(this.state.x,this.state.feet,this.pose('side')).setDepth(7).setOrigin(.5,.94);
    this.logs=MOUNTAIN_LOGS.map(l=>this.add.image(l.start,l.y,tex('log')).setDepth(3).setOrigin(0,.96));
    this.creatures=this.state.enemies.map(e=>this.add.image(e.x,e.y,tex(e.kind+'-walk-1'))
      .setDepth(6).setOrigin(.5,.96));
    this.parts=ROD_PARTS.map((part,i)=>this.createPart(part.x,part.y,i));
    this.checkpoints=MOUNTAIN_CHECKPOINTS.map(p=>{
      const g=this.add.graphics().setDepth(4);
      paintMountainCairn(g,p.x,p.y);
      return g;
    });
    this.cursor=this.input.keyboard?.createCursorKeys();
    this.keys=this.input.keyboard?.addKeys('A,D,W,S,F,ENTER') as Record<string,Phaser.Input.Keyboard.Key>|undefined;
    const name=characters.find(c=>c.id===this.characterId)?.name??'';
    registerAdventureMapPosition(this,()=>({x:this.state.x,y:0}));
    this.ui=createPlayableUi(this,this.characterId,name,this.state.energy,{controlsEnabled:false,carpetOwned:false});
    const before=new Set(this.children.getAll());
    this.makeHud(w,h);
    for(const object of this.children.getAll())if(!before.has(object))this.ui.showOnUiCamera(object);
    const release=(pointer:Phaser.Input.Pointer)=>{for(const ids of this.touch.values())ids.delete(pointer.id);};
    const clear=()=>{for(const ids of this.touch.values())ids.clear();this.touchAction=this.touchJump=false;};
    onTouchControlsHidden(this, clear);
    this.input.on('pointerup',release).on('pointerupoutside',release);
    this.game.events.on(Phaser.Core.Events.BLUR,clear);
    this.events.on(Phaser.Scenes.Events.RESUME,clear);
    this.events.on(Phaser.Scenes.Events.PAUSE,clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.input.off('pointerup',release).off('pointerupoutside',release);
      this.game.events.off(Phaser.Core.Events.BLUR,clear);
      this.events.off(Phaser.Scenes.Events.RESUME,clear);
      this.events.off(Phaser.Scenes.Events.PAUSE,clear);
      clear();
    });
    this.render();
    camera.fadeIn(430,157,191,210);
  }

  update(_time:number,delta:number):void{
    if(this.leaving)return;
    const had=(k:MagicTouchKind)=>!!this.touch.get(k)?.size;
    const pressed=(k:Phaser.Input.Keyboard.Key|undefined)=>!!k&&Phaser.Input.Keyboard.JustDown(k);
    const left=!!(this.cursor?.left.isDown||this.keys?.A.isDown||had('left'));
    const right=!!(this.cursor?.right.isDown||this.keys?.D.isDown||had('right'));
    const jump=this.touchJump||pressed(this.cursor?.shift)||pressed(this.keys?.F);
    const action=this.touchAction||pressed(this.cursor?.space)||pressed(this.keys?.ENTER);
    this.touchJump=this.touchAction=false;
    advanceMountain(this.state,delta/1000,{move:left===right?0:left?-1:1,up:this.cursor?.up.isDown||this.keys?.W.isDown||had('up'),
      down:this.cursor?.down.isDown||this.keys?.S.isDown||had('down'),jump,action});
    const s=this.state, camera=this.cameras.main;
    if(s.deaths!==this.lastDeath){
      this.lastDeath=s.deaths;
      if(loseAdventureLife()==='game-over'){
        this.leaving=true;
        s.energy=0;
        setVillageEnergy(0);this.registry.set('arkanis.player.energy',0);this.ui.updateEnergy(0);
        const source=this.scene.key;
        this.scene.pause(source);
        this.scene.launch('GameOverScene',{characterId:this.characterId,sourceSceneKey:source,lifeAlreadyLost:true});
        return;
      }
    }
    const heart=MOUNTAIN_RECOVERY_HEART;
    if(this.recoveryHeart&&getAdventureLives()<3&&s.grounded&&
      Math.abs(s.x-heart.x)<32&&Math.abs(s.feet-heart.y)<20&&collectAdventureHeart(heart.id,this.recoveryHeart)){
      this.recoveryHeart=undefined;
      camera.flash(250,229,150,160);
    }
    for(const id of s.coinPickups){
      if(claimCoins(id,1))this.ui.pulseCoins();
    }
    if(s.falls!==this.lastFall){
      this.lastFall=s.falls;
      camera.flash(270,193,222,238);
      this.centerX=Phaser.Math.Clamp(s.x+100,480,MOUNTAIN_WIDTH-480);
      this.centerY=Phaser.Math.Clamp(s.feet-122,270,MOUNTAIN_HEIGHT-270);
    }else{
      this.centerX=Phaser.Math.Linear(this.centerX,Phaser.Math.Clamp(s.x+100,480,MOUNTAIN_WIDTH-480),Math.min(1,delta*.008));
      this.centerY=Phaser.Math.Linear(this.centerY,Phaser.Math.Clamp(s.feet-122,270,MOUNTAIN_HEIGHT-270),Math.min(1,delta*.009));
    }
    camera.centerOn(this.centerX,this.centerY);
    this.render();
    if(s.entry||s.completed){
      this.leaving=true;
      setVillageEnergy(s.energy);
      camera.fadeOut(475,157,191,210);
      this.time.delayedCall(500,()=>{
        if(s.entry)this.scene.start('FrozenFishingScene',{characterId:this.characterId});
        else this.scene.start('WorldMapScene',{characterId:this.characterId,startAtMap:true,destination:'afterFrozen'});
      });
    }
  }

  private pose(p:string):string{return tex(this.characterId+'-'+p);}

  private staticView(minX:number,maxX:number,build:()=>void):void{
    const before=this.children.list.length;
    build();
    this.staticViews.push({objects:this.children.list.slice(before),minX,maxX,shown:true});
  }

  private cullScenery(x:number):void{
    // Static geometry is submitted only near the world camera. Each group
    // remains intact and no room-wide texture needs to be rasterized again.
    if(Number.isFinite(this.lastCullX)&&Math.abs(this.lastCullX-x)<90)return;
    this.lastCullX=x;
    for(const group of this.staticViews){
      const inFrame=group.minX<x+715&&group.maxX>x-715;
      if(inFrame===group.shown)continue;
      group.shown=inFrame;
      for(const obj of group.objects)(obj as Phaser.GameObjects.Graphics).setVisible(inFrame);
    }
  }

  private drawTerrain():void{
    for(const p of MOUNTAIN_TERRAIN){
      this.staticView(p.x,p.x+p.w,()=>this.paintCliff(this.add.graphics().setDepth(2),p));
    }
    const lowerIce=MOUNTAIN_TERRAIN.filter(p=>p.x<MOUNTAIN_SECTIONS[0].end&&p.surface==='ice');
    if(lowerIce.length>=2){
      const [left,right]=lowerIce,x=left.x+left.w,w=right.x-x,y=left.y+33;
      if(w>12&&w<160)this.staticView(x,right.x,()=>{
        const g=this.add.graphics().setDepth(1.15);
        g.fillGradientStyle(0x74acba,0x538ca4,0x274d69,0x172b44,.98).fillRect(x,y,w,104);
        g.lineStyle(2,0xd1e9ed,.82).beginPath().moveTo(x,y+5).lineTo(x+w*.16,y)
          .lineTo(x+w*.38,y+3).lineTo(x+w*.66,y+1).lineTo(x+w*.85,y+4).lineTo(x+w,y).strokePath();
        for(let i=0;i<11;i++){
          const a=x+(i*29+6)%w, yy=y+10+i*7;
          g.lineStyle(i%3===0?1.5:1,0xc0e5f0,(12-i)*.050).lineBetween(a,yy,Math.min(x+w,a+13+i),yy+2);
        }
        g.fillGradientStyle(0x1d3a51,0x1d3a51,0x233349,0x233349,0,0,.94,.94).fillRect(x,y+75,w,34);
      });
    }
    for(const p of MOUNTAIN_CLIMBS)this.staticView(p.x-29,p.x+29,()=>{
      const g=this.add.graphics().setDepth(2);
      if(this.textures.exists(tex(p.worn?'ladder':'rope'))){
        if(p.worn){
          for(let top=p.top;top<p.bottom;top+=44){
            this.add.image(p.x,top,tex('ladder')).setOrigin(.5,0)
              .setDisplaySize(36,Math.min(49,p.bottom-top+3)).setDepth(3);
          }
        }else this.add.image(p.x,p.top-12,tex('rope')).setOrigin(.5,0)
          .setDisplaySize(23,p.bottom-p.top+23).setDepth(3);
      }else{
        const ropes=p.worn?[p.x-10,p.x+10]:[p.x];
        for(const x of ropes){
          g.lineStyle(5,0x413547).lineBetween(x,p.top-6,x,p.bottom);
          g.lineStyle(2,0xbcaa86).lineBetween(x-1,p.top-6,x-1,p.bottom);
        }
        if(p.worn)for(let y=p.top+9;y<p.bottom;y+=16){
          g.lineStyle(4,0x796149).lineBetween(p.x-10,y,p.x+10,y+2);
        }
      }
      g.fillStyle(0x574b49).fillRoundedRect(p.x-15,p.top-7,37,8,2);
      g.fillStyle(0xa6c8d8).fillRoundedRect(p.x-14,p.top-9,34,4,2);
    });
  }

  private paintCliff(g:Phaser.GameObjects.Graphics,p:SnowSolid):void{
    const {x,y,w}=p, ice=p.surface==='ice';
    const id=tex(ice?'front-ice':'front-snow');
    this.prepareCliffTexture(id,ice);
    // Reuse two compact repeating textures. This region is over thirty
    // thousand logical pixels wide; never allocate a course-size canvas.
    const depth=p.oneWay?22:580;
    if(this.textures.exists(id))this.add.tileSprite(x,y,w,depth,id).setOrigin(0)
      .setTilePosition(x%384,(y%224)*.18).setDepth(1);
    else g.fillStyle(ice?0x4c7692:0x343e52).fillRect(x,y,w,depth);
    g.fillGradientStyle(0x101f30,0x101f30,0x15233b,0x15233b,0,.0,.82,.82)
      .fillRect(x,y+14,w,Math.min(depth-14,390));
    const v=x+w, ridge=[{x,y},{x:v,y},{x:v,y:y+7}];
    const key=(n:number)=>Math.abs((Math.sin(n*17.39)*7907.45)%1);
    for(let ix=w-8;ix>2;ix-=9)ridge.push({x:x+ix,y:y+5+key(x+ix)*9});
    ridge.push({x,y:y+6});
    polygon(g.fillStyle(ice?0x9edcf0:0xd9e9ee),ridge);
    g.lineStyle(2,ice?0xc1f6ff:0xf4fbff).lineBetween(x,y+1,v,y+1);
    for(let i=1;i<w-9;i+=7){
      const a=key(x+i);
      if(a>.44)g.fillStyle(ice?0xe1feff:0xf3fbff,a*.74).fillEllipse(x+i,y+4,7+a*10,3+a*5);
    }
    if(ice)for(let i=6;i<w-4;i+=18){
      const a=key(x+i);
      if(a>.30)g.fillStyle(0xb3e6ee,.55).fillTriangle(x+i-5,y+7,x+i+5,y+6,x+i+1,y+12+a*23);
    }
  }

  private prepareCliffTexture(id:string,ice:boolean):void{
    if(this.textures.exists(id))return;
    const texture=this.textures.createCanvas(id,384,224);
    if(!texture)return;
    const c=texture.getContext();
    c.fillStyle=ice?'#4c7692':'#343e52';c.fillRect(0,0,384,224);
    const source=this.textures.get(tex('stone-source')).getSourceImage() as HTMLImageElement;
    if(source.width>40){
      c.drawImage(source,0,0,384,224);
      const pixels=c.getImageData(0,0,384,224);
      for(let i=0;i<pixels.data.length;i+=4){
        const lum=pixels.data[i]*.14+pixels.data[i+1]*.56+pixels.data[i+2]*.30;
        pixels.data[i]=Math.min(255,lum*(ice?.83:.79)+11);
        pixels.data[i+1]=Math.min(255,lum*(ice?1.40:1.04)+19);
        pixels.data[i+2]=Math.min(255,lum*(ice?1.68:1.23)+34);
      }
      c.putImageData(pixels,0,0);
      // The source tile is irregular; laying a dense background under it
      // keeps the vertical face opaque where the outline has alpha.
      c.globalCompositeOperation='destination-over';
      c.fillStyle=ice?'#4c7692':'#343e52';c.fillRect(0,0,384,224);
      c.globalCompositeOperation='source-over';
    }
    texture.refresh();
  }

  private decorate():void{
    const rnd=(n:number)=>Math.abs((Math.sin(n*17.39)*7907.45)%1);
    for(const p of MOUNTAIN_TERRAIN)this.staticView(p.x,p.x+p.w,()=>{
      const section=mountainSection(p.x+p.w/2);
      const trees=section.id===MOUNTAIN_SECTIONS[0].id||section.id===MOUNTAIN_SECTIONS[13].id;
      for(let q=50;q<p.w-40;q+=trees?155:248){
        const x=p.x+q+rnd(p.x+q)*25;
        if(Math.abs(x-MOUNTAIN_IGLOO.x)<180)continue;
        if(trees||rnd(x)>.72){
          const h=94+Math.floor(rnd(x+54)*86);
          this.add.image(x,p.y+1,tex('pine')).setDisplaySize(h*.78,h)
            .setOrigin(.5,.96).setTint(rnd(x)>.48?0xcce1ec:0xffffff).setDepth(0);
        }else this.add.image(x,p.y+1,tex('rock')).setDisplaySize(27+rnd(x)*24,17+rnd(x)*12)
          .setOrigin(.5,.96).setDepth(.8);
      }
    });
    for(const r of MOUNTAIN_COVERS)this.staticView(r.x-r.r*1.2,r.x+r.r*1.2,()=>{
      this.add.image(r.x,r.y+2,tex('rock'))
        .setDisplaySize(r.r*2.35,r.r*1.14).setOrigin(.5,.96).setTint(0xd0eefc).setDepth(.8);
    });
    this.add.image(MOUNTAIN_IGLOO.x-34,MOUNTAIN_IGLOO.y+1,tex('igloo')).setDisplaySize(292,190)
      .setOrigin(.5,.96).setDepth(.7);

  }

  private prepareBridgeSkin():void{
    if(this.textures.exists(tex('log-bridge')) || !this.textures.exists(tex('log')))return;
    const source=this.textures.get(tex('log')).getSourceImage() as HTMLImageElement;
    const w=source.width,h=source.height, texture=this.textures.createCanvas(tex('log-bridge'),1024,118);
    if(!texture||w<50)return;
    const c=texture.getContext(), side=w*.20, center=w-2*side;
    c.drawImage(source,0,0,side,h,0,0,126,118);
    for(let i=0;i<5;i++){
      const left=w*(.21+i%3*.065), width=Math.min(center,w-left-side);
      c.drawImage(source,left,0,width,h,124+i*155,0,156,118);
    }
    c.drawImage(source,w-side,0,side,h,896,0,128,118);
    texture.refresh();
  }

  private drawGate():void{
    const {x,y,w,h}=MOUNTAIN_GATE;
    const g=this.gate.clear();
    if(this.state.fragment){
      g.fillStyle(0xb0daef,.85).fillTriangle(x-13,y+h,x+10,y+h-15,x+29,y+h);
      g.fillStyle(0x8db6ce,.85).fillTriangle(x+18,y+h,x+26,y+h-12,x+40,y+h);
      return;
    }
    g.fillGradientStyle(0x876951,0x483a39,0x574743,0x2d2932).fillRoundedRect(x,y,w,h,4);
    g.lineStyle(2,0xbcaa93,.82).lineBetween(x+3,y+5,x+3,y+h-5);
    for(let i=1;i<4;i++)g.lineStyle(1,i%2?0xa4896d:0x443336,.68)
      .lineBetween(x+4+i*4,y+12,x+3+i*4,y+h-5);
    for(const dy of [29,79,127,164]){
      g.fillGradientStyle(0x9abdc5,0xaec6cf,0x4c586d,0x465269).fillRoundedRect(x-2,y+dy,w+4,11,2);
      g.fillStyle(0x263344,.92).fillCircle(x+4,y+dy+5,1.8).fillCircle(x+w-4,y+dy+5,1.8);
      g.lineStyle(1,0xe9f9ff,.84).lineBetween(x-1,y+dy+1,x+w+1,y+dy+1);
    }
    g.fillStyle(0xdce9ee,.94).fillEllipse(x+w/2,y+3,w+5,6);
    g.lineStyle(1.7,0xbbe8ef,.81).lineBetween(x+w-1,y+10,x+w-1,y+h-3);

  }

  private createPart(x:number,y:number,i:number):Phaser.GameObjects.Container{
    const g=this.add.graphics();
    g.fillStyle(0xf7cd7d,.12).fillCircle(0,0,24);
    g.fillStyle(0xf9df9e,.20).fillCircle(0,0,17);
    g.fillStyle(0x1e3443,.35).fillEllipse(0,16,36,8);
    if(i===0){
      g.lineStyle(7,0x44332d).lineBetween(-13,10,12,-13);
      g.lineStyle(4,0xa48257).lineBetween(-13,9,12,-14);
      g.lineStyle(1.2,0xecce89).lineBetween(-10,6,11,-14);
      g.fillStyle(0xd2a266).fillEllipse(-13,9,7,5);
    }else if(i===1){
      g.fillGradientStyle(0xdab685,0x84633f,0x8c6449,0x432e32).fillRoundedRect(-10,-8,20,16,3);
      for(let j=0;j<5;j++)g.lineStyle(1.4,j%2?0xa9d2dc:0xf0f6e8,.9).lineBetween(-8,-5+j*2.7,8,-4+j*2.7);
      g.lineStyle(1,0xf6ebbc,.86).lineBetween(-9,-7,-9,7).lineBetween(9,-7,9,7);
    }else{
      const hook=(color:number,width:number,dx:number)=>g.lineStyle(width,color,.96).beginPath().moveTo(-5+dx,-13)
        .lineTo(-5+dx,4).arc(0+dx,4,5,Math.PI,0,true).lineTo(5+dx,-3).strokePath();
      hook(0x233d55,5,0);hook(0xbfcfdb,3,0);hook(0xfaf0bd,1,-1);
      g.lineStyle(1.2,0xf6e3a9).strokeCircle(-5,-14,2);
    }
    g.fillStyle(0xffedb5,.94).fillTriangle(13,-13,15,-9,17,-13).fillTriangle(13,-13,15,-17,17,-13);
    return this.add.container(x,y-24,[g]).setDepth(5);
  }

  private makeHud(w:number,h:number):void{
    const k=w/960, y=raisedTouchY(h-95*k,w);
    const self=this;
    this.materials=this.add.text(w/2,68*k,'',{...label,fontSize:14*k,align:'center',
      backgroundColor:'#162a40',padding:{x:9*k,y:5*k}}).setOrigin(.5);
    this.actionHint=this.add.text(w/2,h-30*k,'',{...label,fontSize:14*k,align:'center',
      backgroundColor:'#182a40',padding:{x:11*k,y:6*k}}).setOrigin(.5).setVisible(false);
    const button=(kind:MagicTouchKind,x:number,bY:number,d:number)=>{
      const b=createMagicTouchButton(this,x*k,bY,d*k,kind);
      bindMagicTouchFeedback(b,kind);
      const ids=new Set<number>();this.touch.set(kind,ids);
      b.on('pointerdown',(p:Phaser.Input.Pointer)=>{
        if(kind==='jump')self.touchJump=true;
        else if(kind==='action')self.touchAction=true;
        else ids.add(p.id);
      });
      b.on('pointerout',(p:Phaser.Input.Pointer)=>ids.delete(p.id));
    };
    button('left',48,y,56);button('right',151,y,56);
    button('up',99,y-43*k,50);button('down',99,y+43*k,50);
    button('jump',900,y-34*k,71);button('action',826,y+8*k,64);
    registerTouchControl(this.add.text(900*k,y+6*k,'SALTO',{...label,fontSize:11*k,stroke:'#13263e',strokeThickness:k*3}).setOrigin(.5));
    registerTouchControl(this.add.text(826*k,y+45*k,'ACCIÓN',{...label,fontSize:11*k,stroke:'#13263e',strokeThickness:k*3}).setOrigin(.5));
  }

  private render():void{
    const s=this.state,cx=this.centerX,cy=this.centerY;
    const section=mountainSection(s.x);
    const i=MOUNTAIN_SECTIONS.findIndex(z=>z.id===section.id);
    // Three original painted plates blend by course position instead of
    // stretching a single picture across the entire route.
    const forest=1-Phaser.Math.Clamp((cx-MOUNTAIN_SECTIONS[1].start+620)/900,0,1);
    const descent=Phaser.Math.Clamp((cx-MOUNTAIN_SECTIONS[7].start+360)/930,0,1);
    const tints=[0xffffff,0xdfebf5,0xdbe9f4,0xc3deef,0xe3eff1,0xd4f3fc,0xe5f9ff,
      0xd8f1ff,0xd8e6ff,0xe1f2ff,0xbddce9,0xc9dce8,0xe0e8f3,0xf2fbfe];
    this.plates.forEach((p,j)=>p.setPosition(cx+(Math.sin(cx*.00085+j)-.5)*34,cy)
      .setAlpha(j===0?forest:j===1?1:j===2?descent:0).setDepth(-22+(j===0?1:j===1?0:2)));
    if(i!==this.sectionIndex){
      this.sectionIndex=i;
      this.plates.forEach(p=>p.setTint(tints[i]??0xffffff));
    }
    this.cullScenery(cx);
    this.renderHazards();
    this.bonusCoins.forEach((c,j)=>{
      const m=MOUNTAIN_BONUS_COINS[j];
      c.setY(m.y-29+Math.sin(s.clock*4+j)*4).setVisible(!hasCoinClaim(m.id)&&Math.abs(m.x-cx)<550);
    });
    const walk=Math.floor(s.clock*9)%4;
    let pose:Pose='side';
    if(s.climb>=0)pose=s.climbingMotion&&Math.floor(s.clock*7)%2?'climb-2':'climb-1';
    else if(s.pushing)pose=walk<2?'push-01':'push-02';
    else if(!s.grounded)pose=s.vy<0?'jump-rise':'jump-fall';
    else if(Math.abs(s.vx)>16)pose=walk===1?'side1':walk===3?'side2':'side';
    const k=this.pose(pose);
    this.avatar.setTexture(this.textures.exists(k)?k:this.pose('side')).setOrigin(.5,.94)
      .setDisplaySize(72*getCharacterDisplayScale(this.characterId),72*getCharacterDisplayScale(this.characterId))
      .setPosition(s.x,s.feet).setFlipX(s.climb<0&&s.face<0)
      .setAlpha(s.invulnerable>0&&Math.floor(s.clock*15)%2?.4:1);
    this.creatures.forEach((o,i)=>{
      const e=s.enemies[i], bear=e.kind==='bear', sprint=e.mode==='charge';
      o.setTexture(tex(sprint?(bear?'bear-attack':'penguin-slide'):e.kind+'-walk-'+(e.mode==='pace'?1+Math.floor(s.clock*7)%2:1)))
        .setOrigin(.5,.96).setPosition(e.x,e.y).setFlipX(e.face<0)
        .setDisplaySize(bear?113:sprint?61:49,bear?75:sprint?35:53);
      if(e.mode==='windup')o.setTint(Math.floor(s.clock*12)%2?0xffd0a6:0xffffff);else o.clearTint();
    });
    this.logs.forEach((o,i)=>{
      const l=MOUNTAIN_LOGS[i];
      const placed=s.bridges[i];
      const skin=tex(placed&&this.textures.exists(tex('log-bridge'))?'log-bridge':'log');
      if(o.texture.key!==skin)o.setTexture(skin);
      o.setPosition(placed?l.gapStart-12:s.logXs[i],l.y+(placed?25:0))
        .setDisplaySize(placed?l.gapEnd-l.gapStart+24:52,placed?27:28);
    });
    this.parts.forEach((g,i)=>g.setVisible(!s.parts[i]).setY(ROD_PARTS[i].y-24+Math.sin(s.clock*3+i)*3));
    this.checkpoints.forEach((g,i)=>g.setAlpha(i<=s.checkpoint?1:.6));
    const wind=mountainWind(s);
    if(this.lastWind!=='warning'&&wind.mode==='warning'&&this.cache.audio.exists(tex('wind')))
      this.sound.play(tex('wind'),{volume:.16});
    this.lastWind=wind.mode;
    this.renderSnow(wind.direction||1,wind.mode);
    this.renderHud();
  }

  private renderHazards():void{
    const s=this.state,g=this.liveTerrain.clear();
    const inView=(x:number,y:number,w:number)=>x+w>this.centerX-535&&x<this.centerX+535&&
      y>this.centerY-440&&y<this.centerY+440;
    for(const h of MOUNTAIN_HAZARDS){
      const {x,y,w,phase,progress}=mountainHazardView(s,h);
      if((s.fragment&&h.kind==='snowball')||phase==='gone'||!inView(x,y,w))continue;
      const warning=phase==='warning', danger=phase==='active';
      if(h.kind==='thin-ice'||h.kind==='ice-floe'){
        paintLooseIce(g,x,y,w,h.kind==='ice-floe',warning);
      }else if(h.kind==='hanging-bridge'){
        paintRopeBridge(g,x,y,w,warning);
      }else if(h.kind==='snowball'){
        if(!warning&&!danger)continue;
        const r=Math.max(8,Math.min(28,w/2)), cx=x;
        if(warning){
          g.fillStyle(0xffdfaa,.19).fillEllipse(cx,y,w+14,9);
          g.lineStyle(2,0xffdfaa,.83).strokeEllipse(cx,y,w+14,9);
          g.fillStyle(0xf5fbfe,.78).fillCircle(cx,y-r-1,r*.60+progress*4);
        }else{
          const floor=MOUNTAIN_TERRAIN.find(p=>cx>=p.x&&cx<p.x+p.w&&p.y>=y-1&&p.y-y<34);
          const direction='direction' in h && h.direction===1?1:-1;
          paintRollingSnow(g,cx,y,r,progress,direction,!!floor);
        }
      }else if(h.kind==='icicle'){
        if(!warning&&!danger)continue;
        const cx=x;
        if(warning){
          g.fillStyle(0xf2cda5,.28).fillEllipse(cx,y,w+10,10);
          g.lineStyle(1.5,0xffdea6,.85).strokeEllipse(cx,y,w+10,10);
          for(let j=0;j<5;j++)g.fillStyle(0xe4f6ff,.7)
            .fillCircle(cx+(j-2)*5,y-120+((s.clock*52+j*23)%88),1.6);
        }
        const dropY=warning?y-221:y-28;
        paintIcicle(g,cx,dropY,w);
      }else if(h.kind==='avalanche'){
        if(!warning&&!danger)continue;
        const n=Math.ceil(w/34);
        const first=Math.max(0,Math.floor((this.centerX-570-x)/34));
        const last=Math.min(n,Math.ceil((this.centerX+565-x)/34));
        if(warning){
          g.fillStyle(0xd5f0ff,.15).fillRect(x,y-14,w,17);
          const trackStart=Math.max(x,this.centerX-535);
          const trackEnd=Math.min(x+h.w+146,this.centerX+535);
          for(let dx=trackStart+((s.clock*76)%48);dx<trackEnd;dx+=48)
            g.lineStyle(1.7,0xf2faff,.59).beginPath().moveTo(dx,y-21)
              .lineTo(dx+8,y-17).lineTo(dx,y-13).strokePath();
          for(let j=first;j<last;j++)g.fillStyle(0xdbf8ff,.52)
            .fillCircle(x+j*34+(s.clock*31)%34,y-12-(j*31+s.clock*8)%30,2+j%3);
        }else{
          g.fillStyle(0xcfe8f4,.42).fillRect(x,y-29,w,31);
          for(let j=first;j<last;j++){
            const x1=x+j*34; const y1=y-14-Math.sin(j*.83-s.clock*7)*12;
            g.fillStyle(j%3?0xe5f5fa:0xf9fcff,.69).fillCircle(x1,y1,18+j%6);
            g.fillStyle(0xedfaff,.62).fillCircle(x1+(s.clock*39)%33,y1-18-j%7,4+j%4);
          }
        }
      }
    }
  }

  private renderSnow(direction:number,mode:string):void{
    const g=this.snow.clear(),s=this.state;
    const active=mode==='gust'||mode==='warning';
    const n=mode==='gust'?122:mode==='warning'?83:46;
    const speed=mode==='gust'?295:mode==='warning'?182:34;
    for(let i=0;i<n;i++){
      const wrap=(v:number,m:number)=>((v%m)+m)%m;
      const x=this.centerX-501+wrap(i*197.13+s.clock*speed*direction*(.6+i%4*.18),1002);
      const y=this.centerY-281+wrap(i*151.8+s.clock*(16+i%7*7),562);
      if(active){
        g.lineStyle(i%4===0?1.5:1,0xdeeffc,mode==='gust'?.43:.29)
          .lineBetween(x,y,x-direction*(i%4*3+9),y-1.6);
      }else g.fillStyle(0xe4f6ff,.2+i%4*.08).fillCircle(x,y,.5+i%4*.27);
    }
  }

  private renderHud():void{
    const s=this.state;
    const section=mountainSection(s.x);
    const num=MOUNTAIN_SECTIONS.findIndex(z=>z.id===section.id)%7+1;
    this.ui.updateStatus(`${section.side==='up'?'SUBIDA':'BAJADA'} ${num}/7 · ${section.title}`);
    this.ui.updateEnergy(s.energy);
    this.ui.updateUtilityItems(s.fragment ? {} : s.rod ? {rod:true} : {
      'rod-stick':s.parts[0], 'rod-line':s.parts[1], 'rod-hook':s.parts[2]
    });
    const materials=s.fragment||s.rod?'':`PIEZAS DE CAÑA · ${s.parts.filter(Boolean).length}/3`;
    if(this.materials.text!==materials)this.materials.setText(materials);
    this.materials.setVisible(!!materials);
    const atIgloo=!s.fragment&&s.parts.every(Boolean)&&
      Math.abs(s.x-MOUNTAIN_IGLOO.x)<72&&Math.abs(s.feet-MOUNTAIN_IGLOO.y)<32;
    const action=atIgloo?(s.rod?'Acción · Entrar en el iglú':'Acción · Montar la caña'):'';
    if(this.actionHint.text!==action)this.actionHint.setText(action);
    this.actionHint.setVisible(!!action);
  }
}
