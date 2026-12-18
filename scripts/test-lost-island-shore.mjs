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
