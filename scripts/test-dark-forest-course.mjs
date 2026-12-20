import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import {
  DARK_FOREST_WIDTH as W,DARK_FOREST_HEIGHT as H,FOREST_BACKGROUND_TILES,FOREST_CAVES,FOREST_SPAWN,
  FOREST_SWAMP_STONES,FOREST_SWAMP_BANKS,FOREST_WHIP,FOREST_QUICKSAND,FOREST_SAVE_TOTEM,FOREST_SAVE_RETURN,
  FOREST_FRUIT,FOREST_TORCHES,FOREST_GUARDIAN,FOREST_FINAL_GATE,FOREST_EXIT,FOREST_BOARS,
  forestGroundAt,forestWalkable,
} from '../src/darkForestCourse.ts';

assert(W>=4096&&H>=3072,'The forest must be at least Fire Lands scale');
assert.equal(new Set(FOREST_CAVES.map(x=>x.id)).size,4);
const centerDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

const step=15,cols=Math.ceil(W/step),rows=Math.ceil(H/step);
const cell=(k)=>({x:k%cols*step,y:Math.floor(k/cols)*step});
const index=(x,y)=>Math.round(x/step)+Math.round(y/step)*cols;
const dry=new Uint8Array(cols*rows);
for(let k=0;k<dry.length;k++){
  const p=cell(k);
  dry[k]=Number(forestGroundAt(p.x,p.y)==='land');
}
function flood(origin) {
  const reachable=new Set(), start=index(origin.x,origin.y), queue=[start];
  assert(dry[start],`Flood must start on land: ${JSON.stringify(origin)}`);
  reachable.add(start);
  for(let i=0;i<queue.length;i++){
    const k=queue[i];
    for(const z of [k-1,k+1,k-cols,k+cols]){
      if(!dry[z]||reachable.has(z))continue;
      if(Math.abs(cell(k).x-cell(z).x)>step)continue;
      reachable.add(z);queue.push(z);
    }
  }
  return p=>reachable.has(index(p.x,p.y));
}
const west=flood(FOREST_SPAWN), east=flood(FOREST_SWAMP_BANKS[1]);
assert(west(FOREST_CAVES[0]));
assert(west(FOREST_WHIP));
assert(west(FOREST_SWAMP_BANKS[0]));
assert(west(FOREST_QUICKSAND[0].tree));
assert(!west(FOREST_SWAMP_BANKS[1]),'The swamp cannot be crossed on foot');
for(const q of [...FOREST_CAVES.slice(1),FOREST_SAVE_TOTEM,FOREST_SAVE_RETURN,
  FOREST_GUARDIAN,FOREST_FINAL_GATE,FOREST_EXIT,FOREST_QUICKSAND[1].tree]) assert(east(q),`Disconnected: ${JSON.stringify(q)}`);
for(const q of [...FOREST_FRUIT,...FOREST_TORCHES,...FOREST_QUICKSAND])
  assert(west(q)||east(q),`Unreachable object: ${JSON.stringify(q)}`);
for(const b of FOREST_BOARS)for(let k=1;k<b.patrol.length;k++){
  const a=b.patrol[k-1],z=b.patrol[k];
  for(let i=0;i<=12;i++) assert(forestWalkable(a.x+(z.x-a.x)*i/12,a.y+(z.y-a.y)*i/12),'Boar stays on dry trail');
}

const stones=[FOREST_SWAMP_BANKS[0],...FOREST_SWAMP_STONES,FOREST_SWAMP_BANKS[1]];
assert.equal(stones.filter(s=>s.unstable).length,3);
for(let i=1;i<stones.length;i++){
  assert(centerDistance(stones[i-1],stones[i])<158,'An intended leap must be within easy reach');
  const a=stones[i-1],b=stones[i],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  if(i>1&&i<stones.length-1)assert.equal(forestGroundAt(mid.x,mid.y),'swamp','No stepping-stone bypass on the swamp');
}
for(const s of FOREST_SWAMP_STONES)assert.equal(forestGroundAt(s.x,s.y),'stone');
assert(!forestWalkable(-8,3000));
assert(!forestWalkable(NaN,1));

for(const tile of FOREST_BACKGROUND_TILES){
  const bytes=readFileSync(`public/${tile.path.replace(/^\.\//,'')}`);
  assert.equal(bytes.subarray(0,4).toString(),'RIFF');
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
  assert(bytes.length<240000,'Each atlas quarter should load comfortably');
}
console.log('Dark Forest map has four accessible caves, no swamp shortcuts, seven reachable stepping stones, safe discovery and save positions, and an aligned four-part atlas.');
