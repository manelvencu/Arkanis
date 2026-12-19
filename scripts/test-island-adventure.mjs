import assert from 'node:assert/strict';
import {
  createIslandProgress, islandPoint, isDryIslandLand, isIslandWalkable, tideStepState,
  ISLAND_TRAIL, SECRET_VINES, SECRET_CACHE, LAGOON_BANK, VILLAGE_BANK, ISLAND_TEMPLE,
  LAGOON_STEPS, STONE_START, STONE_END, JAGUAR_HOME, JAGUAR_PATROL, VILLAGE_NPCS,
  SHORE_TOOL, SHORE_ARCH, SHORE_BOARD, EAST_ISLAND_GATE, FALLEN_CEIBA, inMacheteArc
} from '../src/islandAdventure.ts';
import { FALLS_START,FALLS_LOOKOUT,FALLS_REFUGE,FALLS_PRISM,FALLS_SHORTCUT,FALLS_CACHE,
  FALLS_CURTAINS,isFallsWalkable,fallsCurtainState,touchingFallsCurtain } from '../src/islandWaterfall.ts';
import { isLostIslandShore, LOST_ISLAND_LANDING } from '../src/lostIslandShore.ts';
function reaches(start,end,ok){
  const grid=3, point=(x,y)=>islandPoint(x*grid,y*grid),
    cell=p=>[Math.round(p.x/grid),Math.round(p.y/grid)], [x0,y0]=cell(start), [x1,y1]=cell(end);
  const seen=new Set(), queue=[[x0,y0]];
  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i], key=y*10000+x;
    if(seen.has(key)||x<0||y<0||x>800||y>550||!ok(point(x,y)))continue;
    if(x===x1&&y===y1)return true;
    seen.add(key);
    queue.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);
  }
  return false;
}
for(const spot of [SHORE_TOOL,SHORE_ARCH,SHORE_BOARD])
  assert(reaches(LOST_ISLAND_LANDING,spot,p=>isLostIslandShore(p.x,p.y)),`reachable shore ${JSON.stringify(spot)}`);
for(const spot of [SECRET_VINES,SECRET_CACHE,LAGOON_BANK,STONE_START,STONE_END,JAGUAR_HOME,...JAGUAR_PATROL])
  assert(reaches(ISLAND_TRAIL,spot,isDryIslandLand),`reachable jungle ${JSON.stringify(spot)}`);
for(const p of VILLAGE_NPCS)assert(reaches(VILLAGE_BANK,p,isDryIslandLand));
assert(reaches(VILLAGE_BANK,ISLAND_TEMPLE,isDryIslandLand));
assert(!reaches(ISLAND_TRAIL,VILLAGE_BANK,isDryIslandLand),'must cross water; no invisible dry shortcut');
assert(!reaches(ISLAND_TRAIL,VILLAGE_BANK,p=>isIslandWalkable(p,500,false)),'block puzzle gates crossing');
assert(reaches(ISLAND_TRAIL,VILLAGE_BANK,p=>isIslandWalkable(p,500,true)),'low tide crossing continuously connected');
assert(!reaches(ISLAND_TRAIL,VILLAGE_BANK,p=>isIslandWalkable(p,4400,true)),'high tide interrupts full crossing');
assert.equal(tideStepState(1,3400),'warning');
assert.equal(tideStepState(1,4400),'underwater');
assert.equal(tideStepState(2,4400),'stable');
assert.equal(tideStepState(1,5900),'stable');
let elapsed=60;
const travel=[islandPoint(525*4/3,416*4/3),...LAGOON_STEPS,VILLAGE_BANK];
for(let i=1;i<travel.length;i++){
  const a=travel[i-1],b=travel[i],distance=Math.hypot(b.x-a.x,b.y-a.y);
  for(let h=0;h<=distance;h+=1){
    const t=h/distance;
    assert(isIslandWalkable(islandPoint(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),elapsed+h/123*1000),
      'walk a complete crossing at normal game speed');
  }
  elapsed+=distance/123*1000;
}
const old=createIslandProgress();old.tool=true;old.stoneMoved=true;
assert.equal(createIslandProgress().tool,false);
assert.equal(createIslandProgress().stoneMoved,false);
assert.equal(createIslandProgress().pantherHealth,3);
assert.equal(createIslandProgress().solarPrism,false);
assert(inMacheteArc(islandPoint(100,100),islandPoint(130,100),1,0));
assert(!inMacheteArc(islandPoint(100,100),islandPoint(70,100),1,0));
assert(!inMacheteArc(islandPoint(100,100),islandPoint(145,100),1,0));
const noLog=p=>isDryIslandLand(p)&&Math.hypot((p.x-FALLEN_CEIBA.x)/53,(p.y-FALLEN_CEIBA.y)/17)>=1;
assert(reaches(VILLAGE_BANK,EAST_ISLAND_GATE,noLog),'ceiba preserves exit to the east');
assert(reaches(VILLAGE_BANK,ISLAND_TEMPLE,noLog),'ceiba preserves temple access');
for(const target of [FALLS_LOOKOUT,FALLS_REFUGE,FALLS_PRISM,FALLS_SHORTCUT,FALLS_CACHE])
  assert(reaches(FALLS_START,target,isFallsWalkable),'falls reachable '+JSON.stringify(target));
FALLS_CURTAINS.forEach((_,i)=>assert(!reaches(FALLS_START,FALLS_PRISM,
  p=>isFallsWalkable(p)&&!touchingFallsCurtain(p,i)), 'no shortcut around curtain '+i));
assert.equal(fallsCurtainState(0,0),'open');
assert.equal(fallsCurtainState(0,1900),'warning');
assert.equal(fallsCurtainState(0,2300),'closed');
assert.equal(fallsCurtainState(0,3600),'open');
console.log('Lost Island: lagoon routes, combat range, log access, waterfall route and mandatory timed crossings.');
