import assert from 'node:assert/strict';
import {
  createMountainState,advanceMountain,mountainWind,mountainGustMode,MOUNTAIN_CLIMBS,
  MOUNTAIN_LOGS,MOUNTAIN_COVERS,MOUNTAIN_IGLOO,MOUNTAIN_CHECKPOINTS
} from '../src/frozenMountainCourse.ts';

const tick=(s,n,input={})=>{
  for(let i=0;i<n;i++)advanceMountain(s,1/60,{...input,jump:input.jump&&i===0,action:input.action&&i===0});
};
const until=(s,condition,input={},max=420)=>{
  for(let n=0;n<max&&!condition();n++)tick(s,1,input);
  assert(condition(),`target not reached: x=${s.x} y=${s.feet} vx=${s.vx} climb=${s.climb} falls=${s.falls} (${s.note})`);
};
const to=(s,x,input={})=>until(s,()=>s.x>=x,{move:1,...input});
const land=s=>until(s,()=>s.grounded,{},145);

assert.equal(mountainGustMode(3.43,0),'warning');
assert.equal(mountainGustMode(4.5,0),'gust');
assert.equal(mountainGustMode(6.6,0),'calm');
const uncovered=createMountainState();
Object.assign(uncovered,{x:2625,feet:785,clock:4.22,surface:'ice',invulnerable:2});
const braced=structuredClone(uncovered);
const covered={...structuredClone(uncovered),x:MOUNTAIN_COVERS[0].x};
assert(mountainWind(covered).sheltered);
tick(uncovered,20);tick(braced,20,{down:true});tick(covered,20);
assert(uncovered.x<2608);
assert.equal(braced.x,2625);
assert.equal(covered.x,MOUNTAIN_COVERS[0].x);

const plain=createMountainState();
const ice={...structuredClone(plain),x:2745,feet:785,surface:'ice'};
plain.vx=ice.vx=220;
tick(plain,12);tick(ice,12);
assert(ice.vx>plain.vx*2);

const blocked=createMountainState();
Object.assign(blocked,{x:4290,feet:588,invulnerable:7});
tick(blocked,90,{move:1,jump:true});
assert(blocked.x<=4357.01&&!blocked.completed);
const cliff=createMountainState();
Object.assign(cliff,{x:MOUNTAIN_LOGS[0].gapStart-1,feet:1019,vx:235});
tick(cliff,35,{move:1,jump:true});
assert(!cliff.bridges[0]&&cliff.x<MOUNTAIN_LOGS[0].gapEnd);
until(cliff,()=>cliff.falls>0,{move:1},60);
assert(!cliff.parts.some(Boolean));

const worn=createMountainState();
Object.assign(worn,{x:MOUNTAIN_CLIMBS[0].x-10,feet:MOUNTAIN_CLIMBS[0].bottom});
tick(worn,60,{up:true});
const height=worn.feet;
tick(worn,30);
assert(worn.feet>height+10&&worn.climb===0);
tick(worn,130,{up:true});
assert(worn.climb<0&&worn.feet===MOUNTAIN_CLIMBS[0].top);

const bear=createMountainState();
Object.assign(bear,{x:2040,feet:827});
tick(bear,52);
assert.equal(bear.energy,73);
const bird=createMountainState();
Object.assign(bird,{x:4120,feet:588});
tick(bird,55);
assert.equal(bird.energy,84);
const empty=createMountainState();
Object.assign(empty,{x:MOUNTAIN_IGLOO.x,feet:MOUNTAIN_IGLOO.y});
tick(empty,1,{action:true});
assert(!empty.entry&&!empty.rod);

const ascent=createMountainState();
to(ascent,485);
tick(ascent,46,{move:1,jump:true});
assert(ascent.x>590&&ascent.grounded);
to(ascent,1728);
assert(ascent.bridges[0]);
until(ascent,()=>ascent.feet<=827,{up:true});
to(ascent,2200);
to(ascent,2370);
tick(ascent,46,{move:1,jump:true});
assert(ascent.x>2470&&ascent.grounded);
to(ascent,2966);
until(ascent,()=>ascent.feet<=588,{up:true});
to(ascent,4215);
tick(ascent,1,{action:true});
assert(ascent.bridges.every(Boolean));
assert(ascent.parts.every(Boolean));
assert(ascent.rod);
assert(!ascent.entry);
tick(ascent,1,{action:true});
assert(ascent.entry);

const descent=createMountainState(86,true,true);
assert(descent.x===MOUNTAIN_IGLOO.x&&descent.rod&&descent.energy===86);
for(const [takeoff,landed] of [[4372,4480],[4589,4740],[4862,4980],[5091,5210],[5379,5500],[5710,5840]]) {
  to(descent,takeoff);
  advanceMountain(descent,1/60,{move:1,jump:true});
  to(descent,landed);
  until(descent,()=>descent.grounded,{move:1});
}
to(descent,6050);
assert(descent.completed&&descent.checkpoint===MOUNTAIN_CHECKPOINTS.length-1);
assert.equal(descent.falls,0);
console.log('Frozen Mountains: warning/gust, brace/shelter, ice, ladder wear, animals, both bridges, full ascent, rod, gate and full descent verified.');
