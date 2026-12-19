import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  LIGHT_COLS,LIGHT_ROWS,LIGHT_INITIAL,LIGHT_MIRRORS,LIGHT_SEALS,LIGHT_STONES,SUN_SOURCE,SUN_ALTAR,SUN_PRISM,
  traceTempleLight,rotateLightMirror,moveLightSelection
} from '../src/islandLightPuzzle.ts';

const every=[...LIGHT_MIRRORS,...LIGHT_STONES,...LIGHT_SEALS,SUN_SOURCE,SUN_ALTAR,SUN_PRISM];
assert.equal(new Set(every.map(({col,row})=>row*LIGHT_COLS+col)).size,every.length,'board symbols cannot overlap');
assert.ok(every.every(p=>p.col>=0&&p.col<LIGHT_COLS&&p.row>=0&&p.row<LIGHT_ROWS));
assert.notEqual(traceTempleLight(LIGHT_INITIAL).status,'solved');

let solutions=0, sealsMissed=0, splitStates=0;
for(let n=0;n<3**LIGHT_MIRRORS.length;n++){
  const angles=LIGHT_MIRRORS.map((_,i)=>Math.floor(n/3**i)%3);
  const ray=traceTempleLight(angles);
  assert.ok(ray.branches.every(path=>path.length<=LIGHT_COLS*LIGHT_ROWS*4+2),'bounded ray tracing');
  if(ray.branches.length===3)splitStates++;
  if(ray.status==='solved'){
    assert.equal(ray.seals.filter(Boolean).length,LIGHT_SEALS.length);
    assert.equal(ray.branches.length,3);
    assert.ok(ray.branches.slice(1).every(path=>path[0].col===SUN_PRISM.col&&path[0].row===SUN_PRISM.row));
    const shared=LIGHT_MIRRORS.at(-1);
    assert.ok(ray.branches.slice(1).every(path=>path.some(p=>p.col===shared.col&&p.row===shared.row)));
    solutions++;
  }
  if(ray.status==='unlit'&&ray.branches[1]?.some(p=>p.col===SUN_ALTAR.col&&p.row===SUN_ALTAR.row)){
    assert.ok(ray.seals.some(lit=>!lit));
    sealsMissed++;
  }
}
assert.equal(solutions,1,'one clean solution to the temple');
assert.ok(splitStates>0);
assert.ok(sealsMissed>0,'arriving at the altar by shortcut without lighting both seals must not win');

const f=[...LIGHT_INITIAL];
for(const invalid of [-1,9,0.2,Infinity,NaN])assert.equal(rotateLightMirror(f,invalid),false);
assert.deepEqual(f,LIGHT_INITIAL);
assert.ok(rotateLightMirror(f,0));
assert.ok(rotateLightMirror(f,0,true));
assert.deepEqual(f,LIGHT_INITIAL);
assert.equal(rotateLightMirror([],0),false);

const seen=new Set([0]),toExplore=[0];
while(toExplore.length){
  const i=toExplore.pop();
  for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const j=moveLightSelection(i,x,y);
    if(!seen.has(j)){seen.add(j);toExplore.push(j);}
  }
}
assert.equal(seen.size,LIGHT_MIRRORS.length,'all mirrors accessible by keyboard and controller');
assert.ok(existsSync('public/assets/world/island-temple/temple-of-light.webp'));
assert.ok(existsSync('public/assets/world/island-temple/mirror-dais.webp'));
console.log('Temple of Light: unique solution, sealed shortcuts, bounded tracing and spatial keyboard navigation passed.');
