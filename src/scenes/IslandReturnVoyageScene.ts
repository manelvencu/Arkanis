import * as Phaser from 'phaser';
import { getAdventureLives, loseAdventureLife } from '../adventureLives';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { createEmeraldRaft, preloadEmeraldRaft } from '../emeraldRaftVisual';
import { createMagicTouchButton, setMagicTouchState } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { onTouchControlsHidden, registerTouchControl } from '../touchControlVisibility';
import { paintLitBuoy } from '../voyageMarkers';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';
import type { BoatState, SeaEnemy, SeaPoint } from '../emeraldVoyage';
import { RETURN_WIDTH as W, RETURN_HEIGHT as H, RETURN_START, RETURN_REFUGE, RETURN_LANDING,
  RETURN_ROUTE, RETURN_SHORES, RETURN_REEFS, RETURN_VORTICES, RETURN_GALES, RETURN_MOORING_RANGE,
  createReturnBoat, createReturnEnemies, returnDistance, returnCurrent, returnFloePositions, stepReturnBoat,
  stepReturnEnemies } from '../islandReturnVoyage';

const ART=['island','refuge','rock','reef','ridge','buoy','mist','whirlpool','serpent','serpent-diving'] as const;
// Same cache keys as the outward voyage: don't keep two copies of the shared sea atlas.
const a=(id:string)=>'emerald-voyage-'+id;
const ICE='arkanis-return-drifting-ice';
const ICE_COAST='arkanis-return-frozen-coast';
const FONT='IM Fell English, Georgia, serif';
const labels={
  title:'MAR ESMERALDA · TRAVESÍA DEL SUDESTE', land:'Las Montañas Heladas',
  refuge:'Refugio de la Linterna', island:'La Isla Perdida'
};
const hazards={
  reef:[10,'¡Arrecife! Con la vela recogida tendrás más control.'],
  whirlpool:[18,'¡Remolino! Rema hacia fuera, lejos del centro.'],
  ice:[12,'¡Hielo a la deriva! Rodea las placas antes de que cierren el paso.'],
  serpent:[16,'¡Serpiente marina! Las rocas y las aguas del refugio rompen la persecución.']
} as const;
type Image=Phaser.GameObjects.Image;
type Direction='up'|'down'|'left'|'right';

export class IslandReturnVoyageScene extends Phaser.Scene {
  private characterId:CharacterId='tiana';
  private boat!:BoatState;
  private raft!:ReturnType<typeof createEmeraldRaft>;
  private cameraTarget!:Phaser.GameObjects.Zone;
  private ui!:PlayableUiController;
  private keys?:Record<Direction,Phaser.Input.Keyboard.Key>;
  private wasd?:Record<Direction,Phaser.Input.Keyboard.Key>;
  private enemies:SeaEnemy[]=[];
  private serpentArt:Image[]=[];
  private iceArt:Image[]=[];
  private vortices:Image[]=[];
  private wisps:Image[]=[];
  private buoys:Image[]=[];
  private buoyLanterns:Phaser.GameObjects.Graphics[]=[];
  private visitedBuoys=new Set<number>();
  private water!:Phaser.GameObjects.TileSprite;
  private ripples!:Phaser.GameObjects.TileSprite;
  private foam!:Phaser.GameObjects.Graphics;
  private sailButton!:Image;
  private sailLabel!:Phaser.GameObjects.Text;
  private hint!:Phaser.GameObjects.Text;
  private compass!:Phaser.GameObjects.Text;
  private map?:Phaser.GameObjects.Container;
  private timeAtLastHit=-10000;
  private elapsed=0;
  private nextPaint=0;
  private hintUntil=0;
  private busy=false;
  private sailPressed=false;
  private enteredRefuge=false;

  constructor(){super('IslandReturnVoyageScene');}
  init({characterId='tiana'}:{characterId?:CharacterId}={}):void{
    this.characterId=characterId;this.boat=createReturnBoat();this.enemies=createReturnEnemies();
    this.serpentArt=[];this.iceArt=[];this.vortices=[];this.wisps=[];this.buoys=[];this.buoyLanterns=[];
    this.visitedBuoys.clear();
    this.busy=this.sailPressed=this.enteredRefuge=false;this.elapsed=this.nextPaint=this.hintUntil=0;
    this.timeAtLastHit=-10000;this.map=undefined;
  }
  preload():void{
    preloadPlayableUiAssets(this,true);
    preloadEmeraldRaft(this,this.characterId);
    for(const id of ART)if(!this.textures.exists(a(id)))this.load.image(a(id),'./assets/world/emerald-voyage/'+id+'.webp');
    if(!this.textures.exists(a('water')))this.load.image(a('water'),'./assets/world/emerald-shore/sea.webp');
    if(!this.textures.exists(ICE_COAST))this.load.image(ICE_COAST,'./assets/world/island-return/frozen-coast.webp');
  }
  create():void{
    this.paintSea();
    this.paintHarbors();
    this.cameraTarget=this.add.zone(this.boat.x,this.boat.y,1,1);
    this.raft=createEmeraldRaft(this,this.characterId,this.boat.x,this.boat.y);
    this.raft.container.setDepth(28);
    this.raft.render(this.boat.heading,false,this.boat.sail,0);
    this.cameras.main.setBackgroundColor('#205e69').setBounds(0,0,W,H).setZoom(1.19)
      .startFollow(this.cameraTarget,true,.14,.14).centerOn(this.boat.x,this.boat.y).fadeIn(620,107,153,160);
    const hero=characters.find(c=>c.id===this.characterId)??characters[0];
    this.ui=createPlayableUi(this,this.characterId,hero.name,getVillageProgress().energy,{carpetOwned:false});
    this.ui.updateStatus(labels.title);
    this.bindControls();
    this.say('La Isla Perdida queda atrás. Sigue las boyas hacia Las Montañas Heladas.',4800);
    this.refreshUI();
  }

  update(_time:number,delta:number):void{
    const action=this.ui.consumeShootRequest();
    if(this.map||this.busy)return;
    const dt=Math.max(0,Math.min(.055,delta*.001));
    this.elapsed+=dt*1000;
    if(action)this.interact();
    if(this.busy)return;
    const t=this.elapsed*.001,d=this.ui.touchDirections;
    const active=(k:Direction)=>Boolean(d[k]||this.keys?.[k].isDown||this.wasd?.[k].isDown);
    const dx=Number(active('right'))-Number(active('left')),dy=Number(active('down'))-Number(active('up'));
    const next=stepReturnBoat(this.boat,dx,dy,dt,t);
    if(next.hurt)this.hit(next.hurt);
    if(!this.busy&&stepReturnEnemies(this.enemies,this.boat,t,dt))this.hit('serpent');
    if(this.busy)return;
    if(!this.enteredRefuge&&returnDistance(this.boat,RETURN_REFUGE)<RETURN_MOORING_RANGE){
      this.enteredRefuge=true;
      this.say('Puesto seguro alcanzado. Acción · recuperar energía.',3300);
    }
    this.cameraTarget.setPosition(this.boat.x,this.boat.y);
    this.raft.setPosition(this.boat.x,this.boat.y);
    this.raft.render(this.boat.heading,next.moving,this.boat.sail,t);
    this.animate(t);
    this.refreshUI();
  }

  private paintSea():void{
    this.add.rectangle(W/2,H/2,W,H,0x236b72);
    const g=this.add.graphics().setDepth(1);
    for(const [i,s] of RETURN_SHORES.entries()){
      g.fillStyle(i===2?0x97d3d5:0x4ab4a5,.32).fillEllipse(s.x,s.y,s.rx*3.2,s.ry*3.5,50);
      g.fillStyle(i===2?0xb7e6ea:0x6cc9b2,.26).fillEllipse(s.x,s.y,s.rx*2.7,s.ry*2.75,50);
    }
    for(const [i,r] of RETURN_REEFS.entries()){
      g.fillStyle(i>22?0xbadad5:0x4cc4b8,.2).fillEllipse(r.x,r.y,r.rx*4,r.ry*4.4,32);
    }
    for(let i=0;i<15;i++)g.fillStyle(0x9bd5dd,.035).fillEllipse(3210+i*22,2190+i*21,1550-i*22,1220-i*24,44);
    this.water=this.add.tileSprite(W/2,H/2,W,H,a('water')).setAlpha(.68).setDepth(2);
    this.ripples=this.add.tileSprite(W/2,H/2,W,H,a('water')).setAlpha(.26).setTint(0xcef9f4)
      .setTileScale(1.48,.78).setDepth(3);
    this.foam=this.add.graphics().setDepth(4);
  }
  private paintHarbors():void{
    const [island,refuge,coast]=RETURN_SHORES;
    this.add.image(island.x,island.y,a('island')).setOrigin(.5,.55).setDisplaySize(675,592).setFlipX(true).setDepth(12);
    this.add.image(refuge.x,refuge.y,a('refuge')).setOrigin(.5,.57).setDisplaySize(333,251).setDepth(12);
    const whiteShore=this.add.image(coast.x,coast.y,ICE_COAST).setOrigin(.58,.55).setDisplaySize(765,510).setDepth(12);
    if(!this.textures.exists(ICE_COAST))whiteShore.setTexture(a('island')).setDisplaySize(765,510).setTint(0xc8ddea);
    for(const r of RETURN_REEFS)
      this.add.image(r.x,r.y,a(r.art)).setOrigin(.5,.71).setDisplaySize(r.width,r.height).setFlipX(r.flip??false)
        .setTint(r.x>2470?0xc7e3df:0xffffff).setDepth(10+r.y/H);
    for(const w of RETURN_VORTICES){
      this.vortices.push(this.add.image(w.x,w.y,a('whirlpool')).setDisplaySize(w.range*1.35,w.range*1.35)
        .setDepth(6).setAlpha(.92));
    }
    this.serpentArt=this.enemies.map(e=>this.add.image(e.x,e.y,a('serpent-diving')).setOrigin(.47,.67)
      .setDisplaySize(235,90).setDepth(24));
    this.makeIce();
    for(const f of returnFloePositions(0))
      this.iceArt.push(this.add.image(f.x,f.y,ICE).setDisplaySize(f.rx*2.65,f.ry*3.14).setDepth(18));
    this.buoys=RETURN_ROUTE.filter((_,i)=>[0,2,4,5,7,9,11].includes(i)).map((p,i)=>{
      const major=i===0||i===3||i===6;
      this.add.ellipse(p.x,p.y+5,major?98:47,major?36:20,major?0xeed398:0xc2ece9,.16).setDepth(8);
      const lantern=this.add.graphics().setDepth(24).setVisible(false);
      paintLitBuoy(lantern,0,major?-42:-27,major?.94:.60);
      this.buoyLanterns.push(lantern);
      return this.add.image(p.x,p.y,a('buoy')).setOrigin(.5,.81)
        .setDisplaySize(major?57:37,major?78:50).setAlpha(major?1:.85).setDepth(23).setData('baseY',p.y);
    });
    for(let i=0;i<6;i++)this.wisps.push(this.add.image(3170+i*89,1995+(i%3)*218,a('mist'))
      .setDisplaySize(475+i*27,148+(i%2)*30).setAlpha(.30).setDepth(22));
  }
  private makeIce():void{
    if(this.textures.exists(ICE))return;
    const texture=this.textures.createCanvas(ICE,250,134);
    if(!texture)return;
    const ctx=texture.getContext();
    const path=[[14,65],[43,31],[106,20],[135,7],[200,19],[235,45],[237,75],[198,108],
      [160,106],[111,124],[61,112],[21,94]];
    const polygon=(dy=0)=>{
      ctx.beginPath();path.forEach(([x,y],i)=>i?ctx.lineTo(x,y+dy):ctx.moveTo(x,y+dy));ctx.closePath();
    };
    polygon(9);ctx.fillStyle='#47798f';ctx.fill();
    polygon();ctx.save();ctx.clip();
    const grad=ctx.createLinearGradient(36,20,241,135);
    grad.addColorStop(0,'#e1faff');grad.addColorStop(.4,'#abd7e2');grad.addColorStop(1,'#73acca');
    ctx.fillStyle=grad;ctx.fillRect(0,0,250,134);
    for(let i=0;i<84;i++){
      const x=(i*67%248),y=(i*31%134);
      ctx.fillStyle=i%2?'rgba(246,255,255,.28)':'rgba(55,119,152,.16)';
      ctx.beginPath();ctx.ellipse(x,y,5+i%13,2+i%4,(i%7)*.4,0,Math.PI*2);ctx.fill();
    }
    for(const [x,y,xx,yy] of [[11,77,102,46],[67,15,113,47],[106,46,161,75],[159,13,185,63],[163,75,235,56],[84,126,133,91],[134,91,184,106]]){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo((x+xx)/2+7,(y+yy)/2-5);ctx.lineTo(xx,yy);
      ctx.strokeStyle='#4b86a7a5';ctx.lineWidth=2;ctx.stroke();
    }
    ctx.restore();polygon();ctx.strokeStyle='#deffffb9';ctx.lineWidth=3;ctx.stroke();
    texture.refresh();
  }
  private animate(t:number):void{
    this.water.tilePositionX=t*6;this.water.tilePositionY=t*-2;
    this.ripples.tilePositionX=t*-11;this.ripples.tilePositionY=t*6;
    this.vortices.forEach((v,i)=>{v.rotation=t*(.22+i*.056);});
    const floes=returnFloePositions(t);
    this.iceArt.forEach((v,i)=>{const f=floes[i];v.setPosition(f.x,f.y).setRotation(f.angle).setDepth(10+f.y/H);});
    this.serpentArt.forEach((v,i)=>{
      const e=this.enemies[i],key=a(e.chase?'serpent':'serpent-diving');
      if(v.texture.key!==key)v.setTexture(key).setDisplaySize(e.chase?265:226,e.chase?171:94);
      v.setPosition(e.x,e.y+Math.sin(t*5+i)*4).setFlipX(Math.cos(e.heading)>0).setDepth(10+e.y/H);
    });
    this.wisps.forEach((v,i)=>v.setPosition(3170+i*89+Math.sin(t*.25+i)*83,
      1995+(i%3)*218+Math.cos(t*.17+i)*26).setAlpha(.23+Math.sin(t*.4+i)*.12));
    this.buoys.forEach((v,i)=>{
      v.y=(v.getData('baseY')??v.y)+Math.sin(t*2.2+i*.9)*3;
      if(v.getData('baseY')===undefined)v.setData('baseY',v.y-Math.sin(t*2.2+i*.9)*3);
      if(returnDistance(this.boat,{x:v.x,y:v.getData('baseY')})<114)this.visitedBuoys.add(i);
      this.buoyLanterns[i].setPosition(v.x,v.y).setVisible(this.visitedBuoys.has(i));
    });
    if(this.nextPaint>this.elapsed)return;
    this.nextPaint=this.elapsed+77;
    this.foam.clear();
    const g=this.foam;
    for(let i=0;i<RETURN_GALES.length;i++){
      const wind=RETURN_GALES[i],len=Math.hypot(wind.vx,wind.vy),dx=wind.vx/len,dy=wind.vy/len;
      for(let j=0;j<52;j++){
        const angle=j*2.39996323,r=Math.sqrt((j+.5)/52),phase=(t*.63+j*.381)%1;
        const x=wind.x+Math.cos(angle)*r*wind.rx+(phase-.5)*122*dx;
        const y=wind.y+Math.sin(angle)*r*wind.ry+(phase-.5)*122*dy;
        if(Math.abs(x-this.boat.x)>960||Math.abs(y-this.boat.y)>570)continue;
        const size=19+j%6*7;
        g.lineStyle(2.2,0xeafdfa,Math.sin(phase*Math.PI)*(.23+.2*(1-r)));
        g.beginPath().moveTo(x,y).lineTo(x+dx*size*.55-dy*5,y+dy*size*.55+dx*5)
          .lineTo(x+dx*size,y+dy*size).strokePath();
      }
    }
  }

  private bindControls():void{
    const keyboard=this.input.keyboard;
    if(keyboard){
      this.keys=keyboard.createCursorKeys();
      this.wasd=keyboard.addKeys({up:'W',down:'S',left:'A',right:'D'}) as typeof this.wasd;
      // Phaser can replay the same DOM event when several keys enter the queue in one frame.
      const handled=new WeakSet<KeyboardEvent>();
      const bind=(key:string,fn:()=>void)=>{
        const cb=(event:KeyboardEvent)=>{
          if(event.repeat||handled.has(event))return;
          handled.add(event);fn();
        };
        keyboard.on('keydown-'+key,cb);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>keyboard.off('keydown-'+key,cb));
      };
      bind('SPACE',()=>this.interact());bind('ENTER',()=>this.interact());
      bind('V',()=>this.toggleSail());bind('M',()=>this.toggleMap());
      bind('ESC',()=>{if(this.map)this.toggleMap();});
    }
    const show=<T extends Phaser.GameObjects.GameObject>(v:T):T=>{this.ui.showOnUiCamera(v);return v;};
    const text=(x:number,y:number,value:string,size:number,bg?:string)=>
      show(this.add.text(x,y,value,{fontFamily:FONT,fontSize:size+'px',color:'#fff2d5',backgroundColor:bg,
        padding:bg?{x:20,y:10}:undefined,align:'center',stroke:'#183d43',strokeThickness:bg?0:4})
        .setOrigin(.5).setScrollFactor(0).setDepth(1260));
    text(960,144,'MAPA · M',24,'#173844e8').setInteractive({useHandCursor:true}).on('pointerdown',()=>this.toggleMap());
    this.compass=text(960,218,'',30);
    this.hint=text(960,980,'',28,'#152c36e9').setWordWrapWidth(1000);
    this.sailButton=show(createMagicTouchButton(this,1690,raisedTouchY(681),112,'sail')
      .setScrollFactor(0).setDepth(1250));
    this.sailButton.on('pointerdown',()=>{if(!this.map&&!this.busy){this.sailPressed=true;this.toggleSail();}});
    const release=()=>{this.sailPressed=false;setMagicTouchState(this.sailButton,this.boat.sail?'sail':'row',false);};
    onTouchControlsHidden(this, release);
    this.sailButton.on('pointerup',release).on('pointerout',release).on('pointerupoutside',release);
    this.sailLabel=registerTouchControl(text(1690,raisedTouchY(751),'',23));
    registerTouchControl(text(1710,raisedTouchY(955),'ACCIÓN',23));
  }
  private refreshUI():void{
    const dx=RETURN_LANDING.x-this.boat.x,dy=RETURN_LANDING.y-this.boat.y;
    const d=Math.hypot(dx,dy),i=(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8;
    this.setText(this.compass,d<RETURN_MOORING_RANGE?'EMBARCADERO · '+labels.land:
      ['E','SE','S','SO','O','NO','N','NE'][i]+'  ·  '+labels.land+'  ·  '+Math.round(d/10)+' m');
    this.setText(this.sailLabel,this.boat.sail?'VELA ALTA · V':'A REMO · V');
    setMagicTouchState(this.sailButton,this.boat.sail?'sail':'row',this.sailPressed);
    if(this.hintUntil>this.elapsed)return;
    const current=returnCurrent(this.boat,this.elapsed*.001,this.boat.sail);
    const text=d<RETURN_MOORING_RANGE?'Espacio / Acción · desembarcar':
      returnDistance(this.boat,RETURN_REFUGE)<RETURN_MOORING_RANGE?'Espacio / Acción · amarrar y descansar':
      Math.hypot(current.x,current.y)>91&&this.boat.sail?'Viento fuerte · recoge la vela para ganar control':'';
    this.setText(this.hint,text);this.hint.setVisible(!!text);
  }
  private setText(o:Phaser.GameObjects.Text,value:string):void{if(o.text!==value)o.setText(value);}
  private say(message:string,ms=2800):void{
    this.hintUntil=this.elapsed+ms;this.setText(this.hint,message);this.hint.setVisible(true);
  }
  private toggleSail():void{
    if(this.map||this.busy)return;
    this.boat.sail=!this.boat.sail;
    this.say(this.boat.sail?'Vela izada · más velocidad':'A remo · menos deriva',1400);
    this.refreshUI();
  }
  private interact():void{
    if(this.map||this.busy)return;
    if(returnDistance(this.boat,RETURN_LANDING)<RETURN_MOORING_RANGE){this.land();return;}
    if(returnDistance(this.boat,RETURN_REFUGE)<RETURN_MOORING_RANGE){
      this.enteredRefuge=true;this.setEnergy(100);this.say('Energía recuperada · '+labels.refuge);return;
    }
    this.toggleSail();
  }
  private setEnergy(energy:number):void{
    setVillageEnergy(energy);this.registry.set('arkanis.player.energy',energy);this.ui.updateEnergy(energy);
  }
  private hit(reason:keyof typeof hazards):void{
    if(this.elapsed-this.timeAtLastHit<1300)return;
    this.timeAtLastHit=this.elapsed;
    const [loss,msg]=hazards[reason],rest=Math.max(0,getVillageProgress().energy-loss);
    this.setEnergy(rest);this.say(msg);this.cameras.main.shake(150,.005);
    this.cameras.main.flash(130,123,181,191);
    if(rest)return;
    this.busy=true;
    if(loseAdventureLife()==='game-over'){
      const source=this.scene.key;
      this.scene.pause(source);
      this.scene.launch('GameOverScene',{characterId:this.characterId,sourceSceneKey:source,lifeAlreadyLost:true});
      return;
    }
    this.cameras.main.fadeOut(370,13,39,48);
    this.time.delayedCall(500,()=>{
      this.boat=createReturnBoat(this.enteredRefuge?RETURN_REFUGE:RETURN_START);
      this.boat.sail=false;this.enemies=createReturnEnemies();this.setEnergy(100);
      this.raft.setPosition(this.boat.x,this.boat.y);
      this.cameraTarget.setPosition(this.boat.x,this.boat.y);
      this.cameras.main.centerOn(this.boat.x,this.boat.y).fadeIn(410,13,39,48);
      this.busy=false;this.say(`La corriente te devolvió al último punto seguro. Vidas restantes: ${getAdventureLives()}.`,3800);
    });
  }
  private land():void{
    this.busy=true;
    this.say('La nieve empieza a caer. Has llegado a Las Montañas Heladas.',4000);
    this.tweens.add({targets:this.raft.container,alpha:0,duration:670});
    const camera=this.cameras.main;
    camera.fadeOut(760,183,216,224);
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>{
      this.scene.start('WorldMapScene',{characterId:this.characterId,startAtMap:true,destination:'nextWorld'});
    });
  }
  private toggleMap():void{
    if(this.busy)return;
    for(const k of ['up','down','right','left'] as const)this.ui.touchDirections[k]=false;
    if(this.map){this.map.destroy(true);this.map=undefined;this.hint.setVisible(!!this.hint.text);return;}
    this.hint.setVisible(false);
    const panel=this.add.container(0,0).setScrollFactor(0).setDepth(1500);
    this.map=panel;
    this.ui.showOnUiCamera(panel);
    const add=<T extends Phaser.GameObjects.GameObject>(v:T):T=>{panel.add(v);return v;};
    const label=(x:number,y:number,s:string,size:number,color='#ffeac6')=>add(this.add.text(x,y,s,{
      fontFamily:FONT,fontSize:size+'px',color,stroke:'#132a36',strokeThickness:3,align:'center'
    }).setOrigin(.5));
    add(this.add.rectangle(960,540,1410,865,0x0d2937,.985).setStrokeStyle(3,0xbfb282,.95).setInteractive());
    const top=151,x0=550,y0=215,s=.224;
    const mp=(p:SeaPoint)=>({x:x0+p.x*s,y:y0+p.y*s});
    label(960,top,'CARTA DE LA TRAVESÍA DEL SUDESTE',37);
    label(1590,top,'✕  M',27).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.toggleMap());
    const g=add(this.add.graphics());
    g.fillStyle(0x2d6872,.97).fillRoundedRect(x0,y0,W*s,H*s,15);
    for(let i=1;i<8;i++){
      const xx=x0+W*s*i/8,yy=y0+H*s*i/8;
      g.lineStyle(1,0x94b9a2,.22).lineBetween(xx,y0,xx,y0+H*s).lineBetween(x0,yy,x0+W*s,yy);
    }
    RETURN_SHORES.forEach((islet,i)=>{
      const p=mp(islet);g.fillStyle(i===2?0xe1e5d7:0x90a87b,.98).fillEllipse(p.x,p.y,islet.rx*2*s,islet.ry*2*s,32);
    });
    for(const r of RETURN_REEFS){const p=mp(r);g.fillStyle(0x869d9e,.92).fillEllipse(p.x,p.y,r.rx*2*s,r.ry*2*s,18);}
    for(const w of RETURN_VORTICES){const p=mp(w);g.lineStyle(2,0xa7dddf,.9).strokeCircle(p.x,p.y,w.range*s*.37);}
    for(const z of RETURN_GALES){const p=mp(z);g.lineStyle(1.5,0xa7dddf,.44).strokeEllipse(p.x,p.y,z.rx*2*s,z.ry*2*s,44);}
    for(let i=1;i<RETURN_ROUTE.length;i++){
      const a=mp(RETURN_ROUTE[i-1]),b=mp(RETURN_ROUTE[i]),d=returnDistance(a,b);
      for(let j=0;j<d;j+=11){
        const f0=j/d,f1=Math.min(1,(j+6)/d);
        g.lineStyle(2.3,0xffdc89,.8).lineBetween(a.x+(b.x-a.x)*f0,a.y+(b.y-a.y)*f0,a.x+(b.x-a.x)*f1,a.y+(b.y-a.y)*f1);
      }
    }
    for(const [p,n] of [[RETURN_START,labels.island],[RETURN_REFUGE,labels.refuge],[RETURN_LANDING,labels.land]] as const){
      const xy=mp(p);
      g.fillStyle(0xffdf8f,1).fillCircle(xy.x,xy.y,6);
      label(xy.x,xy.y+(p===RETURN_REFUGE?30:-23),n,20);
    }
    this.buoys.forEach((v,i)=>{
      const p=mp({x:v.x,y:v.getData('baseY')});
      if(this.visitedBuoys.has(i))paintLitBuoy(g,p.x,p.y,.54);
      else g.fillStyle(0xd2c7a6,.85).fillCircle(p.x,p.y,3);
    });
    const player=mp(this.boat);g.fillStyle(0xe4fdff,1).fillCircle(player.x,player.y,6);
    label(player.x,player.y+20,'Tu balsa',19,'#e4fdff');
    label(960,885,'Luz esmeralda: boya alcanzada   ·   Círculos: remolinos   ·   Bancos grises: arrecifes',22,'#d7e9e9');
    label(960,927,'Flechas: navegar   ·   V: vela / remo   ·   Espacio: acción   ·   M: cerrar',21,'#c3d9db');
  }
}
