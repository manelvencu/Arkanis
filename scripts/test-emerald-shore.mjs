import assert from 'node:assert/strict';
import {
  EMERALD_WORLD_WIDTH, EMERALD_WORLD_HEIGHT, SHORE_START, HATCHET, MAST, OAR, RAFT_SITE,
  SHORE_PALMS, SHORE_BUSHES, SHORE_DOCK_RADIUS, SHORE_LOG_HALF_H, SHORE_LOG_HALF_W,
  shoreGround, shoreBlocked, shoreDistance, shoreObstacles, shoreLogsDelivered, shoreRaftPhase,
  frondSpot, findClearShoreLogSpot, canMoveShoreLog, chopShorePalm, deliverShoreLog,
  collectShoreSupply, newEmeraldShore, buildShoreRaft
} from '../src/emeraldShore.ts';
import { resetVillageProgress,getVillageProgress } from '../src/villageProgress.ts';
import { claimCoins,getCoinBalance } from '../src/coinWallet.ts';
assert.equal(EMERALD_WORLD_WIDTH,5120);
assert.equal(EMERALD_WORLD_HEIGHT,3840);
assert(shoreGround(SHORE_START));
for(const p of [{x:1800,y:3650},{x:1200,y:2900},{x:350,y:2484},{x:40,y:3850}])assert(!shoreGround(p),'no water or edge walking');
const run=newEmeraldShore();
assert.equal(chopShorePalm(run,0),0);
assert(collectShoreSupply(run,'hatchet'));
assert(!collectShoreSupply(run,'hatchet'));
assert.equal(buildShoreRaft(run),undefined);

const directions=[[1,0],[-1,0],[0,1],[0,-1]];
function logPath(i){
  const grid=8, start=run.palms[i].log, obstacles=shoreObstacles(run);
  const queue=[{p:start,prev:-1,d:[]}],seen=new Set([String([start.x,start.y])]);
  let exit=-1;
  for(let n=0;n<queue.length;n++){
    const {p}=queue[n];
    if(shoreDistance(p,RAFT_SITE)<SHORE_DOCK_RADIUS-8){exit=n;break;}
    for(const [x,y] of directions) {
      const q={x:p.x+x*grid,y:p.y+y*grid}, k=String([q.x,q.y]);
      const stand={x:p.x-x*(SHORE_LOG_HALF_W+8),y:p.y-y*(SHORE_LOG_HALF_H+8)};
      if(seen.has(k)||!canMoveShoreLog(run,i,q,obstacles)||!shoreGround(stand)||shoreBlocked(stand,obstacles))continue;
      seen.add(k);
      queue.push({p:q,prev:n,d:[x,y]});
    }
  }
  assert(exit>=0,'log '+i+' has a pushing route to dock');
  const route=[];
  for(let n=exit;queue[n].prev>=0;n=queue[n].prev)route.unshift(queue[n]);
  return route;
}
const obstacles=shoreObstacles(run);
const open=(x,y)=>shoreGround({x,y})&&!shoreBlocked({x,y},obstacles);
const g=8,key=(x,y)=>`${x},${y}`;
const q=[[SHORE_START.x,SHORE_START.y]], visited=new Set([key(...q[0])]);
for(let i=0;i<q.length;i++){
  const [x,y]=q[i];
  for(const [dx,dy] of directions){
    const a=x+dx*g,b=y+dy*g,k=key(a,b);
    if(!visited.has(k)&&open(a,b)){visited.add(k);q.push([a,b]);}
  }
}
for(const point of [HATCHET,MAST,OAR,RAFT_SITE,...SHORE_BUSHES,...SHORE_PALMS])
  assert(q.some(([x,y])=>Math.hypot(x-point.x,y-point.y)<50),'reachable target '+JSON.stringify(point));

const plans=[];
for(let i=0;i<SHORE_PALMS.length;i++){
  assert(shoreGround(frondSpot(i)));
  assert(!collectShoreSupply(run,'fronds',i));
  assert.equal(chopShorePalm(run,i),1);
  assert.equal(chopShorePalm(run,i),2);
  assert.equal(chopShorePalm(run,i),3);
  assert.equal(chopShorePalm(run,i),0);
  assert(run.palms[i].log);
  assert(canMoveShoreLog(run,i,run.palms[i].log));
  assert(findClearShoreLogSpot(run,i));
  assert(collectShoreSupply(run,'fronds',i));
  assert(!collectShoreSupply(run,'fronds',i));
  assert(!deliverShoreLog(run,i),'no remote delivery');
  const route=logPath(i);
  const sections=[];
  for(const {d,p} of route){
    const prev=sections.at(-1);
    if(prev&&String(prev.d)===String(d)) { prev.end=p; prev.count+=1; }
    else sections.push({d,end:p,count:1});
  }
  plans.push({i,start:run.palms[i].log,sections});
  for(const {p} of route)run.palms[i].log=p;
  assert(deliverShoreLog(run,i));
  assert(!deliverShoreLog(run,i));
  assert.equal(shoreRaftPhase(run),Math.min(3,i+1));
}
assert.equal(shoreLogsDelivered(run),4);
assert.equal(buildShoreRaft(run),undefined);
for(let i=0;i<3;i++){assert(collectShoreSupply(run,'fiber',i));assert(!collectShoreSupply(run,'fiber',i));}
assert.equal(buildShoreRaft(run),'tie');
assert.equal(shoreRaftPhase(run),4);
assert.equal(buildShoreRaft(run),undefined);
assert(collectShoreSupply(run,'mast'));
assert(collectShoreSupply(run,'oar'));
assert.equal(buildShoreRaft(run),'rig');
assert.equal(shoreRaftPhase(run),5);
assert.equal(buildShoreRaft(run),'sail');
assert.equal(shoreRaftPhase(run),6);
assert.equal(buildShoreRaft(run),undefined);
resetVillageProgress();
claimCoins('test:emerald-shore',24);
const progress=getVillageProgress();
progress.fireFragmentObtained=true;
progress.desertFragmentObtained=true;
progress.emeraldShore=run;
assert.equal(progress.energy,100);
assert.equal(getCoinBalance(),24);
assert(progress.fireFragmentObtained&&progress.desertFragmentObtained);
assert(getVillageProgress().emeraldShore.complete);
resetVillageProgress();
assert.equal(getVillageProgress().emeraldShore,undefined);
console.log('Shore: dry targets, four legal push paths, three hits, unique pickups, all raft phases, carried state and restart passed.');
if(process.argv.includes('--routes'))console.log(JSON.stringify(plans));
