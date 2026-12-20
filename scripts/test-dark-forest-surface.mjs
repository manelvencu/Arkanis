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
const deepSand = FOREST_QUICKSAND.find(q => q.id === 'deep');
const entry = {x:2931,y:957};
const direction = forestUnit(deepSand.tree.x - deepSand.x,deepSand.tree.y - deepSand.y);
const landing = {x:deepSand.tree.x + direction.x * 27,y:deepSand.tree.y + direction.y * 27};
assert((entry.x-deepSand.x)*(landing.x-deepSand.x)+(entry.y-deepSand.y)*(landing.y-deepSand.y)<0,
  'the deep-sand whip lands across the trap from the entrance');
assert.equal(forestGroundAt(landing.x,landing.y),'land');
assert(Math.hypot(landing.x-deepSand.x,landing.y-deepSand.y)>deepSand.radius+14,
  'the landing is outside the quicksand even when temporary immunity expires');
console.log('Dark forest surface: bidirectional swamp jumps, reachable anchors, three-hit boars, twenty-second torch.');
