import assert from 'node:assert/strict';
import sharp from 'sharp';
import { getMachetePoseLayout } from '../src/machetePoseLayout.ts';
import {
  createIslandProgress, islandPoint, isDryIslandLand, isIslandWalkable, tideStepState,
  ISLAND_TRAIL, SECRET_VINES, SECRET_CACHE, LAGOON_BANK, VILLAGE_BANK, ISLAND_TEMPLE,
  LAGOON_STEPS, STONE_START, STONE_END, JAGUAR_HOME, JAGUAR_PATROL, VILLAGE_NPCS, ISLAND_PLANTS, steadyStepCenter,
  SHORE_TOOL, SHORE_ARCH, SHORE_BOARD, EAST_ISLAND_GATE, FALLEN_CEIBA, inMacheteArc, ISLAND_THICKETS, thicketFrame, thicketDistance
} from '../src/islandAdventure.ts';
import { FALLS_START,FALLS_LOOKOUT,FALLS_REFUGE,FALLS_GOLD_HEART,FALLS_PRISM,FALLS_SHORTCUT,FALLS_CACHE,
  isFallsWalkable,FALLS_ROCKS,FALLS_ROCK_RADIUS,fallsRockState,fallingRockY } from '../src/islandWaterfall.ts';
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
for(let t=0;t<6200;t+=80){
  const first=tideStepState(1,t), second=tideStepState(3,t);
  assert(first==='underwater'||second==='underwater','never both sides open simultaneously');
  assert.equal(tideStepState(2,t),'stable');
}
assert(!reaches(ISLAND_TRAIL,VILLAGE_BANK,p=>isIslandWalkable(p,500,true)),'must pause on the centre boulder');
assert(!reaches(ISLAND_TRAIL,VILLAGE_BANK,p=>isIslandWalkable(p,4000,true)),'second tide does not permit the first section');
assert.equal(tideStepState(1,2300),'warning');
assert.equal(tideStepState(3,5400),'warning');
assert.equal(tideStepState(1,4000),'underwater');
assert.equal(tideStepState(3,4000),'stable');
assert.equal(steadyStepCenter(LAGOON_STEPS[2]),LAGOON_STEPS[2]);
const travel=[islandPoint(525*4/3,416*4/3),...LAGOON_STEPS,VILLAGE_BANK];
function walkSegment(a,b,t){
  const distance=Math.hypot(b.x-a.x,b.y-a.y);
  for(let h=0;h<=distance;h+=1){
    const u=h/distance;
    assert(isIslandWalkable(islandPoint(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u),t+h/123*1000),
      'walk a timed crossing at normal game speed');
  }
  return t+distance/123*1000;
}
for(const [start,split,finish,direction] of [[250,3,3250,1],[3250,4,6450,-1]]){
  const points=direction===1?travel:[...travel].reverse();
  let elapsed=start;
  for(let i=1;i<=split;i++)elapsed=walkSegment(points[i-1],points[i],elapsed);
  assert(elapsed<finish);
  assert.equal(steadyStepCenter(points[split]),LAGOON_STEPS[2]);
  for(let t=elapsed;t<=finish;t+=20)assert(isIslandWalkable(points[split],t));
  elapsed=finish;
  for(let i=split+1;i<points.length;i++)elapsed=walkSegment(points[i-1],points[i],elapsed);
}
assert(ISLAND_PLANTS.length>=6);
assert(ISLAND_PLANTS.every(isDryIslandLand),'plants sit on painted land');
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
assert.equal(ISLAND_THICKETS.length,3);
assert(ISLAND_THICKETS.every(isDryIslandLand),'cuttable plants sit on dry land');
assert.equal(thicketFrame(undefined,0),3);
assert.equal(thicketFrame(1000,10999),0);
assert.equal(thicketFrame(1000,11000),1);
assert.equal(thicketFrame(1000,11330),2);
assert.equal(thicketFrame(1000,11660),3);
assert.equal(thicketFrame(createIslandProgress().thicketCuts[0],32000),3,'new game resets cut plants');
for(const [i,center] of ISLAND_THICKETS.entries()){
  const start=i===2?VILLAGE_BANK:ISLAND_TRAIL;
  const reachable=[[-32,0],[32,0],[0,-23],[0,23]].some(([dx,dy])=>
    reaches(start,{x:center.x+dx,y:center.y+dy},p=>noLog(p)&&
      ISLAND_THICKETS.every(plant=>thicketDistance(p,plant)>=24)));
  assert(reachable,'each mature thicket can be approached to use the machete '+i);
}
assert.equal(FALLS_ROCKS.length,6);
assert(FALLS_ROCKS.every(isFallsWalkable),'falling rocks land on the trail');
for(const [i,at] of FALLS_ROCKS.entries()){
  const cycle=3570-i*605;
  assert.equal(fallsRockState(i,cycle).phase,'falling');
  assert.equal(fallsRockState(i,cycle+1080).phase,'impact');
  assert.equal(fallsRockState(i,cycle+1390).phase,'quiet');
  assert([FALLS_REFUGE,FALLS_START,FALLS_PRISM].every(p=>
    Math.hypot(at.x-p.x,at.y-p.y)>FALLS_ROCK_RADIUS+30),'safe landmarks stay clear of impacts');
  const top=at.y-225;
  assert(fallingRockY(at.y,top,0)<top,'boulder enters from above the viewport');
  assert(fallingRockY(at.y,top,.5)>fallingRockY(at.y,top,.1));
  assert.equal(fallingRockY(at.y,top,1),at.y);
}
console.log('Lost Island: tides, regrowing thickets, melee arc, waterfall route and six natural rockfalls.');

// Compare real silhouettes through the render layout. A texture swap alone
// previously shrank the larger original Tiana/Lupe canvases by about 75%.
async function visibleSpan(asset) {
  const {data,info:{width,height}}=await sharp(new URL('../public/'+asset,import.meta.url).pathname)
    .ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let top=height, bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(data[(y*width+x)*4+3]<40)continue;
    top=Math.min(top,y);
    bottom=Math.max(bottom,y+1);
  }
  return {body:(bottom-top)/height,feet:bottom/height};
}
for(const id of ['tiana','lupe','manel','cintia'])for(const facing of ['up','down','side']){
  const dir=facing==='side'?'right':facing;
  const ext=id==='tiana'||id==='lupe'?'png':'webp';
  const base=await visibleSpan(`assets/characters/${id}/walk-${dir}/${id}-idle-${dir}.${ext}`);
  const fit=getMachetePoseLayout(id,facing,64);
  for(const frame of [1,2,3]){
    const swing=await visibleSpan(`assets/world/lost-island/attack-${id}-${dir}-${frame}.webp`);
    assert(Math.abs(fit.size*(swing.feet-fit.originY)-64*(base.feet-.94))<.25,`${id} ${dir} ${frame}: planted feet`);
    const height=fit.size*swing.body;
    // The highest silhouette sometimes includes the upward blade, not the head.
    assert(height>64*base.body*.96&&height<64*base.body*1.07,`${id} ${dir} ${frame}: no pose shrink/growth`);
  }
}
console.log('Machete: all 36 attack frames match standing character height and grounded feet.');

assert(reaches(FALLS_START,FALLS_GOLD_HEART,isFallsWalkable),'optional lookout heart is reachable');
assert(FALLS_ROCKS.every(r=>Math.hypot(r.x-FALLS_GOLD_HEART.x,(r.y-FALLS_GOLD_HEART.y)*1.36)>FALLS_ROCK_RADIUS+20),'golden heart is outside falling-rock lanes');
