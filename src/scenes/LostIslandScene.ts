import { addAdventureHeart, collectAdventureHeart } from '../adventureLifeArt';
import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { claimCoins, hasCoinClaim } from '../coinWallet';
import { isLostIslandShore, LOST_ISLAND_HEIGHT, LOST_ISLAND_LANDING, LOST_ISLAND_WIDTH,
  ISLAND_SAVE_TOTEM, ISLAND_SAVE_RESTART, ISLAND_SAVE_REACH, isIslandSaveTotemFootprint } from '../lostIslandShore';
import {
  createIslandProgress, islandDistance, islandPoint, isDryIslandLand, isIslandWalkable, steadyStepCenter,
  tideStepState, ISLAND_WIDTH, ISLAND_HEIGHT, ISLAND_TRAIL, JUNGLE_VINES, SECRET_VINES, SECRET_CACHE,
  SHORE_WRECK, SHORE_TOOL, SHORE_ARCH, SHORE_BOARD, SHORE_AFTER_TRAIL, LAGOON_BANK, VILLAGE_BANK, VILLAGE_CHECKPOINT,
  ISLAND_TEMPLE, VILLAGE_NPCS, ISLAND_PLANTS, JAGUAR_HOME, JAGUAR_PATROL,
  FALLEN_CEIBA, EAST_ISLAND_GATE, MACHETE_REACH, inMacheteArc, ISLAND_THICKETS, thicketFrame, thicketDistance,
  LAGOON_STEPS, STONE_START, STONE_END, type IslandAdventureProgress, type IslandPoint, type IslandStage
} from '../islandAdventure';
import { FALLS_START,FALLS_LOOKOUT,FALLS_REFUGE,FALLS_GOLD_HEART,FALLS_PRISM,FALLS_SHORTCUT,FALLS_CACHE,
  isFallsWalkable,FALLS_ROCKS,FALLS_ROCK_RADIUS,fallsRockState,fallingRockY } from '../islandWaterfall';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getMachetePoseLayout } from '../machetePoseLayout';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';

import { activateSaveTotem, getActiveSaveTotem } from '../adventureSaveTotem';

const SAVE_TOTEM_ART='lost-island-totem-save';
const SHORE_ART='lost-island-shore-art';
const INTERIOR_ART='lost-island-interior-art';
const FALLS_ART='lost-island-waterfall-art';
const MIST='lost-island-mist';
const SECRET_CLAIM='island:forgotten-cache';
const FALLS_CACHE_CLAIM='island:waterfall-cache';
const ASSETS=['vines','machete','block','step','plant-closed','plant-open','jaguar-a','jaguar-b',
  'guide','elder','wreck-crate','sun-disc','fallen-ceiba','thicket-0','thicket-1','thicket-2','thicket-3',
  'jaguar-death-1','jaguar-death-2','jaguar-death-3','jaguar-death-4'] as const;
type Asset=typeof ASSETS[number];
type Facing='up'|'down'|'side';
type Swing={start:number;facing:Facing;dir:IslandPoint;resolved:boolean;};
const SWING_TIME=330, STRIKE_TIME=104, SWING_RECOVERY=420;
const attackPose=(facing:Facing,i:number)=>'attack-'+(facing==='side'?'right':facing)+'-'+i;
const thicketAsset=(i:number)=>('thicket-'+i) as Asset;
type Phase='idle'|'warn'|'bite'|'rest';
type IslandData = { characterId?: CharacterId; stage?: IslandStage; resumeAtSaveTotem?:boolean; returnFromTemple?: boolean; returnFromTrail?: boolean; fromFalls?:'entry'|'shortcut' };
type Plant = { image: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Graphics; center: IslandPoint; start: number; phase: Phase };
const allProgress = new WeakMap<object,IslandAdventureProgress>();

/** One island, with a quiet beach and a larger inland expedition. */
export class LostIslandScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private stage:IslandStage='shore';
  private returnFromTemple=false;
  private resumeAtSaveTotem=false;
  private totemLight?:Phaser.GameObjects.Container;
  private returnFromTrail=false;
  private fromFalls?:'entry'|'shortcut';
  private progress!:IslandAdventureProgress;
  private player!:Phaser.GameObjects.Sprite;
  private shadow!:Phaser.GameObjects.Ellipse;
  private ui!:PlayableUiController;
  private cursors?:Phaser.Types.Input.Keyboard.CursorKeys;
  private keyboard?:Record<'space'|'w'|'a'|'s'|'d'|'m'|'esc',Phaser.Input.Keyboard.Key>;
  private prompt!:Phaser.GameObjects.Text;
  private toast!:Phaser.GameObjects.Text;
  private toastUntil=0;
  private title!:Phaser.GameObjects.Text;
  private facing:Facing='up';
  private attackDirection={x:0,y:-1};
  private nextSwing=0;
  private swing?:Swing;
  private thickets:Phaser.GameObjects.Image[]=[];
  private dyingJaguar?:{sprite:Phaser.GameObjects.Image; start:number};
  private pantherStunnedUntil=0;
  private movingAway=false;
  private timeMs=0;
  private nextHit=0;
  private lastDry:IslandPoint={...ISLAND_TRAIL};
  private tideRecovery=0;
  private vines?:Phaser.GameObjects.Image;
  private secretVines?:Phaser.GameObjects.Image;
  private secretCache?:Phaser.GameObjects.Image;
  private tool?:Phaser.GameObjects.Image;
  private toolGlint?:Phaser.GameObjects.Arc;
  private block?:Phaser.GameObjects.Image;
  private plate?:Phaser.GameObjects.Ellipse;
  private npcImages:Phaser.GameObjects.Image[]=[];
  private plants:Plant[]=[];
  private steps:Phaser.GameObjects.Image[]=[];
  private stepFoam?:Phaser.GameObjects.Graphics;
  private jaguar?:Phaser.GameObjects.Image;
  private jaguarTarget=0;
  private jaguarTracking=false;
  private map?:Phaser.GameObjects.Container;
  private prism?:Phaser.GameObjects.Container;
  private fallsCache?:Phaser.GameObjects.Image;
  private goldenHeart?:Phaser.GameObjects.Image;
  private spray?:Phaser.GameObjects.Graphics;
  private visitedLookout=false;
  private rockSpawnY:number[]=[];

  constructor(){super('LostIslandScene');}
  init(data:IslandData={}):void{
    this.characterId=data.characterId??'tiana';
    this.resumeAtSaveTotem=data.resumeAtSaveTotem===true;this.totemLight=undefined;
    this.returnFromTemple=!this.resumeAtSaveTotem&&!!data.returnFromTemple;
    this.returnFromTrail=!!data.returnFromTrail;
    this.fromFalls=data.fromFalls;
    this.stage=this.resumeAtSaveTotem?'shore':this.returnFromTemple?'interior':data.stage??'shore';
    this.facing='up';this.movingAway=false;this.timeMs=0;this.nextHit=0;this.tideRecovery=0;this.toastUntil=0;
    this.attackDirection={x:0,y:-1};this.nextSwing=0;this.pantherStunnedUntil=0;
    this.vines=undefined;this.secretVines=undefined;this.secretCache=undefined;this.tool=undefined;this.toolGlint=undefined;
    this.block=undefined;this.plate=undefined;this.stepFoam=undefined;this.jaguar=undefined;this.jaguarTarget=0;
    this.jaguarTracking=false;this.plants=[];this.steps=[];this.npcImages=[];this.map=undefined;
    this.prism=undefined;this.fallsCache=undefined;this.goldenHeart=undefined;this.spray=undefined;this.visitedLookout=false;this.rockSpawnY=[];
    this.swing=undefined;this.thickets=[];this.dyingJaguar=undefined;
    const run=getVillageProgress();
    this.progress=allProgress.get(run)??createIslandProgress();
    allProgress.set(run,this.progress);
  }
  preload():void {
    preloadPlayableUiAssets(this);
    if(this.stage==='shore'&&!this.textures.exists(SAVE_TOTEM_ART))
      this.load.svg(SAVE_TOTEM_ART,'./assets/world/lost-island/save-totem.svg');
    if(!this.textures.exists(SHORE_ART))this.load.image(SHORE_ART,'./assets/world/lost-island-shore.webp');
    if(!this.textures.exists(INTERIOR_ART))this.load.image(INTERIOR_ART,'./assets/world/lost-island/interior.webp');
    if(this.stage==='falls'&&!this.textures.exists(FALLS_ART))this.load.image(FALLS_ART,'./assets/world/lost-island/cascada.webp');
    for(const asset of ASSETS)if(!this.textures.exists(this.art(asset))) {
      this.load.image(this.art(asset),'./assets/world/lost-island/'+asset+'.webp');
    }
    for(const facing of ['up','down','side'] as const)for(let frame=1;frame<=3;frame++){
      const pose=attackPose(facing,frame),key=this.skin(pose);
      if(!this.textures.exists(key))this.load.image(key,'./assets/world/lost-island/attack-'+this.characterId+'-'+pose.slice(7)+'.webp');
    }
    for(const [pose,path] of Object.entries(getCharacterAssets(this.characterId)))if(!this.textures.exists(this.skin(pose))) {
      this.load.image(this.skin(pose),path);
    }
  }
  create():void{
    const shore=this.stage==='shore';
    const falls=this.stage==='falls';
    const width=shore?LOST_ISLAND_WIDTH:ISLAND_WIDTH,height=shore?LOST_ISLAND_HEIGHT:ISLAND_HEIGHT;
    const start=shore?(this.resumeAtSaveTotem?ISLAND_SAVE_RESTART:this.returnFromTrail?SHORE_AFTER_TRAIL:LOST_ISLAND_LANDING):falls?FALLS_START:
      this.returnFromTemple?ISLAND_TEMPLE:
      this.fromFalls==='entry'?EAST_ISLAND_GATE:
      this.fromFalls==='shortcut'?islandPoint(ISLAND_TEMPLE.x,ISLAND_TEMPLE.y+35):
      this.progress.checkpoint==='village'?VILLAGE_CHECKPOINT:
      this.progress.checkpoint==='lagoon'?LAGOON_BANK:ISLAND_TRAIL;
    this.lastDry={...start};
    this.add.image(0,0,shore?SHORE_ART:falls?FALLS_ART:INTERIOR_ART).setOrigin(0).setDisplaySize(width,height);
    if(shore)this.createShore();else if(falls)this.createFalls();else this.createInterior();
    this.shadow=this.add.ellipse(start.x,start.y,shore?37:21,shore?14:8,0x263320,.41);
    this.player=this.add.sprite(start.x,start.y,this.skin('up'));
    this.applyPose(this.facing);
    this.sortDepths();
    for(const direction of ['side','up','down'] as const) {
      const key=this.skin('walk-'+direction);
      if(!this.anims.exists(key))this.anims.create({key,repeat:-1,frameRate:8,
        frames:[direction+'1',direction,direction+'2',direction].map(pose=>({key:this.skin(pose)}))});
    }
    this.cameras.main.setBackgroundColor('#19372b').setBounds(0,0,width,height).setZoom(shore?1.38:falls?1.48:2.08)
      .centerOn(start.x,start.y-(shore?76:36)).startFollow(this.player,true,.12,.12,0,shore?76:36)
      .fadeIn(570,30,51,36);
    const char=characters.find(item=>item.id===this.characterId)??characters[0];
    this.ui=createPlayableUi(this,this.characterId,char.name,getVillageProgress().energy,{carpetOwned:false});
    this.ui.updateStatus('LA ISLA PERDIDA');
    if(falls){
      this.goldenHeart=addAdventureHeart(this,'island',FALLS_GOLD_HEART.x,FALLS_GOLD_HEART.y-9,26)
        ?.setDepth(this.depth(FALLS_GOLD_HEART.y)+2);
      if(this.goldenHeart)this.ui.ignoreWorldObject(this.goldenHeart);
    }
    const retry=()=>this.retryAtRefuge();
    this.events.on('adventure-retry',retry);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.events.off('adventure-retry',retry));
    this.updateCarriedTools();
    this.title=this.label(960,144,'',25,1250).setColor('#e9d8a6');
    this.prompt=this.label(960,1006,'',29,1250);
    this.toast=this.label(960,910,'',31,1251).setWordWrapWidth(1180);
    this.cursors=this.input.keyboard?.createCursorKeys();
    this.keyboard=this.input.keyboard?.addKeys({space:'SPACE',w:'W',a:'A',s:'S',d:'D',m:'M',esc:'ESC'}) as typeof this.keyboard;
    if(!shore){
      const map=this.label(1580,147,'MAPA · M',22,1252).setInteractive({useHandCursor:true});
      map.on('pointerdown',()=>this.toggleMap());
    }
    if(this.returnFromTemple&&getVillageProgress().islandFragmentObtained) {
      this.progress.checkpoint='village';
      this.say('El sendero de la guardiana lleva de vuelta a la balsa.');
    } else if(this.resumeAtSaveTotem)this.say('Has vuelto al Tótem de la Memoria.');
    else if(shore&&!this.returnFromTrail) this.say('Playa del Naufragio · Busca entre los restos',2600);
    else if(falls)this.say('Sigue el camino hasta la galería detrás de la cascada.',3500);
    else if(this.fromFalls==='shortcut')this.say('El prisma ilumina el sello del Templo de la Luz.',3200);
  }
  update(_time:number,delta:number):void{
    if(this.movingAway)return;
    const keys=this.keyboard;
    if((keys?.m&&Phaser.Input.Keyboard.JustDown(keys.m)&&this.stage!=='shore')||
      (this.map&&keys?.esc&&Phaser.Input.Keyboard.JustDown(keys.esc)))this.toggleMap();
    if(this.map){this.ui.consumeShootRequest();return;}
    this.timeMs+=Math.min(50,delta);
    this.progress.activeTime+=Math.min(50,delta);
    const hasAction=this.ui.consumeShootRequest();
    const pressed=keys?.space&&Phaser.Input.Keyboard.JustDown(keys.space);
    const action=this.action();
    this.prompt.setText(action?.title??'').setVisible(!!action);
    if(action&&(hasAction||pressed)){action.act();if(this.movingAway)return;}
    else if((hasAction||pressed)&&this.progress.tool)this.swingMachete();
    if(this.toastUntil<this.timeMs)this.toast.setVisible(false);
    this.title.setText(this.objective()).setVisible(true);
    this.updateCarriedTools();
    const d=this.ui.touchDirections;
    const dx=Number(!!(this.cursors?.right.isDown||keys?.d.isDown||d.right))-Number(!!(this.cursors?.left.isDown||keys?.a.isDown||d.left));
    const dy=Number(!!(this.cursors?.down.isDown||keys?.s.isDown||d.down))-Number(!!(this.cursors?.up.isDown||keys?.w.isDown||d.up));
    if(this.swing)this.updateMachete();
    else if((dx||dy)&&this.timeMs>=this.tideRecovery)this.move(dx,dy,delta);
    else if(this.player.anims.isPlaying)this.applyPose(this.facing);
    if(this.stage==='interior')this.updateInterior(delta);
    if(this.stage==='falls')this.updateFalls();
    this.shadow.setPosition(this.player.x,this.player.y);
    this.sortDepths();
  }
  private updateCarriedTools():void {
    this.ui.updateUtilityItems({
      machete:this.progress.tool, prism:this.progress.solarPrism && !getVillageProgress().islandFragmentObtained
    });
  }
  private objective():string{
    const finished=getVillageProgress().islandFragmentObtained;
    if(this.stage==='shore')return finished?'PLAYA DEL NAUFRAGIO · Embarca hacia el sudeste':
      this.progress.tool?'PLAYA DEL NAUFRAGIO · Abre paso por el arco':'PLAYA DEL NAUFRAGIO · Registra los restos';
    if(this.stage==='falls')return this.progress.solarPrism?'GRAN CASCADA · Usa el atajo de la galería':
      'GRAN CASCADA · Busca el prisma solar';
    if(finished)return 'POBLADO OLVIDADO · Regresa a la costa';
    if(this.progress.checkpoint==='village')return this.progress.solarPrism?
      'POBLADO OLVIDADO · Busca el Templo de la Luz':'POBLADO OLVIDADO · Sigue el sendero al este';
    if(this.progress.checkpoint==='lagoon')return 'LAGUNA DE LAS RUINAS · Cruza entre mareas';
    return 'SELVA PROHIBIDA · Abre paso hacia la laguna';
  }
  private createShore():void{
    this.prop('wreck-crate',SHORE_WRECK,140,.9);
    this.prop('wreck-crate',islandPoint(573,886),78,.9).setAlpha(.82).setFlipX(true);
    if(!this.progress.tool){
      this.tool=this.prop('machete',SHORE_TOOL,75,.5);
      const glint=this.toolGlint=this.add.circle(SHORE_TOOL.x+9,SHORE_TOOL.y-15,4,0xffdc86,.95).setDepth(this.depth(SHORE_TOOL.y)+2);
      this.tweens.add({targets:glint,alpha:.15,scale:.4,yoyo:true,repeat:-1,duration:740});
    }
    if(!this.progress.trailOpen)this.vines=this.prop('vines',islandPoint(SHORE_ARCH.x,SHORE_ARCH.y-6),91,.88);
    if(!this.returnFromTrail&&!this.resumeAtSaveTotem)this.createMist();
    this.createSaveTotem();
  }
  private createSaveTotem():void{
    const {x,y}=ISLAND_SAVE_TOTEM;
    const stone=this.add.image(x,y,SAVE_TOTEM_ART).setOrigin(.5,.94).setDepth(this.depth(y))
      .setDisplaySize(60,89);
    const crystalY=y-46;
    const aura=this.add.ellipse(x+1,crystalY,32,28,0x71ffd1,.15);
    const lens=this.add.polygon(x+1,crystalY,[0,-8,5,-2,0,9,-5,-2],0x62e7bc,.85)
      .setStrokeStyle(1,0xc0ffe8,.9);
    this.totemLight=this.add.container(0,0,[aura,lens]).setDepth(stone.depth+.04)
      .setVisible(getActiveSaveTotem()==='island');
    this.tweens.add({targets:aura,alpha:.06,duration:820,yoyo:true,repeat:-1});
  }
  private saveAtTotem():void{
    if(getActiveSaveTotem()==='island'){
      this.say('Este tótem ya guarda tu punto de retorno.');
      return;
    }
    activateSaveTotem('island');
    this.totemLight?.setVisible(true);
    this.say('Tótem de la Memoria activado · Volverás aquí si caes.');
  }
  private createInterior():void{
    if(!this.progress.secretOpen)this.secretVines=this.prop('vines',SECRET_VINES,62,.89);
    if(!hasCoinClaim(SECRET_CLAIM))this.secretCache=this.prop('wreck-crate',SECRET_CACHE,48,.85)
      .setVisible(this.progress.secretOpen);
    const stone=this.progress.stoneMoved?STONE_END:STONE_START;
    this.block=this.prop('block',stone,44,.84);
    this.plate=this.add.ellipse(STONE_END.x,STONE_END.y,35,22,0x5d522b,.7)
      .setStrokeStyle(3,this.progress.stoneMoved?0xeed494:0xa69b5a,.86).setDepth(6);
    this.prop('sun-disc',STONE_END,32,.5).setDisplaySize(32,21).setDepth(7).setAlpha(.82);
    this.stepFoam=this.add.graphics().setDepth(8);
    this.steps=LAGOON_STEPS.map((point,index)=>this.prop('step',point,index===2?77:75,.54).setDepth(9));
    for(const center of ISLAND_PLANTS){
      const plant=this.prop('plant-closed',center,60,.88);
      const ring=this.add.graphics().setDepth(this.depth(center.y)-1);
      this.plants.push({image:plant,ring,center,start:0,phase:'idle'});
    }
    this.thickets=ISLAND_THICKETS.map((center,i)=>
      this.prop(thicketAsset(thicketFrame(this.progress.thicketCuts[i],this.progress.activeTime)),center,57,.90));
    if(this.progress.pantherHealth>0)this.jaguar=this.prop('jaguar-a',JAGUAR_HOME,62,.79);
    this.prop('fallen-ceiba',FALLEN_CEIBA,114,.74);
    for(const [i,p] of VILLAGE_NPCS.entries()){
      const npc=this.prop(i===0?'guide':'elder',p,25,.95);
      npc.setDisplaySize(36*npc.width/npc.height,36);
      this.npcImages.push(npc);
      this.tweens.add({targets:npc,scaleY:npc.scaleY*.976,yoyo:true,repeat:-1,duration:1100+i*170});
    }
    for(const [i,p] of [JUNGLE_VINES,LAGOON_BANK,VILLAGE_CHECKPOINT,ISLAND_TEMPLE].entries()){
      const orb=this.add.circle(p.x+21,p.y-21,2.4,0xffefb5,.8).setDepth(this.depth(p.y)+4);
      this.tweens.add({targets:orb,x:p.x+29,y:p.y-36,alpha:.16,duration:1300+i*207,yoyo:true,repeat:-1});
    }
  }
  private action():{title:string;act:()=>void}|undefined{
    const p=this.player;
    const near=(to:IslandPoint,r:number)=>islandDistance(p,to)<r;
    const done=getVillageProgress().islandFragmentObtained;
    const prompt=(s:string,act:()=>void)=>({title:'ESPACIO / ACCIÓN · '+s,act});
    if(this.stage==='shore'){
      if(near(ISLAND_SAVE_TOTEM,ISLAND_SAVE_REACH))return prompt(
        getActiveSaveTotem()==='island'?'Tótem de la Memoria · Activo':'Activar el Tótem de la Memoria',
        ()=>this.saveAtTotem());
      if(done&&near(SHORE_BOARD,105))return prompt('Embarcar hacia el sudeste',()=>this.leave('IslandReturnVoyageScene'));
      if(near(SHORE_TOOL,95)&&!this.progress.tool)return prompt('Recoger el machete',()=>{
        this.progress.tool=true;this.tool?.destroy();this.tool=undefined;
        if(this.toolGlint){this.tweens.killTweensOf(this.toolGlint);this.toolGlint.destroy();this.toolGlint=undefined;}
        this.say('Machete encontrado. Corta las lianas del arco.');
      });
      if(near(SHORE_ARCH,84))return prompt(this.progress.trailOpen?'Entrar en la selva':'Cortar las lianas',()=>{
        if(!this.progress.tool){this.say('Necesitas una herramienta. Busca entre los restos de la playa.');return;}
        if(!this.progress.trailOpen){this.swingMachete();this.progress.trailOpen=true;this.clearVines(this.vines);this.vines=undefined;
          this.say('El arco está despejado.');return;}
        this.restart('interior');
      });
      if(!done&&near(SHORE_BOARD,82))return prompt('Examinar la balsa',()=>this.say('Antes de partir, queda un fragmento por encontrar en la isla.'));
    }else if(this.stage==='falls'){
      if(near(FALLS_PRISM,38)&&!this.progress.solarPrism)return prompt('Recoger el prisma solar',()=>{
        this.progress.solarPrism=true;
        if(this.prism){this.tweens.killTweensOf(this.prism);this.prism.destroy(true);this.prism=undefined;}
        this.cameras.main.flash(340,200,239,255);
        this.say('Prisma solar conseguido. La galería guarda un atajo al templo.',3500);
      });
      if(this.progress.solarPrism&&near(FALLS_SHORTCUT,42))return prompt('Tomar el atajo al templo',()=>this.fromWaterfall('shortcut'));
      if(near(FALLS_START,41))return prompt('Regresar al poblado',()=>this.fromWaterfall('entry'));
      if(near(FALLS_CACHE,33)&&!hasCoinClaim(FALLS_CACHE_CLAIM))return prompt('Abrir el cofre de la cornisa',()=>{
        if(this.collectTreasure(FALLS_CACHE_CLAIM,FALLS_CACHE,'¡Tesoro de la cascada!')){
          this.fallsCache?.destroy();this.fallsCache=undefined;
        }
      });
    }else{
      if(near(EAST_ISLAND_GATE,55))return prompt('Seguir hacia la gran cascada',()=>this.restart('falls'));
      if(near(ISLAND_TEMPLE,48))return prompt(done?'Examinar el Templo de la Luz':'Entrar en el Templo de la Luz',()=>{
        if(done){this.say('El templo vuelve a estar en silencio. Ya tienes su fragmento.');return;}
        if(!this.progress.stoneMoved){this.say('El sello sigue oscuro. Coloca la piedra sobre el disco de la laguna.');return;}
        if(!this.progress.solarPrism){this.say('Falta el prisma solar. Sigue el sendero al este, hacia la cascada.');return;}
        this.leave('IslandTempleScene');
      });
      if(near(VILLAGE_NPCS[0],36))return prompt(done?'Tomar el atajo a la playa':'Hablar con Nara',()=>{
        if(done){this.restart('shore',true);return;}
        this.say('Nara · Tras la gran cascada está el prisma que abre el camino de la luz.');
      });
      if(near(VILLAGE_NPCS[1],36))return prompt('Hablar con Iram',()=>{
        this.say(done?'Iram · El mar guarda otro camino. Rumbo al sudeste, siempre al sudeste.':
          'Iram · Los espejos no necesitan fuerza. Solo hay que enseñarles por dónde debe ir la luz.');
      });
      if(near(SECRET_VINES,43)&&!this.progress.secretOpen)return prompt('Cortar las lianas pequeñas',()=>{
        if(!this.progress.tool){this.say('Te falta el machete de la playa.');return;}
        this.swingMachete();this.progress.secretOpen=true;this.clearVines(this.secretVines);this.secretVines=undefined;
        this.secretCache?.setVisible(true);this.say('Hay algo escondido entre las raíces…',1900);
      });
      if(near(SECRET_CACHE,29)&&this.progress.secretOpen&&!hasCoinClaim(SECRET_CLAIM))return prompt('Abrir el cofre olvidado',()=>{
        if(this.collectTreasure(SECRET_CLAIM,SECRET_CACHE,'¡El tesoro olvidado!')){
          this.secretCache?.destroy();this.secretCache=undefined;
        }
      });
      if(!this.progress.stoneMoved&&this.block&&near(this.block,36))return prompt('Empuja la piedra hacia el disco',()=>this.say('Ponte al lado contrario al disco y camina contra la piedra.'));
      if(this.progress.tool&&ISLAND_THICKETS.some((center,i)=>near(center,MACHETE_REACH+12)&&
        thicketFrame(this.progress.thicketCuts[i],this.progress.activeTime)===3))
        return prompt('Cortar la planta con el machete',()=>this.swingMachete());
      if(this.progress.tool&&this.jaguar&&near(this.jaguar,MACHETE_REACH+12))
        return prompt('Defenderse con el machete',()=>this.swingMachete());
      if(near(ISLAND_TRAIL,38))return prompt('Volver a la orilla',()=>this.restart('shore',true));
    }
    return undefined;
  }
  private move(dx:number,dy:number,delta:number):void{
    const length=Math.hypot(dx,dy);
    this.attackDirection={x:dx/length,y:dy/length};
    const facing:Facing=Math.abs(dx)>=Math.abs(dy)?'side':dy<0?'up':'down';
    if(this.facing!==facing){this.facing=facing;this.applyPose(facing);}
    this.player.setFlipX(facing==='side'&&dx<0);
    const p=this.player;
    const x0=p.x,y0=p.y;
    const step=(this.stage==='shore'?179:this.stage==='falls'?154:123)*Math.min(50,delta)/1000/Math.hypot(dx,dy);
    if(dx&&this.tryWalk(p.x+dx*step,p.y,dx,0))p.x+=dx*step;
    if(dy&&this.tryWalk(p.x,p.y+dy*step,0,dy))p.y+=dy*step;
    if(p.x!==x0||p.y!==y0)p.anims.play(this.skin('walk-'+facing),true);
    else if(p.anims.isPlaying)this.applyPose(facing);
  }
  private tryWalk(x:number,y:number,dx:number,dy:number):boolean{
    if(this.stage==='shore'){
      if(!isLostIslandShore(x,y)||isIslandSaveTotemFootprint(x,y))return false;
      if(!this.progress.trailOpen&&Math.abs(x-SHORE_ARCH.x)<44&&y<SHORE_ARCH.y-4&&y>SHORE_ARCH.y-68)return false;
      return Math.hypot((x-SHORE_WRECK.x)/40,(y-SHORE_WRECK.y)/19)>1;
    }
    const q={x,y};
    if(this.stage==='falls')return isFallsWalkable(q);
    if(!isIslandWalkable(q,this.timeMs,this.progress.stoneMoved))return false;
    if(Math.hypot((q.x-FALLEN_CEIBA.x)/53,(q.y-FALLEN_CEIBA.y)/17)<1)return false;
    if(this.block&&Math.abs(q.x-this.block.x)<22&&Math.abs(q.y-this.block.y)<14){
      const axis=STONE_END.x-STONE_START.x;
      if(!this.progress.stoneMoved&&Math.sign(dx)===Math.sign(axis)&&!dy&&Math.abs(this.player.y-this.block.y)<17){
        this.block.x=axis>=0?Math.min(STONE_END.x,this.block.x+Math.abs(x-this.player.x)*.59):
          Math.max(STONE_END.x,this.block.x-Math.abs(x-this.player.x)*.59);
        this.block.setDepth(this.depth(this.block.y));
        if(this.block.x===STONE_END.x){
          this.progress.stoneMoved=true;this.plate?.setStrokeStyle(4,0xffdf8a,1);
          this.cameras.main.flash(250,229,206,117);
          this.say('Las losas se hunden por turnos. Espera en las piedras grandes sin espuma.',4200);
        }
      }
      return Math.abs(q.x-this.block.x)>=20;
    }
    if(this.secretVines&&islandDistance(q,SECRET_VINES)<15)return false;
    if(ISLAND_THICKETS.some((center,i)=>{
      const distance=thicketDistance(q,center);
      return distance<24&&distance<thicketDistance(this.player,center)&&
        thicketFrame(this.progress.thicketCuts[i],this.progress.activeTime)===3;
    }))return false;
    return !this.npcImages.some(npc=>islandDistance(q,npc)<10);
  }
  private updateInterior(delta:number):void{
    const p=this.player;
    const time=this.timeMs;
    const steady=this.progress.stoneMoved?steadyStepCenter(p):undefined;
    if(isDryIslandLand(p))this.lastDry={x:p.x,y:p.y};
    else if(steady)this.lastDry={...steady};
    if(!isIslandWalkable(p,time,this.progress.stoneMoved)){
      this.hurt(13);if(this.movingAway)return;p.setPosition(this.lastDry.x,this.lastDry.y);
      this.tideRecovery=time+340;this.say('¡Sube la marea! Espera en una piedra firme.',2500);
    }
    if(this.progress.checkpoint==='trail'&&islandDistance(p,LAGOON_BANK)<55){
      this.progress.checkpoint='lagoon';this.say('Laguna de las Ruinas · Empuja la piedra sobre el disco solar.',3400);
    }
    if(this.progress.checkpoint!=='village'&&(islandDistance(p,VILLAGE_BANK)<58||islandDistance(p,VILLAGE_CHECKPOINT)<72)){
      this.progress.checkpoint='village';this.say('Poblado Olvidado · Habla con sus guardianes',2750);
    }
    this.stepFoam?.clear();
    this.steps.forEach((image,index)=>{
      const state=this.progress.stoneMoved?tideStepState(index,time):'underwater';
      image.setAlpha(state==='underwater'?.21:state==='warning'?.69+Math.sin(time/69)*.28:1);
      image.y=LAGOON_STEPS[index].y+(state==='underwater'?5:0);
      if(state!=='stable')this.stepFoam?.lineStyle(1.15,0xc0fff0,state==='warning'?.62:.35)
        .strokeEllipse(image.x,image.y+4,58+Math.sin(time/180)*5,29);
    });
    this.updatePlants();
    if(this.movingAway)return;
    for(const [i,sprite] of this.thickets.entries()){
      const texture=this.art(thicketAsset(thicketFrame(this.progress.thicketCuts[i],this.progress.activeTime)));
      if(sprite.texture.key!==texture){sprite.setTexture(texture);this.fit(sprite,57);}
    }
    this.updateJaguar(Math.min(50,delta)/1000);
    this.updateJaguarDeath();
  }
  private updatePlants():void{
    for(const plant of this.plants){
      if(this.movingAway)return;
      const dist=islandDistance(plant.center,this.player);
      const since=this.timeMs-plant.start;
      const change=(phase:Phase)=>{plant.phase=phase;plant.start=this.timeMs;};
      if(plant.phase==='idle'&&dist<53)change('warn');
      else if(plant.phase==='warn'&&since>530)change('bite');
      else if(plant.phase==='bite'&&since>390)change('rest');
      else if(plant.phase==='rest'&&since>1420)change('idle');
      const biting=plant.phase==='bite';
      const tex=this.art(biting?'plant-open':'plant-closed');
      if(plant.image.texture.key!==tex){plant.image.setTexture(tex);this.fit(plant.image,60);}
      plant.ring.clear();
      if(biting||plant.phase==='warn'){
        plant.ring.fillStyle(biting?0xff654b:0xf9bd69,biting?.31:.21).fillEllipse(plant.center.x,plant.center.y,67,48);
        plant.ring.lineStyle(1.5,biting?0xff7559:0xe9ba77,.7).strokeEllipse(plant.center.x,plant.center.y,67,48);
      }
      if(biting&&dist<34)this.hurt(12);
    }
  }
  private createFalls():void{
    this.spray=this.add.graphics().setDepth(this.depth(970));
    if(!hasCoinClaim(FALLS_CACHE_CLAIM))this.fallsCache=this.prop('wreck-crate',FALLS_CACHE,47,.87);
    if(!this.progress.solarPrism){
      const {x,y}=FALLS_PRISM;
      this.prop('sun-disc',FALLS_PRISM,38,.5).setDepth(this.depth(y)-2);
      const glow=this.add.circle(0,-14,18,0x9feef6,.24);
      const crystal=this.add.polygon(0,-14,[0,-17,13,-5,9,10,0,16,-10,8,-13,-5],0x64d9e8,.96)
        .setStrokeStyle(2,0xf6f8cd,1);
      const facet=this.add.triangle(1,-13,0,0,12,10,4,22,0xf0ffff,.86);
      this.prism=this.add.container(x,y,[glow,crystal,facet]).setDepth(this.depth(y)+1);
      this.tweens.add({targets:this.prism,y:y-8,duration:900,repeat:-1,yoyo:true,ease:'Sine.easeInOut'});
    }
  }
  private updateFalls():void{
    const p=this.player,t=this.timeMs;
    if(!this.visitedLookout&&islandDistance(p,FALLS_LOOKOUT)<46){
      this.visitedLookout=true;this.say('Mirador de la Gran Cascada',1850);
    }
    if(this.goldenHeart&&islandDistance(p,FALLS_GOLD_HEART)<17&&collectAdventureHeart('island',this.goldenHeart)){
      this.goldenHeart=undefined;this.say('Corazón dorado · Recuperas una vida',2400);
    }
    if(!this.progress.fallsCheckpoint&&islandDistance(p,FALLS_REFUGE)<37){
      this.progress.fallsCheckpoint=true;this.say('Refugio de la cascada',2100);
    }
    this.spray?.clear();
    FALLS_ROCKS.forEach((at,index)=>{
      const rock=fallsRockState(index,t);
      if(rock.phase==='quiet'||this.movingAway||!this.spray){delete this.rockSpawnY[index];return;}
      const {x,y}=at;
      if(rock.phase==='falling'){
        // Record the world-space top edge as the rock starts, so camera pans
        // can't make a boulder look glued to the viewport.
        this.rockSpawnY[index]??=this.cameras.main.worldView.top;
        const rockY=fallingRockY(y,this.rockSpawnY[index],rock.progress),angle=rock.progress*4+index;
        const points=[[-13,4],[-10,-10],[3,-14],[13,-6],[15,5],[4,12],[-7,10]];
        const rotate=([px,py]:number[])=>[x+px*Math.cos(angle)-py*Math.sin(angle),rockY+px*Math.sin(angle)+py*Math.cos(angle)];
        const [first,...rest]=points.map(rotate);
        this.spray.fillStyle(0x656350,1).beginPath().moveTo(first[0],first[1]);
        for(const [px,py] of rest)this.spray.lineTo(px,py);
        this.spray.closePath().fillPath();
        this.spray.lineStyle(2,0xb7af90,.9).lineBetween(first[0],first[1],rest[1][0],rest[1][1]);
      }else{
        for(let i=0;i<6;i++){
          const angle=i*Math.PI/3,r=10+rock.progress*25;
          this.spray.fillStyle(0xc9ae8b,.80*(1-rock.progress))
            .fillCircle(x+Math.cos(angle)*r,y+Math.sin(angle)*r*.69,3.8-rock.progress*2);
        }
        if(Math.hypot(p.x-x,(p.y-y)*1.36)<FALLS_ROCK_RADIUS)this.hurt(14);
      }
    });
  }
  private updateJaguar(dt:number):void{
    const cat=this.jaguar;
    if(!cat||this.timeMs<this.pantherStunnedUntil)return;
    // Lash out in the jungle, but give the player breathing room at the sun stone.
    const isInRange=this.player.x<LAGOON_BANK.x-8&&islandDistance(this.player,JAGUAR_HOME)<140;
    const distToHero=islandDistance(this.player,cat);
    this.jaguarTracking=isInRange&&isDryIslandLand(this.player)&&
      (distToHero<(this.jaguarTracking?143:91));
    let target:IslandPoint=this.jaguarTracking?this.player:JAGUAR_PATROL[this.jaguarTarget];
    if(!this.jaguarTracking&&islandDistance(cat,target)<4){
      this.jaguarTarget=(this.jaguarTarget+1)%JAGUAR_PATROL.length;target=JAGUAR_PATROL[this.jaguarTarget];
    }
    const dx=target.x-cat.x,dy=target.y-cat.y;
    const len=Math.hypot(dx,dy);
    if(len>1){
      const step=Math.min(len,(this.jaguarTracking?105:45)*dt);
      const x=cat.x+dx/len*step,y=cat.y+dy/len*step;
      if(isDryIslandLand({x,y})){cat.setPosition(x,y);cat.setFlipX(dx<0);}
      else if(!this.jaguarTracking)this.jaguarTarget=(this.jaguarTarget+1)%JAGUAR_PATROL.length;
      const texture=this.art(Math.floor(this.timeMs/(this.jaguarTracking?100:170))%2?'jaguar-a':'jaguar-b');
      if(cat.texture.key!==texture){cat.setTexture(texture);this.fit(cat,62);}
      cat.setDepth(this.depth(cat.y));
    }
    if(this.jaguarTracking&&distToHero<23)this.hurt(18);
  }
  private swingMachete():void{
    if(this.timeMs<this.nextSwing)return;
    this.nextSwing=this.timeMs+SWING_RECOVERY;
    this.player.anims.stop();
    this.swing={start:this.timeMs,facing:this.facing,dir:{...this.attackDirection},resolved:false};
  }
  private updateMachete():void{
    const swing=this.swing;
    if(!swing)return;
    const age=this.timeMs-swing.start;
    if(age>=SWING_TIME){this.swing=undefined;this.applyPose(swing.facing);return;}
    const texture=this.skin(attackPose(swing.facing,Math.min(3,1+Math.floor(age/STRIKE_TIME))));
    if(this.player.texture.key!==texture){
      const {size,originY}=getMachetePoseLayout(this.characterId,swing.facing,this.playerIdleSize());
      this.player.setTexture(texture).setDisplaySize(size,size).setOrigin(.5,originY);
    }
    if(age<STRIKE_TIME||swing.resolved)return;
    swing.resolved=true;
    const hero=this.player,dir=swing.dir;
    const hits=(target:IslandPoint)=>inMacheteArc(hero,target,dir.x,dir.y);
    for(const [i,center] of ISLAND_THICKETS.entries()){
      if(this.stage==='interior'&&hits(center)&&thicketFrame(this.progress.thicketCuts[i],this.progress.activeTime)===3){
        this.progress.thicketCuts[i]=this.progress.activeTime;
        this.say('La planta vuelve a crecer en unos segundos.',1750);
      }
    }
    const cat=this.jaguar;
    if(!cat||!hits(cat))return;
    this.progress.pantherHealth--;
    this.pantherStunnedUntil=this.timeMs+SWING_RECOVERY;
    this.nextHit=Math.max(this.nextHit,this.timeMs+450);
    if(this.progress.pantherHealth<=0){
      this.jaguar=undefined;
      this.jaguarTracking=false;
      cat.clearTint();
      this.dyingJaguar={sprite:cat,start:this.timeMs};
      this.updateJaguarDeath();
      this.say('La pantera ya no bloquea el sendero.',2300);
    }else{
      cat.setTint(0xf4c082);
      const d=Math.max(1,islandDistance(hero,cat));
      const x=cat.x+(cat.x-hero.x)/d*17,y=cat.y+(cat.y-hero.y)/d*17;
      if(isDryIslandLand({x,y}))cat.setPosition(x,y).setDepth(this.depth(y));
      this.time.delayedCall(150,()=>{if(cat.active)cat.clearTint();});
    }
  }
  private updateJaguarDeath():void{
    const death=this.dyingJaguar;
    if(!death)return;
    const elapsed=this.timeMs-death.start;
    const frame=Math.min(4,1+Math.floor(elapsed/145));
    const key=this.art(('jaguar-death-'+frame) as Asset);
    if(death.sprite.texture.key!==key){death.sprite.setTexture(key);this.fit(death.sprite,62);}
    if(elapsed>780)death.sprite.setAlpha(1-Math.min(1,(elapsed-780)/360));
    if(elapsed>=1140){death.sprite.destroy();this.dyingJaguar=undefined;}
  }
  private collectTreasure(id:string,at:IslandPoint,description:string):boolean{
    const amount=8;
    if(!claimCoins(id,amount))return false;
    this.ui.pulseCoins();
    this.say(description+'  +'+amount+' monedas');
    // Keep the burst attached to the chest in the world camera. The UI
    // counter updates from the shared wallet via its existing observer.
    const pop=this.add.text(at.x,at.y-27,'+'+amount,{
      fontFamily:'Georgia, serif',fontSize:'19px',fontStyle:'bold',
      color:'#ffe496',stroke:'#342011',strokeThickness:3
    }).setOrigin(.5).setDepth(this.depth(at.y)+6);
    this.ui.ignoreWorldObject(pop);
    this.tweens.add({targets:pop,y:at.y-67,alpha:0,duration:950,
      ease:'Sine.easeOut',onComplete:()=>pop.destroy()});
    for(let i=0;i<6;i++){
      const angle=Math.PI*i/5;
      const coin=this.add.image(at.x,at.y-10,'playable-coin').setDisplaySize(12,12)
        .setDepth(this.depth(at.y)+5);
      this.ui.ignoreWorldObject(coin);
      this.tweens.add({targets:coin,x:at.x+Math.cos(angle)*(26+i%2*8),y:at.y-22-Math.sin(angle)*30,
        angle:i%2?34:-34,alpha:0,duration:580+i*33,ease:'Sine.easeOut',onComplete:()=>coin.destroy()});
    }
    return true;
  }
  private retryAtRefuge():void {
    if(!this.movingAway)return;
    const at=this.stage==='falls'?(this.progress.fallsCheckpoint?FALLS_REFUGE:FALLS_START):
      this.stage==='shore'?(this.resumeAtSaveTotem?ISLAND_SAVE_RESTART:LOST_ISLAND_LANDING):
      this.progress.checkpoint==='village'?VILLAGE_CHECKPOINT:
      this.progress.checkpoint==='lagoon'?LAGOON_BANK:ISLAND_TRAIL;
    this.movingAway=false;
    this.nextHit=this.timeMs+1450;
    this.tideRecovery=this.timeMs;
    this.pantherStunnedUntil=this.timeMs+650;
    this.jaguarTracking=false;
    this.swing=undefined;this.nextSwing=0;this.rockSpawnY=[];
    this.map?.destroy(true);this.map=undefined;
    this.player.setPosition(at.x,at.y).setAlpha(1).setFlipX(false);
    this.facing='up';this.attackDirection={x:0,y:-1};this.applyPose('up');
    this.shadow.setPosition(at.x,at.y);this.sortDepths();
    this.lastDry={...at};
    if(this.cursors)Object.values(this.cursors).forEach(key=>key.reset());
    if(this.keyboard)Object.values(this.keyboard).forEach(key=>key.reset());
    for(const direction of ['left','right','up','down'] as const)this.ui.touchDirections[direction]=false;
    this.ui.consumeShootRequest();this.ui.updateEnergy(getVillageProgress().energy);
    this.cameras.main.shakeEffect.reset();
    this.cameras.main.fadeEffect.reset();
    this.cameras.main.centerOn(at.x,at.y-(this.stage==='shore'?76:36)).fadeIn(350,23,37,29);
    this.say('Regresas al último punto seguro de la isla.',2400);
  }

  private hurt(amount:number):void{
    if(this.movingAway||this.timeMs<this.nextHit)return;
    this.nextHit=this.timeMs+820;
    setVillageEnergy(getVillageProgress().energy-amount);
    const remaining=getVillageProgress().energy;
    this.ui.updateEnergy(remaining);
    if(remaining<=0){
      this.movingAway=true;
      this.player.anims.stop();
      this.scene.launch('GameOverScene',{characterId:this.characterId,sourceSceneKey:this.sys.settings.key});
      this.scene.pause();
      return;
    }
    this.cameras.main.shake(120,.0017);
    this.tweens.add({targets:this.player,alpha:.46,duration:100,yoyo:true,repeat:2,
      onComplete:()=>this.player.setAlpha(1)});
  }
  private toggleMap():void{
    if(this.map){this.map.destroy(true);this.map=undefined;return;}
    const folder=this.add.container(960,542).setScrollFactor(0).setDepth(1290);
    const backdrop=this.add.rectangle(0,0,1210,892,0x14271f,.98).setStrokeStyle(2,0xbc9b5b,.94).setInteractive();
    const image=this.add.image(0,10,this.stage==='falls'?FALLS_ART:INTERIOR_ART).setDisplaySize(1068,712).setAlpha(.88);
    const hero=this.add.circle((this.player.x/ISLAND_WIDTH-.5)*1068,(this.player.y/ISLAND_HEIGHT-.5)*712+10,
      10,0xffec94,1).setStrokeStyle(4,0x493514,.95);
    const title=this.add.text(0,-401,'CARTA DE LA ISLA PERDIDA',{fontFamily:'Georgia',fontSize:'35px',color:'#f9e3a9'})
      .setOrigin(.5);
    const close=this.add.text(540,-402,'×',{fontFamily:'Georgia',fontSize:'50px',color:'#f9e3a9'})
      .setOrigin(.5).setInteractive({useHandCursor:true});
    close.on('pointerdown',()=>this.toggleMap());
    const legend=this.add.text(0,404,'●  Tu posición     ·     M / Esc  Cerrar',{fontFamily:'Georgia',fontSize:'25px',color:'#f8eaca'})
      .setOrigin(.5);
    folder.add([backdrop,image,hero,title,close,legend]);
    this.ui.showOnUiCamera(folder);
    this.map=folder;
  }
  private createMist():void{
    if(!this.textures.exists(MIST)){
      const tex=this.textures.createCanvas(MIST,256,128);
      if(tex){const ctx=tex.getContext();ctx.scale(2,1);const g=ctx.createRadialGradient(64,64,5,64,64,64);
        g.addColorStop(0,'rgba(226,247,233,0.84)');g.addColorStop(.55,'rgba(206,238,222,.41)');
        g.addColorStop(1,'rgba(207,239,222,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);tex.refresh();}
    }
    for(const [i,point] of [islandPoint(555,1064),islandPoint(1215,1113),islandPoint(1765,1070)].entries()){
      const mist=this.add.image(point.x,point.y,MIST).setDisplaySize(1250,303).setDepth(3).setAlpha(.61);
      this.tweens.add({targets:mist,x:point.x+(i%2?170:-160),alpha:0,duration:2280+i*250,
        ease:'Sine.easeOut',onComplete:()=>mist.destroy()});
    }
  }
  private prop(key:Asset,p:IslandPoint,width:number,originY:number):Phaser.GameObjects.Image{
    const image=this.add.image(p.x,p.y,this.art(key)).setOrigin(.5,originY).setDepth(this.depth(p.y));
    this.fit(image,width);return image;
  }
  private fit(image:Phaser.GameObjects.Image,width:number):void{image.setDisplaySize(width,width*image.height/image.width);}
  private art(key:Asset):string{return 'lost-island-art-'+key;}
  private skin(pose:string):string{return 'lost-island-'+this.characterId+'-'+pose;}
  private depth(y:number):number{return 15+y*.6;}
  private sortDepths():void{
    this.player.setDepth(this.depth(this.player.y)+.22);
    this.shadow.setDepth(this.depth(this.player.y)-.24);
  }
  private playerIdleSize():number{
    return (this.stage==='shore'?64:this.stage==='falls'?48:38)*getCharacterDisplayScale(this.characterId);
  }
  private applyPose(facing:Facing):void{
    this.player.anims.stop();
    const size=this.playerIdleSize();
    this.player.setTexture(this.skin(facing)).setDisplaySize(size,size).setOrigin(.5,.94);
  }
  private label(x:number,y:number,value:string,font:number,depth:number):Phaser.GameObjects.Text{
    const label=this.add.text(x,y,value,{fontFamily:'IM Fell English, Georgia, serif',fontSize:font+'px',
      align:'center',color:'#fff1d2',stroke:'#18251b',strokeThickness:3,backgroundColor:'#182923da',
      padding:{x:22,y:7}}).setOrigin(.5).setScrollFactor(0).setDepth(depth).setVisible(!!value);
    this.ui.showOnUiCamera(label);return label;
  }
  private say(message:string,duration=3300):void{
    this.toast.setText(message).setVisible(true);this.toastUntil=this.timeMs+duration;
  }
  private clearVines(v?:Phaser.GameObjects.Image):void{
    if(v)this.tweens.add({targets:v,alpha:0,y:v.y+10,duration:320,onComplete:()=>v.destroy()});
  }
  private leave(scene:'IslandTempleScene'|'IslandReturnVoyageScene'):void{
    this.transition(()=>this.scene.start(scene,{characterId:this.characterId}));
  }
  private restart(stage:IslandStage,returnFromTrail=false):void{
    this.transition(()=>this.scene.restart({characterId:this.characterId,stage,returnFromTrail}));
  }
  private fromWaterfall(fromFalls:'entry'|'shortcut'):void{
    this.transition(()=>this.scene.restart({characterId:this.characterId,stage:'interior',fromFalls}));
  }
  private transition(go:()=>void):void{
    if(this.movingAway)return;
    this.movingAway=true;
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,go);
    this.cameras.main.fadeOut(410,21,35,27);
  }
}
