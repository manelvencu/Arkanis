import assert from 'node:assert/strict';
import { createFishingState, FROZEN_FISH_TARGET, fishingDifficulty, fishIsPulling, updateFishing } from '../src/frozenFishing.ts';

const tick = (s, held=false) => updateFishing(s,.02,false,held);
const press = (s) => updateFishing(s,.02,true,true);
const until = (s, condition, choose=()=>false) => {
  for (let frame=0; frame<3000 && !condition(s); frame++) s=tick(s,choose(s));
  assert.ok(condition(s),'Reached expected state in bounded steps');
  return s;
};
const cast = s => until(press(s), x=>x.phase==='bite');
assert.equal(press(press(createFishingState())).notice,'early');
assert.equal(until(cast(createFishingState()),x=>x.phase==='ready').notice,'missed');
assert.equal(cast(createFishingState()).phase,'bite');
const hooked = press(cast(createFishingState(2)));
let result = until(hooked,x=>x.phase==='ready');
assert.equal(result.notice,'escaped');
assert.equal(result.catches,2);
result = until(press(cast(createFishingState(4))),x=>x.phase==='ready',()=>true);
assert.equal(result.notice,'snapped');
assert.equal(result.catches,4);
assert.ok(fishingDifficulty(4).hookWindow<fishingDifficulty(0).hookWindow);
assert.ok(fishingDifficulty(4).reelRate<fishingDifficulty(0).reelRate);
result=createFishingState();
for (let i=0;i<FROZEN_FISH_TARGET;i++) {
  result=until(press(cast(result)),x=>x.phase==='ready'||x.phase==='complete',s=>!fishIsPulling(s));
  assert.equal(result.catches,i+1);
}
assert.equal(result.phase,'complete');
assert.equal(press(result),result);
console.log('Frozen fishing: bites, missed hooks, escape, break, five escalating and permanent catches OK');
