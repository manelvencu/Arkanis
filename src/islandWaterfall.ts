import { islandDistance, islandPoint as p, type IslandPoint } from './islandAdventure.ts';

export const FALLS_START = p(81,287);
export const FALLS_LOOKOUT = p(422,352);
export const FALLS_REFUGE = p(809,815);
export const FALLS_PRISM = p(1238,459);
export const FALLS_SHORTCUT = p(1240,425);
export const FALLS_CACHE = p(272,701);
const FORK=p(281,349), CORNICE=p(315,737);
export const FALLS_PATH = [FALLS_START,p(196,287),p(236,303),FORK,p(160,427),p(102,475),
  p(83,537),p(123,591),p(156,649),p(245,699),p(353,752),p(461,802),p(545,828),p(669,819),
  FALLS_REFUGE,p(945,812),p(1088,796),p(1186,771),p(1240,732),p(1271,668),p(1291,603),
  p(1292,558),p(1273,529),p(1238,498),FALLS_PRISM,FALLS_SHORTCUT] as const;
export const FALLS_CURTAINS = [p(1199,761),p(1292,563)] as const;
export const FALLS_CYCLE = 3600;
export const FALLS_ROCKS = [p(103,479),p(545,828),p(1047,800)] as const;
export const FALLS_ROCK_RADIUS = 30;
const FALLS_ROCK_CYCLE = 3570;
export function fallsRockState(index:number,time:number):{phase:'quiet'|'warning'|'impact'; progress:number}{
  const phase=((time+index*1020)%FALLS_ROCK_CYCLE+FALLS_ROCK_CYCLE)%FALLS_ROCK_CYCLE;
  if(phase<850)return {phase:'warning',progress:phase/850};
  if(phase<1190)return {phase:'impact',progress:(phase-850)/340};
  return {phase:'quiet',progress:0};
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
export function fallsCurtainState(index:number,time:number):'open'|'warning'|'closed'{
  const phase=((time+index*1100)%FALLS_CYCLE+FALLS_CYCLE)%FALLS_CYCLE;
  return phase<1750?'open':phase<2250?'warning':'closed';
}
export function touchingFallsCurtain(q:IslandPoint,index:number):boolean{
  return islandDistance(q,FALLS_CURTAINS[index])<59;
}
