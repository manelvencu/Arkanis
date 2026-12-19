import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  RETURN_START, RETURN_REFUGE, RETURN_LANDING, RETURN_ROUTE, RETURN_MOORING_RANGE,
  RETURN_REEFS, RETURN_VORTICES, RETURN_GALES, RETURN_SHORES, createReturnBoat, createReturnEnemies,
  returnDistance, returnCollision, returnCurrent, returnFloePositions, returnSheltered,
  stepReturnBoat, stepReturnEnemies
} from '../src/islandReturnVoyage.ts';

for(const p of RETURN_ROUTE)assert.equal(returnCollision(p),undefined,'Each suggested waypoint must have open water');
for(const [i,p] of RETURN_ROUTE.entries()){
  if(!i)continue;
  const from=RETURN_ROUTE[i-1];
  for(let f=0;f<=1;f+=.01){
    const toward={x:from.x+(p.x-from.x)*f,y:from.y+(p.y-from.y)*f};
    assert.equal(returnCollision(toward),undefined,'charted passage must not cross a hidden obstacle');
    assert(!RETURN_VORTICES.some(w=>returnDistance(toward,w)<w.core));
  }
}
assert(RETURN_START.x<RETURN_REFUGE.x&&RETURN_REFUGE.x<RETURN_LANDING.x);
assert(RETURN_START.y<RETURN_REFUGE.y&&RETURN_REFUGE.y<RETURN_LANDING.y);
for(const p of [RETURN_START,RETURN_REFUGE,RETURN_LANDING]){
  assert(returnSheltered(p));assert.deepEqual(returnCurrent(p,3,true),{x:0,y:0});
}
for(const rock of RETURN_REEFS)assert.equal(returnCollision(rock),'reef');
for(let frame=0;frame<5000;frame++){
  for(const floe of returnFloePositions(frame/30)){
    const visualMargin=Math.ceil(Math.max(floe.rx*1.35,floe.ry*1.6));
    assert.equal(returnCollision(floe,visualMargin),undefined,'Ice art must keep clear of rocks and shores');
  }
}
for(const shore of RETURN_SHORES)assert.equal(returnCollision(shore),'shore');
assert.equal(returnCollision({x:0,y:0}),'shore');
for(const w of RETURN_VORTICES){
  const b=createReturnBoat(w);
  assert.equal(stepReturnBoat(b,0,0,1/60,0).hurt,'whirlpool');
}
for(const wind of RETURN_GALES){
  const sail=returnCurrent(wind,1,true),row=returnCurrent(wind,1,false);
  assert(Math.hypot(sail.x,sail.y)>Math.hypot(row.x,row.y)*1.5);
}
assert.notDeepEqual(returnFloePositions(0),returnFloePositions(3));
const [f]=returnFloePositions(0);
const b=createReturnBoat({x:f.x-f.rx-22.1,y:f.y});b.vx=240;
assert.equal(stepReturnBoat(b,1,0,1/60,0).hurt,'ice');
assert(b.x<=f.x-f.rx-22);
const rock=RETURN_REEFS[3], near=createReturnBoat({x:rock.x-rock.rx-25.1,y:rock.y});
near.vx=250;
assert.equal(stepReturnBoat(near,1,0,1/60,0).hurt,'reef');
const enemy=createReturnEnemies();
const target={x:enemy[0].x+36,y:enemy[0].y+1};
assert(stepReturnEnemies(enemy,target,1,1/60));assert(enemy[0].chase);
assert(!stepReturnEnemies(enemy,target,1,1/60),'bite cooldown');
stepReturnEnemies(enemy,RETURN_REFUGE,1,1/60);assert(!enemy.some(e=>e.chase));
assert(existsSync(new URL('../public/assets/world/island-return/frozen-coast.webp',import.meta.url)));

for(const rowing of [false,true]){
  const boat=createReturnBoat(),serpents=createReturnEnemies();
  let time=0,ix=1,lastHit=-Infinity,energy=100,enteredRefuge=false,floesTouched=0;
  while(time<40&&ix<RETURN_ROUTE.length){
    const p=RETURN_ROUTE[ix],dx=p.x-boat.x,dy=p.y-boat.y;
    if(Math.hypot(dx,dy)<35){ix++;continue;}
    const direction=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4;
    boat.sail=!(rowing||ix>=10);
    const step=stepReturnBoat(boat,Math.round(Math.cos(direction)),Math.round(Math.sin(direction)),1/60,time);
    const bite=stepReturnEnemies(serpents,boat,time,1/60);
    if(step.hurt==='ice')floesTouched++;
    if((step.hurt||bite)&&time-lastHit>1.3){energy-=step.hurt==='reef'?10:step.hurt==='whirlpool'?18:step.hurt==='ice'?12:16;lastHit=time;}
    if(returnDistance(boat,RETURN_REFUGE)<RETURN_MOORING_RANGE)enteredRefuge=true;
    time+=1/60;
  }
  assert(enteredRefuge&&returnDistance(boat,RETURN_LANDING)<RETURN_MOORING_RANGE);
  assert(energy>0&&time<30);
  console.log(`Cruce NO→SE ${rowing?'a remo':'con vela y remo'}: ${time.toFixed(1)} s, energía ${energy} %, ice contacts ${floesTouched}`);
}
console.log('Boyas, dos recorridos, refugio, viento, arrecifes, tres remolinos, serpientes, hielo y costa: OK');
