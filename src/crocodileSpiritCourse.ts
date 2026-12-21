export type SpiritPoint = Readonly<{x:number;y:number}>;
export type SpiritPhase='sleep'|'warning'|'awake';
export type SpiritGallery=0|1|2;
export type SpiritBlock=Readonly<{x:number; y:number; width:number; height:number; kind:'pillar'|'curtain'|'column'; delay?:number}>;
export const SPIRIT_WIDTH=4480, SPIRIT_HEIGHT=1080;
export const SPIRIT_FLOOR={left:91,right:4434,top:520,bottom:886} as const;
export const SPIRIT_SPEED=224;
export const SPIRIT_REFUGE_RADIUS=63;
export const SPIRIT_REFUGES:readonly SpiritPoint[]=[
  {x:208,y:690},{x:636,y:584},{x:1029,y:764},{x:1424,y:590},
  {x:1818,y:711},{x:2210,y:585},{x:2602,y:763},
  {x:3007,y:583},{x:3407,y:765},{x:3798,y:585},{x:4192,y:736}
];
export const SPIRIT_ALTAR:SpiritPoint={x:4354,y:693};
export const SPIRIT_ALTAR_REACH=74;
export const SPIRIT_SCALE_REACH=30;
export const SPIRIT_SPIKE_DAMAGE=15;
/** Narrow pockets between pairs of teeth. Each has a clean approach from the ledge. */
export const SPIRIT_SCALES=[
  {x:543,y:548,label:'Escama de la cornisa'},
  {x:2160,y:838,label:'Escama del velo'},
  {x:3733,y:548,label:'Escama del manantial'}
] as const;
export type SpiritScaleIndex=0|1|2;
export const SPIRIT_SPIKES=SPIRIT_SCALES.flatMap(({x,y},i)=>[
  {x:x-39,y:y+(i===1?-5:5),radiusX:25,radiusY:24},
  {x:x+40,y:y+(i===1?10:4),radiusX:25,radiusY:22}
]);
export const spiritTouchesSpike=(point:SpiritPoint):boolean=>SPIRIT_SPIKES.some(s=>
  ((point.x-s.x)/s.radiusX)**2+((point.y-s.y)/s.radiusY)**2<=1);

export const SPIRIT_BLOCKS:readonly SpiritBlock[]=[
  {x:395,y:656,width:70,height:239,kind:'pillar'},
  {x:797,y:511,width:76,height:191,kind:'pillar'},
  {x:1195,y:673,width:78,height:223,kind:'pillar'},
  {x:1592,y:515,width:62,height:374,kind:'curtain',delay:.55},
  {x:1991,y:515,width:67,height:374,kind:'curtain',delay:.83},
  {x:2382,y:515,width:68,height:374,kind:'curtain',delay:1.04},
  {x:2772,y:649,width:79,height:249,kind:'column'},
  {x:3183,y:511,width:87,height:205,kind:'column'},
  {x:3579,y:646,width:89,height:252,kind:'column'},
  {x:3970,y:511,width:93,height:192,kind:'column'}
];
export const SPIRIT_GALLERY_NAMES=['Galería de basalto','Velos de la cascada','Columnas alternas'] as const;
const BOUNDARIES=[1424,2602] as const;
const SLEEP=[4.85,4.4,4.3] as const;
const WARNING=[1.06,1.02,.92] as const;
const AWAKE=[1.8,2.1,2.2] as const;
const BODY_R=9;

export function spiritGallery(x:number):SpiritGallery {return x<BOUNDARIES[0]?0:x<BOUNDARIES[1]?1:2;}
export function spiritCycle(time:number,g:SpiritGallery):{phase:SpiritPhase;offset:number;duration:number} {
  const full=SLEEP[g]+WARNING[g]+AWAKE[g], t=((time%full)+full)%full;
  if(t<SLEEP[g])return {phase:'sleep',offset:t,duration:SLEEP[g]};
  if(t<SLEEP[g]+WARNING[g])return {phase:'warning',offset:t-SLEEP[g],duration:WARNING[g]};
  return {phase:'awake',offset:t-SLEEP[g]-WARNING[g],duration:AWAKE[g]};
}
export const spiritDistance=(a:SpiritPoint,b:SpiritPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
export function spiritSafeIndex(p:SpiritPoint):number {return SPIRIT_REFUGES.findIndex(r=>spiritDistance(r,p)<=SPIRIT_REFUGE_RADIUS);}
export function spiritCurtainIsThick(block:SpiritBlock,time:number):boolean {
  if(block.kind!=='curtain')return false;
  const state=spiritCycle(time,1);
  return state.phase!=='sleep'||state.offset<(block.delay??0);
}
export function spiritWalkable(point:SpiritPoint,time:number):boolean {
  const {x,y}=point,f=SPIRIT_FLOOR;
  if(x<f.left||x>f.right||y<f.top||y>f.bottom)return false;
  return !SPIRIT_BLOCKS.some(b=>x>b.x-BODY_R&&x<b.x+b.width+BODY_R&&y>b.y-BODY_R&&y<b.y+b.height+BODY_R&&
    (b.kind!=='curtain'||spiritCurtainIsThick(b,time)));
}

export type SpiritState={x:number;y:number;clock:number;gallery:SpiritGallery;safe:number;rescues:number;immobile:number;distance:number;scales:number};
export function newSpiritState():SpiritState {
  return {...SPIRIT_REFUGES[0],clock:0,gallery:0,safe:0,rescues:0,immobile:0,distance:0,scales:0};
}
export function spiritScaleCount(state:SpiritState):number {
  return SPIRIT_SCALES.reduce((count,_,i)=>count+Number((state.scales & (1<<i))!==0),0);
}
export type SpiritTarget={kind:'scale';index:SpiritScaleIndex}|{kind:'sealed'}|{kind:'altar'};
export function spiritTarget(state:SpiritState):SpiritTarget|undefined {
  if(state.immobile>0)return undefined;
  const scale=SPIRIT_SCALES.findIndex((point,i)=>
    (state.scales&(1<<i))===0&&spiritDistance(state,point)<SPIRIT_SCALE_REACH);
  if(scale>=0)return {kind:'scale',index:scale as SpiritScaleIndex};
  if(spiritDistance(state,SPIRIT_ALTAR)<SPIRIT_ALTAR_REACH)return {
    kind:spiritScaleCount(state)===SPIRIT_SCALES.length?'altar':'sealed'
  };
  return undefined;
}
export function collectSpiritScale(state:SpiritState):boolean {
  const target=spiritTarget(state);
  if(target?.kind!=='scale')return false;
  state.scales|=1<<target.index;
  return true;
}
/** A local retry only resets position and cadence; keeps secured scales. */
export function returnToSpiritRefuge(state:SpiritState):void {
  const point=SPIRIT_REFUGES[state.safe];
  state.x=point.x;state.y=point.y;
  state.gallery=spiritGallery(point.x);state.clock=0;
  state.immobile=.45;
}
export function advanceSpirit(state:SpiritState,seconds:number,dx:number,dy:number):'stay'|'move'|'saved'|'caught'|'spike' {
  const dt=Math.max(0, Math.min(.058,seconds));
  state.clock+=dt;
  if(state.immobile>0){state.immobile=Math.max(0,state.immobile-dt);return 'stay';}
  const move=Math.hypot(dx,dy);
  if(!move)return 'stay';
  const x0=state.x,y0=state.y;
  const targetX=x0+dx/move*SPIRIT_SPEED*dt,targetY=y0+dy/move*SPIRIT_SPEED*dt;
  if(spiritWalkable({x:targetX,y:y0},state.clock))state.x=targetX;
  if(spiritWalkable({x:state.x,y:targetY},state.clock))state.y=targetY;
  const walked=Math.hypot(state.x-x0,state.y-y0);
  if(walked<.01)return 'stay';
  if(spiritTouchesSpike(state)){
    returnToSpiritRefuge(state);
    return 'spike';
  }
  const safe=spiritSafeIndex(state);
  if(safe<0&&spiritCycle(state.clock,state.gallery).phase==='awake'){
    returnToSpiritRefuge(state);
    state.rescues++;
    return 'caught';
  }
  state.distance+=walked;
  const gallery=spiritGallery(state.x);
  // Only reset the cadence at the marked large refuge, never mid-chasm.
  if(safe>=0&&gallery!==state.gallery&&spiritGallery(SPIRIT_REFUGES[safe].x)===gallery){
    state.gallery=gallery;state.clock=0;
  }
  if(safe>=0 && safe!==state.safe){state.safe=safe;return 'saved';}
  return 'move';
}
