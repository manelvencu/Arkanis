import { raisedTouchY } from '../touchControlLayout';
import { registerTouchControl } from '../touchControlVisibility';
import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale, getCharacterTrainingActionAssets } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress } from '../villageProgress';
import {
  EMERALD_WORLD_WIDTH as W, EMERALD_WORLD_HEIGHT as H, EMERALD_LAND_TOP, EMERALD_LAND_WIDTH, EMERALD_WATER_TEXTURE_PATH,
  SHORE_START, HATCHET, WRECK, MAST, OAR, RAFT_SITE, SHORE_PALMS, SHORE_BUSHES,
  SHORE_SCENIC_PALMS, SHORE_SCENIC_BUSHES, SHORE_RESOURCE_RANGE, SHORE_INTERACT_RANGE,
  SHORE_DOCK_RADIUS, newEmeraldShore, shoreCoastX, shoreGround, shoreBlocked, shoreDistance,
  shoreObstacles, shoreLogHits, canMoveShoreLog, chopShorePalm, frondSpot, findClearShoreLogSpot,
  deliverShoreLog, collectShoreSupply, shoreLogsDelivered, shoreFronds, shoreFibers, shoreRaftPhase,
  nextShoreBuildStep, buildShoreRaft, type EmeraldShoreProgress, type ShorePoint
} from '../emeraldShore';

const ASSETS = [
  'coast','palm','palm-notched','palm-fall','stump','log','fronds','bush-fiber','bush-cut',
  'rope','hatchet','wreck','mast','oar','raft-1','raft-2','raft-3','raft-4','raft-5','raft-6'
] as const;
type ShoreAsset = typeof ASSETS[number];
type Facing = 'up'|'down'|'side';
type Action = {kind:'hatchet'|'mast'|'oar'|'build'} | {kind:'palm'|'fronds'|'fiber'|'log';id:number};
const key = (asset: ShoreAsset): string => 'shore-' + asset;
const speed = 180, pushSpeed = 108;
const FONT = 'Georgia, serif';

interface TreeRender {
  art: Phaser.GameObjects.Image;
  notch: Phaser.GameObjects.Graphics;
  log?: Phaser.GameObjects.Image;
  leaves?: Phaser.GameObjects.Image;
}

export class EmeraldSeaScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private run!: EmeraldShoreProgress;
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Ellipse;
  private facing: Facing = 'side';
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private ui!: PlayableUiController;
  private hint!: Phaser.GameObjects.Text;
  private ledger!: Phaser.GameObjects.Text;
  private completion!: Phaser.GameObjects.Text;
  private waves!: Phaser.GameObjects.Graphics;
  private oceanNoise!: Phaser.GameObjects.TileSprite;
  private waterPaint!: Phaser.GameObjects.TileSprite;
  private trees: TreeRender[] = [];
  private brushes: Phaser.GameObjects.Image[] = [];
  private deposits = new Map<'hatchet'|'mast'|'oar',Phaser.GameObjects.Image>();
  private dock!: Phaser.GameObjects.Graphics;
  private raft?: Phaser.GameObjects.Image;
  private looseFourth?: Phaser.GameObjects.Image;
  private ropeCoil?: Phaser.GameObjects.Image;
  private halo!: Phaser.GameObjects.Ellipse;
  private actionQueued = false;
  private embarking = false;
  private returning = false;
  private activeUntil = 0;
  private nextWave = 0;
  private noticeUntil = 0;
  private notice = '';

  constructor(){super('EmeraldSeaScene');}

  init(data:{characterId?:CharacterId;returnFromVoyage?:boolean}={}):void {
    this.characterId=data.characterId??'tiana';
    const progress=getVillageProgress();
    this.run=progress.emeraldShore ??= newEmeraldShore();
    this.facing='side';
    this.trees=[]; this.brushes=[];
    this.deposits.clear();
    this.raft=this.looseFourth=this.ropeCoil=undefined;
    this.actionQueued=this.embarking=false;
    this.returning=data.returnFromVoyage??false;
    this.activeUntil=this.noticeUntil=this.nextWave=0;
    this.notice='';
  }

  preload():void {
    preloadPlayableUiAssets(this);
    this.load.image('emerald-painterly-sea',EMERALD_WATER_TEXTURE_PATH);
    for(const asset of ASSETS)this.load.image(key(asset),`./assets/world/emerald-shore/${asset}.webp`);
    const sprites = {
      ...getCharacterAssets(this.characterId),
      ...Object.fromEntries(Object.entries(getCharacterTrainingActionAssets(this.characterId)).filter(([name])=>name.startsWith('push-')))
    };
    for(const [pose,path] of Object.entries(sprites))this.load.image(this.skin(pose),path);
  }

  create():void {
    const cam=this.cameras.main;
    cam.setBounds(0,0,W,H).setBackgroundColor('#155d67').setZoom(1.7);
    this.createSea();
    this.add.image(0, EMERALD_LAND_TOP,key('coast')).setOrigin(0)
      .setDisplaySize(EMERALD_LAND_WIDTH,H-EMERALD_LAND_TOP).setDepth(4);
    for(const [i,p] of SHORE_SCENIC_PALMS.entries()){
      this.groundShadow(p,49,21);
      const sprite=this.art(p,'palm',132 + (i*37)%57,.55);
      sprite.setFlipX(i%3===0).setTint(i%2?0xede9bd:0xf5edca);
    }
    for(const [i,p] of SHORE_SCENIC_BUSHES.entries())this.art(p,'bush-cut',36+i%3*7).setTint(0xdbdfad);
    this.trees=SHORE_PALMS.map((point,i)=>{
      this.groundShadow(point,53,24);
      const art=this.art(point,'palm',176,.55);
      const notch=this.add.graphics().setDepth(point.y+1);
      const tree:TreeRender={art,notch};
      this.paintTree(i,tree);
      return tree;
    });
    this.brushes=SHORE_BUSHES.map((p,i)=>{
      this.groundShadow(p,55,18);
      return this.art(p,this.run.fibers[i]?'bush-cut':'bush-fiber',66);
    });
    this.groundShadow(WRECK,151,72,0.18);
    this.art(WRECK,'wreck',113);
    this.createDeposits();

    this.dock=this.add.graphics().setDepth(6);
    this.halo=this.add.ellipse(0,0,45,17).setStrokeStyle(2,0xffedb2,.8).setDepth(7).setVisible(false);
    this.refreshDock();

    const start=this.returning&&this.run.complete?{x:RAFT_SITE.x-70,y:RAFT_SITE.y+16}:SHORE_START;
    this.player=this.add.sprite(start.x,start.y,this.skin('side'));
    this.shadow=this.groundShadow(start,35,13,.4);
    this.pose('side');
    this.player.setDepth(this.player.y+1);
    this.createWalkAnimations();
    cam.startFollow(this.player,true,.12,.12).centerOn(this.player.x,this.player.y);
    cam.fadeIn(430,18,57,51);

    const playerData=characters.find(c=>c.id===this.characterId)??characters[0];
    this.ui=createPlayableUi(this,this.characterId,playerData.name,getVillageProgress().energy,{carpetOwned:false});
    this.ui.updateStatus('MAR ESMERALDA · LA ORILLA');
    const text=(x:number,y:number,style:Phaser.Types.GameObjects.Text.TextStyle)=>{
      const txt=this.add.text(x,y,'',style).setOrigin(.5).setScrollFactor(0).setDepth(1250);
      this.ui.showOnUiCamera(txt); return txt;
    };
    this.hint=text(960,1006,{
      fontFamily:FONT,fontSize:'32px',color:'#fff5da',backgroundColor:'#123434ec',align:'center',
      padding:{x:22,y:12},wordWrap:{width:1080}
    }).setVisible(false);
    this.ledger=text(960,142,{
      fontFamily:FONT,fontSize:'26px',color:'#fff1d2',backgroundColor:'#123434de',align:'center',
      padding:{x:16,y:8}
    }).setVisible(false);
    this.completion=text(960,262,{
      fontFamily:FONT,fontSize:'44px',fontStyle:'bold',color:'#f9e4a5',align:'center',
      backgroundColor:'#103b3aed',padding:{x:28,y:14},stroke:'#173335',strokeThickness:4
    }).setVisible(false);
    const actionLabel=registerTouchControl(this.add.text(1710,raisedTouchY(964),'ACCIÓN',{
      fontFamily:'Arial',fontSize:'22px',color:'#fff5db',fontStyle:'bold',stroke:'#183431',strokeThickness:5
    }).setOrigin(.5).setScrollFactor(0).setDepth(1251));
    this.ui.showOnUiCamera(actionLabel);

    const keyboard=this.input.keyboard!;
    this.cursors=keyboard.createCursorKeys();
    const press=(event:KeyboardEvent)=>{if(!event.repeat)this.actionQueued=true;};
    keyboard.on('keydown-SPACE',press);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>keyboard.off('keydown-SPACE',press));
    this.events.on(Phaser.Scenes.Events.WAKE,this.clearInput,this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.events.off(Phaser.Scenes.Events.WAKE,this.clearInput,this));
    this.updateHud();
  }

  update(time:number,delta:number):void {
    const touch=this.ui.consumeShootRequest();
    this.waterPaint.tilePositionX=time*.005;
    this.waterPaint.tilePositionY=time*.003;
    this.oceanNoise.tilePositionX=time*.014;
    this.oceanNoise.tilePositionY=time*.007;
    if(time>=this.nextWave){
      this.drawWaves(time);
      this.nextWave=time+80;
    }
    if(this.embarking)return;
    const action=this.actionQueued||touch;
    this.actionQueued=false;
    if(action&&time>=this.activeUntil)this.performAction(time);
    if(this.embarking)return;
    const d=this.ui.touchDirections;
    const dx=Number(this.cursors.right.isDown||d.right)-Number(this.cursors.left.isDown||d.left);
    const dy=Number(this.cursors.down.isDown||d.down)-Number(this.cursors.up.isDown||d.up);
    if((dx||dy)&&time>=this.activeUntil){
      this.face(dx,dy);
      const dist=speed*Math.min(50,delta)/1000/Math.hypot(dx,dy);
      const moved = this.walk(dx*dist,dy*dist);
      if(moved==='push')this.pose(`push-${this.facing}-0${Math.floor(time/135)%2+1}`);
      else if(moved==='walk')this.player.anims.play(this.skin('walk-'+this.facing),true);
      else this.pose(this.facing);
    }else if(time>=this.activeUntil)this.pose(this.facing);
    this.player.setDepth(this.player.y+1);
    this.shadow.setPosition(this.player.x,this.player.y-1).setDepth(this.player.y-.5);
    if(this.halo.visible)this.halo.setAlpha(.73+Math.sin(time/185)*.20);
    this.updateHud();
  }

  private clearInput():void{
    this.actionQueued=false;
    for(const k of Object.values(this.cursors))k.reset();
    for(const d of ['left','right','up','down'] as const)this.ui.touchDirections[d]=false;
    this.ui.consumeShootRequest();
  }

  private createSea():void{
    this.add.rectangle(W/2,H/2,W,H,0x195d67).setDepth(0);
    // Faded contour bands describe sand below the water, but the live
    // painterly tile above them breaks the flat-color treatment.
    const shallows=this.add.graphics().setDepth(1);
    const shoreStart=EMERALD_LAND_TOP+190;
    const contour=(extra:number,color:number,alpha:number)=>{
      const points:Phaser.Math.Vector2[]=[new Phaser.Math.Vector2(-400,shoreStart-extra*.54)];
      for(let y=shoreStart;y<=H+12;y+=10)
        points.push(new Phaser.Math.Vector2(shoreCoastX(Math.min(H,y))+extra,y-extra*.54));
      points.push(new Phaser.Math.Vector2(shoreCoastX(H)+extra,H+240),new Phaser.Math.Vector2(-400,H+240));
      shallows.fillStyle(color,alpha).fillPoints(points,true,true);
    };
    for(let i=0;i<30;i++){
      const n=i/29;
      const color=Phaser.Display.Color.GetColor(
        45+n*75,126+n*57,129+n*39
      );
      contour(486-i*15.3,color,.12+n*.02);
    }
    this.waterPaint=this.add.tileSprite(W/2,H/2,W,H,'emerald-painterly-sea').setDepth(2)
      .setAlpha(.61).setTileScale(1.05,1.05);
    const k='emerald-water-ripples';
    if(!this.textures.exists(k)){
      const tex=this.textures.createCanvas(k,512,512)!;
      const ctx=tex.context;
      let seed=19; const next=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
      for(let i=0;i<160;i++){
        const x=next()*512,y=next()*512,length=6+next()*33;
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+length*.62,y+(next()-.5)*8,x+length,y-4);
        ctx.strokeStyle=i%4===0?`rgba(212,254,232,${.16+next()*.14})`:`rgba(130,223,203,${.06+next()*.09})`;
        ctx.lineWidth=i%4===0?1.8:1;ctx.stroke();
      }
      tex.refresh();
    }
    this.oceanNoise=this.add.tileSprite(W/2,H/2,W,H,k).setDepth(2.2).setAlpha(.50);
    this.waves=this.add.graphics().setDepth(3);
    this.drawWaves(0);
  }

  private drawWaves(time:number):void{
    this.waves.clear();
    const first=EMERALD_LAND_TOP+205;
    const spray:Array<{x:number;y:number;alpha:number}>=[];
    for(let i=0;i<3;i++){
      const advance=(time*.018+i*17)%54;
      const outward=6+advance;
      // Break rollers into unequal lengths with irregular humps. Long,
      // interleaved shoaling threads remain porous instead of painted rails.
      let open=false;
      for(let y=first;y<=H+25;y+=6){
        const edge=shoreCoastX(Math.min(y,H));
        const shape=Math.sin(y*.035+i*2.7+time*.0016)+.52*Math.cos(y*.071-time*.0013+i);
        const lengthEnvelope=.51+.49*Math.sin(y*.013+i*1.6+time*.0009);
        const visible=shape>-.46 && lengthEnvelope>.09;
        const x=edge+outward+Math.sin(y*.048-time*.004+i)*4.5;
        const ay=y-outward*.48;
        if(!visible){if(open){this.waves.strokePath();open=false;}continue;}
        if(!open){
          this.waves.lineStyle(i===0?2.8:1.55,i===0?0xffffeb:0xd9f8e9,
            (.49+i*.035)*(1-advance/58)*(.55+.45*lengthEnvelope));
          this.waves.beginPath().moveTo(x,ay);
          open=true;
        }else this.waves.lineTo(x,ay);
        if(i===0 && shape>1.08 && y%18===first%18){
          spray.push({x:x+2,y:ay,alpha:.38*(1-advance/58)});
        }
      }
      if(open)this.waves.strokePath();
    }
    for(const p of spray)this.waves.fillStyle(0xeaffeb,p.alpha).fillEllipse(p.x,p.y,5,2);
  }

  private art(p:ShorePoint,asset:ShoreAsset,height:number,anchor=.5):Phaser.GameObjects.Image{
    const img=this.add.image(p.x,p.y,key(asset)).setOrigin(anchor,1).setDepth(p.y);
    return this.resize(img,asset,height,anchor);
  }
  private resize(img:Phaser.GameObjects.Image,asset:ShoreAsset,height:number,anchor=.5):Phaser.GameObjects.Image{
    img.setTexture(key(asset)).setOrigin(anchor,1);
    const frame=img.frame;
    return img.setDisplaySize(height*frame.realWidth/frame.realHeight,height);
  }
  private groundShadow(p:ShorePoint,width:number,height:number,alpha=.27):Phaser.GameObjects.Ellipse{
    return this.add.ellipse(p.x+4,p.y,width,height,0x1b2411,alpha).setDepth(p.y-.7);
  }
  private showWorld<T extends Phaser.GameObjects.GameObject>(object:T):T{
    if(this.cameras.cameras.length>1)this.ui?.ignoreWorldObject(object);
    return object;
  }

  private paintTree(id:number,t:TreeRender):void{
    const p=SHORE_PALMS[id],state=this.run.palms[id];
    if(state.hits>=3)this.resize(t.art,'stump',48,.48);
    else this.resize(t.art,state.hits>0?'palm-notched':'palm',176,.55);
    t.notch.clear();
    if(state.hits>0&&state.hits<3){
      t.notch.fillStyle(0xd0a76a,1).fillTriangle(p.x+7,p.y-22,p.x+20,p.y-26,p.x+20,p.y-17);
      if(state.hits===2)t.notch.fillStyle(0xf4cc89,1).fillTriangle(p.x+1,p.y-21,p.x+20,p.y-27,p.x+20,p.y-14);
    }
    if(state.log&&!state.delivered){
      const image=t.log??=this.showWorld(this.art(state.log,'log',43));
      image.setOrigin(.5,.53).setPosition(state.log.x,state.log.y).setDepth(state.log.y);
    }
    if(state.hits>=3&&!state.fronds&&!t.leaves)t.leaves=this.showWorld(this.art(frondSpot(id),'fronds',40));
  }

  private createDeposits():void{
    if(!this.run.hatchet)this.deposits.set('hatchet',this.art(HATCHET,'hatchet',51));
    if(!this.run.mast)this.deposits.set('mast',this.art(MAST,'mast',89).setAngle(20));
    if(!this.run.oar)this.deposits.set('oar',this.art(OAR,'oar',50));
  }

  private refreshDock():void{
    const phase=shoreRaftPhase(this.run),n=shoreLogsDelivered(this.run);
    this.dock.clear();
    if(phase<4){
      this.dock.lineStyle(2,0x987349,.55).strokeEllipse(RAFT_SITE.x,RAFT_SITE.y,173,118);
      this.dock.lineStyle(1,0xfce6b2,.65).strokeEllipse(RAFT_SITE.x,RAFT_SITE.y,160,103);
      this.dock.fillStyle(0x9b7c4c,.13).fillEllipse(RAFT_SITE.x,RAFT_SITE.y,164,103);
      for(const [dx,dy] of [[-67,-34],[66,-34],[-67,34],[66,34]]){
        this.dock.fillStyle(0xa27b48,.9).fillCircle(RAFT_SITE.x+dx,RAFT_SITE.y+dy,4);
      }
    }
    if(phase>0){
      const asset=`raft-${phase}` as ShoreAsset;
      const raft=this.raft??=this.showWorld(this.art({x:RAFT_SITE.x,y:RAFT_SITE.y+39},asset,100));
      // Approved sheets are proportionate relative to the front edge. The deck
      // does not change size when mast or sail are attached.
      this.resize(raft,asset,[0,108,111,118,113,149,154][phase]);
      raft.setDepth(RAFT_SITE.y+39);
    }
    if(n===4&&!this.run.tied){
      if(!this.looseFourth){
        this.looseFourth=this.showWorld(this.art({x:RAFT_SITE.x+48,y:RAFT_SITE.y+28},'log',30))
          .setAngle(-27).setDepth(RAFT_SITE.y+40);
      }
    }else{
      this.looseFourth?.destroy();this.looseFourth=undefined;
    }
    if(shoreFibers(this.run)>0&&!this.run.tied){
      if(!this.ropeCoil)this.ropeCoil=this.showWorld(this.art({x:RAFT_SITE.x-70,y:RAFT_SITE.y+27},'rope',33));
    }else{
      this.ropeCoil?.destroy();this.ropeCoil=undefined;
    }
  }

  private target():{action:Action;point:ShorePoint}|undefined{
    const p=this.player;
    const c:Array<{action:Action;point:ShorePoint;distance:number;priority:number}>=[];
    const near=(action:Action,point:ShorePoint,range=SHORE_RESOURCE_RANGE,priority=0)=>{
      const distance=shoreDistance(p,point);
      if(distance<=range)c.push({action,point,distance,priority});
    };
    // Dock action never grabs a neighboring log, and nearby materials beat scenery.
    near({kind:'build'},RAFT_SITE,112,2);
    if(!this.run.hatchet)near({kind:'hatchet'},HATCHET,65);
    if(!this.run.mast)near({kind:'mast'},MAST,59);
    if(!this.run.oar)near({kind:'oar'},OAR,59);
    this.run.palms.forEach((state,id)=>{
      if(state.hits<3)near({kind:'palm',id},SHORE_PALMS[id],SHORE_INTERACT_RANGE,1);
      else if(!state.fronds)near({kind:'fronds',id},frondSpot(id),62);
      if(state.log&&!state.delivered)near({kind:'log',id},state.log,68,4);
    });
    this.run.fibers.forEach((done,id)=>{if(!done)near({kind:'fiber',id},SHORE_BUSHES[id],68);});
    return c.sort((a,b)=>a.priority-b.priority||a.distance-b.distance)[0];
  }

  private performAction(time:number):void{
    const hit=this.target();if(!hit)return;
    const {action,point}=hit;
    if(action.kind==='palm'){
      if(!this.run.hatchet){this.say('Necesitas un hacha para cortar el tronco. Busca cerca del sendero.');return;}
      this.hitPalm(action.id,time);
    }else if(action.kind==='build'){
      if(this.run.complete){this.embark();return;}
      const step=buildShoreRaft(this.run);
      if(!step){this.say(this.buildPrompt());return;}
      this.refreshDock();
      this.activeUntil=time+290;
      this.woodChips(RAFT_SITE,step==='sail'?0x9cc26b:0xdebb78);
      this.say(step==='tie'?'Cuatro troncos, tres cuerdas. ¡La plataforma está atada!'
        :step==='rig'?'Mástil erguido y remo colocado. Solo queda la vela.'
        :'¡Balsa terminada! Pulsa Espacio o ✦ para embarcar.',step==='sail'?6500:2400);
      if(step==='sail'){
        this.cameras.main.flash(390,190,228,168,false);
        this.completion.setText('BALSA TERMINADA').setAlpha(1).setVisible(true);
        this.tweens.add({targets:this.completion,alpha:0,delay:2600,duration:900,onComplete:()=>this.completion.setVisible(false)});
      }
    }else if(action.kind==='log'){
      const state=this.run.palms[action.id];
      const origin=findClearShoreLogSpot(this.run,action.id);
      if(!state.log||!origin||shoreDistance(origin,state.log)<36)return;
      // Rescue keeps all four finite logs obtainable after a cramped push;
      // no new log is minted, and a delivered one can never return.
      state.log=origin;
      const image=this.trees[action.id].log;
      if(image){
        image.setPosition(origin.x,origin.y).setDepth(origin.y).setAlpha(.3);
        this.tweens.add({targets:image,alpha:1,duration:280});
      }
      this.say('Tronco devuelto al claro. Empújalo hacia la zona de montaje.');
    }else{
      const id='id' in action?action.id:0;
      if(!collectShoreSupply(this.run,action.kind,id))return;
      if(action.kind==='fronds'){this.trees[id].leaves?.destroy();this.trees[id].leaves=undefined;}
      else if(action.kind==='fiber'){
        this.resize(this.brushes[id],'bush-cut',52);
        this.woodChips(point,0xb7d17d);
        this.refreshDock();
      }else{
        this.deposits.get(action.kind)?.destroy();this.deposits.delete(action.kind);
      }
      this.say(action.kind==='hatchet'?'Hacha recogida. Cada palmera necesita tres golpes.'
        :action.kind==='mast'?'Has recuperado un palo recto para el mástil.'
        :action.kind==='oar'?'Remo recuperado del naufragio.'
        :action.kind==='fiber'?`Fibra recogida · ${shoreFibers(this.run)}/3 cuerdas`
        :`Hojas de palma · ${shoreFronds(this.run)}/4 para la vela`);
    }
  }

  private hitPalm(id:number,time:number):void{
    const hit=chopShorePalm(this.run,id);
    if(!hit)return;
    const p=SHORE_PALMS[id],v={x:p.x-this.player.x,y:p.y-this.player.y};
    this.face(v.x,v.y);this.pose(`push-${this.facing}-01`);
    this.activeUntil=time+(hit===3?650:300);
    const length=Math.hypot(v.x,v.y)||1;
    const swing=this.showWorld(this.art({x:this.player.x+v.x/length*24,y:this.player.y+v.y/length*13-23},'hatchet',34))
      .setOrigin(.5,.77).setDepth(this.player.depth+1).setAngle(-65);
    this.tweens.add({targets:swing,angle:71,duration:190,ease:'Quad.easeIn',onComplete:()=>swing.destroy()});
    const tree=this.trees[id];
    this.time.delayedCall(150,()=>{
      this.woodChips({x:p.x,y:p.y-20},0xd8ad68);
      if(hit===3){
        this.resize(tree.art,'palm-fall',157,.12);
        tree.art.setAngle(-14);
        tree.notch.clear();
        this.tweens.add({targets:tree.art,angle:32,duration:430,ease:'Cubic.easeIn',onComplete:()=>{
          tree.art.setAngle(0);this.paintTree(id,tree);
          this.say('Palmera caída. Recoge las hojas y empuja el tronco al arenal.',2500);
        }});
      }else{
        this.paintTree(id,tree);
        const x=tree.art.x;
        this.tweens.add({targets:tree.art,x:x+3,yoyo:true,repeat:1,duration:55,onComplete:()=>tree.art.x=x});
        this.say(`Palmera · ${hit}/3 golpes`,550);
      }
    });
  }

  private woodChips(p:ShorePoint,color:number):void{
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2;
      const chip=this.showWorld(this.add.rectangle(p.x,p.y,5-(i%3),3,color,.88).setDepth(p.y+3).setAngle(i*30));
      this.tweens.add({targets:chip,x:p.x+Math.cos(a)*(13+i*3),y:p.y+Math.sin(a)*24-13,
        alpha:0,angle:i*106,duration:430,onComplete:()=>chip.destroy()});
    }
  }

  private walk(dx:number,dy:number):'walk'|'push'|undefined{
    const obstacles=shoreObstacles(this.run);
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3));
    let moved=false,pushed=false;
    for(let i=0;i<n;i++)for(const [x,y] of [[dx/n,0],[0,dy/n]]){
      if(!x&&!y)continue;
      let point={x:this.player.x+x,y:this.player.y+y};
      if(!shoreGround(point)||shoreBlocked(point,obstacles))continue;
      const log=this.run.palms.findIndex(o=>o.log&&!o.delivered&&shoreLogHits(point,o.log));
      if(log>=0){
        const palm=this.run.palms[log],old=palm.log!;
        const nx=x*pushSpeed/speed,ny=y*pushSpeed/speed;
        const next={x:old.x+nx,y:old.y+ny};
        if(!canMoveShoreLog(this.run,log,next,obstacles))continue;
        palm.log=next;
        point={x:this.player.x+nx,y:this.player.y+ny};
        const image=this.trees[log].log;
        image?.setPosition(next.x,next.y).setDepth(next.y);
        pushed=true;
        if(deliverShoreLog(this.run,log)){
          this.trees[log].log=undefined;
          if(image)this.tweens.add({targets:image,x:RAFT_SITE.x,y:RAFT_SITE.y,alpha:0,duration:230,onComplete:()=>image.destroy()});
          this.refreshDock();
          this.say(`Troncos en el arenal · ${shoreLogsDelivered(this.run)}/4`,1850);
        }
      }
      if(shoreRaftPhase(this.run)>0&&Math.abs(point.x-RAFT_SITE.x)<53&&Math.abs(point.y-RAFT_SITE.y)<32)continue;
      this.player.setPosition(point.x,point.y);moved=true;
    }
    return pushed?'push':moved?'walk':undefined;
  }

  private buildPrompt():string{
    const step=nextShoreBuildStep(this.run),n=shoreLogsDelivered(this.run);
    if(this.run.complete)return 'Balsa lista · Espacio / ✦: embarcar';
    if(step==='tie')return 'Espacio / ✦: trenzar las 3 cuerdas y atar los troncos';
    if(step==='rig')return 'Espacio / ✦: montar el mástil y preparar el remo';
    if(step==='sail')return 'Espacio / ✦: tejer y montar la vela';
    if(n<4)return `Arenal de montaje · empuja los cuatro troncos hasta aquí (${n}/4)`;
    if(!this.run.tied)return `Busca fibra en los arbustos para las cuerdas · ${shoreFibers(this.run)}/3`;
    if(!this.run.rigged)return 'Busca el mástil y el remo entre los restos del naufragio.';
    return `Recoge hojas de las palmeras cortadas para la vela · ${shoreFronds(this.run)}/4`;
  }

  private updateHud():void{
    this.ui.updateUtilityItems(this.run.complete ? {} : {
      hatchet: this.run.hatchet,
      'raft-leaf': shoreFronds(this.run),
      'raft-fiber': this.run.tied ? 0 : shoreFibers(this.run),
      'raft-mast': !this.run.rigged && this.run.mast,
      'raft-oar': !this.run.rigged && this.run.oar
    });
    const near=this.target();
    let message='';
    if(this.notice&&this.time.now<this.noticeUntil)message=this.notice;
    else if(near){
      const a=near.action;
      if(a.kind==='palm')message=this.run.hatchet
        ? `Espacio / ✦: cortar palmera (${this.run.palms[a.id].hits}/3)`
        : 'Palmera · necesitas el hacha del sendero';
      else if(a.kind==='build')message=this.buildPrompt();
      else if(a.kind==='log'){
        const log=this.run.palms[a.id].log!,reset=findClearShoreLogSpot(this.run,a.id);
        message='Empuja el tronco con las flechas o la cruceta'+
          (reset&&shoreDistance(reset,log)>=36?' · Espacio: recolocar':'');
      }
      else message='Espacio / ✦: '+({hatchet:'recoger hacha',mast:'recuperar mástil',oar:'recuperar remo',
        fronds:'recoger hojas',fiber:'recoger fibra vegetal'})[a.kind];
    }
    if(message!==this.hint.text)this.hint.setText(message).setVisible(!!message);
    const nearDock=near?.action.kind==='build';
    const ledgerText=nearDock
      ? `Troncos ${shoreLogsDelivered(this.run)}/4   ·   Fibra ${shoreFibers(this.run)}/3   ·   Hojas ${shoreFronds(this.run)}/4   ·   Mástil ${this.run.mast?'✓':'–'}   ·   Remo ${this.run.oar?'✓':'–'}`
      :'';
    if(this.ledger.text!==ledgerText)this.ledger.setText(ledgerText).setVisible(!!ledgerText);
    const highlight=near&&['hatchet','fiber','fronds','mast','oar'].includes(near.action.kind);
    this.halo.setVisible(!!highlight);
    if(highlight)this.halo.setPosition(near.point.x,near.point.y+5);
  }

  private embark():void{
    if(this.embarking||!this.run.complete)return;
    this.embarking=true;
    this.clearInput();
    this.say('Embarcando en la balsa…',1800);
    this.updateHud();
    const deck={x:RAFT_SITE.x-6,y:RAFT_SITE.y+7};
    this.face(deck.x-this.player.x,deck.y-this.player.y);
    this.player.setDepth(RAFT_SITE.y+100).play(this.skin('walk-'+this.facing),true);
    this.tweens.add({
      targets:this.player,x:deck.x,y:deck.y,duration:410,ease:'Sine.easeInOut',
      onUpdate:()=>this.shadow.setPosition(this.player.x,this.player.y).setDepth(RAFT_SITE.y+98),
      onComplete:()=>{
        this.pose(this.facing);
        const cam=this.cameras.main;
        cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>
          this.scene.start('EmeraldVoyageScene',{characterId:this.characterId}));
        cam.fadeOut(380,14,57,56);
      }
    });
  }

  private say(message:string,duration=2100):void{
    this.notice=message;this.noticeUntil=this.time.now+duration;
  }
  private face(x:number,y:number):void{
    this.facing=Math.abs(x)>Math.abs(y)?'side':y<0?'up':'down';
    this.player.setFlipX(this.facing==='side'&&x<0);
  }
  private skin(pose:string):string{return `shore-player-${this.characterId}-${pose}`;}
  private pose(pose:string):void{
    this.player.anims.stop();
    const size=64*getCharacterDisplayScale(this.characterId);
    this.player.setTexture(this.skin(pose)).setDisplaySize(size,size).setOrigin(.5,.94);
  }
  private createWalkAnimations():void{
    for(const facing of ['side','up','down'] as const){
      const animation=this.skin('walk-'+facing);
      if(!this.anims.exists(animation))this.anims.create({key:animation,repeat:-1,frameRate:8,
        frames:[facing+'1',facing,facing+'2',facing].map(pose=>({key:this.skin(pose)}))});
    }
  }
}
