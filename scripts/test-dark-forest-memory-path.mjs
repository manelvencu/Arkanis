import assert from 'node:assert/strict';
import {
  MEMORY_COLUMNS, MEMORY_ROWS, MEMORY_ROUTES, MEMORY_TRIES, MEMORY_PREVIEW_MS, MEMORY_RETRY_MS,
  beginMemoryCrossing, memoryAltar, memoryKey, memoryPosition, memoryRefuges,
  memoryStart, moveMemoryPath, newMemoryPath, recoverMemoryFall
} from '../src/darkForestMemoryPath.ts';

const eq = (a,b) => assert.deepEqual(a,b);
eq(MEMORY_PREVIEW_MS,[4400,4800,5300,5750]);
eq(MEMORY_RETRY_MS,3550);
assert.equal(MEMORY_ROUTES.length,4);
for(let i=1;i<4;i++){
  assert.ok(MEMORY_ROUTES[i].length > MEMORY_ROUTES[i-1].length);
  eq(MEMORY_ROUTES[i-1].at(-1),memoryRefuges[i-1]);
}
eq(memoryStart,[0,MEMORY_ROWS-1]);
eq(memoryAltar,[MEMORY_COLUMNS-1,0]);
for (const path of MEMORY_ROUTES) {
  assert.equal(new Set(path.map(memoryKey)).size,path.length);
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[x,y]=path[i];
    assert.equal(Math.abs(x-a)+Math.abs(y-b),1);
  }
}
const s = newMemoryPath();
assert.equal(moveMemoryPath(s,1,0).kind,'ignored','must memorize before walking');
beginMemoryCrossing(s);
assert.equal(moveMemoryPath(s,1,-1).kind,'ignored','cannot diagonal jump');
assert.equal(moveMemoryPath(s,2,0).kind,'ignored','cannot skip a cell');
assert.equal(moveMemoryPath(s,1,0).kind,'step');
assert.equal(moveMemoryPath(s,-1,0).kind,'step','can backtrack with a safe step');
assert.equal(moveMemoryPath(s,0,-1).kind,'fall');
eq(s.tries,MEMORY_TRIES-1);
recoverMemoryFall(s); eq(memoryPosition(s),memoryStart);

function cross(s,path,end){
  beginMemoryCrossing(s);
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i], [a,b]=path[i-1];
    const action=moveMemoryPath(s,x-a,y-b);
    eq(action.cell,path[i]);
    eq(action.kind,i===path.length-1 ? end : 'step');
  }
}
for(let i=0;i<4;i++){
  assert.equal(s.stage,i);
  if(i===2){
    beginMemoryCrossing(s);
    assert.equal(moveMemoryPath(s,1,0).kind,'fall');
    recoverMemoryFall(s); eq(memoryPosition(s),memoryRefuges[1]);
  }
  cross(s,MEMORY_ROUTES[i],i===3?'altar':'refuge');
}
eq(memoryPosition(s),memoryAltar); eq(s.tries,1);
assert.equal(moveMemoryPath(s,0,1).kind,'ignored','altar remains available');

const exhausted=newMemoryPath();
for(let i=0;i<3;i++){
  beginMemoryCrossing(exhausted);
  assert.equal(moveMemoryPath(exhausted,0,-1).kind,i<2?'fall':'lost');
  recoverMemoryFall(exhausted);
}
eq(exhausted.tries,0); eq(exhausted.phase,'lost');
console.log('Dark Forest memory path: route length, adjacency, preview lock, no skipping, shared three tries, four stages, three refuges, stage restart and altar.');
