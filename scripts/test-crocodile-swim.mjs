import assert from 'node:assert/strict';
import * as C from '../src/crocodileRiverCourse.ts';
import {
  CROCODILE_ATTACK_MS, CROCODILE_CROSS_WAKE_MS, CROCODILE_WAKE_MS,
  enterRiverBank, leaveRiverBank, newRiverSwim, riverChallengePads,
  riverHeadingRow, riverPace, stepRiverSwim
} from '../src/crocodileSwim.ts';

const t={banks:C.RIVER_BANKS,width:C.RIVER_WIDTH,height:C.RIVER_HEIGHT,view:C.RIVER_TILE_HEIGHT,
  finishY:C.RIVER_FINISH_Y,groundAt:C.riverGroundAt,currentAt:C.riverCurrentAt,rapids:C.RIVER_RAPIDS};
assert.equal(C.RIVER_BACKGROUND_TILES.length,10);
assert(riverPace(C.RIVER_SPAWN.y,t)<riverPace(1100,t),'the first bend should be slow');
assert.equal(riverPace(1500,t),2*riverPace(1100,t));
assert.equal(riverPace(4570,t),2*riverPace(1100,t));
assert(CROCODILE_WAKE_MS>=750 && CROCODILE_CROSS_WAKE_MS>CROCODILE_WAKE_MS && CROCODILE_ATTACK_MS>0);
for(let i=0;i<8;i++)assert.equal(riverHeadingRow(-Math.PI/2+i*Math.PI/4),i);

for(const bay of t.banks){
  const s=newRiverSwim(bay.water,bay.y-200),before=s.viewTop;
  assert.equal(enterRiverBank(s,t),true);
  assert.equal(s.landed.id,bay.id);
  for(let i=0;i<120;i++)stepRiverSwim(s,t,0,0,1/60);
  assert.equal(s.viewTop,before,'camera stops only while on dry ground');
  for(const p of riverChallengePads(bay))assert.equal(C.riverGroundAt(p.x,p.y),'bank');
  assert(leaveRiverBank(s,t));
  assert.equal(s.landed,undefined);
  assert(['water','shallow'].includes(C.riverGroundAt(s.x,s.y)));
  stepRiverSwim(s,t,0,0,1/60);
  assert(s.viewTop>before,'camera starts as soon as hero swims again');

  const auto=newRiverSwim(bay.water,bay.y-200);
  const shore=Math.sign(bay.x-bay.water.x);
  for(let i=0;i<28&&!auto.landed;i++)stepRiverSwim(auto,t,shore,0,1/60);
  assert.equal(auto.landed?.id,bay.id,'dry land entry also works without the Action button');
}

const s=newRiverSwim(C.RIVER_SPAWN);
let rockContacts=0,steps=0,lag=0;
while(!s.finished&&steps++<6000){
  const center=C.riverChannelAt(s.y+40).center;
  const target=center+(s.y>=4500&&s.y<=4830?72:0);
  stepRiverSwim(s,t,Math.min(1,Math.max(-1,(target-s.x)/45)),0,1/60);
  rockContacts+=Number(s.hit==='rock');lag+=Number(s.hit==='lag');
}
assert(s.finished,'the entire course can be swum with ordinary inputs');
assert.equal(lag,0,'camera never needs to rescue a swimming player');
assert(rockContacts<10,'there is an escape lane at each rock bottleneck');
assert.equal(s.hit,undefined,'waterfall transition itself is not a hit');
console.log(`River swim: three refuges with pause/resume and dry entry, warnings retained, 2× rapids, ${(steps/60).toFixed(1)} s continuous finish.`);
