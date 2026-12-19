/** Deterministic side-view mountain course, in logical pixels relative to the player's feet. */
export type SnowMaterial = 'snow' | 'ice' | 'wood';
export interface SnowSolid { x:number; y:number; w:number; h:number; surface:SnowMaterial }
const slab=(x:number,y:number,w:number,surface:SnowMaterial='snow'):SnowSolid=>
  ({x,y,w,h:surface==='snow'?100:65,surface});
export const MOUNTAIN_WIDTH=6140, MOUNTAIN_HEIGHT=1250;
export const MOUNTAIN_TERRAIN=[
  slab(0,1050,510),slab(590,1019,610),slab(1430,1019,330),
  slab(1760,827,630),slab(2470,785,375,'ice'),slab(2845,785,150),
  slab(2995,588,385),slab(3380,588,325,'ice'),slab(4015,588,390),
  slab(4449,635,170,'ice'),slab(4680,715,210,'ice'),slab(4940,805,190,'ice'),
  slab(5190,889,220,'ice'),slab(5485,974,250,'ice'),slab(5790,1045,350),
] as const;
export const MOUNTAIN_GATE:SnowSolid={x:4370,y:395,w:24,h:193,surface:'wood'};
export const MOUNTAIN_CLIMBS=[
  {x:1744,bottom:1019,top:827,end:1783,worn:true},
  {x:2979,bottom:785,top:588,end:3018,worn:false},
] as const;
export const MOUNTAIN_LOGS=[
  {start:1080,end:1152,y:1019,gapStart:1200,gapEnd:1430},
  {start:3570,end:3659,y:588,gapStart:3705,gapEnd:4015},
] as const;
export const MOUNTAIN_COVERS=[
  {x:2525,y:785,r:43},{x:2775,y:785,r:45},{x:3490,y:588,r:42},
  {x:5100,y:805,r:40},{x:5608,y:974,r:45},
] as const;
export const MOUNTAIN_GUSTS=[
  {start:2470,end:2940,direction:-1,offset:0},
  {start:3380,end:3890,direction:1,offset:1.9},
  {start:4670,end:5740,direction:1,offset:3.1},
] as const;
export const MOUNTAIN_CHECKPOINTS=[
  {x:236,y:1050,name:'Bosque de los abetos'},{x:1905,y:827,name:'Cornisa del oso blanco'},
  {x:3138,y:588,name:'Paso de los vientos'},{x:4045,y:588,name:'Refugio de la cumbre'},
  {x:4800,y:715,name:'Sendero de regreso'},
] as const;
export const ROD_PARTS=[
  {x:337,y:1050,name:'Vara'},{x:2245,y:827,name:'Sedal'},{x:3230,y:588,name:'Anzuelo'},
] as const;
export const MOUNTAIN_IGLOO={x:4215,y:588};
const ENCOUNTERS=[
  {x:2038,y:827,lo:1965,hi:2190,kind:'bear'},
  {x:2670,y:785,lo:2580,hi:2690,kind:'bear'},
  {x:4102,y:588,lo:4078,hi:4140,kind:'penguin'},
  {x:4280,y:588,lo:4268,hi:4345,kind:'penguin'},
] as const;
const HALF=13, BODY=45;
const clamp=(n:number,min:number,max:number):number=>Math.max(min,Math.min(max,n));
const moveTo=(n:number,g:number,a:number):number=>n+clamp(g-n,-a,a);
const overlaps=(a:number,b:number,c:number,d:number):boolean=>a<d-0.01&&b>c+0.01;
export interface MountainEnemy {
  x:number;y:number;lo:number;hi:number;kind:'bear'|'penguin';face:-1|1;
  mode:'pace'|'windup'|'charge'|'rest';timer:number;
}
export interface MountainState {
  x:number;feet:number;vx:number;vy:number;face:-1|1;
  grounded:boolean;surface:SnowMaterial;coyote:number;buffer:number;climb:number;climbCooldown:number; climbingMotion:boolean;
  logXs:number[];bridges:boolean[];pushing:boolean;parts:boolean[];rod:boolean;
  checkpoint:number;energy:number;invulnerable:number;clock:number;events:number;note:string;
  enemies:MountainEnemy[];fragment:boolean;entry:boolean;completed:boolean;falls:number;
}
export interface MountainInput { move?:-1|0|1;up?:boolean;down?:boolean;jump?:boolean;action?:boolean }
export const mountainGustMode=(seconds:number,offset:number):'calm'|'warning'|'gust'=>{
  const p=((seconds+offset)%6+6)%6;
  return p<3.38?'calm':p<4.12?'warning':'gust';
};
export function mountainWind(s:MountainState):{direction:-1|0|1;mode:'calm'|'warning'|'gust';sheltered:boolean}{
  const z=MOUNTAIN_GUSTS.find(p=>s.x>=p.start&&s.x<=p.end);
  return {direction:z?.direction??0,mode:z?mountainGustMode(s.clock,z.offset):'calm',
    sheltered:MOUNTAIN_COVERS.some(p=>Math.abs(p.y-s.feet)<38&&Math.abs(s.x-p.x)<p.r)};
}
export function createMountainState(energy=100,fragment=false,fromIgloo=false,hasRod=false):MountainState {
  const returning=fromIgloo||fragment, p=returning?MOUNTAIN_IGLOO:MOUNTAIN_CHECKPOINTS[0];
  return {x:p.x,feet:p.y,vx:0,vy:0,face:1,grounded:true,surface:'snow',
    coyote:0.1,buffer:0,climb:-1,climbCooldown:0,climbingMotion:false,
    logXs:MOUNTAIN_LOGS.map(l=>returning?l.end:l.start),bridges:[returning,returning],pushing:false,
    parts:Array<boolean>(3).fill(returning||hasRod),rod:returning||hasRod,checkpoint:returning?3:0,
    energy:clamp(energy,1,100),invulnerable:returning?1:0,clock:0,events:0,note:'',
    enemies:ENCOUNTERS.map(e=>({...e,face:1,mode:'pace',timer:0})),
    fragment,entry:false,completed:false,falls:0};
}
const announce=(s:MountainState,note:string):void=>{s.events++;s.note=note;};
function respawn(s:MountainState):void {
  const p=MOUNTAIN_CHECKPOINTS[s.checkpoint];
  s.x=p.x;s.feet=p.y;s.vx=s.vy=0;s.climb=-1;s.grounded=true;s.coyote=0.1;s.buffer=0;
  s.surface=MOUNTAIN_TERRAIN.find(f=>f.y===p.y&&p.x>=f.x&&p.x<=f.x+f.w)?.surface??'snow';
  s.energy=100;s.invulnerable=1.6;s.falls++;
  MOUNTAIN_LOGS.forEach((l,i)=>{if(!s.bridges[i])s.logXs[i]=l.start;});
  s.enemies=ENCOUNTERS.map(e=>({...e,face:1,mode:'pace',timer:0}));
  announce(s,'Vuelves al último refugio.');
}
function updateAnimal(s:MountainState,e:MountainEnemy,dt:number):void {
  const bear=e.kind==='bear', distance=Math.abs(e.x-s.x);
  e.timer-=dt;
  if(e.mode==='pace'){
    if(Math.abs(e.y-s.feet)<40&&distance<(bear?99:122)&&s.x>=e.lo-14&&s.x<=e.hi+14){
      e.face=s.x<e.x?-1:1;e.mode='windup';e.timer=bear?0.58:0.54;
    }else{
      e.x+=e.face*(bear?48:38)*dt;
      if(e.x<e.lo||e.x>e.hi){e.x=clamp(e.x,e.lo,e.hi);e.face=e.face===1?-1:1;}
    }
  }else if(e.mode==='windup'){
    if(e.timer<=0){e.mode='charge';e.timer=0.56;}
  }else if(e.mode==='charge'){
    e.x=clamp(e.x+e.face*(bear?200:244)*dt,e.lo,e.hi);
    if(e.timer<=0){e.mode='rest';e.timer=bear?1.65:1.2;}
  }else if(e.timer<=0)e.mode='pace';
  if(e.mode==='charge'&&distance<(bear?44:33)&&Math.abs(e.y-s.feet)<(bear?36:24)&&s.invulnerable<=0){
    s.energy=Math.max(0,s.energy-(bear?27:16));
    if(s.energy===0){respawn(s);return;}
    s.invulnerable=1.25;s.vx=e.face*(bear?210:315);s.vy=-170;s.grounded=false;s.coyote=0;
    announce(s,bear?'El oso te ha alcanzado. Salta durante su embestida.':'¡El pingüino te ha empujado!');
  }
}
function bridgeSolid(i:number):SnowSolid {
  const l=MOUNTAIN_LOGS[i];
  return {x:l.gapStart-12,y:l.y,w:l.gapEnd-l.gapStart+24,h:16,surface:'wood'};
}
function logSolid(s:MountainState,i:number):SnowSolid{
  return {x:s.logXs[i],y:MOUNTAIN_LOGS[i].y-28,w:52,h:28,surface:'wood'};
}
const STATIC_SOLIDS:readonly SnowSolid[]=[...MOUNTAIN_TERRAIN,MOUNTAIN_GATE];
function step(s:MountainState,dt:number,input:MountainInput):void {
  const {move=0,up=false,down=false}=input;
  s.clock+=dt;s.invulnerable=Math.max(0,s.invulnerable-dt);
  s.climbCooldown=Math.max(0,s.climbCooldown-dt);
  s.coyote=s.grounded?0.098:Math.max(0,s.coyote-dt);s.buffer=Math.max(0,s.buffer-dt);
  s.pushing=false;s.climbingMotion=false;
  if(s.climb<0&&(up||down)&&s.climbCooldown<=0){
    s.climb=MOUNTAIN_CLIMBS.findIndex(r=>s.feet>=r.top-1&&s.feet<=r.bottom+1&&
      ((up&&Math.abs(s.x-r.x)<22)||(down&&s.feet<=r.top+3&&Math.abs(s.x-r.end)<18)));
    if(s.climb>=0){s.buffer=0;s.grounded=false;}
  }
  if(s.climb>=0){
    const c=MOUNTAIN_CLIMBS[s.climb];
    s.vx=s.vy=0;s.x=c.x;s.grounded=false;s.coyote=0;
    const hands=Number(down)-Number(up);
    const slippery=c.worn&&s.feet<c.bottom-31&&s.feet>c.top+23;
    s.climbingMotion=hands!==0||slippery;
    s.feet=clamp(s.feet+(hands*(c.worn?100:122)+(slippery&&hands===0?37:0))*dt,c.top,c.bottom);
    if(up&&s.feet<=c.top){s.x=c.end;s.climb=-1;s.climbCooldown=0.34;s.grounded=true;}
    if(down&&s.feet>=c.bottom){s.x=c.x-8;s.climb=-1;s.climbCooldown=0.34;s.grounded=true;}
    return;
  }
  if(s.buffer>0&&s.coyote>0&&!down){s.vy=-505;s.grounded=false;s.coyote=s.buffer=0;}
  if(move)s.face=move;
  const wind=mountainWind(s), brace=down&&s.grounded, ice=s.grounded&&s.surface==='ice';
  const accel=brace?2400:ice?(move?630:255):move?(s.grounded?1600:1080):s.grounded?1550:310;
  s.vx=moveTo(s.vx,move*(brace?76:ice?259:236),accel*dt);
  if(wind.mode==='gust'&&!wind.sheltered&&!brace)
    s.vx=clamp(s.vx+wind.direction*(s.grounded?560:760)*dt,-330,330);
  const oldX=s.x, oldFeet=s.feet, dx=s.vx*dt;
  let nextX=clamp(s.x+dx,HALF,MOUNTAIN_WIDTH-HALF);
  MOUNTAIN_LOGS.forEach((log,i)=>{
    if(s.bridges[i]||move!==1||dx<=0||!s.grounded||Math.abs(oldFeet-log.y)>0.25
      ||oldX>s.logXs[i]||nextX+HALF<s.logXs[i]-0.2)return;
    s.logXs[i]=Math.min(log.end,s.logXs[i]+119*dt);s.pushing=true;
    if(s.logXs[i]>=log.end){s.bridges[i]=true;announce(s,'El tronco ha encajado. ¡Ya puedes cruzar!');}
  });
  const solids=[...(s.fragment?MOUNTAIN_TERRAIN:STATIC_SOLIDS),
    ...MOUNTAIN_LOGS.map((_,i)=>s.bridges[i]?bridgeSolid(i):logSolid(s,i))];
  for(const p of solids){
    if(!overlaps(oldFeet-BODY,oldFeet,p.y,p.y+p.h)||
      !overlaps(nextX-HALF,nextX+HALF,p.x,p.x+p.w))continue;
    if(dx>0&&oldX<=p.x+0.25){nextX=Math.min(nextX,p.x-HALF);s.vx=0;}
    if(dx<0&&oldX>=p.x+p.w-0.25){nextX=Math.max(nextX,p.x+p.w+HALF);s.vx=0;}
  }
  s.x=nextX;s.vy=Math.min(860,s.vy+1380*dt);
  let nextFeet=oldFeet+s.vy*dt;s.grounded=false;
  for(const p of solids){
    if(!overlaps(nextX-HALF,nextX+HALF,p.x,p.x+p.w))continue;
    if(s.vy>=0&&oldFeet<=p.y+0.001&&nextFeet>=p.y){nextFeet=p.y;s.grounded=true;s.surface=p.surface;}
    else if(s.vy<0&&oldFeet-BODY>=p.y+p.h&&nextFeet-BODY<=p.y+p.h){nextFeet=p.y+p.h+BODY;s.vy=0;}
  }
  s.feet=nextFeet;if(s.grounded)s.vy=0;
  if(s.feet>MOUNTAIN_HEIGHT||(s.feet>1125&&s.x<4405)){respawn(s);return;}
  for(let i=s.checkpoint+1;i<MOUNTAIN_CHECKPOINTS.length;i++){
    const p=MOUNTAIN_CHECKPOINTS[i];
    if(s.grounded&&Math.abs(s.x-p.x)<38&&Math.abs(s.feet-p.y)<0.2){s.checkpoint=i;announce(s,'Refugio · '+p.name);}
  }
  ROD_PARTS.forEach((p,i)=>{
    if(s.parts[i]||Math.abs(s.x-p.x)>27||Math.abs(s.feet-p.y)>42)return;
    s.parts[i]=true;announce(s,i===0?'Vara recogida para la caña.':p.name+' recogido para la caña.');
  });
  for(const e of s.enemies)if(!(s.fragment&&e.kind==='penguin'))updateAnimal(s,e,dt);
  if(s.fragment&&s.x>=6050&&s.grounded&&s.feet===1045)s.completed=true;
}
export function advanceMountain(s:MountainState,seconds:number,input:MountainInput={}):void {
  if(s.completed||s.entry||!(seconds>=0))return;
  if(input.jump)s.buffer=0.12;
  let remaining=Math.min(0.1,seconds);
  while(remaining>0.00001&&!s.completed){const dt=Math.min(remaining,1/120);remaining-=dt;step(s,dt,input);}
  if(input.action&&Math.abs(s.x-MOUNTAIN_IGLOO.x)<52&&Math.abs(s.feet-MOUNTAIN_IGLOO.y)<12){
    if(s.fragment)announce(s,'Ya tienes el fragmento. Baja por el sendero de la derecha.');
    else if(!s.parts.every(Boolean))announce(s,'Te faltan piezas para fabricar la caña.');
    else if(!s.rod){s.rod=true;announce(s,'Caña montada. Pulsa Acción para entrar en el iglú.');}
    else s.entry=true;
  }
}
