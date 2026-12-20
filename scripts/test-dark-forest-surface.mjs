import assert from 'node:assert/strict';
import {
  FOREST_BOAR_HEALTH, FOREST_TORCH_DURATION_MS, FOREST_MONKEY_FLIGHT_MS, FOREST_MONKEY_RECOVERY_MS,
  FOREST_MONKEY_RELEASE_INTERVAL_MS, FOREST_MONKEY_WARNING_MS, forestBladeReaches, forestUnit, pickForestJump
} from '../src/darkForestSurfaceRules.ts';
import {FOREST_QUICKSAND, FOREST_SWAMP_STONES, FOREST_SWAMP_BANKS, forestGroundAt} from '../src/darkForestCourse.ts';

assert.equal(FOREST_BOAR_HEALTH,3);
assert.equal(FOREST_TORCH_DURATION_MS,20_000);
assert.equal(FOREST_MONKEY_WARNING_MS,520,'warning lead unchanged');
assert.equal(FOREST_MONKEY_FLIGHT_MS,570,'flight speed unchanged');
assert.equal(FOREST_MONKEY_RELEASE_INTERVAL_MS,2850,'3420 ms / 1.2 between banana releases');
assert.equal(FOREST_MONKEY_RECOVERY_MS+FOREST_MONKEY_WARNING_MS,FOREST_MONKEY_RELEASE_INTERVAL_MS);
const heroic = {x: 0, y: 0};
assert.equal(forestBladeReaches(heroic,{x:87,y:4},forestUnit(1,0)),true);
assert.equal(forestBladeReaches(heroic,{x:-87,y:4},forestUnit(1,0)),false);
assert.equal(forestBladeReaches(heroic,{x:107,y:0},forestUnit(1,0)),false);
assert.equal(pickForestJump(heroic,forestUnit(1,0),[{x:6,y:110},{x:207,y:1}]),undefined);

const route = [FOREST_SWAMP_BANKS[0],...FOREST_SWAMP_STONES,FOREST_SWAMP_BANKS[1]];
for (const list of [route,[...route].reverse()]) {
  for (let i=0;i<list.length-1;i++) {
    const from=list[i], to=list[i+1];
    // Aim down the stone trail; never snap back to the tile beneath one's feet.
    const options=list.filter(x=>x!==from);
    const landing=pickForestJump(from,forestUnit(to.x-from.x,to.y-from.y),options);
    assert.deepEqual(landing,to,'tablet jump can traverse every stone in either direction');
  }
}
for(const {tree} of FOREST_QUICKSAND)assert.equal(forestGroundAt(tree.x,tree.y),'land');
console.log('Dark forest surface: bidirectional swamp jumps, reachable anchors, three-hit boars, twenty-second torch.');
