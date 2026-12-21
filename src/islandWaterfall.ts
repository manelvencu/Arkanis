import { islandPoint as p, type IslandPoint } from './islandAdventure.ts';

export const FALLS_START = p(81,287);
export const FALLS_LOOKOUT = p(422,352);
/** In the optional lookout bend, beyond the main route to the prism. */
export const FALLS_GOLD_HEART = p(438,366);
export const FALLS_REFUGE = p(809,815);
export const FALLS_PRISM = p(1238,459);
export const FALLS_SHORTCUT = p(1240,425);
export const FALLS_CACHE = p(272,701);
const FORK=p(281,349), CORNICE=p(315,737);
export const FALLS_PATH = [FALLS_START,p(196,287),p(236,303),FORK,p(160,427),p(102,475),
  p(83,537),p(123,591),p(156,649),p(245,699),p(353,752),p(461,802),p(545,828),p(669,819),
  FALLS_REFUGE,p(945,812),p(1088,796),p(1186,771),p(1240,732),p(1271,668),p(1291,603),
  p(1292,558),p(1273,529),p(1238,498),FALLS_PRISM,FALLS_SHORTCUT] as const;
// Six staggered sites along the original trail; the rock itself is the only cue.
export const FALLS_ROCKS = [p(103,479),p(268,710),p(545,828),p(1047,800),p(1199,761),p(1292,585)] as const;
export const FALLS_ROCK_RADIUS = 30;
const FALLS_ROCK_CYCLE = 3570;
const FALLS_ROCK_FALL_MS = 1080;
export function fallsRockState(index:number,time:number):{phase:'quiet'|'falling'|'impact'; progress:number}{
  const phase=((time+index*605)%FALLS_ROCK_CYCLE+FALLS_ROCK_CYCLE)%FALLS_ROCK_CYCLE;
  if(phase<FALLS_ROCK_FALL_MS)return {phase:'falling',progress:phase/FALLS_ROCK_FALL_MS};
  if(phase<FALLS_ROCK_FALL_MS+310)return {phase:'impact',progress:(phase-FALLS_ROCK_FALL_MS)/310};
  return {phase:'quiet',progress:0};
}

export function fallingRockY(groundY:number,viewTop:number,progress:number):number{
  const aboveView=Math.min(viewTop-28,groundY-128);
  return aboveView+(groundY-aboveView)*progress**1.5;
}

function distanceToSegment(q:IslandPoint,a:IslandPoint,b:IslandPoint):number{
  const dx=b.x-a.x,dy=b.y-a.y;
  const u=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(q.x-a.x-u*dx,q.y-a.y-u*dy);
}
export function isFallsWalkable(q:IslandPoint):boolean {
  if(q.x<24||q.y<24||q.x>1512||q.y>1000)return false;
  return FALLS_PATH.slice(1).some((b,i)=>distanceToSegment(q,FALLS_PATH[i],b)<(i<4?30:i>19?26:35))
    ||distanceToSegment(q,FORK,FALLS_LOOKOUT)<33
    ||distanceToSegment(q,CORNICE,FALLS_CACHE)<29;
}
