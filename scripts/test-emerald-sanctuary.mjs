import assert from 'node:assert/strict';
import {
  isSanctuaryCellWalkable,isSanctuaryWalkable,SANCTUARY_MAP,SANCTUARY_POINTS,sanctuaryPoint
} from '../src/emeraldSanctuary.ts';
import {
  emeraldMosaicScramble,mosaicNeighbors,mosaicSlide,mosaicSlotAtDirection,mosaicSolved,MOSAIC_BLANK,MOSAIC_GOAL
} from '../src/emeraldMosaic.ts';

assert(SANCTUARY_MAP.every(row=>row.length===23));
assert.equal(SANCTUARY_MAP.length,13);
const points=SANCTUARY_POINTS;
const motions=[[1,0],[-1,0],[0,1],[0,-1]];
const seen=new Set([points.S.column+':'+points.S.row]);
const queue=[[points.S.column,points.S.row]];
for(let i=0;i<queue.length;i++){
  const [col,row]=queue[i];
  for(const [dx,dy] of motions){
    const c=col+dx,r=row+dy,key=c+':'+r;
    if(seen.has(key)||!isSanctuaryCellWalkable(c,r))continue;
    seen.add(key);queue.push([c,r]);
  }
}
for(const p of [points.A,points.E,{column:13,row:9},{column:20,row:7},{column:2,row:6}])
  assert(seen.has(p.column+':'+p.row),'guest, altar and threshold accessible');
for(const c of [4,5,6,7,8]){
  const p=sanctuaryPoint(11,c);
  assert(isSanctuaryWalkable(p.x,p.y),'central causeway visible and traversable');
}
const water=sanctuaryPoint(7,8);
assert.equal(isSanctuaryWalkable(water.x,water.y),false);
assert.equal(isSanctuaryWalkable(points.S.x,points.S.y),true);

const {state,undo}=emeraldMosaicScramble();
assert(!mosaicSolved(state));
assert.deepEqual(state,emeraldMosaicScramble().state);
assert.equal(new Set(state.slots).size,16);
assert.deepEqual([...state.slots].sort((a,b)=>a-b),[...MOSAIC_GOAL].sort((a,b)=>a-b));
assert.equal(undo.length,26);
const distance=state.slots.reduce((sum,t,i)=>sum+(t===MOSAIC_BLANK?0:Math.abs(t%4-i%4)+Math.abs((t>>2)-(i>>2))),0);
assert(distance>=12&&distance<=22,'medium opening difficulty');
const before=structuredClone(state);
const blank=state.slots.indexOf(MOSAIC_BLANK);
const blocked=state.slots.findIndex((t,i)=>t!==MOSAIC_BLANK&&!mosaicNeighbors(blank).includes(i));
assert.equal(mosaicSlide(state,blocked),undefined);
assert.equal(mosaicSlide(state,-1),undefined);
assert.equal(mosaicSlide(state,blank),undefined);
assert.deepEqual(state,before);
assert.equal(mosaicSlotAtDirection(state,'left'),undefined,'arrows cannot wrap edges');
assert.equal(mosaicSlotAtDirection(state,'up'),undefined,'arrows cannot go above top edge');
assert.equal(mosaicSlotAtDirection(state,'right'),1);
assert.equal(mosaicSlotAtDirection(state,'down'),4);
for(const [i,tile] of undo.entries()){
  const move=mosaicSlide(state,tile);
  assert(move,'inverse shuffle step '+i+' legal');
  assert.equal(state.moves,i+1);
}
assert(mosaicSolved(state));
assert.deepEqual(state.slots,MOSAIC_GOAL);
assert.equal(mosaicSlide(state,14),undefined,'solved board does not accidentally move');
console.log(`Santuario: ${seen.size} casillas conectadas, altar y guardianes accesibles; mural 4×4, distancia Manhattan ${distance}, solución legal de ${undo.length} movimientos.`);
