import { shoreCoastX, EMERALD_WORLD_WIDTH, EMERALD_WORLD_HEIGHT } from './emeraldShore.ts';

export interface SeaPoint { x: number; y: number }
export interface SeaRock extends SeaPoint { rx: number; ry: number; art: 'rock'|'reef'|'ridge'; width:number; height:number; flip?:boolean }
export const VOYAGE_WIDTH = EMERALD_WORLD_WIDTH, VOYAGE_HEIGHT = EMERALD_WORLD_HEIGHT;
export const VOYAGE_LAUNCH = { x: 1410, y: 3423 };
export const EAST_SEAL = { x: 3580, y: 3370 };
export const WEST_SEAL = { x: 610, y: 1530 };
export const REFUGE = { x: 3460, y: 1550 };
export const SANCTUARY_MOORING = { x: 2515, y: 815 };
export const ISLAND_MOORING = { x: 4245, y: 535 };
export const EAST_ISLET = { x: 3690, y: 3510, rx: 164, ry: 99 };
export const WEST_ISLET = { x: 410, y: 1500, rx: 140, ry: 86 };
export const REFUGE_ISLET = { x: 3430, y: 1395, rx: 136, ry: 83 };
export const SANCTUARY_ISLET = { x: 2515, y: 605, rx: 250, ry: 148 };
export const LOST_ISLAND = { x: 5020, y: 145, rx: 700, ry: 480 };

export const VOYAGE_REEFS: readonly SeaRock[] = [
  {x:1460,y:2950,rx:112,ry:58,art:'reef',width:348,height:194},
  {x:1695,y:2785,rx:48,ry:29,art:'rock',width:121,height:116,flip:true},
  {x:1880,y:3015,rx:135,ry:59,art:'ridge',width:389,height:231,flip:true},
  {x:2225,y:2880,rx:110,ry:53,art:'reef',width:310,height:168},
  {x:2495,y:3210,rx:112,ry:52,art:'reef',width:307,height:168,flip:true},
  {x:2670,y:3340,rx:39,ry:25,art:'rock',width:112,height:110},
  {x:1900,y:3290,rx:68,ry:40,art:'reef',width:185,height:119},
  {x:2580,y:2600,rx:130,ry:55,art:'ridge',width:376,height:208},
  {x:3025,y:2875,rx:135,ry:60,art:'ridge',width:392,height:201,flip:true},
  {x:3310,y:3040,rx:74,ry:47,art:'reef',width:195,height:121},
  {x:3560,y:2595,rx:102,ry:54,art:'reef',width:270,height:159,flip:true},
  {x:3750,y:2400,rx:45,ry:27,art:'rock',width:130,height:119},
  {x:4255,y:2770,rx:69,ry:37,art:'reef',width:192,height:121},
  {x:1390,y:2190,rx:100,ry:45,art:'reef',width:296,height:149},
  {x:1555,y:1980,rx:146,ry:58,art:'ridge',width:408,height:217},
  {x:1720,y:1730,rx:39,ry:30,art:'rock',width:118,height:108,flip:true},
  {x:1855,y:1660,rx:85,ry:40,art:'reef',width:240,height:143},
  {x:2010,y:1290,rx:101,ry:48,art:'reef',width:283,height:164},
  {x:1740,y:474,rx:126,ry:52,art:'ridge',width:347,height:195,flip:true},
  {x:1650,y:552,rx:42,ry:29,art:'rock',width:128,height:118},
  {x:2675,y:1170,rx:57,ry:34,art:'rock',width:164,height:143,flip:true},
  {x:2995,y:1140,rx:91,ry:47,art:'reef',width:278,height:154},
  {x:3620,y:750,rx:93,ry:48,art:'ridge',width:273,height:160,flip:true},
  {x:3500,y:465,rx:108,ry:54,art:'reef',width:316,height:177},
  {x:3960,y:1170,rx:131,ry:65,art:'ridge',width:388,height:226},
  {x:4480,y:1050,rx:51,ry:34,art:'rock',width:142,height:131,flip:true},
  {x:590,y:1760,rx:125,ry:62,art:'ridge',width:345,height:206},
  {x:380,y:1900,rx:56,ry:30,art:'rock',width:143,height:126}
];

export const WIND_ZONE = { x: 4060, y: 2640, rx: 935, ry: 930 };
export const FINAL_SQUALL = { x: 3730, y: 422, rx: 710, ry: 350 };
/** Continuous opposing currents, never invisible walls; each has a broad open end. */
export const CURRENT_BANDS = [
  { x: 1640, y: 2330, rx: 1640, ry: 128, flowX: 0, flowY: 378 },
  { x: 3990, y: 640, rx: 105, ry: 342, flowX: -374, flowY: 45 }
] as const;
export function seaBarrierFlow(p: SeaPoint, sail:boolean): SeaPoint {
  let x=0,y=0;
  for(const band of CURRENT_BANDS){
    const nx=Math.abs((p.x-band.x)/band.rx), ny=Math.abs((p.y-band.y)/band.ry);
    // Flat central channel, feathered rim: incoming momentum cannot cross it.
    const soft = (n:number) => Math.min(1,Math.max(0,(1-n)*4));
    const weight=soft(nx)*soft(ny)*(sail?1:.64);
    x+=band.flowX*weight;y+=band.flowY*weight;
  }
  return {x,y};
}
export const WHIRLPOOLS = [
  { x: 930,y: 1060,range: 270,core: 56 },
  { x: 1165,y: 714,range: 214,core: 47 },
  { x: 682,y: 912,range: 190,core: 44 },
  { x: 885,y: 1334,range: 245,core: 50 }
] as const;
export const SEA_SERPENTS = [
  { x: 2740,y: 1920,range: 438,speed: 165,phase: .5 },
  { x: 3085,y: 2150,range: 370,speed: 153,phase: 2.4 }
] as const;

export interface VoyageProgress {
  eastSeal: boolean;
  westSeal: boolean;
  refugeTreasure: boolean;
  checkpoint: SeaPoint;
  visitedBuoys: Set<SeaSite>;
}
export interface BoatState extends SeaPoint { vx:number;vy:number;heading:number; sail:boolean }
export interface SeaEnemy extends SeaPoint { heading:number; chase:boolean; phase:number; biteCooldown:number }
const progressByAdventure = new WeakMap<object,VoyageProgress>();
export const distance = (a:SeaPoint,b:SeaPoint) => Math.hypot(a.x-b.x,a.y-b.y);
export const createVoyageProgress = (): VoyageProgress => ({ eastSeal:false, westSeal:false, refugeTreasure:false, checkpoint:{...VOYAGE_LAUNCH},visitedBuoys:new Set() });
export function voyageProgressFor(adventure:object): VoyageProgress {
  let progress = progressByAdventure.get(adventure);
  if (!progress) {
    progress = createVoyageProgress();
    progressByAdventure.set(adventure,progress);
  }
  return progress;
}
export const createBoat = (point: SeaPoint = VOYAGE_LAUNCH):BoatState => ({...point,vx:0,vy:0,heading:0,sail:true});
export const createSeaEnemies = ():SeaEnemy[] => SEA_SERPENTS.map(e=>({x:e.x,y:e.y,heading:0,chase:false,phase:e.phase,biteCooldown:0}));
const ellipse = (p:SeaPoint,z:SeaPoint&{rx:number;ry:number},grow=0) => ((p.x-z.x)/(z.rx+grow))**2 + ((p.y-z.y)/(z.ry+grow))**2;
const land = [EAST_ISLET,WEST_ISLET,REFUGE_ISLET,SANCTUARY_ISLET,LOST_ISLAND];

export function seaCollision(point:SeaPoint, margin=29): 'land'|'reef'|undefined {
  const {x,y}=point;
  if (x<margin || y<margin || x>VOYAGE_WIDTH-margin || y>VOYAGE_HEIGHT-margin) return 'land';
  if (shoreCoastX(y)>0 && x<=shoreCoastX(y)+margin) return 'land';
  if (land.some(islet=>ellipse(point,islet,margin)<1)) return 'land';
  if (VOYAGE_REEFS.some(reef=>ellipse(point,reef,margin)<1)) return 'reef';
}
export const safeSea = (point:SeaPoint) => seaCollision(point)===undefined;

export function seaCurrent(p: SeaPoint, seconds:number, sail:boolean):SeaPoint {
  const edge = Math.max(0,1-Math.sqrt(ellipse(p,WIND_ZONE)));
  const gust = .7 + .3*Math.sin(seconds*1.35+(p.y/700));
  const barrier = seaBarrierFlow(p,sail);
  let x = 170*edge*gust*(sail?1:.61)+barrier.x, y = -118*edge*gust*(sail?1:.59)+barrier.y;
  const squall = Math.max(0, 1-Math.sqrt(ellipse(p,FINAL_SQUALL)));
  x -= 157*squall*(sail?1:.52);
  y += 132*squall*(sail?1:.54);
  for (const w of WHIRLPOOLS) {
    const dx=p.x-w.x,dy=p.y-w.y,d=Math.hypot(dx,dy),weight=Math.max(0,1-d/w.range);
    if (!weight) continue;
    const radial = (sail?126:54)*weight;
    const tangent = (sail?174:107)*weight;
    const den=Math.max(1,d);
    x +=(-dx*radial-dy*tangent)/den;
    y +=(-dy*radial+dx*tangent)/den;
  }
  return {x,y};
}

/** Input is normalized diagonally. Dropping the sail makes rowing slower and drift more manageable. */
export function sailStep(b:BoatState,ix:number,iy:number,elapsed:number,seconds:number):
  {hurt?: 'reef'|'whirlpool'; moving:boolean} {
  const dt = Math.min(.058,Math.max(0,elapsed)), d=Math.hypot(ix,iy);
  const local = seaCurrent(b,seconds,b.sail);
  const speed = b.sail?297:205, blend = Math.min(1,dt*(b.sail?3.5:6.7));
  b.vx += ((d?ix/d*speed:0) + local.x - b.vx)*blend;
  b.vy += ((d?iy/d*speed:0) + local.y - b.vy)*blend;
  if(d) {
    const target=Math.atan2(iy,ix), a=target-b.heading;
    b.heading += Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*11);
  }
  const moving = Math.hypot(b.vx,b.vy)>24;
  const nx={x:b.x+b.vx*dt,y:b.y}, ny={x:b.x,y:b.y+b.vy*dt};
  let reefImpact=false;
  const cx=seaCollision(nx);
  if(!cx)b.x=nx.x;
  else if(cx){reefImpact=cx==='reef'&&Math.abs(b.vx)>150;b.vx=0;}
  ny.x=b.x;
  const cy=seaCollision(ny);
  if(!cy)b.y=ny.y;
  else if(cy){reefImpact=reefImpact||(cy==='reef'&&Math.abs(b.vy)>150);b.vy=0;}
  if(WHIRLPOOLS.some(w=>distance(b,w)<w.core)) return {hurt:'whirlpool',moving};
  return { hurt:reefImpact?'reef':undefined,moving };
}

export function approachShelter(p:SeaPoint): boolean {
  return [VOYAGE_LAUNCH,EAST_SEAL,WEST_SEAL,REFUGE,SANCTUARY_MOORING,ISLAND_MOORING]
    .some(point=>distance(p,point)<155);
}

/** Serpents can be lost when a rocky footprint obstructs their sight or near a refuge. */
export function stepSeaEnemies(enemies:SeaEnemy[], boat:SeaPoint, seconds:number, elapsed:number):boolean {
  const dt=Math.min(.058,elapsed);
  let attacked=false;
  enemies.forEach((s,i)=>{
    const home=SEA_SERPENTS[i], toBoat=distance(s,boat);
    s.biteCooldown=Math.max(0,s.biteCooldown-dt);
    const lineClear=()=>{
      for(let f=.12;f<1;f+=.12)
        if(seaCollision({x:s.x+(boat.x-s.x)*f,y:s.y+(boat.y-s.y)*f},12)) return false;
      return true;
    };
    s.chase = !approachShelter(boat) && distance(home,boat)<home.range+300
      && toBoat<(s.chase?home.range+150:home.range) && lineClear();
    const phase=seconds*.48+home.phase, target=s.chase?boat:
      {x:home.x+Math.cos(phase)*143,y:home.y+Math.sin(phase*1.29)*98};
    const distanceToTarget=distance(s,target);
    if(distanceToTarget>2) {
      const travel=Math.min(distanceToTarget,home.speed*dt*(s.chase?1:.43));
      const dX=(target.x-s.x)*travel/distanceToTarget,dY=(target.y-s.y)*travel/distanceToTarget;
      const x={x:s.x+dX,y:s.y},y={x:s.x,y:s.y+dY};
      if(!seaCollision(x,60))s.x=x.x;
      y.x=s.x;
      if(!seaCollision(y,60))s.y=y.y;
      if(Math.abs(dX)>.01)s.heading=Math.atan2(dY,dX);
    }
    if(s.chase&&distance(s,boat)<52&&!s.biteCooldown){s.biteCooldown=1.65;attacked=true;}
  });
  return attacked;
}

export type SeaSite = 'east'|'west'|'refuge'|'sanctuary'|'island'|'coast';
export const VOYAGE_SITES: readonly {id:SeaSite;point:SeaPoint;name:string}[] = [
  { id:'east', point:EAST_SEAL, name:'Sello de las Corrientes' },
  { id:'west', point:WEST_SEAL, name:'Sello de los Remolinos' },
  { id:'refuge',point:REFUGE,name:'Refugio de los Navegantes' },
  { id:'sanctuary',point:SANCTUARY_MOORING,name:'Santuario del Mar' },
  { id:'island',point:ISLAND_MOORING,name:'Isla Perdida' },
  { id:'coast',point:VOYAGE_LAUNCH,name:'Orilla Esmeralda' }
];
export const nearestSeaSite = (boat:SeaPoint, radius=118) =>
  VOYAGE_SITES.filter(site=>distance(site.point,boat)<radius).sort((a,b)=>distance(a.point,boat)-distance(b.point,boat))[0];
export const voyageSealCount = (p:VoyageProgress):number => Number(p.eastSeal)+Number(p.westSeal);
export const sanctuaryUnlocked = (p:VoyageProgress) => p.eastSeal && p.westSeal;
export const islandUnlocked = (seaFragment:boolean) => seaFragment;
export function claimSeaSeal(p:VoyageProgress,site:'east'|'west'):boolean {
  const key = site==='east'?'eastSeal':'westSeal';
  if(p[key])return false;
  p[key]=true;
  p.checkpoint={...(site==='east'?EAST_SEAL:WEST_SEAL)};
  return true;
}
