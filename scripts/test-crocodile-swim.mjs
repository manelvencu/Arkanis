import assert from 'node:assert/strict';
import * as C from '../src/crocodileRiverCourse.ts';
import {
  CROCODILE_ATTACK_MS, CROCODILE_CROSS_WAKE_MS, CROCODILE_WAKE_MS,
  enterRiverBank, leaveRiverBank, newRiverSwim, riverChallengePads,
  riverHeadingRow, riverPace, retryRiverSwim, stepRiverSwim
} from '../src/crocodileSwim.ts';

const t={banks:C.RIVER_BANKS,width:C.RIVER_WIDTH,height:C.RIVER_HEIGHT,view:C.RIVER_TILE_HEIGHT,
  finishY:C.RIVER_FINISH_Y,groundAt:C.riverGroundAt,currentAt:C.riverCurrentAt,rapids:C.RIVER_RAPIDS};
assert.equal(C.RIVER_BACKGROUND_TILES.length,20);
assert(riverPace(C.RIVER_SPAWN.y,t)<riverPace(1100,t),'the first bend should be slow');
assert.equal(riverPace(1500,t),2*riverPace(1100,t));
for(const r of C.RIVER_RAPIDS){
  assert.equal(riverPace((r.from+r.to)/2,t),2*riverPace(1100,t),'each rapid reaches 2× cruise pace');
}
assert(CROCODILE_WAKE_MS>=750 && CROCODILE_CROSS_WAKE_MS>CROCODILE_WAKE_MS && CROCODILE_ATTACK_MS>0);
for(let i=0;i<8;i++)assert.equal(riverHeadingRow(-Math.PI/2+i*Math.PI/4),i);

const fromStart=retryRiverSwim(C.RIVER_SPAWN,t);
assert.deepEqual(fromStart,newRiverSwim(C.RIVER_SPAWN),'before docking a life retries from the start');
const eddy=t.banks.find(b=>b.id===C.RIVER_LIFE_REWARD.bank);
assert(eddy,'golden heart assigned to a real refuge');
assert.equal(C.riverGroundAt(C.RIVER_LIFE_REWARD.x,C.RIVER_LIFE_REWARD.y),'bank');
assert(Math.hypot(C.RIVER_LIFE_REWARD.x-eddy.water.x,C.RIVER_LIFE_REWARD.y-eddy.water.y)>154,
  'golden heart is inland, off the water-side action region');

for(const bay of t.banks){
  const s=newRiverSwim(bay.water,bay.y-200),before=s.viewTop;
  assert.equal(enterRiverBank(s,t),true);
  assert.equal(s.landed.id,bay.id);
  for(let i=0;i<120;i++)stepRiverSwim(s,t,0,0,1/60);
  assert.equal(s.viewTop,before,'camera stops only while on dry ground');
  const retry=retryRiverSwim(C.RIVER_SPAWN,t,bay);
  const retryTop=retry.viewTop;
  assert.equal(retry.landed?.id,bay.id);
  assert.equal(C.riverGroundAt(retry.x,retry.y),'bank');
  stepRiverSwim(retry,t,0,0,1/60);
  assert.equal(retry.viewTop,retryTop,'life retry on dry land keeps the camera stopped');
  assert(leaveRiverBank(retry,t),'retry position can return to the water');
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
while(!s.finished&&steps++<11500){
  const nearChannel=C.riverChannelAt(s.y);
  const channel=C.riverChannelAt(s.y+65);
  // A skillable route: line up with the bend; cross away from approaching rocks and banks.
  const wet=(x,y)=>['water','shallow'].includes(t.groundAt(x,y));
  const lanes=Array.from({length:15},(_,i)=>channel.left+35+i*(channel.width-70)/14)
    .filter(x=>x>nearChannel.left+16&&x<nearChannel.right-16);
  const score=x=>{
    let cost=Math.abs(x-channel.center)*.19+Math.abs(x-s.x)*.18;
    for(const dy of [22,49,76,108,140]){
      for(const dx of [-17,0,17]){
        if(!wet(x+dx,s.y+dy))cost+=dy<=76?38:14;
      }
    }
    return cost;
  };
  const target=lanes.sort((a,b)=>score(a)-score(b))[0]??channel.center;
  stepRiverSwim(s,t,Math.min(1,Math.max(-1,(target-s.x)/18)),0,1/60);
  rockContacts+=Number(s.hit==='rock');lag+=Number(s.hit==='lag');
}
assert(s.finished,'the entire course can be swum with ordinary inputs');
assert.equal(lag,0,'camera never needs to rescue a swimming player');
assert(rockContacts<10,'there is an escape lane at each rock bottleneck');
assert.equal(s.hit,undefined,'waterfall transition itself is not a hit');
console.log(`River swim: five refuges with pause/resume and dry entry, four 2× rapids, ${(steps/60).toFixed(1)} s continuous finish.`);
