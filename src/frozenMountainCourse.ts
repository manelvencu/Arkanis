/** Deterministic side-view mountain course in logical world pixels, measured at the feet. */
export type SnowMaterial = 'snow' | 'ice' | 'wood';
export interface SnowSolid { x:number; y:number; w:number; h:number; surface:SnowMaterial; oneWay?:boolean }
const slab=(x:number,y:number,w:number,surface:SnowMaterial='snow',oneWay=false):SnowSolid=>
  ({x,y,w,h:oneWay?14:surface==='snow'?100:65,surface,oneWay});
export const MOUNTAIN_CAMERA_WIDTH=960;
export const MOUNTAIN_SECTION_WIDTH=2160;
export const MOUNTAIN_WIDTH=MOUNTAIN_SECTION_WIDTH*14, MOUNTAIN_HEIGHT=1930;
const SECTION_DATA=[
  ['forest','Bosque de abetos','Salta el arroyo helado y recoge la vara sobre la roca.',1680],
  ['wind','Cornisa del viento','Espera tras las rocas; cruza las cornisas saltando entre ráfagas.',1500],
  ['log','Barranco del tronco','Busca el sedal en la repisa y empuja el tronco hasta el barranco.',1320],
  ['rope','Pared de cuerdas','Sube la escalera, salta a la otra repisa y usa la cuerda.',1140],
  ['bear','Territorio del oso','El anzuelo está en la senda del oso. Espera su embestida en una repisa y baja cuando se aleje.',930],
  ['thin-ice','Lago bajo la nieve','El hielo se agrieta al pisarlo. Las rocas claras no se hunden.',750],
  ['penguins','Terraza del iglú','Escapa de las bolas de nieve por las repisas y monta la caña al pie del iglú.',570],
  ['chute','Tobogán helado','Carril alto rápido o ruta baja más controlable: ambos van a la garganta.',570],
  ['icicles','Sendero de carámbanos','El polvo anuncia el hielo que caerá. Enlaza las repisas cuando se despeje el camino.',750],
  ['bridge','Puente colgante','Las tablas oscilan con el viento. Descansa sobre la roca central.',930],
  ['gallery','Galería de hielo','Abajo hay paso seguro; arriba, monedas entre pilares.',1110],
  ['avalanche','Ladera de avalancha','Sube a las rocas, deja pasar la avalancha por debajo y salta al siguiente refugio.',1290],
  ['bear-escape','Estrecho del oso','Usa los salientes y refugios para perder al oso cuesta abajo.',1470],
  ['floes','Último deshielo','Pasa de témpano en témpano para llegar al sendero de salida.',1650],
] as const;
export const MOUNTAIN_SECTIONS=SECTION_DATA.map(([id,title,hint,y],i)=>({
  id,title,hint,y,side:(i<7?'up':'down') as 'up'|'down',start:i*MOUNTAIN_SECTION_WIDTH,end:(i+1)*MOUNTAIN_SECTION_WIDTH,
}));
export const mountainSection=(x:number)=>MOUNTAIN_SECTIONS[Math.max(0,Math.min(13,Math.floor(x/MOUNTAIN_SECTION_WIDTH)))];
const at=(s:number,x:number):number=>MOUNTAIN_SECTIONS[s].start+x;
const level=(s:number):number=>MOUNTAIN_SECTIONS[s].y;
const terrain:SnowSolid[]=[];
function add(s:number,x:number,w:number,dy=0,surface:SnowMaterial='snow',oneWay=false):void {
  terrain.push(slab(at(s,x),level(s)+dy,w,surface,oneWay));
}
function rise(s:number):void {
  // 3 × 60px steps: within the normal jump arc, not a bypass around the challenge.
  add(s,1730,144,-60);add(s,1874,143,-120);add(s,2017,143,-180);
}
function fall(s:number):void {
  add(s,1730,144,60);add(s,1874,143,120);add(s,2017,143,180);
}
// 1. Snow and ice tutorial, then the elevated rod stick.
add(0,0,500);add(0,500,239,0,'ice');add(0,834,116,0,'ice');add(0,950,780);
add(0,1090,180,-72,'snow',true);rise(0);
// 2. Open cornice broken by short snow stretches and shelters.
add(1,0,287);add(1,287,493,0,'ice');add(1,780,180);
add(1,1035,111,-57);add(1,1224,118,-19,'ice');add(1,1413,124,-52);
add(1,1595,135);rise(1);
// 3. Rod line on a short high detour before a gap too wide for a normal jump.
add(2,0,925);add(2,408,178,-70,'snow',true);add(2,1215,515);rise(2);
// 4. Ladder, low landing, short jump, second landing, rope, then the top trail.
add(3,0,1080);add(3,1075,133,-100);add(3,1265,102,-100);
add(3,1340,820,-210);
// 5. Bear on the lower trail; snow ledges above give a second route.
add(4,0,1730);add(4,484,150,-68,'snow',true);add(4,675,200,-122,'snow',true);
add(4,973,152,-122,'snow',true);add(4,1171,152,-65,'snow',true);rise(4);
// 6. Required lake crossing through mixed stable rocks and fragile ice.
add(5,0,370);add(5,618,108,0);add(5,967,106,-3);add(5,1319,115,0);
add(5,1653,77,0);rise(5);
// 7. Penguin terrace and igloo; the other side is gated until fishing reward.
add(6,0,746);add(6,805,109,-62);add(6,981,101,-22,'ice');add(6,1143,153);
add(6,1367,110,-63);add(6,1542,102,-20,'ice');add(6,1704,456);
add(6,589,123,-57,'snow',true);add(6,1189,90,-60,'snow',true);
// 8. Two lanes on the chute. Two one-way shelves lead into the high, icy lane.
add(7,0,475);add(7,475,525,0,'ice');add(7,1000,370);add(7,1370,360,0,'ice');
add(7,180,158,-56,'snow',true);add(7,366,321,-105,'ice',true);
add(7,710,331,-90,'ice',true);add(7,1071,280,-56,'ice',true);fall(7);
// 9. Icicle corridor; each hazard has a traversable safe approach.
add(8,0,675);add(8,744,118,-49,'ice');add(8,926,151,-86);
add(8,1159,110,-44,'ice');add(8,1337,393);fall(8);
// 10. Two suspended decks with a stable rock midway.
add(9,0,474);add(9,985,128);add(9,1608,122);fall(9);
// 11. Optional sequence of progressively taller pillars over a safe low way.
add(10,0,1730);add(10,362,113,-65,'snow',true);add(10,507,119,-123,'ice',true);
add(10,676,122,-184,'ice',true);add(10,859,121,-184,'ice',true);
add(10,1041,118,-174,'ice',true);add(10,1210,133,-114,'ice',true);add(10,1389,132,-57,'snow',true);fall(10);
// 12. Avalanche runout broken by marked refuges.
add(11,0,417);add(11,417,168,0,'ice');add(11,660,111,-64);
add(11,844,126,0,'ice');add(11,1045,111,-68);add(11,1223,134,0,'ice');
add(11,1430,105,-58);add(11,1605,125);fall(11);
// 13. A lower, continuous route with short elevated refuges off the bear's path.
add(12,0,870);add(12,870,166,0,'ice');add(12,1098,124,-56);
add(12,1296,145,-15,'ice');add(12,1515,215);add(12,499,120,-58,'snow',true);
add(12,853,119,-61,'snow',true);fall(12);
// 14. Floes across the thawed portion of the final stream.
add(13,0,385);add(13,895,106);add(13,1480,680);
export const MOUNTAIN_TERRAIN:readonly SnowSolid[]=terrain;
export const MOUNTAIN_GATE:SnowSolid={x:at(6,2091),y:level(6)-189,w:24,h:189,surface:'wood'};
export const MOUNTAIN_CLIMBS=[
  {x:at(3,1050),bottom:level(3),top:level(3)-100,end:at(3,1090),worn:true},
  {x:at(3,1344),bottom:level(3)-100,top:level(3)-210,end:at(3,1371),worn:false},
] as const;
export const MOUNTAIN_LOGS=[
  {start:at(2,731),end:at(2,875),y:level(2),gapStart:at(2,925),gapEnd:at(2,1215)},
] as const;
export const MOUNTAIN_COVERS=[
  {x:at(1,365),y:level(1),r:62},{x:at(1,710),y:level(1),r:63},
  {x:at(1,1091),y:level(1)-57,r:42},{x:at(1,1471),y:level(1)-52,r:44},
  {x:at(4,1570),y:level(4),r:76}, {x:at(11,711),y:level(11)-64,r:43},
  {x:at(11,1093),y:level(11)-68,r:43},{x:at(11,1479),y:level(11)-58,r:43},
  {x:at(12,695),y:level(12),r:57},{x:at(12,1160),y:level(12)-56,r:46},
] as const;
export const MOUNTAIN_RECOVERY_HEART={id:'mountain',x:at(4,1570),y:level(4)} as const;
export const MOUNTAIN_GUSTS=[
  {start:at(1,287),end:at(1,1480),direction:-1,offset:0},
  {start:at(9,454),end:at(9,1611),direction:1,offset:2.1},
] as const;
export const MOUNTAIN_CHECKPOINTS=MOUNTAIN_SECTIONS.map((section,i)=>({
  x:at(i,i===0?220:110),y:section.y,name:section.title
}));
export const ROD_PARTS=[
  {x:at(0,1177),y:level(0)-72,name:'Vara'},
  {x:at(2,500),y:level(2)-70,name:'Sedal'},
  {x:at(4,944),y:level(4),name:'Anzuelo'},
] as const;
export const MOUNTAIN_IGLOO={x:at(6,1872),y:level(6)};
const SUMMIT_CHECKPOINT=7, EXIT_X=at(13,2000);
export const MOUNTAIN_MARKERS=[
  {x:at(7,325),y:level(7)-113,label:'Tobogán rápido ↗'},
  {x:at(7,356),y:level(7)-22,label:'Sendero bajo →'},
  {x:at(10,358),y:level(10)-103,label:'Ruta de monedas ↗'},
  {x:at(11,711),y:level(11)-121,label:'Refugio'},{x:at(11,1093),y:level(11)-125,label:'Refugio'},
  {x:at(11,1479),y:level(11)-115,label:'Refugio'},
] as const;
export const MOUNTAIN_BONUS_COINS=[
  {id:'frozen-gallery-1',x:at(10,733),y:level(10)-184},
  {id:'frozen-gallery-2',x:at(10,925),y:level(10)-184},
  {id:'frozen-gallery-3',x:at(10,1098),y:level(10)-174},
] as const;
type HazardKind='thin-ice'|'snowball'|'icicle'|'hanging-bridge'|'avalanche'|'ice-floe';
export type MountainHazard={id:string;kind:HazardKind;x:number;y:number;w:number;offset:number;direction?:-1|1};
function hazard(s:number,n:number,kind:HazardKind,x:number,w:number,offset=0,dy=0):MountainHazard {
  return {id:kind+'-'+n,kind,x:at(s,x),y:level(s)+dy,w,offset};
}
const SNOWBALL_WARNING=.96, SNOWBALL_SPEED=325, SNOWBALL_PERIOD=8.2;
const SNOWBALL_WEST=154, SNOWBALL_EAST=1778;
export const MOUNTAIN_HAZARDS:readonly MountainHazard[]=[
  hazard(5,1,'thin-ice',433,139),hazard(5,2,'thin-ice',775,140),hazard(5,3,'thin-ice',1124,142),
  hazard(5,4,'thin-ice',1484,125),
  {...hazard(6,1,'snowball',SNOWBALL_EAST,SNOWBALL_EAST-SNOWBALL_WEST,0),direction:-1},
  {...hazard(6,2,'snowball',SNOWBALL_WEST,SNOWBALL_EAST-SNOWBALL_WEST,SNOWBALL_PERIOD/2),direction:1},
  hazard(8,1,'icicle',340,58,0.2),hazard(8,2,'icicle',529,63,1.8),hazard(8,3,'icicle',784,63,1.05,-49),
  hazard(8,4,'icicle',997,67,2.2,-86),hazard(8,5,'icicle',1388,74,0.85),
  hazard(8,6,'icicle',1203,61,3.2,-44),
  hazard(9,1,'hanging-bridge',487,485,0.45),hazard(9,2,'hanging-bridge',1127,469,2.1),
  hazard(11,1,'avalanche',335,1250,.2),
  hazard(13,1,'ice-floe',448,124,0.2),hazard(13,2,'ice-floe',622,120,1.2),hazard(13,3,'ice-floe',783,78,2.2),
  hazard(13,4,'ice-floe',1050,121,3.1),hazard(13,5,'ice-floe',1218,112,4.0),hazard(13,6,'ice-floe',1380,66,4.7),
];
const ENCOUNTERS=[
  {x:at(4,736),y:level(4),lo:at(4,455),hi:at(4,1290),kind:'bear'},
  {x:at(6,SNOWBALL_WEST),y:level(6),lo:at(6,SNOWBALL_WEST-13),hi:at(6,SNOWBALL_WEST+13),kind:'penguin'},
  {x:at(6,1240),y:level(6),lo:at(6,1204),hi:at(6,1261),kind:'penguin'},
  {x:at(6,SNOWBALL_EAST),y:level(6),lo:at(6,SNOWBALL_EAST-13),hi:at(6,SNOWBALL_EAST+13),kind:'penguin'},
  {x:at(12,520),y:level(12),lo:at(12,390),hi:at(12,1032),kind:'bear'},
  {x:at(12,1615),y:level(12),lo:at(12,1545),hi:at(12,1714),kind:'bear'},
] as const;
const HALF=13, BODY=45;
const clamp=(n:number,min:number,max:number):number=>Math.max(min,Math.min(max,n));
const moveTo=(n:number,g:number,a:number):number=>n+clamp(g-n,-a,a);
const wrap=(n:number,period:number)=>(n%period+period)%period;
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
  enemies:MountainEnemy[];fragment:boolean;entry:boolean;completed:boolean;falls:number;deaths:number;
  iceTouched:Record<string,number>;coinPickups:string[];
  snowballStart?:number;snowballHits:Record<string,number>;
}
export interface MountainInput { move?:-1|0|1;up?:boolean;down?:boolean;jump?:boolean;action?:boolean }
export const mountainGustMode=(seconds:number,offset:number):'calm'|'warning'|'gust'=>{
  const p=wrap(seconds+offset,6);
  return p<3.38?'calm':p<4.12?'warning':'gust';
};
export function mountainWind(s:MountainState):{direction:-1|0|1;mode:'calm'|'warning'|'gust';sheltered:boolean}{
  const z=MOUNTAIN_GUSTS.find(p=>s.x>=p.start&&s.x<=p.end);
  return {direction:z?.direction??0,mode:z?mountainGustMode(s.clock,z.offset):'calm',
    sheltered:MOUNTAIN_COVERS.some(p=>Math.abs(p.y-s.feet)<42&&Math.abs(s.x-p.x)<p.r)};
}
function snowballClock(s:MountainState,h:MountainHazard):number {
  return s.snowballStart===undefined?-1:s.clock-s.snowballStart-h.offset;
}
export type MountainHazardView={x:number;y:number;w:number;phase:'safe'|'warning'|'active'|'gone';progress:number};
export function mountainHazardView(s:MountainState,h:MountainHazard):MountainHazardView {
  let {x,y,w}=h,phase:MountainHazardView['phase']='safe',progress=0;
  if(h.kind==='thin-ice'){
    const touch=s.iceTouched[h.id], age=touch===undefined?-1:s.clock-touch;
    if(age>=1&&age<3.8){phase='gone';progress=clamp((age-1)/2.8,0,1);}
    else if(age>=0&&age<1){phase='warning';progress=age;}
  }else if(h.kind==='hanging-bridge'){
    const gust=mountainGustMode(s.clock,h.offset);
    phase=gust==='warning'?'warning':gust==='gust'?'active':'safe';
    progress=Math.sin(s.clock*(gust==='gust'?4.4:2.1)+h.offset);
    y+=progress*(gust==='gust'?11:4);
  }else if(h.kind==='ice-floe'){
    progress=Math.sin(s.clock*1.35+h.offset);
    x+=progress*12;y+=Math.sin(s.clock*2.35+h.offset)*8;
  }else if(h.kind==='icicle'){
    const t=wrap(s.clock+h.offset,3.9);
    if(t<.94){phase='warning';progress=t/.94;}
    else if(t<1.53){phase='active';progress=(t-.94)/.59; y-=Math.max(0,1-progress*1.28)*188;}
    else phase='gone';
  }else if(h.kind==='snowball'){
    const clock=snowballClock(s,h);
    const t=wrap(clock,SNOWBALL_PERIOD), flight=w/SNOWBALL_SPEED;
    if(clock<0||s.snowballHits[h.id]===Math.floor(clock/SNOWBALL_PERIOD))phase='gone';
    else if(t<SNOWBALL_WARNING){phase='warning';progress=t/SNOWBALL_WARNING;w=42;}
    else if(t<SNOWBALL_WARNING+flight){
      phase='active';progress=(t-SNOWBALL_WARNING)/flight;
      x+=(h.direction??-1)*w*progress;w=40;
      // Preserve a low, readable silhouette across the many terrace gaps.
      y-=Math.sin(Math.PI*progress)*9;
    }else phase='gone';
  }else if(h.kind==='avalanche'){
    const t=wrap(s.clock+h.offset,7.2);
    if(t<1.35){phase='warning';progress=t/1.35;w=166;}
    else if(t<4.0){phase='active';progress=(t-1.35)/2.65;x+=w*progress;w=146;}
    else phase='gone';
  }
  return {x,y,w,phase,progress};
}
const animals=():MountainEnemy[]=>ENCOUNTERS.map(e=>({...e,face:1,mode:'pace',timer:0}));
export function createMountainState(energy=100,fragment=false,fromIgloo=false,hasRod=false):MountainState {
  const returning=fromIgloo||fragment, p=returning?MOUNTAIN_IGLOO:MOUNTAIN_CHECKPOINTS[0];
  return {x:p.x,feet:p.y,vx:0,vy:0,face:1,grounded:true,surface:'snow',
    coyote:0.1,buffer:0,climb:-1,climbCooldown:0,climbingMotion:false,
    logXs:MOUNTAIN_LOGS.map(l=>returning?l.end:l.start),bridges:MOUNTAIN_LOGS.map(()=>returning),
    pushing:false,parts:Array<boolean>(3).fill(returning||hasRod),rod:returning||hasRod,
    checkpoint:returning?(fragment?SUMMIT_CHECKPOINT:6):0,
    energy:clamp(energy,1,100),invulnerable:returning?1:0,clock:0,events:0,note:'',
    enemies:animals(),fragment,entry:false,completed:false,falls:0,deaths:0,iceTouched:{},coinPickups:[],snowballHits:{}};
}
const announce=(s:MountainState,note:string):void=>{s.events++;s.note=note;};
function respawn(s:MountainState):void {
  const p=MOUNTAIN_CHECKPOINTS[s.checkpoint];
  s.x=p.x;s.feet=p.y;s.vx=s.vy=0;s.climb=-1;s.grounded=true;s.coyote=0.1;s.buffer=0;
  s.surface=MOUNTAIN_TERRAIN.find(f=>f.y===p.y&&p.x>=f.x&&p.x<=f.x+f.w)?.surface??'snow';
  s.energy=100;s.invulnerable=1.6;s.falls++;s.iceTouched={};
  MOUNTAIN_LOGS.forEach((l,i)=>{if(!s.bridges[i])s.logXs[i]=l.start;});
  s.snowballStart=undefined;s.snowballHits={};
  s.enemies=animals();announce(s,'Vuelves al último refugio.');
}
function hurt(s:MountainState,amount:number,dir:number,note:string):void {
  if(s.invulnerable>0)return;
  s.energy=Math.max(0,s.energy-amount);
  if(s.energy===0){s.deaths++;respawn(s);return;}
  s.invulnerable=1.25;s.vx=dir;s.vy=-170;s.grounded=false;s.coyote=0;announce(s,note);
}
function updateAnimal(s:MountainState,e:MountainEnemy,dt:number):void {
  if(Math.abs(s.x-e.x)>1100)return;
  // Penguins move around the launch point; the rolling projectile is the actual threat.
  if(e.kind==='penguin'){
    e.x+=e.face*30*dt;
    if(e.x<e.lo||e.x>e.hi){e.x=clamp(e.x,e.lo,e.hi);e.face=e.face===1?-1:1;}
    return;
  }
  const isDescent=e.x>=at(12,0), sheltered=isDescent&&mountainWind(s).sheltered;
  const distance=Math.abs(e.x-s.x), targetOnTrail=Math.abs(e.y-s.feet)<41&&s.x>=e.lo-14&&s.x<=e.hi+14&&!sheltered;
  e.timer-=dt;
  if(e.mode==='pace'){
    if(targetOnTrail&&distance<(isDescent?236:175)){
      e.face=s.x<e.x?-1:1;e.mode='windup';e.timer=isDescent?.66:.56;
    }else{
      e.x+=e.face*(isDescent?85:63)*dt;
      if(e.x<e.lo||e.x>e.hi){e.x=clamp(e.x,e.lo,e.hi);e.face=e.face===1?-1:1;}
    }
  }else if(e.mode==='windup'){
    if(e.timer<=0){e.mode=targetOnTrail?'charge':'rest';e.timer=targetOnTrail?(isDescent?1.64:.93):1.24;}
  }else if(e.mode==='charge'){
    e.x=clamp(e.x+e.face*(isDescent?294:232)*dt,e.lo,e.hi);
    if(e.timer<=0||sheltered||Math.abs(e.y-s.feet)>56){e.mode='rest';e.timer=1.52;}
  }else if(e.timer<=0)e.mode='pace';
  if(e.mode==='charge'&&Math.abs(e.x-s.x)<42&&Math.abs(e.y-s.feet)<32&&!sheltered)
    hurt(s,24,e.face*207,'El oso te ha alcanzado. Usa las repisas o salta durante su embestida.');
}
function bridgeSolid(i:number):SnowSolid {
  const l=MOUNTAIN_LOGS[i];
  return {x:l.gapStart-12,y:l.y,w:l.gapEnd-l.gapStart+24,h:16,surface:'wood',oneWay:true};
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
    if(up&&s.feet<=c.top){s.x=c.end;s.climb=-1;s.climbCooldown=0.25;s.grounded=true;}
    if(down&&s.feet>=c.bottom){s.x=c.x-8;s.climb=-1;s.climbCooldown=0.25;s.grounded=true;}
    return;
  }
  if(s.buffer>0&&s.coyote>0&&!down){s.vy=-505;s.grounded=false;s.coyote=s.buffer=0;}
  if(move)s.face=move;
  const wind=mountainWind(s), brace=down&&s.grounded, ice=s.grounded&&s.surface==='ice';
  const chute=ice&&s.x>=at(7,385)&&s.x<=at(7,1375)&&s.feet<level(7)-24;
  const accel=brace?2400:ice?(move?630:255):move?(s.grounded?1600:1080):s.grounded?1550:310;
  const target=move*(brace?76:chute?335:ice?259:236)+(chute&&!brace&&move>=0?32:0);
  s.vx=moveTo(s.vx,target,accel*dt);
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
  const nearby=MOUNTAIN_HAZARDS.filter(h=>Math.abs(h.x-nextX)<h.w+160);
  for(const h of nearby){
    if(h.kind!=='thin-ice'&&h.kind!=='hanging-bridge'&&h.kind!=='ice-floe')continue;
    const v=mountainHazardView(s,h);
    if(h.kind==='thin-ice'&&s.iceTouched[h.id]!==undefined&&s.clock-s.iceTouched[h.id]>=3.8)delete s.iceTouched[h.id];
    if(v.phase==='gone')continue;
    // Rising dynamic platforms carry players already standing on the platform.
    if(s.grounded&&h.kind!=='thin-ice'&&overlaps(oldX-HALF,oldX+HALF,v.x,v.x+v.w)&&Math.abs(s.feet-v.y)<2)
      s.feet=v.y;
    solids.push(slab(v.x,v.y,v.w,h.kind==='hanging-bridge'?'wood':'ice',true));
  }
  for(const p of solids){
    if(p.oneWay||!overlaps(oldFeet-BODY,oldFeet,p.y,p.y+p.h)||
      !overlaps(nextX-HALF,nextX+HALF,p.x,p.x+p.w))continue;
    if(dx>0&&oldX<=p.x+0.25){nextX=Math.min(nextX,p.x-HALF);s.vx=0;}
    if(dx<0&&oldX>=p.x+p.w-0.25){nextX=Math.max(nextX,p.x+p.w+HALF);s.vx=0;}
  }
  const continuousFeet=s.feet;
  s.x=nextX;s.vy=Math.min(860,s.vy+1380*dt);
  let nextFeet=continuousFeet+s.vy*dt;s.grounded=false;
  for(const p of solids){
    if(!overlaps(nextX-HALF,nextX+HALF,p.x,p.x+p.w))continue;
    if(s.vy>=0&&continuousFeet<=p.y+0.012&&nextFeet>=p.y){nextFeet=p.y;s.grounded=true;s.surface=p.surface;}
    else if(!p.oneWay&&s.vy<0&&continuousFeet-BODY>=p.y+p.h&&nextFeet-BODY<=p.y+p.h){nextFeet=p.y+p.h+BODY;s.vy=0;}
  }
  s.feet=nextFeet;if(s.grounded)s.vy=0;
  // A void is a fall, not a long trip to the global bottom under a high terrace.
  if(s.feet>Math.min(MOUNTAIN_HEIGHT,mountainSection(s.x).y+232)){respawn(s);return;}
  for(let i=s.checkpoint+1;i<MOUNTAIN_CHECKPOINTS.length;i++){
    const p=MOUNTAIN_CHECKPOINTS[i];
    if(s.grounded&&((s.x>=p.x-38&&s.x<p.x+115)||(i===6&&s.x>MOUNTAIN_IGLOO.x-165&&s.x<MOUNTAIN_IGLOO.x))&&Math.abs(s.feet-p.y)<.2){
      s.checkpoint=i;announce(s,'Refugio · '+p.name);
    }
  }
  ROD_PARTS.forEach((p,i)=>{
    if(s.parts[i]||Math.abs(s.x-p.x)>27||Math.abs(s.feet-p.y)>42)return;
    // The hook sits on the patrol floor: jumping over it from an upper shelf
    // must not substitute for setting foot in the bear's territory.
    if(i===2&&(!s.grounded||Math.abs(s.feet-p.y)>2))return;
    s.parts[i]=true;announce(s,i===0?'Vara recogida para la caña.':p.name+' recogido para la caña.');
  });
  MOUNTAIN_BONUS_COINS.forEach(p=>{
    if(s.coinPickups.includes(p.id)||Math.abs(s.x-p.x)>27||Math.abs(s.feet-p.y)>38)return;
    s.coinPickups.push(p.id);announce(s,'+1 moneda de la galería.');
  });
  if(!s.fragment&&s.snowballStart===undefined&&s.x>=at(6,184)&&s.x<MOUNTAIN_IGLOO.x-52)
    s.snowballStart=s.clock;
  for(const h of nearby){
    if(h.kind==='thin-ice'){
      if(s.grounded&&h.x-4<s.x&&s.x<h.x+h.w+4&&Math.abs(s.feet-h.y)<.2&&s.iceTouched[h.id]===undefined)
        s.iceTouched[h.id]=s.clock;
      continue;
    }
    if(s.fragment&&h.kind==='snowball')continue;
    const v=mountainHazardView(s,h);
    if(v.phase!=='active')continue;
    if(h.kind==='snowball'&&s.invulnerable<=0&&Math.abs(v.x-s.x)<33&&Math.abs(v.y-s.feet)<40){
      s.snowballHits[h.id]=Math.floor(snowballClock(s,h)/SNOWBALL_PERIOD);
      hurt(s,14,(h.direction??-1)*188,'¡Una bola de nieve! Salta o busca una roca elevada.');
    }
    if(h.kind==='icicle'&&Math.abs(v.x-s.x)<v.w/2&&v.y>s.feet-BODY-18&&v.y<s.feet+5)
      hurt(s,16,s.face*-155,'¡Carámbano! El polvo de nieve indica dónde va a caer.');
    if(h.kind==='avalanche'&&s.x>=v.x-14&&s.x<=v.x+v.w&&Math.abs(s.feet-v.y)<61&&!wind.sheltered)
      hurt(s,22,242,'¡La nieve te arrastra! Espera junto a las rocas grandes.');
  }
  for(const e of s.enemies)if(!(s.fragment&&e.kind==='penguin'))updateAnimal(s,e,dt);
  if(s.fragment&&s.x>=EXIT_X&&s.grounded&&s.feet===level(13))s.completed=true;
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
