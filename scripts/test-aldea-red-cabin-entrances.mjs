import assert from 'node:assert/strict';
import { ALDEA_RED_CABINS, ALDEA_FOOT_OFFSET_Y, isAldeaEntranceCell, isAldeaWalkableFootPoint } from '../src/aldeaWalkableGrid.ts';

for(const [kind,door] of Object.entries(ALDEA_RED_CABINS)){
  const threshold=door.baseY-ALDEA_FOOT_OFFSET_Y;
  assert(isAldeaEntranceCell(kind,door.x,threshold));
  assert(isAldeaWalkableFootPoint(door.x,threshold));
  assert(!isAldeaEntranceCell(kind,door.x+18,threshold));
  assert(!isAldeaEntranceCell(kind,door.x,door.returnY));
  for(let y=door.returnY;y>=threshold;y--)assert(isAldeaWalkableFootPoint(door.x,y),kind+' approach blocked at '+y);
}
assert(!isAldeaEntranceCell('wine',688,588));
assert(!isAldeaEntranceCell('blessing',816,396));
console.log('La Aldea: red cabin artwork and shifted thresholds share anchors; both approaches and return positions are walkable.');
