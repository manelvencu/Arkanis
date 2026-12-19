import * as Phaser from 'phaser';
import { getCharacterDisplayScale, getCharacterPlatformAssets } from '../characterAssets';
import { createCoinBadge, preloadCoinIcon } from '../coinWalletHud';
import { characters, type CharacterId } from '../gameData';
import { jewelHolderTexture, preloadJewelHolderAssets } from '../jewelHolder';
import { createMagicTouchButton, preloadMagicTouchControls, bindMagicTouchFeedback, type MagicTouchKind } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { getCollectedFragmentCount, getVillageProgress, setVillageEnergy } from '../villageProgress';
import {
  createMountainState, advanceMountain, mountainWind,
  MOUNTAIN_WIDTH, MOUNTAIN_HEIGHT, MOUNTAIN_TERRAIN, MOUNTAIN_GATE, MOUNTAIN_COVERS,
  MOUNTAIN_CLIMBS, MOUNTAIN_LOGS, MOUNTAIN_IGLOO, MOUNTAIN_CHECKPOINTS, ROD_PARTS,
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
  private sideNote!:Phaser.GameObjects.Text;
  private zoneTitle!:Phaser.GameObjects.Text;
  private materials!:Phaser.GameObjects.Text;
  private energyText!:Phaser.GameObjects.Text;
  private energyBar!:Phaser.GameObjects.Graphics;
  private lastWind='calm';
  private lastEvent=0;
  private lastFall=0;
  private noteUntil=0;

  constructor(){super('FrozenMountainsScene');}

  init(data:MountainStart={}):void{
    this.characterId=data.characterId??'tiana';
    const progress=getVillageProgress();
    this.state=createMountainState(progress.energy,progress.frozenFragmentObtained,data.returningFromIgloo);
    this.creatures=[]; this.logs=[]; this.parts=[]; this.checkpoints=[]; this.plates=[]; this.touch.clear();
    this.touchJump=this.touchAction=this.leaving=false;
    this.centerX=Phaser.Math.Clamp(this.state.x+135,480,MOUNTAIN_WIDTH-480);
    this.centerY=Phaser.Math.Clamp(this.state.feet-122,270,MOUNTAIN_HEIGHT-270);
    this.lastWind='calm';this.lastEvent=this.lastFall=this.noteUntil=0;
  }

  preload():void{
    preloadMagicTouchControls(this);
    preloadCoinIcon(this);
    preloadJewelHolderAssets(this);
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
    this.drawTerrain(this.add.graphics().setDepth(2));
    this.decorate();
    this.prepareBridgeSkin();
    this.gate=this.add.graphics().setDepth(4);
    this.drawGate();
    this.snow=this.add.graphics().setDepth(9);
    this.avatar=this.add.image(this.state.x,this.state.feet,this.pose('side')).setDepth(7).setOrigin(.5,.94);
    this.logs=MOUNTAIN_LOGS.map(l=>this.add.image(l.start,l.y,tex('log')).setDepth(3).setOrigin(0,.96));
    this.creatures=this.state.enemies.map(e=>this.add.image(e.x,e.y,tex(e.kind+'-walk-1'))
      .setDepth(6).setOrigin(.5,.96));
    this.parts=ROD_PARTS.map((part,i)=>this.createPart(part.x,part.y,i));
    this.checkpoints=MOUNTAIN_CHECKPOINTS.map(p=>{
      const g=this.add.graphics().setDepth(4);
      g.fillStyle(0x395467).fillRoundedRect(p.x-27,p.y-40,16,40,4);
      g.fillStyle(0xd7f6ff).fillTriangle(p.x-30,p.y-34,p.x-19,p.y-47,p.x-8,p.y-35);
      return g;
    });
    this.cursor=this.input.keyboard?.createCursorKeys();
    this.keys=this.input.keyboard?.addKeys('A,D,W,S,F,J,ENTER') as Record<string,Phaser.Input.Keyboard.Key>|undefined;
    const hudCamera=this.cameras.add(0,0,w,h,false,'frozen-mountain-ui');
    hudCamera.ignore(this.children.getAll());
    const before=this.children.getAll().slice();
    this.makeHud(w,h);
    camera.ignore(this.children.getAll().filter(o=>!before.includes(o)));
    const release=(pointer:Phaser.Input.Pointer)=>{for(const ids of this.touch.values())ids.delete(pointer.id);};
    const clear=()=>{for(const ids of this.touch.values())ids.clear();this.touchAction=this.touchJump=false;};
    this.input.on('pointerup',release).on('pointerupoutside',release);
    this.game.events.on(Phaser.Core.Events.BLUR,clear);
    this.events.on(Phaser.Scenes.Events.RESUME,clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.input.off('pointerup',release).off('pointerupoutside',release);
      this.game.events.off(Phaser.Core.Events.BLUR,clear);
      this.events.off(Phaser.Scenes.Events.RESUME,clear);
      clear();
    });
    this.render();
    camera.fadeIn(430,157,191,210);
  }

  update(_time:number,delta:number):void{
    if(this.leaving)return;
    const had=(k:MagicTouchKind)=>!!this.touch.get(k)?.size;
    const pressed=(k:Phaser.Input.Keyboard.Key|undefined)=>!!k&&Phaser.Input.Keyboard.JustDown(k);
    if(pressed(this.keys?.J)){this.showJewels();return;}
    const left=!!(this.cursor?.left.isDown||this.keys?.A.isDown||had('left'));
    const right=!!(this.cursor?.right.isDown||this.keys?.D.isDown||had('right'));
    const jump=this.touchJump||pressed(this.cursor?.shift)||pressed(this.keys?.F);
    const action=this.touchAction||pressed(this.cursor?.space)||pressed(this.keys?.ENTER);
    this.touchJump=this.touchAction=false;
    advanceMountain(this.state,delta/1000,{move:left===right?0:left?-1:1,up:this.cursor?.up.isDown||this.keys?.W.isDown||had('up'),
      down:this.cursor?.down.isDown||this.keys?.S.isDown||had('down'),jump,action});
    const s=this.state, camera=this.cameras.main;
    if(s.events!==this.lastEvent){
      this.lastEvent=s.events;this.noteUntil=s.clock+3.1;this.sideNote.setText(s.note);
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

  private drawTerrain(g:Phaser.GameObjects.Graphics):void{
    for(const p of MOUNTAIN_TERRAIN)this.paintCliff(g,p);
    for(const p of MOUNTAIN_CLIMBS){
      if(this.textures.exists(tex(p.worn?'ladder':'rope'))){
        if(p.worn){
          for(let offset=0;offset<4;offset++){
            // Short sections maintain a natural rope thickness and six climbable rungs.
            this.add.image(p.x,p.top-9+offset*48,tex('ladder')).setOrigin(.5,0)
              .setDisplaySize(36,68).setDepth(3);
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
    }
  }

  private paintCliff(g:Phaser.GameObjects.Graphics,p:SnowSolid):void{
    const {x,y,w}=p, ice=p.surface==='ice';
    const id=tex('front-'+x);
    if(!this.textures.exists(id)) {
      // Draw a recolored rock tile into a serrated cliff face. The independent
      // outline extends below camera without changing physical floor geometry.
      const source=this.textures.get(tex('stone-source')).getSourceImage() as HTMLImageElement;
      const cutoff=x<1760?1500:Math.min(1490,y+520),depth=cutoff-y,sz=2;
      const texture=this.textures.createCanvas(id,w*sz,depth*sz);
      if(texture){
        const c=texture.getContext();
        c.scale(sz,sz);
        const rng=(i:number)=>Math.abs((Math.sin((x+87)*1.79+i*56.322)*9573.25)%1);
        c.beginPath();c.moveTo(0,0);c.lineTo(w,0);
        const sides=Math.ceil(depth/22);
        for(let i=1;i<=sides;i++)c.lineTo(w-rng(i)*Math.min(38,i*3),i*depth/sides);
        for(let i=sides;i>=1;i--)c.lineTo(rng(i+125)*Math.min(49,i*4),i*depth/sides);
        c.closePath();c.clip();
        c.fillStyle=ice?'#4c7692':'#343e52';c.fillRect(0,0,w,depth);
        if(source.width>40){
          const tile=document.createElement('canvas');tile.width=source.width;tile.height=source.height;
          const tc=tile.getContext('2d',{willReadFrequently:true})!;
          tc.drawImage(source,0,0);
          const pixels=tc.getImageData(0,0,tile.width,tile.height);
          for(let i=0;i<pixels.data.length;i+=4){
            const r=pixels.data[i], green=pixels.data[i+1], b=pixels.data[i+2];
            const lum=r*.14+green*.56+b*.30;
            pixels.data[i]=Math.min(255,lum*(ice?.83:.79)+11);
            pixels.data[i+1]=Math.min(255,lum*(ice?1.40:1.04)+19);
            pixels.data[i+2]=Math.min(255,lum*(ice?1.68:1.23)+34);
          }
          tc.putImageData(pixels,0,0);
          const tw=476,th=244,shift=x%127;
          for(let oy=-43;oy<depth;oy+=th-1)for(let ox=-shift;ox<w;ox+=tw-1)
            c.drawImage(tile,ox,oy,tw,th);
        }
        const shade=c.createLinearGradient(0,0,0,Math.min(500,depth));
        shade.addColorStop(0,ice?'rgba(147,204,217,.2)':'rgba(124,147,168,.23)');
        shade.addColorStop(.21,'rgba(39,70,94,0)');
        shade.addColorStop(1,'rgba(17,29,53,.93)');
        c.fillStyle=shade;c.fillRect(0,0,w,depth);
        for(let i=0;i<w/3;i++){
          const left=rng(i+80)*w, top=5+rng(i+83)*118;
          c.globalAlpha=.12+rng(i+230)*.34;
          c.strokeStyle=ice?'#b9ebf6':'#b0c1ce';c.lineWidth=.25+rng(i+48)*1.15;
          c.beginPath();c.moveTo(left,top);c.lineTo(left+rng(i+140)*9-4,top+2+rng(i+270)*12);c.stroke();
        }
        c.globalAlpha=1;
        texture.refresh();
      }
    }
    if(this.textures.exists(id))this.add.image(x,y,id).setOrigin(0)
      .setDisplaySize(w,(x<1760?1500:Math.min(1490,y+520))-y).setDepth(1);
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

  private decorate():void{
    const trees=[[83,1050,143],[401,1050,116],[675,1019,142],[908,1019,177],[1500,1019,107],[1607,1019,178],
      [1810,827,94],[2314,827,137],[2915,785,105],[3150,588,117],[3341,588,142],[4420,635,140],
      [4854,715,111],[5240,889,154],[5690,974,164],[6000,1045,153]];
    for(const [x,y,h] of trees)this.add.image(x,y+1,tex('pine')).setDisplaySize(h*.78,h)
      .setOrigin(.5,.96).setTint(x%3===0?0xcce1ec:0xffffff).setDepth(0);
    for(const r of MOUNTAIN_COVERS)this.add.image(r.x,r.y+2,tex('rock'))
      .setDisplaySize(r.r*2.35,r.r*1.14).setOrigin(.5,.96).setDepth(.8);
    for(const [x,y] of [[240,1050],[945,1019],[1510,1019],[1858,827],[2310,827],[2890,785],[3362,588],[4520,635],
      [4745,715],[5310,889],[5779,1045],[6090,1045]])
      this.add.image(x,y+1,tex('rock')).setDisplaySize(31,20).setOrigin(.5,.96).setDepth(.8);
    this.add.image(MOUNTAIN_IGLOO.x-34,MOUNTAIN_IGLOO.y+1,tex('igloo')).setDisplaySize(292,190)
      .setOrigin(.5,.96).setDepth(.7);
    this.add.text(MOUNTAIN_IGLOO.x,MOUNTAIN_IGLOO.y-191,'IGLÚ DE LAS CINCO COLAS',
      {...label,fontSize:'13px',backgroundColor:'#182a40',padding:{x:10,y:5}})
      .setOrigin(.5).setDepth(4);
    this.add.text(6039,972,'⇢', {...label,fontSize:'43px',stroke:'#182a40',strokeThickness:3}).setOrigin(.5).setDepth(3);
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
    g.fillGradientStyle(0xabc8d8,0x60869f,0x48677f,0x223e53,.94).fillRoundedRect(x,y,w,h,4);
    g.lineStyle(2,0xd4eff9,.9).strokeRoundedRect(x,y,w,h,4);
    for(let row=8;row<h;row+=17)g.lineStyle(2,0x34536d,.64).lineBetween(x+1,y+row,x+w-1,y+row+4);
    g.fillStyle(0x222e43).fillRoundedRect(x-3,y+69,w+6,30,4);
    g.lineStyle(2,0xa0e8ed).strokeRoundedRect(x-2,y+70,w+4,29,4);
    g.fillStyle(0xfde5a2).fillCircle(x+w/2,y+83,3);
  }

  private createPart(x:number,y:number,i:number):Phaser.GameObjects.Container{
    const g=this.add.graphics();
    g.fillStyle(0xcbefff,.19).fillCircle(0,0,20);
    g.lineStyle(1,0xf5ebca,.82).strokeCircle(0,0,17);
    if(i===0){
      g.lineStyle(5,0x775946).lineBetween(-9,8,10,-10);
      g.lineStyle(2,0xc09b69).lineBetween(-8,6,9,-11);
    }else if(i===1){
      g.fillStyle(0x8ab2ce).fillRoundedRect(-8,-7,15,14,2);
      for(let j=0;j<4;j++)g.lineStyle(1,0xe2fcf9).lineBetween(-8,-4+j*3,8,-2+j*3);
    }else{
      g.lineStyle(3,0xe0f3ff).beginPath().moveTo(-2,-9).lineTo(-2,6)
        .arc(2,6,4,Math.PI,0,true).lineTo(6,0).strokePath();
    }
    return this.add.container(x,y-24,[g]).setDepth(5);
  }

  private makeHud(w:number,h:number):void{
    const k=w/960, y=raisedTouchY(h-95*k,w);
    const self=this;
    this.add.rectangle(w/2,36*k,w-34*k,52*k,0x172b43,.91).setStrokeStyle(1.8*k,0x94bacc,.84);
    const name=characters.find(c=>c.id===this.characterId)?.name??'';
    this.add.text(38*k,23*k,name,{...label,fontSize:18*k}).setOrigin(0,.5);
    this.energyBar=this.add.graphics();
    this.energyText=this.add.text(152*k,44*k,'',{...label,fontSize:11*k}).setOrigin(.5,.5);
    this.zoneTitle=this.add.text(w/2,34*k,'',{...label,fontSize:17*k,align:'center'}).setOrigin(.5);
    createCoinBadge(this,w-80*k,35*k,.88*k);
    this.materials=this.add.text(w/2,75*k,'',{...label,fontSize:14*k,align:'center',
      backgroundColor:'#162a40',padding:{x:9*k,y:5*k}}).setOrigin(.5);
    this.sideNote=this.add.text(w/2,112*k,'',{...label,fontSize:14*k,align:'center',color:'#f9e9c2',
      backgroundColor:'#203853',padding:{x:10*k,y:5*k}}).setOrigin(.5).setVisible(false);
    this.actionHint=this.add.text(w/2,h-30*k,'',{...label,fontSize:14*k,align:'center',
      backgroundColor:'#182a40',padding:{x:11*k,y:6*k}}).setOrigin(.5);
    if(getVillageProgress().fragmentHolderReceived){
      const jewel=this.add.image(w-74*k,85*k,jewelHolderTexture())
        .setDisplaySize(43*k,43*k).setInteractive({useHandCursor:true});
      jewel.on('pointerdown',()=>this.showJewels());
      this.add.text(w-43*k,85*k,getCollectedFragmentCount()+'/8',{...label,fontSize:13*k,
        backgroundColor:'#162a40'}).setOrigin(.5);
    }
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
    this.add.text(900*k,y+6*k,'SALTO',{...label,fontSize:11*k,stroke:'#13263e',strokeThickness:k*3}).setOrigin(.5);
    this.add.text(826*k,y+45*k,'ACCIÓN',{...label,fontSize:11*k,stroke:'#13263e',strokeThickness:k*3}).setOrigin(.5);
  }

  private showJewels():void{
    if(!getVillageProgress().fragmentHolderReceived||this.leaving||this.scene.isActive('JewelInventoryScene'))return;
    this.scene.launch('JewelInventoryScene',{sourceSceneKey:this.scene.key});
    this.scene.pause();
  }

  private render():void{
    const s=this.state,cx=this.centerX,cy=this.centerY;
    const forest=1-Phaser.Math.Clamp((cx-1350)/620,0,1),descent=Phaser.Math.Clamp((cx-4060)/680,0,1);
    this.plates.forEach((p,i)=>p.setPosition(cx+(Math.sin(cx*.00085+i)-.5)*34,cy)
      .setAlpha(i===0?forest:i===1?1:i===2?descent:0).setDepth(-22+(i===0?1:i===1?0:2)));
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
    this.renderHud(wind);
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

  private renderHud(wind:ReturnType<typeof mountainWind>):void{
    const s=this.state,k=this.scale.width/960;
    const section=s.x<1760?'Bosque nevado':s.x<2995?'Cornisa de hielo':s.x<4015?'Paso de los vientos':s.x<4405?'Iglú de las Cinco Colas':'Descenso helado';
    this.zoneTitle.setText('LAS MONTAÑAS HELADAS · '+section);
    this.energyBar.clear().fillStyle(0x0b1628).fillRoundedRect(38*k,36*k,133*k,15*k,7*k);
    this.energyBar.fillStyle(s.energy>37?0x70cbd7:0xffa970).fillRoundedRect(40*k,38*k,Math.max(1,129*k*s.energy/100),11*k,5*k);
    this.energyText.setText(s.energy+'%').setPosition(104*k,44*k);
    this.materials.setText(s.fragment?'Fragmento conseguido · Desciende hacia el bosque':s.rod?'Caña lista · Entra en el iglú':
      'CAÑA  '+ROD_PARTS.map((r,i)=>(s.parts[i]?'✓ ':'○ ')+r.name).join('     '));
    this.sideNote.setVisible(s.clock<this.noteUntil);
    let hint='Muévete con la cruceta · Salto: Mayús o botón dorado';
    if(Math.abs(s.x-MOUNTAIN_IGLOO.x)<72&&Math.abs(s.feet-MOUNTAIN_IGLOO.y)<32)
      hint=s.fragment?'El sendero de la derecha ya está abierto.':!s.parts.every(Boolean)?'Busca las tres piezas a lo largo del sendero.':
        s.rod?'Acción · Entra en el iglú':'Acción · Monta la caña de pescar';
    else if(s.climb>=0||MOUNTAIN_CLIMBS.some(c=>Math.abs(s.x-c.x)<75&&Math.abs(s.feet-c.bottom)<26))
      hint='Mantén ↑ para escalar · ↓ para bajar';
    else if(MOUNTAIN_LOGS.some((l,i)=>!s.bridges[i]&&Math.abs(s.x-s.logXs[i])<60&&Math.abs(s.feet-l.y)<33))
      hint='Empuja el tronco hasta que encaje sobre el precipicio.';
    else if(wind.mode==='warning')hint='Se levanta el viento. Pulsa ↓ o busca una roca.';
    else if(wind.mode==='gust')hint=wind.sheltered?'La roca te protege del viento.':'¡Ráfaga! Mantén ↓ para afirmarte.';
    else if(s.x>4405)hint='En el hielo frenas más despacio. Controla el salto.';
    else if(!s.fragment&&s.x>MOUNTAIN_GATE.x-82)hint='La bajada se abre con el fragmento.';
    this.actionHint.setText(hint);
  }
}
