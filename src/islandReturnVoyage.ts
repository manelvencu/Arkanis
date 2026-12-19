import type { BoatState, SeaEnemy, SeaPoint, SeaRock } from './emeraldVoyage.ts';

export const RETURN_WIDTH=3780, RETURN_HEIGHT=2780;
export const RETURN_START={x:690,y:480};
export const RETURN_REFUGE={x:1900,y:1310};
export const RETURN_LANDING={x:3190,y:2310};
export const RETURN_ROUTE=[RETURN_START,{x:860,y:625},{x:1195,y:780},{x:1360,y:1020},
  {x:1620,y:1210},RETURN_REFUGE,{x:2130,y:1370},{x:2355,y:1540},{x:2495,y:1815},
  {x:2810,y:2040},{x:3030,y:2250},RETURN_LANDING] as const;
export const RETURN_MOORINGS=[RETURN_START,RETURN_REFUGE,RETURN_LANDING] as const;
export const RETURN_MOORING_RANGE=104;
export const RETURN_SHORES=[
  {x:440,y:243,rx:266,ry:169},
  {x:1770,y:1460,rx:109,ry:70},
  {x:3515,y:2482,rx:250,ry:151}
] as const;
export const RETURN_VORTICES=[
  {x:1150,y:1075,range:209,core:50},
  {x:2610,y:1490,range:245,core:60},
  {x:3100,y:1898,range:185,core:44}
] as const;
export const RETURN_GALES=[
  {name:'Corriente de las Agujas',x:1125,y:710,rx:612,ry:234,vx:-68,vy:176,phase:.8},
  {name:'Ráfagas de mar abierto',x:2225,y:1350,rx:510,ry:306,vx:132,vy:-148,phase:2.4},
  {name:'Viento de las montañas',x:3010,y:2185,rx:532,ry:354,vx:-144,vy:-102,phase:.6}
] as const;

const reef=(x:number,y:number,rx:number,ry:number,art:SeaRock['art'],flip=false):SeaRock=>
  ({x,y,rx,ry,art,flip,width:Math.round(rx*2.85),height:Math.round(ry*(art==='rock'?3.95:3.28))});
export const RETURN_REEFS=[
  reef(363,548,111,59,'reef'),reef(604,710,105,56,'ridge',true),reef(780,922,90,56,'reef'),
  reef(890,423,97,51,'reef',true),reef(1111,332,135,63,'ridge'),reef(1300,505,118,54,'ridge'),
  reef(1470,687,107,55,'reef',true),reef(1503,870,55,35,'rock'),reef(958,1115,51,30,'rock'),
  reef(1212,1320,112,59,'ridge',true),reef(1372,1473,80,40,'reef'),
  reef(1763,872,145,67,'ridge',true),reef(1908,1051,90,46,'reef'),reef(2091,1083,49,32,'rock'),
  reef(2050,1607,120,59,'reef',true),reef(2240,1810,59,38,'rock'),
  reef(2470,1150,123,62,'ridge'),reef(2680,1255,124,62,'reef'),reef(2781,1584,97,48,'reef',true),
  reef(2710,1770,67,41,'rock'),reef(2462,2040,136,68,'ridge',true),reef(2590,2260,93,54,'reef'),
  reef(2857,2309,46,34,'rock',true),reef(3325,1920,124,62,'ridge'),
  reef(3535,2100,102,50,'reef',true),reef(3090,2549,94,58,'reef'),reef(2990,2080,49,27,'rock')
] as const;
const SERPENTS=[
  {x:1555,y:1120,speed:178,range:385,phase:.5},
  {x:2830,y:2105,speed:167,range:370,phase:2.4}
] as const;
const FLOES=[
  {x:2730,y:1900,rx:61,ry:29,dx:105,dy:66,phase:1.04,pulse:.65},
  {x:2925,y:2178,rx:49,ry:25,dx:75,dy:-82,phase:3.2,pulse:.56},
  {x:3275,y:2127,rx:76,ry:37,dx:86,dy:65,phase:2.6,pulse:.66},
  {x:3355,y:2282,rx:46,ry:29,dx:-53,dy:61,phase:5.5,pulse:.46}
] as const;
export const returnDistance=(a:SeaPoint,b:SeaPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const metric=(p:SeaPoint,z:SeaPoint&{rx:number;ry:number},margin=0)=>((p.x-z.x)/(z.rx+margin))**2+((p.y-z.y)/(z.ry+margin))**2;
export const createReturnBoat=(p:SeaPoint=RETURN_START):BoatState=>({...p,heading:Math.PI/4,vx:0,vy:0,sail:true});
export const createReturnEnemies=():SeaEnemy[]=>SERPENTS.map(e=>({x:e.x,y:e.y,heading:0,chase:false,phase:e.phase,biteCooldown:0}));
export const returnFloePositions=(seconds:number)=>FLOES.map(f=>{
  const a=f.phase+f.pulse*seconds;
  const dx=Math.sin(a)*f.dx,dy=Math.cos(a*.8)*f.dy;
  const point=(k:number)=>({x:f.x+k*dx,y:f.y+k*dy});
  const margin=Math.ceil(Math.max(f.rx*1.35,f.ry*1.6));
  // Clip drift to its first solid shore/reef contact, using the visible ice radius.
  let free=1;
  for(let i=1;i<=12;i++)if(returnCollision(point(i/12),margin)){
    let lo=(i-1)/12,hi=i/12;
    for(let n=0;n<9;n++){const mid=(lo+hi)/2;if(returnCollision(point(mid),margin))hi=mid;else lo=mid;}
    free=lo;break;
  }
  return {...point(free),rx:f.rx,ry:f.ry,angle:Math.sin(a)*.26};
});
export function returnCollision(p:SeaPoint,margin=25):'shore'|'reef'|undefined {
  if(p.x<margin||p.y<margin||p.x>RETURN_WIDTH-margin||p.y>RETURN_HEIGHT-margin
    ||RETURN_SHORES.some(s=>metric(p,s,margin)<1))return 'shore';
  if(RETURN_REEFS.some(r=>metric(p,r,margin)<1))return 'reef';
}
export const returnSheltered=(p:SeaPoint)=>RETURN_MOORINGS.some(m=>returnDistance(m,p)<135);
export function returnCurrent(p:SeaPoint,s:number,sail:boolean):SeaPoint {
  if(returnSheltered(p))return {x:0,y:0};
  let x=0,y=0;
  for(const g of RETURN_GALES){
    const edge=Math.max(0,1-Math.sqrt(metric(p,g)));
    const weight=Math.sqrt(edge)*(.82+.18*Math.sin(s*1.52+g.phase))*(sail?1:.52);
    x+=g.vx*weight;y+=g.vy*weight;
  }
  for(const w of RETURN_VORTICES){
    const dx=p.x-w.x,dy=p.y-w.y,d=Math.max(1,Math.hypot(dx,dy));
    const q=Math.max(0,1-d/w.range)*(sail?1:.58);
    x+=(-dx*149-dy*147)/d*q;
    y+=(-dy*149+dx*147)/d*q;
  }
  return {x,y};
}
export function stepReturnBoat(b:BoatState,ix:number,iy:number,elapsed:number,seconds:number):
  {hurt?:'reef'|'whirlpool'|'ice';moving:boolean} {
  const dt=Math.max(0,Math.min(.055,elapsed)), d=Math.hypot(ix,iy);
  const c=returnCurrent(b,seconds,b.sail), speed=b.sail?291:203, grip=Math.min(1,dt*(b.sail?3.8:7));
  b.vx+=((d?ix/d*speed:0)+c.x-b.vx)*grip;
  b.vy+=((d?iy/d*speed:0)+c.y-b.vy)*grip;
  if(d){ const a=Math.atan2(iy,ix)-b.heading;b.heading+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*11); }
  let hurt:'reef'|'whirlpool'|'ice'|undefined;
  const moving=Math.hypot(b.vx,b.vy)>21;
  const floes=returnFloePositions(seconds);
  const advance=(axis:'x'|'y',v:'vx'|'vy')=>{
    const point={x:b.x,y:b.y,[axis]:b[axis]+b[v]*dt};
    const obstacle=returnCollision(point);
    // A drifting floe never permanently pins the raft: the player can retreat out of overlap.
    const ice=floes.some(f=>metric(point,f,22)<1&&metric(point,f,22)<metric(b,f,22));
    if(!obstacle&&!ice)b[axis]=point[axis];
    else{
      if(ice&&Math.abs(b[v])>74)hurt='ice';
      else if(obstacle==='reef'&&Math.abs(b[v])>134&&!hurt)hurt='reef';
      b[v]=0;
    }
  };
  advance('x','vx');advance('y','vy');
  if(RETURN_VORTICES.some(w=>returnDistance(b,w)<w.core))hurt='whirlpool';
  return {hurt,moving};
}
export function stepReturnEnemies(enemies:SeaEnemy[],boat:SeaPoint,s:number,elapsed:number):boolean {
  const dt=Math.max(0,Math.min(.055,elapsed));
  let bite=false;
  enemies.forEach((e,i)=>{
    const home=SERPENTS[i],d=returnDistance(e,boat);
    e.biteCooldown=Math.max(0,e.biteCooldown-dt);
    e.chase=!returnSheltered(boat)&&returnDistance(home,boat)<home.range+185
      &&d<(e.chase?home.range+125:home.range)
      &&[.2,.4,.6,.8].every(f=>!returnCollision({x:e.x+(boat.x-e.x)*f,y:e.y+(boat.y-e.y)*f},12));
    const phase=s*.54+home.phase, target=e.chase?boat:{x:home.x+Math.cos(phase)*143,y:home.y+Math.sin(phase*1.13)*89};
    const den=Math.max(1,returnDistance(e,target));
    const travel=Math.min(den,dt*home.speed*(e.chase?1:.43));
    const vx=(target.x-e.x)/den*travel,vy=(target.y-e.y)/den*travel;
    if(!returnCollision({x:e.x+vx,y:e.y},60))e.x+=vx;
    if(!returnCollision({x:e.x,y:e.y+vy},60))e.y+=vy;
    if(Math.hypot(vx,vy)>.01)e.heading=Math.atan2(vy,vx);
    if(e.chase&&d<49&&!e.biteCooldown){e.biteCooldown=1.75;bite=true;}
  });
  return bite;
}
