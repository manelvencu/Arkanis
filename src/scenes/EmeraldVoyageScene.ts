import { createMagicTouchButton, setMagicTouchState } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { onTouchControlsHidden, registerTouchControl } from '../touchControlVisibility';
import { paintLitBuoy } from '../voyageMarkers';
import * as Phaser from 'phaser';
import { getAdventureLives, loseAdventureLife } from '../adventureLives';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { claimCoins } from '../coinWallet';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';
import { createEmeraldRaft, preloadEmeraldRaft } from '../emeraldRaftVisual';
import { EMERALD_LAND_TOP, EMERALD_LAND_WIDTH, shoreCoastX } from '../emeraldShore';
import {
  VOYAGE_WIDTH as W, VOYAGE_HEIGHT as H, VOYAGE_LAUNCH, EAST_SEAL, WEST_SEAL, REFUGE,
  SANCTUARY_MOORING, ISLAND_MOORING, EAST_ISLET, WEST_ISLET, REFUGE_ISLET, SANCTUARY_ISLET, LOST_ISLAND,
  VOYAGE_REEFS, WIND_ZONE, FINAL_SQUALL, CURRENT_BANDS, WHIRLPOOLS, VOYAGE_SITES, distance, claimSeaSeal,
  createBoat, createSeaEnemies, seaCurrent, seaBarrierFlow, sailStep, stepSeaEnemies,
  nearestSeaSite, voyageProgressFor, voyageSealCount, sanctuaryUnlocked, islandUnlocked,
  type BoatState, type SeaEnemy, type SeaPoint, type SeaSite, type VoyageProgress
} from '../emeraldVoyage';

const ART = ['islet','refuge','island','rock','reef','ridge','serpent','serpent-diving','whirlpool','seal-east','seal-west','buoy','chest','mist'] as const;
const t = (id:string) => 'emerald-voyage-'+id;
const SEA_ZOOM = 1.16;
const SEAL_RANGE = 118;
const FOG_RANGE = 92;
const LOOT_AMOUNT = 6;
type SeaSprite = Phaser.GameObjects.Image;
type SeaMarker = { image: SeaSprite; lantern: Phaser.GameObjects.Graphics; badge: SeaSprite|null; baseY:number; position:SeaPoint };
interface EmergencyExit { scene:string; opts:Record<string,unknown> }

export class EmeraldVoyageScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private progress!:VoyageProgress;
  private boat!:BoatState;
  private raft!:ReturnType<typeof createEmeraldRaft>;
  private cameraTarget!:Phaser.GameObjects.Zone;
  private enemyStates!:SeaEnemy[];
  private enemies:SeaSprite[]=[];
  private vortices:SeaSprite[]=[];
  private fog:SeaSprite[]=[];
  private markers=new Map<SeaSite, SeaMarker>();
  private ui!:PlayableUiController;
  private aid!:Phaser.GameObjects.Text;
  private compass!:Phaser.GameObjects.Text;
  private sailButton!:Phaser.GameObjects.Image;
  private sailLabel!:Phaser.GameObjects.Text;
  private sailButtonPressed=false;
  private mapOverlay!:Phaser.GameObjects.Container;
  private message='';
  private messageUntil=0;
  private currents!:Phaser.GameObjects.Graphics;
  private water!:Phaser.GameObjects.TileSprite;
  private ripples!:Phaser.GameObjects.TileSprite;
  private nextPaint=0;
  private controls!:Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?:Record<'up'|'down'|'left'|'right',Phaser.Input.Keyboard.Key>;
  private askedAction=false;
  private askedMap=false;
  private askedSail=false;
  private askedTouchSail=false;
  private mapOpen=false;
  private ending=false;
  private returning=false;
  private timeAtLastHit=-10000;
  private navTime=0;
  private status='';
  private chest?:SeaSprite;

  constructor(){super('EmeraldVoyageScene');}

  init(data:{characterId?:CharacterId;returnFromSanctuary?:boolean;startAt?:'sanctuary'|'refuge'}={}):void{
    this.characterId=data.characterId??'tiana';
    this.progress=voyageProgressFor(getVillageProgress());
    this.returning=data.returnFromSanctuary??false;
    this.boat=createBoat(this.returning||data.startAt==='sanctuary'?SANCTUARY_MOORING:data.startAt==='refuge'?REFUGE:VOYAGE_LAUNCH);
    this.enemyStates=createSeaEnemies();
    this.enemies=[];this.vortices=[];this.fog=[];this.markers.clear();this.chest=undefined;
    this.message='';this.messageUntil=this.navTime=this.nextPaint=0;
    this.timeAtLastHit=-10000;
    this.askedAction=this.askedMap=this.askedSail=this.askedTouchSail=this.mapOpen=this.ending=false;
    this.status='';
  }

  preload():void {
    preloadPlayableUiAssets(this,true);
    preloadEmeraldRaft(this,this.characterId);
    for(const id of ART)this.load.image(t(id),'./assets/world/emerald-voyage/'+id+'.webp');
    this.load.image(t('water'),'./assets/world/emerald-shore/sea.webp');
    this.load.image(t('coast'),'./assets/world/emerald-shore/coast.webp');
    this.load.image(t('palm'),'./assets/world/emerald-shore/palm.webp');
    this.load.image(t('temple'),'./assets/world/emerald-sanctuary/temple-exterior.webp');
  }

  create():void {
    this.createMaritimeBackdrop();
    this.createLandmarks();
    this.cameraTarget=this.add.zone(this.boat.x,this.boat.y,1,1);
    this.raft=createEmeraldRaft(this,this.characterId,this.boat.x,this.boat.y);
    this.raft.container.setDepth(28);
    this.raft.render(this.boat.heading,false,this.boat.sail,0);
    const cam=this.cameras.main;
    cam.setBounds(0,0,W,H).setBackgroundColor('#155d67').setZoom(SEA_ZOOM)
      .startFollow(this.cameraTarget,true,.12,.12).centerOn(this.boat.x,this.boat.y);
    cam.fadeIn(520,25,76,75);
    const player=characters.find(c=>c.id===this.characterId)??characters[0];
    this.ui=createPlayableUi(this,this.characterId,player.name,getVillageProgress().energy,{carpetOwned:false});
    this.createControls();
    this.say(this.returning&&getVillageProgress().seaFragmentObtained
      ?'El fragmento está a salvo. Cruza el último temporal hacia la niebla del nordeste.'
      :this.returning&&sanctuaryUnlocked(this.progress)
        ?'Conservas los dos sellos. Puedes volver a entrar en el Santuario cuando quieras.'
        :'Busca los dos sellos de marea. Abre el mapa (M) para orientarte.',5300);
    this.refreshHud();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{this.ending=true;});
  }

  update(_time:number,delta:number):void {
    if(this.ending)return;
    const touch=this.ui.consumeShootRequest();
    const ask=this.askedAction||touch;
    this.askedAction=false;
    if(this.askedMap){
      this.askedMap=false;
      this.toggleMap();
    }
    const sailRequested=this.askedSail||this.askedTouchSail;
    this.askedSail=this.askedTouchSail=false;
    if(this.mapOpen)return;
    if(sailRequested)this.toggleSail();
    const dt=Math.min(.058,delta/1000);
    this.navTime+=dt*1000;
    const seconds=this.navTime/1000;
    const d=this.ui.touchDirections;
    const active=(key:'left'|'right'|'up'|'down')=> Boolean(d[key]||this.controls?.[key]?.isDown||this.wasd?.[key]?.isDown);
    const ix=Number(active('right'))-Number(active('left')), iy=Number(active('down'))-Number(active('up'));
    const next=sailStep(this.boat,ix,iy,dt,seconds);
    if(next.hurt==='reef')this.damage(10,'¡Arrecife! Baja la vela para maniobrar con más precisión.');
    else if(next.hurt==='whirlpool')this.damage(18,'¡El remolino tira de la balsa! Baja la vela y rema hacia fuera.');
    if(this.ending)return;
    if(stepSeaEnemies(this.enemyStates,this.boat,seconds,dt))
      this.damage(16,'¡Serpiente marina! Las rocas y los refugios cortan la persecución.');
    if(this.ending)return;
    this.cameraTarget.setPosition(this.boat.x,this.boat.y);
    this.raft.setPosition(this.boat.x,this.boat.y);
    this.raft.render(this.boat.heading,next.moving,this.boat.sail,seconds);
    this.animateWorld(seconds);
    if(distance(this.boat,ISLAND_MOORING)<FOG_RANGE && islandUnlocked(getVillageProgress().seaFragmentObtained)) {
      this.enterFog();
      return;
    }
    if(ask)this.interact();
    this.refreshHud();
  }

  private createControls():void {
    const keyboard=this.input.keyboard;
    if(keyboard){
      this.controls=keyboard.createCursorKeys();
      this.wasd=keyboard.addKeys({up:'W',down:'S',left:'A',right:'D'}) as typeof this.wasd;
      const bind=(key:string,fn:()=>void)=>{
        const callback=(e:KeyboardEvent)=>{if(!e.repeat)fn();};
        keyboard.on('keydown-'+key,callback);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>keyboard.off('keydown-'+key,callback));
      };
      bind('SPACE',()=>this.askedAction=true);
      bind('M',()=>this.askedMap=true);
      bind('V',()=>this.askedSail=true);
      bind('ESC',()=>{if(this.mapOpen)this.askedMap=true;});
    }
    const show=<T extends Phaser.GameObjects.GameObject>(object:T):T=>{this.ui.showOnUiCamera(object);return object;};
    const button=(x:number,y:number,title:string)=>show(this.add.text(x,y,title,{
      fontFamily:'Arial',fontSize:'24px',fontStyle:'bold',color:'#e4ffeb',
      backgroundColor:'#10333adb',padding:{x:16,y:10}
    }).setOrigin(.5).setScrollFactor(0).setDepth(1250).setInteractive({useHandCursor:true}));
    button(960,144,'MAPA · M').on('pointerdown',()=>this.askedMap=true);
    this.sailButtonPressed=false;
    this.sailButton=show(createMagicTouchButton(this,1690,raisedTouchY(681),112,this.boat.sail?'sail':'row')
      .setScrollFactor(0).setDepth(1250));
    this.sailLabel=show(this.add.text(1690,raisedTouchY(751),'',{
      fontFamily:'Arial',fontSize:'22px',fontStyle:'bold',color:'#fff4d3',stroke:'#1b303a',strokeThickness:5
    }).setOrigin(.5).setScrollFactor(0).setDepth(1250));
    this.sailButton.on('pointerdown',()=>{this.sailButtonPressed=true;this.askedTouchSail=true;});
    const releaseSail=()=>{this.sailButtonPressed=false;setMagicTouchState(this.sailButton,this.boat.sail?'sail':'row',false);};
    registerTouchControl(this.sailLabel);
    onTouchControlsHidden(this, () => { this.askedTouchSail=false; releaseSail(); });
    this.sailButton.on('pointerup',releaseSail).on('pointerupoutside',releaseSail).on('pointerout',releaseSail);
    this.compass=show(this.add.text(960,214,'',{
      fontFamily:'Georgia',fontSize:'27px',color:'#fff4c9',stroke:'#0b343b',strokeThickness:6
    }).setOrigin(.5).setScrollFactor(0).setDepth(1229));
    this.aid=show(this.add.text(960,996,'',{
      fontFamily:'Georgia',fontSize:'30px',color:'#fff4d3',
      backgroundColor:'#10252ded',padding:{x:24,y:12},wordWrap:{width:1050},align:'center'
    }).setOrigin(.5).setScrollFactor(0).setDepth(1250));
    show(registerTouchControl(this.add.text(1710,raisedTouchY(955),'ACCIÓN',{
      fontFamily:'Arial',fontSize:'22px',fontStyle:'bold',color:'#fff4d3',stroke:'#1b303a',strokeThickness:5
    }).setOrigin(.5).setScrollFactor(0).setDepth(1250)));
  }

  private createMaritimeBackdrop():void {
    this.add.rectangle(W/2,H/2,W,H,0x195d67).setDepth(0);
    const depth=this.add.graphics().setDepth(1);
    const shallow=(offset:number,color:number,alpha:number)=>{
      const points:Phaser.Math.Vector2[]=[new Phaser.Math.Vector2(-400,EMERALD_LAND_TOP-300)];
      for(let y=EMERALD_LAND_TOP+175;y<=H+8;y+=13)
        points.push(new Phaser.Math.Vector2(shoreCoastX(Math.min(H,y))+offset,y-offset*.55));
      points.push(new Phaser.Math.Vector2(shoreCoastX(H)+offset,H+250),new Phaser.Math.Vector2(-400,H+250));
      depth.fillStyle(color,alpha).fillPoints(points,true,true);
    };
    shallow(374,0x2a8790,.72);shallow(238,0x3da99b,.72);shallow(134,0x78beb0,.64);
    for(const site of [EAST_ISLET,WEST_ISLET,REFUGE_ISLET,SANCTUARY_ISLET,LOST_ISLAND]){
      depth.fillStyle(0x33b8ae,.24).fillEllipse(site.x,site.y,site.rx*2.7,site.ry*2.95,50);
      depth.fillStyle(0x64cdc2,.25).fillEllipse(site.x,site.y,site.rx*2.25,site.ry*2.15,50);
    }
    for(const site of [...VOYAGE_REEFS,WIND_ZONE,FINAL_SQUALL]){
      depth.fillStyle(0x54b8aa,.115).fillEllipse(site.x,site.y,site.rx*3.1,site.ry*3.05,32);
    }
    this.water=this.add.tileSprite(W/2,H/2,W,H,t('water')).setAlpha(.72).setDepth(2);
    this.ripples=this.add.tileSprite(W/2,H/2,W,H,t('water')).setTileScale(1.34,.83)
      .setAlpha(.26).setTint(0xcbfae6).setDepth(3);
    this.currents=this.add.graphics().setDepth(4);
  }

  private createLandmarks():void {
    this.add.image(0,EMERALD_LAND_TOP,t('coast')).setOrigin(0)
      .setDisplaySize(EMERALD_LAND_WIDTH,H-EMERALD_LAND_TOP).setDepth(7);
    for(const [x,y,h] of [[308,3220,164],[670,3119,180],[553,3522,192],[925,3585,165],[250,3668,133],[199,2990,150],[404,3135,130]]){
      const tree=this.add.image(x,y,t('palm')).setOrigin(.5,1).setDepth(10);
      tree.setDisplaySize(h*tree.width/tree.height,h);
    }
    for(const r of VOYAGE_REEFS){
      this.add.image(r.x,r.y,t(r.art)).setOrigin(.5,.71).setDisplaySize(r.width,r.height).setFlipX(!!r.flip).setDepth(12+r.y/H);
    }
    this.groundArt(EAST_ISLET,'islet',444,278);
    this.groundArt(WEST_ISLET,'islet',391,249).setFlipX(true);
    this.groundArt(REFUGE_ISLET,'refuge',435,295);
    this.groundArt(SANCTUARY_ISLET,'islet',672,431).setTint(0xece7cd);
    const temple=this.add.image(SANCTUARY_ISLET.x,SANCTUARY_ISLET.y+77,t('temple')).setOrigin(.5,1).setDepth(21);
    temple.setDisplaySize(330,330*temple.height/temple.width);
    this.add.image(LOST_ISLAND.x,LOST_ISLAND.y,t('island')).setOrigin(.5,.55).setDisplaySize(1510,960).setDepth(13);
    for(const w of WHIRLPOOLS)
      this.vortices.push(this.add.image(w.x,w.y,t('whirlpool')).setDisplaySize(w.range*1.35,w.range*1.35).setDepth(5).setAlpha(.91));
    this.enemies=this.enemyStates.map(s=>this.add.image(s.x,s.y,t('serpent-diving')).setOrigin(.47,.67).setDisplaySize(242,94).setDepth(26));
    this.chest=this.add.image(REFUGE_ISLET.x+40,REFUGE_ISLET.y+31,t('chest')).setOrigin(.5,.58).setDisplaySize(74,65)
      .setVisible(!this.progress.refugeTreasure).setDepth(22);
    for(const site of VOYAGE_SITES){
      const {x,y}=site.point;
      const image=this.add.image(x,y,t('buoy')).setOrigin(.5,.83).setDisplaySize(52,71).setDepth(25);
      const lantern=this.add.graphics().setDepth(27).setVisible(false);
      paintLitBuoy(lantern,0,-39,.86);
      const badge=site.id==='east'||site.id==='west'?this.add.image(x,y-76,t('seal-'+site.id)).setDisplaySize(39,39).setDepth(26):null;
      this.markers.set(site.id,{image,lantern,badge,baseY:y,position:site.point});
    }
    for(let i=0;i<5;i++){
      const x=ISLAND_MOORING.x+66+i*59,y=ISLAND_MOORING.y-132+(i%3)*93;
      this.fog.push(this.add.image(x,y,t('mist')).setDisplaySize(512+(i%2)*127,285).setDepth(38+i));
    }
  }

  private groundArt(p:SeaPoint,asset:string,w:number,h:number):SeaSprite {
    return this.add.image(p.x,p.y,t(asset)).setOrigin(.5,.60).setDisplaySize(w,h).setDepth(14);
  }

  private animateWorld(seconds:number):void {
    this.water.tilePositionX=seconds*7;
    this.water.tilePositionY=seconds*2.4;
    this.ripples.tilePositionX=-seconds*9;
    this.ripples.tilePositionY=seconds*3.9;
    for(const [i,v] of this.vortices.entries())v.rotation=seconds*(.18+i*.06);
    this.enemies.forEach((v,i)=>{
      const s=this.enemyStates[i];
      v.setTexture(t(s.chase?'serpent':'serpent-diving')).setDisplaySize(s.chase?268:242,s.chase?178:94)
        .setPosition(s.x,s.y+Math.sin(seconds*4+i)*4).setFlipX(Math.cos(s.heading)>0).setDepth(12+s.y/H);
    });
    this.fog.forEach((v,i)=>v.setPosition(ISLAND_MOORING.x+39+i*59+Math.sin(seconds*.22+i)*42,
      ISLAND_MOORING.y-130+(i%3)*90+Math.sin(seconds*.18+i)*24).setAlpha(.53+Math.sin(seconds*.26+i)*.15));
    for(const [id,m] of this.markers){
      const y=m.baseY+Math.sin(seconds*2+m.baseY)*3.3;
      m.image.y=y;
      if(distance(this.boat,m.position)<114)this.progress.visitedBuoys.add(id);
      m.lantern.setPosition(m.position.x,y).setVisible(this.progress.visitedBuoys.has(id));
      if(m.badge){
        const claimed=id==='east'?this.progress.eastSeal:this.progress.westSeal;
        m.badge.setVisible(!claimed).setPosition(m.position.x,y-69-Math.sin(seconds*2.4)*7);
      }
    }
    if(this.navTime>=this.nextPaint){
      this.nextPaint=this.navTime+75;
      this.paintCurrents(seconds);
    }
  }

  private paintCurrents(seconds:number):void {
    const g=this.currents;g.clear();
    const x0=this.boat.x-1060,x1=this.boat.x+1060,y0=this.boat.y-645,y1=this.boat.y+645;
    // Curved whitecaps reveal currents in-world. In the last squall they lean
    // southwest, matching the actual physical vector and final reef passage.
    for(const [i,z] of [WIND_ZONE,FINAL_SQUALL].entries()){
      if(z.x+z.rx<x0||z.x-z.rx>x1||z.y+z.ry<y0||z.y-z.ry>y1)continue;
      for(let j=0;j<68;j++){
        const angle=j*2.39996323,r=Math.sqrt((j+.25)/68);
        const dir=i?-1:1, drift=((seconds*.15+j*.381)%1-.5)*100;
        const x=z.x+Math.cos(angle)*r*z.rx+drift*dir,y=z.y+Math.sin(angle)*r*z.ry-drift*dir*.5;
        if(x<x0||x>x1||y<y0||y>y1)continue;
        const alpha=(.15+(Math.sin(seconds*2.1+j)**2)*.27)*(1-r*.55);
        const size=22+(j%8)*6;
        g.lineStyle(2.2,0xe4faf0,alpha);
        g.beginPath();g.moveTo(x,y);g.lineTo(x+size*dir*.61,y-size*dir*.29+5);
        g.lineTo(x+size*dir,y-size*dir*.56);g.strokePath();
      }
    }
    for(const z of CURRENT_BANDS){
      if(z.x+z.rx<x0||z.x-z.rx>x1||z.y+z.ry<y0||z.y-z.ry>y1)continue;
      const den=Math.hypot(z.flowX,z.flowY),dx=z.flowX/den,dy=z.flowY/den;
      const alongX=Math.abs(dx)<.3, spacing=alongX?70:60;
      const count=Math.floor((alongX?z.rx:z.ry)*2/spacing);
      for(let j=0;j<count;j++){
        for(let lane=0;lane<4;lane++){
          const cross=(j-(count-1)/2)*spacing+Math.sin(j*24)*21;
          const frac=(seconds*.73+lane*.25+j*.177)%1;
          const along = (frac-.5)*(alongX?z.ry:z.rx)*1.84;
          const x=z.x+dx*along-dy*cross,y=z.y+dy*along+dx*cross;
          if(x<x0||x>x1||y<y0||y>y1)continue;
          const alpha=.49*Math.sin(frac*Math.PI),sz=28+lane*9;
          g.lineStyle(2.2,0xd0f8ef,alpha);
          g.beginPath();g.moveTo(x,y);g.lineTo(x+dx*sz*.44-dy*5,y+dy*sz*.44+dx*5);
          g.lineTo(x+dx*sz,y+dy*sz);g.strokePath();
        }
      }
    }
  }

  private targetForCompass():SeaPoint {
    const p=this.progress;
    if(getVillageProgress().seaFragmentObtained)return ISLAND_MOORING;
    return !p.eastSeal?EAST_SEAL:!p.westSeal?WEST_SEAL:SANCTUARY_MOORING;
  }

  private refreshHud():void {
    const count=voyageSealCount(this.progress);
    const status='MAR ESMERALDA · SELLOS '+count+'/2';
    if(this.status!==status){
      this.ui.updateStatus(status);
      this.ui.updateUtilityItems({'tide-seal':getVillageProgress().seaFragmentObtained ? 0 : count});
      this.status=status;
    }
    const current=nearestSeaSite(this.boat,SEAL_RANGE);
    const target=this.targetForCompass();
    const name=VOYAGE_SITES.find(site=>site.point===target)?.name??'';
    const dx=target.x-this.boat.x,dy=target.y-this.boat.y;
    const compass=['E','SE','S','SO','O','NO','N','NE'][((Math.round(Math.atan2(dy,dx)/(Math.PI/4))%8)+8)%8];
    const dist=Math.round(distance(this.boat,target)/10);
    const label=dist<10?name:compass+'  ·  '+name+' · '+dist+' m';
    if(this.compass.text!==label)this.compass.setText(label);
    const sail=this.boat.sail?'VELA ALTA · V':'A REMO · V';
    if(this.sailLabel.text!==sail)this.sailLabel.setText(sail);
    setMagicTouchState(this.sailButton,this.boat.sail?'sail':'row',this.sailButtonPressed);
    let hint='';
    if(this.navTime<this.messageUntil)hint=this.message;
    else if(current){
      if(current.id==='east'||current.id==='west'){
        const claimed=current.id==='east'?this.progress.eastSeal:this.progress.westSeal;
        hint=claimed?'Espacio · descansar':this.boat.sail?'Baja la vela (V) para recoger el sello':'Espacio · recoger el sello';
      }else if(current.id==='sanctuary')hint=getVillageProgress().seaFragmentObtained?'Rumbo a la niebla del nordeste':
        sanctuaryUnlocked(this.progress)?'Espacio · entrar en el Santuario':'El Santuario requiere los dos sellos.';
      else if(current.id==='refuge')hint='Espacio · amarrar en el refugio';
      else if(current.id==='island')hint=getVillageProgress().seaFragmentObtained?'Cruza la niebla':'La niebla solo cede con el fragmento del mar.';
      else hint='Espacio · volver a la orilla';
    } else {
      const currentFlow=seaCurrent(this.boat,this.navTime/1000,this.boat.sail);
      const barrier=seaBarrierFlow(this.boat,this.boat.sail);
      if(Math.hypot(barrier.x,barrier.y)>56)hint=Math.abs(barrier.x)>80
        ?'Temporal de poniente · busca el paso al norte de los arrecifes'
        :'Corriente infranqueable · bordea por el este';
      else if(Math.hypot(currentFlow.x,currentFlow.y)>83) hint=this.boat.sail?'Corriente fuerte · baja la vela con V':'A remo · las corrientes pierden fuerza';
    }
    if(this.aid.text!==hint)this.aid.setText(hint).setVisible(!!hint);
  }

  private interact():void {
    const site=nearestSeaSite(this.boat,SEAL_RANGE);
    if(!site){this.toggleSail();return;}
    if(site.id==='coast'){
      this.leave({scene:'EmeraldSeaScene',opts:{returnFromVoyage:true}});
      return;
    }
    if(site.id==='east'||site.id==='west'){
      const id=site.id;
      const collected=id==='east'?this.progress.eastSeal:this.progress.westSeal;
      if(!collected&&this.boat.sail){this.say('Baja la vela con V para acercarte al sello sin que te arrastre la corriente.');return;}
      if(!collected&&claimSeaSeal(this.progress,id)){
        this.setEnergy(100);
        this.say(sanctuaryUnlocked(this.progress)?'¡Dos sellos! El Santuario del Mar está abierto.':'Sello recuperado. Conservas el progreso si la balsa vuelca.');
      }else{
        this.progress.checkpoint={...site.point};
        this.setEnergy(100);this.say('Energía recuperada · puesto seguro');
      }
      return;
    }
    if(site.id==='refuge'){
      this.progress.checkpoint={...REFUGE};
      this.setEnergy(100);
      if(!this.progress.refugeTreasure&&claimCoins('sea:navigators-refuge',LOOT_AMOUNT)){
        this.progress.refugeTreasure=true;this.chest?.setVisible(false);this.ui.pulseCoins();
        this.say('¡Tesoro de los navegantes! +'+LOOT_AMOUNT+' monedas · Puesto seguro.');
      }else this.say('Energía recuperada · puesto seguro');
      return;
    }
    if(site.id==='sanctuary'){
      if(getVillageProgress().seaFragmentObtained){this.say('Ya tienes el fragmento. Navega hacia la niebla del nordeste.');return;}
      if(!sanctuaryUnlocked(this.progress)){this.say('El Santuario se abre con ambos sellos de marea.');return;}
      this.progress.checkpoint={...SANCTUARY_MOORING};
      this.setEnergy(100);
      this.leave({scene:'EmeraldSanctuaryScene',opts:{}});
      return;
    }
    if(site.id==='island'&&!getVillageProgress().seaFragmentObtained)this.say('La niebla protege la Isla Perdida. Consigue primero la joya.');
  }

  private toggleSail():void {
    this.boat.sail=!this.boat.sail;
    this.say(this.boat.sail?'Vela izada · más velocidad, más deriva':'Vela recogida · más control a remo',1680);
  }

  private leave(exit:EmergencyExit):void {
    this.ending=true;
    const cam=this.cameras.main;
    cam.fadeOut(480,13,44,49);
    cam.once('camerafadeoutcomplete',()=>this.scene.start(exit.scene,{characterId:this.characterId,...exit.opts}));
  }

  private enterFog():void {
    this.ending=true;
    const heading=this.boat.heading;
    this.say('La niebla se traga la balsa…',4000);
    this.aid.setText('La niebla se traga la balsa…').setVisible(true);
    const tween={value:0};
    this.tweens.add({targets:tween,value:1,duration:820,ease:'Sine.easeInOut',
      onUpdate:()=>{
        this.raft.setPosition(this.boat.x+tween.value*112,this.boat.y-tween.value*42);
        this.raft.render(heading,true,this.boat.sail,this.navTime/1000+tween.value);
        this.raft.container.setAlpha(1-tween.value);
        this.fog.forEach((v,i)=>v.setAlpha(.65+tween.value*.3)
          .setDisplaySize((512+(i%2)*127)*(1+tween.value*.66),285*(1+tween.value*.66)));
      },onComplete:()=>{
        this.raft.setVisible(false);
        const cam=this.cameras.main;
        cam.fadeOut(580,207,230,218);
        cam.once('camerafadeoutcomplete',()=>this.scene.start('WorldMapScene',{
          characterId:this.characterId,startAtMap:true,destination:'lostIsland'
        }));
      }});
  }

  private say(message:string,duration=3200):void {this.message=message;this.messageUntil=this.navTime+duration;}
  private setEnergy(energy:number):void {
    setVillageEnergy(energy);this.registry.set('arkanis.player.energy',energy);this.ui.updateEnergy(energy);
  }

  private damage(amount:number,message:string):void {
    if(this.navTime-this.timeAtLastHit<1300)return;
    this.timeAtLastHit=this.navTime;
    const energy=Math.max(0,getVillageProgress().energy-amount);
    this.setEnergy(energy);
    this.say(message);
    this.cameras.main.shake(170,.005);
    this.cameras.main.flash(140,184,134,91);
    if(energy)return;
    this.ending=true;
    if(loseAdventureLife()==='game-over'){
      const source=this.scene.key;
      this.scene.pause(source);
      this.scene.launch('GameOverScene',{characterId:this.characterId,sourceSceneKey:source,lifeAlreadyLost:true});
      return;
    }
    this.cameras.main.fadeOut(370,13,41,52);
    this.time.delayedCall(500,()=>{
      this.boat=createBoat(this.progress.checkpoint);
      this.boat.sail=false;
      this.enemyStates=createSeaEnemies();
      this.setEnergy(100);
      this.raft.setPosition(this.boat.x,this.boat.y);
      this.cameraTarget.setPosition(this.boat.x,this.boat.y);
      this.cameras.main.centerOn(this.boat.x,this.boat.y).fadeIn(430,13,41,52);
      this.ending=false;
      this.say(`La corriente te devolvió al último punto seguro. Vidas restantes: ${getAdventureLives()}.`,4400);
    });
  }

  private toggleMap():void {
    this.mapOpen=!this.mapOpen;
    for(const k of ['up','down','left','right'] as const)this.ui.touchDirections[k]=false;
    if(!this.mapOpen){this.mapOverlay?.destroy(true);return;}
    const panel=this.add.container(0,0).setScrollFactor(0).setDepth(1500);
    this.mapOverlay=panel;
    this.ui.showOnUiCamera(panel);
    const overlay=this.add.rectangle(960,540,1460,875,0x102a34,.98)
      .setStrokeStyle(4,0xbca978,.85).setInteractive();
    panel.add(overlay);
    const origin={x:480,y:192},s=.186;
    const mapPoint=(p:SeaPoint)=>({x:origin.x+p.x*s,y:origin.y+p.y*s});
    const add=<T extends Phaser.GameObjects.GameObject>(v:T):T=>{panel.add(v);return v;};
    const label=(x:number,y:number,value:string,size=21,color='#ffe6a9')=>add(this.add.text(x,y,value,{
      fontFamily:'Georgia',fontSize:size+'px',color,stroke:'#112c35',strokeThickness:3
    }).setOrigin(.5));
    label(960,139,'CARTA DEL MAR ESMERALDA',39);
    const close=label(1638,145,'✕  M',23).setInteractive({useHandCursor:true});
    close.on('pointerdown',()=>this.askedMap=true);
    const g=add(this.add.graphics());
    g.fillStyle(0x22666c,1).fillRoundedRect(origin.x,origin.y,W*s,H*s,13);
    for(let x=600;x<W;x+=640)g.lineStyle(1,0x76aeb1,.16).lineBetween(origin.x+x*s,origin.y,origin.x+x*s,origin.y+H*s);
    for(let y=400;y<H;y+=480)g.lineStyle(1,0x76aeb1,.16).lineBetween(origin.x,origin.y+y*s,origin.x+W*s,origin.y+y*s);
    const coast:Phaser.Math.Vector2[]=[new Phaser.Math.Vector2(origin.x,origin.y+(EMERALD_LAND_TOP+190)*s)];
    for(let y=EMERALD_LAND_TOP+190;y<H;y+=45){
      const p=mapPoint({x:shoreCoastX(y),y});coast.push(new Phaser.Math.Vector2(p.x,p.y));
    }
    coast.push(new Phaser.Math.Vector2(origin.x,origin.y+H*s));
    g.fillStyle(0x7d9d75,.95).fillPoints(coast,true,true);
    for(const c of [EAST_ISLET,WEST_ISLET,REFUGE_ISLET,SANCTUARY_ISLET,LOST_ISLAND]){
      // Draw the far northeast shore clipped to the chart frame.
      const p=mapPoint(c);g.fillStyle(0x99a777,1).fillEllipse(Math.min(p.x,origin.x+W*s-33),Math.max(p.y,origin.y+30),
        Math.min(87,c.rx*2*s),Math.min(58,c.ry*2*s));
    }
    for(const r of VOYAGE_REEFS){
      const p=mapPoint(r);g.fillStyle(0x91aba3,.72).fillEllipse(p.x,p.y,r.rx*2*s,r.ry*2*s);
    }
    for(const [site,color] of [[WIND_ZONE,0xc0e6ef],[FINAL_SQUALL,0xc0e6ef]] as const){
      const p=mapPoint(site);g.lineStyle(2,color,.40).strokeEllipse(p.x,p.y,site.rx*2*s,site.ry*2*s,46);
    }
    for(const b of CURRENT_BANDS){
      const p=mapPoint(b);
      g.fillStyle(0x9fcee1,.13).fillRect(p.x-b.rx*s,p.y-b.ry*s,b.rx*2*s,b.ry*2*s);
      g.lineStyle(1,0xc0e6ef,.31).strokeRect(p.x-b.rx*s,p.y-b.ry*s,b.rx*2*s,b.ry*2*s);
    }
    for(const w of WHIRLPOOLS){const p=mapPoint(w);g.lineStyle(3,0xace0de,.66).strokeCircle(p.x,p.y,w.range*s*.5);}
    label(1200,675,'CORRIENTES',18,'#c7e9e9');
    label(661,348,'REMOLINOS',18,'#c7e9e9');
    label(995,567,'SERPIENTES',18,'#f3c7ac');
    label(1165,291,'ÚLTIMO TEMPORAL',18,'#c7e9e9');
    const target=this.targetForCompass();
    const routes: SeaPoint[][]=[
      [VOYAGE_LAUNCH,{x:1650,y:3490},{x:2170,y:3490},{x:3010,y:3490},EAST_SEAL],
      [EAST_SEAL,{x:4045,y:3120},{x:4070,y:2440},{x:3990,y:2050},{x:3310,y:1965},REFUGE,
       {x:3180,y:1680},{x:2490,y:1570},{x:2015,y:1510},{x:1390,y:1540},{x:1030,y:1605},WEST_SEAL],
      [WEST_SEAL,{x:535,y:1230},{x:430,y:780},{x:584,y:446},{x:1225,y:344},{x:1910,y:341},
       {x:2070,y:434},{x:2190,y:742},SANCTUARY_MOORING],
      [SANCTUARY_MOORING,{x:2860,y:770},{x:3075,y:465},{x:3230,y:224},{x:3760,y:197},
       {x:4210,y:205},ISLAND_MOORING]
    ];
    const active=target===EAST_SEAL?0:target===WEST_SEAL?1:target===SANCTUARY_MOORING?2:3;
    routes.forEach((route,ridx)=>{
      if(ridx===3&&active!==3)return;
      g.lineStyle(2.4,ridx===3?0xb5ffdb:0xffe6a3,ridx===active?.85:.22);
      for(let i=0;i<route.length-1;i++){
        const a=mapPoint(route[i]),b=mapPoint(route[i+1]),len=distance(a,b);
        for(let seg=0;seg<len;seg+=12){
          const x=seg/len,y=Math.min(1,(seg+6)/len);
          g.lineBetween(a.x+(b.x-a.x)*x,a.y+(b.y-a.y)*x,a.x+(b.x-a.x)*y,a.y+(b.y-a.y)*y);
        }
      }
    });
    const player=mapPoint(this.boat);
    for(const site of VOYAGE_SITES){
      const p=mapPoint(site.point),current=target===site.point;
      const color=site.id==='east'&&this.progress.eastSeal||site.id==='west'&&this.progress.westSeal?0x9cffb1:
        current?0xffdd85:0xe9ddd0;
      g.fillStyle(color,1).fillCircle(p.x,p.y,current?7:4);
      if(this.progress.visitedBuoys.has(site.id)) paintLitBuoy(g,p.x+8,p.y-4,.51);
      label(p.x,p.y+(site.id==='sanctuary'?-17:18),site.name,current?22:17,current?'#fff1c8':'#d0e7e1');
    }
    label(960,919,'Luz esmeralda: boya alcanzada',19,'#9beddc');
    g.fillStyle(0xf8fcff,1).fillCircle(player.x,player.y,6);
    label(player.x,player.y-15,'Tu balsa',19,'#fff8df');
    label(960,947,'Flechas: navegar    ·    V: vela / remo    ·    Espacio: acción    ·    M: cerrar',20,'#c3e2dd');
    this.aid.setText('').setVisible(false);
  }
}
