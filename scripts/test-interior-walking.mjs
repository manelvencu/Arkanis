import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { useGridControlledBody, INTERIOR_WALK_SPEED, workshopStepDuration } from '../src/interiorWalking.ts';
import { buildWalkableCellSet, moveOnInteriorGrid, isFootprintWalkable } from '../src/interiorGridCollision.ts';
import { TRAINING_CABIN_COLLISION_MAPS } from '../src/interiorCollisionMaps.ts';
import { VILLAGE_CABIN_COLLISION_MAPS } from '../src/villageInteriorCollisionMaps.ts';
import { getTrainingProgress, markTrainingChestRead } from '../src/trainingProgress.ts';
import { resetVillageProgress } from '../src/villageProgress.ts';
import { CHURCH_INTERIOR_COLLISION_MAP } from '../src/churchInteriorCollisionMap.ts';

const require=createRequire(import.meta.url);
const Body=require('../node_modules/phaser/src/physics/arcade/Body.js');
// Run the actual Phaser postUpdate phase on the same body/sprite state as
// the grid mover. With automatic movement it doubles an already applied step.
function fixture(){
  const gameObject={x:100,y:100,angle:0};
  const b={gameObject,position:{x:105,y:100},prevFrame:{x:100,y:100},deltaMax:{x:0,y:0},moves:true,
    allowRotation:false,autoFrame:{set(){}},setVelocity(x){this.velocity=x;},setAllowGravity(v){this.gravity=v;}};
  gameObject.x+=5; // grid has already moved sprite and updated the physics body
  return b;
}
const old=fixture();Body.prototype.postUpdate.call(old);assert.equal(old.gameObject.x,110);
const fixed=fixture();useGridControlledBody(fixed);Body.prototype.postUpdate.call(fixed);
assert.equal(fixed.gameObject.x,105);assert.equal(fixed.moves,false);assert.equal(fixed.gravity,false);assert.equal(fixed.velocity,0);
const rooms={...TRAINING_CABIN_COLLISION_MAPS,...VILLAGE_CABIN_COLLISION_MAPS,church:CHURCH_INTERIOR_COLLISION_MAP};
for(const [name,map] of Object.entries(rooms)){
  const cells=buildWalkableCellSet(map);
  const foot={width:30,height:18,offsetY:25};
  let x=480,y=454;
  assert(isFootprintWalkable(x,y,map,cells,foot),name+' spawn');
  // One second or until the grid wall, then continue against the wall.
  for(let i=0;i<600;i++){
    const step=INTERIOR_WALK_SPEED/60;
    const result=moveOnInteriorGrid(x,y,0,-step,map,cells,foot);
    assert(Math.abs(result.movedY)<=step+1e-8,name+' single step');
    assert(isFootprintWalkable(result.x,result.y,map,cells,foot),name+' wall');
    x=result.x;y=result.y;
  }
  assert(y<454,name+' walking works');
}
// Older versions left the three chests in browser-level storage. That
// fixture may still be present, but a fresh adventure must always ignore it.
globalThis.window={localStorage:{getItem:()=>JSON.stringify({readChestIds:['training-cabin-1','training-cabin-2','training-cabin-3']})}};
resetVillageProgress();
assert.deepEqual(getTrainingProgress().readChestIds,[]);
markTrainingChestRead('training-cabin-2');
markTrainingChestRead('training-cabin-2');
assert.deepEqual(getTrainingProgress().readChestIds,['training-cabin-2']);
markTrainingChestRead('training-cabin-1');
assert.deepEqual(getTrainingProgress().readChestIds,['training-cabin-2','training-cabin-1']);
resetVillageProgress();
assert.deepEqual(getTrainingProgress().readChestIds,[]);
delete globalThis.window;
for(const [x,y] of [[56,0],[0,52]]){
  const walk=workshopStepDuration(x,y,false),push=workshopStepDuration(x,y,true);
  assert(Math.abs(Math.hypot(x,y)/(walk/1000)-150)<1);
  assert(Math.abs(Math.hypot(x,y)/(push/1000)-110)<1);
  assert(push>walk);
}
console.log('Interior walking: real Arcade postUpdate regression, seven room grids and workshop cadence OK.');
