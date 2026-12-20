import assert from 'node:assert/strict';
import {
  SPIRIT_ALTAR,SPIRIT_BLOCKS,SPIRIT_REFUGES,SPIRIT_REFUGE_RADIUS,SPIRIT_SPEED,
  advanceSpirit,newSpiritState,spiritCycle,spiritDistance,spiritGallery,spiritCurtainIsThick,spiritWalkable
} from '../src/crocodileSpiritCourse.ts';

for(const stage of [0,1,2]){
  assert.equal(spiritCycle(0,stage).phase,'sleep');
  const end=spiritCycle(0,stage).duration;
  assert.equal(spiritCycle(end+.2,stage).phase,'warning');
  assert.equal(spiritCycle(end+1.3,stage).phase,'awake');
}
const curtain=SPIRIT_BLOCKS.find(b=>b.kind==='curtain');
assert.equal(spiritCurtainIsThick(curtain,0),true);
assert.equal(spiritCurtainIsThick(curtain,2),false);
assert.equal(spiritCurtainIsThick(curtain,5.7),true);
assert.ok(SPIRIT_REFUGES.every(p=>spiritWalkable(p,2)));
const caught=newSpiritState();
caught.x=668;caught.y=620;caught.safe=1;caught.clock=6.4; // still on the same wide stone
assert.equal(advanceSpirit(caught,.03,1,0),'move');
caught.x=697;caught.y=650;
assert.equal(advanceSpirit(caught,.03,0,0),'stay','a stationary player outside a refuge is not detected');
assert.equal(advanceSpirit(caught,.03,1,0),'caught');
assert.deepEqual({x:caught.x,y:caught.y},SPIRIT_REFUGES[1],'returns to latest refuge, not entrance');
assert.equal(caught.safe,1);

const route=[
  [{x:365,y:595},{x:490,y:595}],
  [{x:755,y:750},{x:905,y:750}],
  [{x:1145,y:616},{x:1310,y:616}],
  [],[],[],
  [{x:2745,y:593},{x:2868,y:593}],
  [{x:3155,y:762},{x:3296,y:762}],
  [{x:3554,y:593},{x:3694,y:593}],
  [{x:3940,y:755},{x:4090,y:755}],
  []
];
const step=1/60,state=newSpiritState();
const waitForSnore=()=>{
  while(spiritCycle(state.clock,state.gallery).offset>.22||spiritCycle(state.clock,state.gallery).phase!=='sleep')advanceSpirit(state,step,0,0);
};
const reach=point=>{
  for(let n=0;n<800&&spiritDistance(state,point)>SPIRIT_SPEED*step*1.1;n++)
    advanceSpirit(state,step,point.x-state.x,point.y-state.y);
  assert.ok(spiritDistance(state,point)<SPIRIT_SPEED*step*1.1,'reachable '+JSON.stringify(point)+' from '+JSON.stringify(state));
};
for(let i=0;i<route.length;i++){
  waitForSnore();
  if(i>=3&&i<=5)for(let f=0;f<65;f++)advanceSpirit(state,step,0,0);
  for(const p of route[i])reach(p);
  reach(SPIRIT_REFUGES[i+1]??SPIRIT_ALTAR);
  assert.equal(state.safe,Math.min(i+1,SPIRIT_REFUGES.length-1));
  assert.equal(state.rescues,0,'fair path for gallery '+spiritGallery(state.x));
}
assert.ok(spiritDistance(state,SPIRIT_ALTAR)<SPIRIT_REFUGE_RADIUS);
console.log('Spirit course: three visual phases, timed curtains, stillness and safe refuges, detection at latest refuge, full 4.4k traversal.');
