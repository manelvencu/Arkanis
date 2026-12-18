import assert from 'node:assert/strict';
import {
  WORKSHOP_DOOR, WORKSHOP_START, WORKSHOP_BLOCKS, WORKSHOP_CHEST, WORKSHOP_PLATES,
  activeWorkshopPlateCount, newWorkshopProgress, moveWorkshopPlayer, resetWorkshopBlocks,
  claimWorkshopReward, isWorkshopDoorApproach, isWorkshopCellOpen
} from '../src/fireWorkshop.ts';
import { isFireLavaCrack, newFireAdventure } from '../src/fireLandsAdventure.ts';
import { isFireLandsWalkable, FIRE_LANDS_ART_SCALE as scale } from '../src/fireLandsNavigation.ts';

const directions = [[0,-1,'U'],[-1,0,'L'],[1,0,'R'],[0,1,'D']];
const key = (position,blocks) => position.join(',') + '/' + blocks.map(b=>b.join(',')).sort().join(';');
const initial = newWorkshopProgress();
const queue = [{ state:initial, p:WORKSHOP_START, path:'', pushed:0 }];
const visited = new Set([key(WORKSHOP_START,initial.blocks)]);
let wins;
for(let i=0;i<queue.length&&!wins;i++){
  const entry=queue[i];
  for(const [dx,dy,l] of directions) {
    const next={ ...entry.state, blocks:[...entry.state.blocks] };
    const step=moveWorkshopPlayer(next,entry.p,dx,dy);
    if(!step)continue;
    const result={state:next,p:step.player,path:entry.path+l,pushed:entry.pushed+(step.pushed>=0?1:0)};
    if(next.unlocked){wins=result;break;}
    const id=key(step.player,next.blocks);
    if(visited.has(id))continue;
    visited.add(id);
    queue.push(result);
  }
}
assert(wins,'The initial puzzle must be solvable.');
assert.equal(wins.pushed,8,'Expected deliberate placement of all three stones.');
assert.equal(activeWorkshopPlateCount(wins.state),WORKSHOP_PLATES.length);
const ledger=newFireAdventure();
ledger.tiles=4;
assert.equal(claimWorkshopReward(ledger),false);
ledger.workshop=initial;
assert.equal(claimWorkshopReward(ledger),false);
initial.blocks[0]=[0,0];  // permanently wedged, unless reset
resetWorkshopBlocks(initial);
assert.deepEqual(initial.blocks,WORKSHOP_BLOCKS);
ledger.workshop=wins.state;
assert.equal(claimWorkshopReward(ledger),true);
assert.equal(ledger.tiles,6);
assert.equal(claimWorkshopReward(ledger),false);
resetWorkshopBlocks(ledger.workshop);
assert(ledger.workshop.unlocked && ledger.workshop.claimed);
assert.equal(activeWorkshopPlateCount(ledger.workshop),3);
assert.equal(isWorkshopCellOpen(WORKSHOP_CHEST),false);
assert.equal(isWorkshopCellOpen([0,5]),false);
assert.equal(isWorkshopCellOpen(WORKSHOP_START),true);
assert.equal(isWorkshopDoorApproach(WORKSHOP_DOOR.x,WORKSHOP_DOOR.y),true);
assert.equal(isWorkshopDoorApproach(WORKSHOP_DOOR.x,WORKSHOP_DOOR.y-11),false);
assert(isFireLandsWalkable(WORKSHOP_DOOR.x*scale,WORKSHOP_DOOR.y*scale));
assert(!isFireLavaCrack(WORKSHOP_DOOR.x,WORKSHOP_DOOR.y));
console.log('Workshop: safe exterior entry, puzzle solved in',wins.path.length,'moves /',wins.pushed,'pushes; single reward, irreversible latch, safe reset.');
console.log(wins.path);
