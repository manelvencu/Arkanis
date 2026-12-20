import assert from 'node:assert/strict';
import {
  isLostIslandShore as walk,
  LOST_ISLAND_HEIGHT as height,
  LOST_ISLAND_WIDTH as width,
  LOST_ISLAND_LANDING as start
} from '../src/lostIslandShore.ts';
const scale=width/1536;
assert.equal(height,1024*scale);
assert(walk(start.x,start.y),'arrival next to the raft is on dry ground');
for(const [x,y] of [[350,530],[770,356],[800,294],[1237,625],[935,700]]) {
  assert(walk(x*scale,y*scale),`exploration reaches painted sand/path at ${x},${y}`);
}
for(const [x,y] of [[-1,530],[770,850],[760,706],[800,190],[707,799],[620,725],[1370,540]]) {
  assert(!walk(x*scale,y*scale),`sea, raft, ruined arch, vegetation or outside map at ${x},${y}`);
}
assert(!walk(NaN,100));
console.log('Lost Island: dry arrival, beach and trail exploration; boundaries block raft, sea, ruins and jungle.');
const {ISLAND_SAVE_TOTEM,ISLAND_SAVE_RESTART,ISLAND_SAVE_REACH,isIslandSaveTotemFootprint}=
  await import('../src/lostIslandShore.ts');
const {SHORE_TOOL,SHORE_ARCH,SHORE_BOARD,SHORE_WRECK}=await import('../src/islandAdventure.ts');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
assert(walk(ISLAND_SAVE_TOTEM.x,ISLAND_SAVE_TOTEM.y));
assert(walk(ISLAND_SAVE_RESTART.x,ISLAND_SAVE_RESTART.y));
assert(isIslandSaveTotemFootprint(ISLAND_SAVE_TOTEM.x,ISLAND_SAVE_TOTEM.y));
assert(!isIslandSaveTotemFootprint(ISLAND_SAVE_RESTART.x,ISLAND_SAVE_RESTART.y));
assert(dist(ISLAND_SAVE_TOTEM,ISLAND_SAVE_RESTART)<ISLAND_SAVE_REACH);
assert(dist(ISLAND_SAVE_TOTEM,start)>500,'off the direct route from the raft');
const objectives=[[start,32],[SHORE_TOOL,95],[SHORE_ARCH,84],[SHORE_BOARD,105]];
const visited=new Set(),pending=[ISLAND_SAVE_RESTART];
while(pending.length&&objectives.length){
  const pt=pending.pop(),id=pt.x+':'+pt.y;
  if(visited.has(id)||!walk(pt.x,pt.y)||isIslandSaveTotemFootprint(pt.x,pt.y)||
    Math.hypot((pt.x-SHORE_WRECK.x)/40,(pt.y-SHORE_WRECK.y)/19)<=1)continue;
  visited.add(id);
  for(let i=objectives.length-1;i>=0;i--)if(dist(pt,objectives[i][0])<objectives[i][1])objectives.splice(i,1);
  for(const [dx,dy] of [[8,0],[-8,0],[0,8],[0,-8]])pending.push({x:pt.x+dx,y:pt.y+dy});
}
assert.equal(objectives.length,0,'from the save stone the player can recover the tool, clear the arch, or leave on the raft');
console.log('Island memory totem: hidden beach nook, clear spawn and reachable recovery/exit.');
