import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { RIVER_WIDTH,RIVER_HEIGHT,RIVER_VIEWPORT_HEIGHT,RIVER_BACKGROUND_TILES,RIVER_BANKS,
  RIVER_CROCODILES,RIVER_LOGS,RIVER_ROCKS,RIVER_SPAWN,RIVER_WATERFALL,RIVER_FINISH_Y,RIVER_EXIT,
  RIVER_RAPIDS,RIVER_WHIRLPOOLS,RIVER_SECTIONS,riverChannelAt,riverGroundAt,riverCurrentAt } from '../src/crocodileRiverCourse.ts';

assert.equal(RIVER_WIDTH,960);
assert(RIVER_HEIGHT===20*RIVER_VIEWPORT_HEIGHT);
assert.equal(RIVER_BACKGROUND_TILES.length,20);
assert.equal(RIVER_BANKS.length,5);
assert.equal(RIVER_RAPIDS.length,4);
assert.equal(RIVER_WATERFALL.y,RIVER_FINISH_Y);
assert(RIVER_EXIT.y>RIVER_FINISH_Y);
for(const [i,tile] of RIVER_BACKGROUND_TILES.entries()){
  assert.equal(tile.x,0);assert.equal(tile.y,i*RIVER_VIEWPORT_HEIGHT);
  const bytes=readFileSync(`public/${tile.path.replace(/^\.\//,'')}`);
  assert.equal(bytes.subarray(0,4).toString(),'RIFF');
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
  assert(bytes.length<110000,`Backdrop not compact: ${tile.path}`);
}

const wet=(x,y)=>['water','shallow'].includes(riverGroundAt(x,y));
for(let y=0;y<=RIVER_HEIGHT;y+=12){
  const c=riverChannelAt(y);
  assert(c.width>210&&c.left>64&&c.right<RIVER_WIDTH-64);
  assert(wet(c.left+7,y)||riverGroundAt(c.left+7,y)!=='blocked');
}
assert(wet(RIVER_SPAWN.x,RIVER_SPAWN.y));
assert(wet(RIVER_EXIT.x,RIVER_EXIT.y));
assert.equal(riverGroundAt(-1,500),'blocked');
assert.equal(riverGroundAt(NaN,1000),'blocked');
for(const a of [...RIVER_LOGS,...RIVER_CROCODILES]){
  assert(wet(a.x,a.y),`Spawn must be in navigable water: ${a.id}`);
}
for(const rock of RIVER_ROCKS){
  assert.equal(riverGroundAt(rock.x,rock.y),'rock');
  assert.deepEqual(riverCurrentAt(rock.x,rock.y),{x:0,y:0});
}
for(const bank of RIVER_BANKS){
  assert.equal(riverGroundAt(bank.x,bank.y),'bank');
  assert.deepEqual(riverCurrentAt(bank.x,bank.y),{x:0,y:0});
  assert(wet(bank.water.x,bank.water.y),`Bank approach is not wet: ${bank.id}`);
  for(let i=0;i<32;i++){
    const t=i/32;
    assert.notEqual(riverGroundAt(bank.x+(bank.water.x-bank.x)*t,bank.y+(bank.water.y-bank.y)*t),'blocked');
  }
}
for(const rapid of RIVER_RAPIDS){
  const y=(rapid.from+rapid.to)/2,c=riverChannelAt(y);
  const current=[-.24,-.12,0,.12,.24].map(offset=>riverCurrentAt(c.center+offset*c.width,y).y);
  assert(Math.max(...current)>130,'Each rapid must materially change the flow');
}
assert(riverCurrentAt(RIVER_SPAWN.x,RIVER_SPAWN.y).y<45);
assert.equal(RIVER_SECTIONS.length,4);
assert(RIVER_CROCODILES.length>=16);
assert(RIVER_LOGS.filter(l=>l.swing>=60).length>=4);
for(const vortex of RIVER_WHIRLPOOLS){
  for(const sign of [-1,1]){
    assert(wet(vortex.x+sign*44,vortex.y));
    assert(sign*riverCurrentAt(vortex.x+sign*44,vortex.y).x< -24,'each vortex really pulls inward from both sides');
  }
}

// Flood-fill only the genuinely reachable water and bank cells from the
// entrance. A route pawn must be able to reach every pullout and the falls.
const g=8,cellsX=Math.floor(RIVER_WIDTH/g),cellsY=Math.floor(RIVER_HEIGHT/g);
const seen=new Uint8Array(cellsX*cellsY);
const coordinates=n=>({x:(n%cellsX+.5)*g,y:(Math.floor(n/cellsX)+.5)*g});
const index=p=>Math.floor(p.x/g)+Math.floor(p.y/g)*cellsX;
const start=index(RIVER_SPAWN);
const q=[start];seen[start]=1;
for(let i=0;i<q.length;i++){
  const n=q[i],current=coordinates(n);
  for(const z of [n-1,n+1,n-cellsX,n+cellsX]){
    if(z<0||z>=seen.length||seen[z])continue;
    const pos=coordinates(z);
    if(Math.abs(pos.x-current.x)>g)continue;
    if(!['bank','water','shallow'].includes(riverGroundAt(pos.x,pos.y)))continue;
    seen[z]=1;q.push(z);
  }
}
for(const target of [...RIVER_BANKS,RIVER_WATERFALL,RIVER_EXIT]) assert(seen[index(target)],`Unreachable: ${JSON.stringify(target)}`);
assert(q.length>50000,'The course should stay comfortably swimmable');
console.log(`River: 20 screens, four high-flow runs, five reachable pullouts, underwater hazards and end-to-end route (${q.length} reachable cells).`);
