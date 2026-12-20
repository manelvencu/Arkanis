/** Coordinate space for the interior painting. All position tests use the hero's feet. */
export type IslandPoint = { x: number; y: number };
export type IslandStage = 'shore' | 'interior' | 'falls';
export type IslandCheckpoint = 'trail' | 'lagoon' | 'village';
export const ISLAND_WIDTH = 1536;
export const ISLAND_HEIGHT = 1024;
export const islandPoint = (x: number,y: number): IslandPoint => ({ x, y });
export const islandDistance = (a: IslandPoint,b: IslandPoint): number => Math.hypot(a.x-b.x,a.y-b.y);

export const SHORE_WRECK = islandPoint(659,925);
export const SHORE_TOOL = islandPoint(728,924);
export const SHORE_ARCH = islandPoint(1205,463);
export const SHORE_BOARD = islandPoint(1172,977);
export const SHORE_AFTER_TRAIL = islandPoint(1218,551);
// Traced on the final 1152-pixel art proof; projected into the 1536-pixel world.
const p = (x:number,y:number):IslandPoint => islandPoint(x*4/3,y*4/3);
export const ISLAND_TRAIL = p(172,731);
export const JUNGLE_VINES = p(215,605);
export const SECRET_VINES = p(350,346);
export const SECRET_CACHE = p(340,316);
export const LAGOON_BANK = p(451,436);
export const STONE_START = p(472,425);
export const STONE_END = p(517,425);
export const VILLAGE_BANK = p(704,262);
export const VILLAGE_CHECKPOINT = p(550,219);
export const ISLAND_TEMPLE = p(372,132);
export const VILLAGE_NPCS = [p(567,209),p(299,214)] as const;
export const ISLAND_PLANTS = [p(185,571),p(356,456),p(509,393),p(277,531),p(817,227),p(948,204)] as const;
// The outer trail, the uphill bend and the far side of the village.
export const ISLAND_THICKETS = [p(213,647),p(299,513),p(937,207)] as const;
export const THICKET_REGROW_MS = 10000;
export const THICKET_GROWTH_MS = 660;
export function thicketFrame(cutAt:number|undefined, time:number):0|1|2|3 {
  if(cutAt===undefined)return 3;
  const age=time-cutAt;
  if(age<THICKET_REGROW_MS)return 0;
  if(age<THICKET_REGROW_MS+THICKET_GROWTH_MS/2)return 1;
  if(age<THICKET_REGROW_MS+THICKET_GROWTH_MS)return 2;
  return 3;
}
export function thicketDistance(a:IslandPoint,b:IslandPoint):number {
  return Math.hypot(a.x-b.x,(a.y-b.y)*1.6);
}

export const JAGUAR_HOME = p(391,421);
export const JAGUAR_PATROL = [p(369,431),p(425,415),p(409,458)] as const;
export const FALLEN_CEIBA = islandPoint(457,421);
export const EAST_ISLAND_GATE = p(1039,184);
export const PANTHER_HEALTH = 3;
export const MACHETE_REACH = 44;
export function inMacheteArc(hero:IslandPoint,target:IslandPoint,fx:number,fy:number):boolean {
  const dx=target.x-hero.x,dy=target.y-hero.y,d=Math.hypot(dx,dy);
  return d<=MACHETE_REACH && (d<=8 || (dx*fx+dy*fy)>=d*.45);
}

export const ISLAND_DRY: readonly (readonly IslandPoint[])[] = [
  [[100,753],[138,742],[168,724],[181,705],[193,680],[188,657],[178,628],[183,604],[171,581],
    [170,549],[188,517],[222,498],[257,505],[292,489],[315,465],[325,421],[352,401],
    [364,374],[348,356],[333,331],[325,312],[318,301],[350,302],[362,324],[387,347],
    [401,358],[439,372],[477,383],[520,384],[539,398],[535,422],[520,448],[505,460],
    [469,471],[435,475],[406,486],[382,497],[343,515],[327,538],[309,556],[269,579],
    [251,591],[227,609],[228,627],[239,644],[249,677],[247,701],[232,725],[223,750],
    [202,766],[100,767]].map(([x,y])=>p(x,y)),
  [[196,184],[222,155],[266,151],[296,137],[344,128],[352,116],[372,111],[391,118],
    [404,133],[430,142],[479,134],[538,151],[554,162],[575,174],[607,189],[641,189],
    [677,179],[701,187],[717,197],[726,219],[758,220],[791,215],[820,217],[867,211],
    [912,192],[963,183],[1007,176],[1054,177],[1059,193],[994,207],[956,215],[934,226],
    [886,226],[854,236],[797,235],[768,241],[736,254],[718,277],[698,277],[686,265],
    [689,245],[693,220],[677,211],[656,217],[625,230],[612,248],[598,259],[567,263],
    [546,256],[513,246],[477,250],[442,261],[401,267],[377,281],[345,284],[326,294],
    [305,277],[280,266],[256,253],[224,244],[194,224]].map(([x,y])=>p(x,y))
];
export const LAGOON_STEPS = [p(545,416),p(578,390),p(612,366),p(646,341),p(679,314),p(710,287)] as const;
export const LAGOON_STEP_PERIOD = 6200;
export const LAGOON_STEP_RADIUS = 33;
export function isDryIslandLand(p: IslandPoint): boolean {
  if (!Number.isFinite(p.x)||!Number.isFinite(p.y)) return false;
  return ISLAND_DRY.some(outline=>{
    let inside=false;
    for(let i=0,j=outline.length-1;i<outline.length;j=i++){
      const a=outline[i],b=outline[j];
      if ((a.y>p.y)!==(b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
    }
    return inside;
  });
}
export function tidePhase(time: number): number {
  return ((time % LAGOON_STEP_PERIOD)+LAGOON_STEP_PERIOD)%LAGOON_STEP_PERIOD;
}
/**
 * The two tidal sections take turns submerging. Steady stones give players
 * a place to stop and read the next phase; warning foam precedes submersion.
 */
export function tideStepState(index: number, time: number): 'stable'|'warning'|'underwater' {
  if(isSteadyLagoonStep(index))return 'stable';
  const phase=tidePhase(time+(index>2?LAGOON_STEP_PERIOD/2:0));
  return phase<2190?'stable':phase<2880?'warning':'underwater';
}
export function isSteadyLagoonStep(index:number):boolean {
  return index===0||index===2||index===LAGOON_STEPS.length-1;
}
function onStep(p:IslandPoint,step:IslandPoint):boolean {
  return Math.hypot(p.x-step.x,(p.y-step.y)*1.12)<=LAGOON_STEP_RADIUS;
}
export function steadyStepCenter(p:IslandPoint):IslandPoint|undefined {
  return LAGOON_STEPS.find((step,i)=>isSteadyLagoonStep(i)&&islandDistance(p,step)<17);
}
export function isIslandWalkable(p: IslandPoint,time: number,stonesRaised=true): boolean {
  if(isDryIslandLand(p))return true;
  return stonesRaised&&LAGOON_STEPS.some((step,i)=>onStep(p,step)&&tideStepState(i,time)!=='underwater');
}
export interface IslandAdventureProgress {
  tool: boolean;
  trailOpen: boolean;
  secretOpen: boolean;
  stoneMoved: boolean;
  pantherHealth: number;
  activeTime: number;
  thicketCuts: Partial<Record<number,number>>;
  fallsCheckpoint: boolean;
  solarPrism: boolean;
  checkpoint: IslandCheckpoint;
}
export function createIslandProgress(): IslandAdventureProgress {
  return {tool:false,trailOpen:false,secretOpen:false,stoneMoved:false,pantherHealth:PANTHER_HEALTH,activeTime:0,thicketCuts:{},
    fallsCheckpoint:false,solarPrism:false,checkpoint:'trail'};
}
