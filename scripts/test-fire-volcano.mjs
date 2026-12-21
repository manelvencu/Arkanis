import assert from 'node:assert/strict';
import {
  createVolcanoState, retryVolcanoAtCheckpoint, advanceVolcano, volcanoVentState, VOLCANO_VENTS,
  VOLCANO_GATE, VOLCANO_CRATE, VOLCANO_JEWEL, VOLCANO_CHECKPOINTS, VOLCANO_WIDTH,
  VOLCANO_LIFTS, VOLCANO_COVERS, VOLCANO_FIRE_LANES, VOLCANO_SECTIONS, VOLCANO_FLOORS,
  volcanoLiftSolid, volcanoFireLaneX
} from '../src/fireVolcanoCourse.ts';

const tick = (s, n, axis = 0, jump = false) => {
  for (let i = 0; i < n; i++) advanceVolcano(s, 1 / 60, axis, jump && i === 0);
};

for (const vent of VOLCANO_VENTS) {
  const beginning = vent.cycle - vent.offset;
  assert.deepEqual(volcanoVentState(vent, beginning + 0.3), { projectileY: null },
    'no warning or marker state precedes the projectile');
  const initial = volcanoVentState(vent, beginning + 0.85);
  const later = volcanoVentState(vent, beginning + 1.05);
  assert(initial.projectileY !== null && later.projectileY !== null);
  assert.equal(Math.sign(later.projectileY - initial.projectileY), Math.sign(vent.endY - vent.y));
  assert.equal(volcanoVentState(vent, beginning + vent.cycle - 0.05).projectileY, null);
}

const jump = createVolcanoState();
tick(jump, 12, 1, true);
assert(jump.feet < 371 && jump.vy < 0 && !jump.grounded, 'jump rises from the floor');
tick(jump, 38, 0);
assert(jump.grounded && jump.feet === 426, 'jump lands flush with the ground');

const locked = { ...createVolcanoState(), x: VOLCANO_GATE.x - 25, feet: 405 };
tick(locked, 50, 1, true);
assert(locked.x <= VOLCANO_GATE.x - 12 && !locked.gateOpen, 'closed gate cannot be jumped');
const untouchedJewel = { ...createVolcanoState(), x: VOLCANO_JEWEL.x, feet: 383 };
tick(untouchedJewel, 3);
assert.equal(untouchedJewel.completed, false, 'jewel cannot bypass forge gate');

const pushed = {
  ...createVolcanoState(), x: VOLCANO_CRATE.x - 14, feet: 405,
  checkpoint: 1
};
tick(pushed, 20, 1);
assert(pushed.crateX > VOLCANO_CRATE.x + 15 && pushed.pushing);
tick(pushed, 170, 1);
assert(pushed.gateOpen, 'pressing the plate unlocks the gate');

const fall = { ...createVolcanoState(), x: 550, feet: 432, grounded: false, coyote: 0 };
tick(fall, 30);
assert(fall.defeated);
assert.equal(fall.x, 550);
assert.equal(fall.hearts, 0);

const hitVent = VOLCANO_VENTS[0];
const hit = {
  ...createVolcanoState(), x: hitVent.x, feet: 404,
  clock: (hitVent.cycle - hitVent.offset) + 0.83, hearts: 1, checkpoint: 1
};
tick(hit, 1);
assert.equal(hit.hitCount, 1);
assert(hit.defeated);
assert.equal(hit.x, hitVent.x);
assert.equal(hit.hearts, 0);

const lift=VOLCANO_LIFTS[0];
assert(VOLCANO_WIDTH>=7400&&VOLCANO_SECTIONS.length===6);
assert(VOLCANO_CHECKPOINTS.every(c=>VOLCANO_FLOORS.some(f=>f.x<=c.x&&f.x+f.w>=c.x&&f.y===c.y)));
assert.equal(volcanoLiftSolid(lift,0).y,lift.bottom);
assert.equal(volcanoLiftSolid(lift,3.8).y,lift.top);
const boarding={...createVolcanoState(),x:lift.x+50,feet:lift.bottom};
tick(boarding,235);
assert(boarding.grounded&&boarding.feet<=lift.top+.1,'standing on the lift follows its rising deck');
const lane=VOLCANO_FIRE_LANES[0], shield=VOLCANO_COVERS[0];
assert.equal(volcanoFireLaneX(lane,lane.cycle-lane.offset+.3,[shield.x]),null,'no early fire-lane marker');
const flight=lane.cycle-lane.offset+.76+(lane.x-(shield.x+23))/235;
assert.equal(volcanoFireLaneX(lane,flight,[shield.x]),null,'the basalt shield absorbs the ball');
assert(volcanoFireLaneX(lane,flight,[shield.min])!==null,'the same launch is visible with its path clear');
const barrier={...createVolcanoState(),x:shield.x-14,feet:396,checkpoint:5,gateOpen:true};
tick(barrier,150,1);
assert(barrier.coverXs[0]>shield.x+145&&barrier.hitCount===0,'player can advance behind the movable shield');
const returned={...createVolcanoState(),x:6524,feet:480,vx:0,vy:130,checkpoint:5,gateOpen:true,coverXs:[shield.max]};
tick(returned,12);
assert(returned.defeated && returned.gateOpen && returned.x===6524);
assert.equal(returned.coverXs[0],shield.max,'fatal lava does not reset or resume the course');

const course = createVolcanoState();
const jumpStarts = [246, 475, 692, 994, 1254, 1472, 1935, 2172, 2422, 2636, 2900, 3167, 3377];
function until(s, condition, advance, max = 800){
  for(let i=0;i<max&&!condition(s);i++)advance(s);
  assert(condition(s),`missed target x=${s.x.toFixed(1)} y=${s.feet.toFixed(1)} ground=${s.grounded} t=${s.clock.toFixed(2)} cp=${s.checkpoint} hits=${s.hitCount} falls=${s.defeated}`);
}
const go=(s,x)=>until(s,state=>state.x>=x,state=>tick(state,1,1));
const waitFor=(s,condition)=>until(s,condition,state=>tick(state,1));
const leap=(s,axis=1)=>{
  assert(s.grounded,`unsafe takeoff at ${s.x}/${s.feet}`);
  tick(s,1,axis,true);
  until(s,state=>state.grounded,state=>tick(state,1,axis),100);
};
until(course,s=>s.x>=3857,s=>{
  const jump=s.grounded&&jumpStarts.some(start=>s.x>=start-5&&s.x<=start+7);
  tick(s,1,1,jump);
},1400);
assert.equal(course.checkpoint,3);
assert.equal(course.hitCount,0,'existing entrance route stays unchanged');
for(const takeoff of [3857,4074,4281,4506,4719]){go(course,takeoff);leap(course);}
go(course,5021);
waitFor(course,s=>volcanoLiftSolid(lift,s.clock).y>=405);
leap(course);
assert(Math.abs(course.feet-volcanoLiftSolid(lift,course.clock).y)<.015);
waitFor(course,s=>volcanoLiftSolid(lift,s.clock).y<=332&&s.grounded);
leap(course);
go(course,5466);leap(course);
go(course,5668);leap(course);
go(course,6345);assert(course.coverXs[0]>=shield.max-7);
tick(course,1,1,true);go(course,6387);waitFor(course,s=>s.grounded);
assert.equal(course.feet,shield.y);
leap(course);
go(course,6615);tick(course,1,1,true);go(course,6665);waitFor(course,s=>s.grounded);
assert.equal(course.feet,380);
for(const takeoff of [6703,7019]){go(course,takeoff);leap(course);}
until(course,s=>s.completed,s=>tick(s,1,1));
assert(course.completed, 'legitimate route must reach the fragment');
assert.equal(course.checkpoint,VOLCANO_CHECKPOINTS.length-1);
assert.equal(course.defeated,false);
assert(course.gateOpen&&course.hearts>0);
console.log(`Volcano: original challenge, new islands, unannounced vents, rising lift, fire lanes and movable basalt shield traversed (${course.clock.toFixed(1)} s; ${course.hitCount} hits, defeated: ${course.defeated}).`);

for(let c=0;c<VOLCANO_CHECKPOINTS.length;c++){
  const state=createVolcanoState();
  Object.assign(state,{checkpoint:c,hearts:0,defeated:true,x:7400,feet:492,vx:120,vy:94,gateOpen:c>=2,crateX:1817,clock:19.2});
  const covers=[...state.coverXs];covers[0]+=9;state.coverXs=covers;
  retryVolcanoAtCheckpoint(state);
  assert.equal(state.x,VOLCANO_CHECKPOINTS[c].x);
  assert.equal(state.feet,VOLCANO_CHECKPOINTS[c].y);
  assert.equal(state.checkpoint,c);
  assert.equal(state.hearts,3);
  assert(!state.defeated&&state.grounded&&state.invulnerable>1);
  assert.deepEqual([state.vx,state.vy,state.gateOpen,state.crateX,state.coverXs,state.clock],[0,0,c>=2,1817,covers,19.2]);
  tick(state,15);
  assert(state.grounded&&!state.defeated,'every retry refuge has stable floor');
}
