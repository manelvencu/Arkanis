import assert from 'node:assert/strict';
import {
  createBoat, createVoyageProgress, voyageProgressFor, claimSeaSeal, sanctuaryUnlocked, islandUnlocked,
  createSeaEnemies, stepSeaEnemies, sailStep, seaCollision, seaCurrent, nearestSeaSite, distance,
  VOYAGE_LAUNCH, EAST_SEAL, WEST_SEAL, REFUGE, SANCTUARY_MOORING, ISLAND_MOORING, WHIRLPOOLS, VOYAGE_REEFS
} from '../src/emeraldVoyage.ts';

for(const site of [VOYAGE_LAUNCH,EAST_SEAL,WEST_SEAL,REFUGE,SANCTUARY_MOORING,ISLAND_MOORING]){
  assert.equal(seaCollision(site),undefined,'mooring must be navigable at '+JSON.stringify(site));
  assert(nearestSeaSite(site),'each mooring has a direct interaction');
}
for(const rock of VOYAGE_REEFS)assert.equal(seaCollision(rock),'reef');
assert.equal(seaCollision({x:400,y:3350}),'land');
assert.equal(seaCollision({x:-10,y:1800}),'land');
const p=createVoyageProgress();
assert.equal(sanctuaryUnlocked(p),false);
assert.equal(islandUnlocked(false),false);
assert.equal(islandUnlocked(true),true);
assert(claimSeaSeal(p,'east'));assert(!claimSeaSeal(p,'east'));
assert.equal(sanctuaryUnlocked(p),false);
assert.deepEqual(p.checkpoint,EAST_SEAL);
assert(claimSeaSeal(p,'west'));
assert.deepEqual(p.checkpoint,WEST_SEAL);
assert(sanctuaryUnlocked(p));
const session={};
assert.strictEqual(voyageProgressFor(session),voyageProgressFor(session));
assert.notStrictEqual(voyageProgressFor(session),voyageProgressFor({}));

const dt=1/60;
let elapsed=0;
function direct(b,inputX,inputY,n) {
  let damage=[];
  for(let i=0;i<n;i++){
    const step=sailStep(b,inputX,inputY,dt,elapsed+=dt);
    if(step.hurt)damage.push(step.hurt);
  }
  return damage;
}
for(const sail of [true,false]){
  const b={...createBoat({x:2160,y:2530}),sail};
  direct(b,0,-1,240);
  assert(b.y>2330,'direct shortcut must fail in strong current');
  assert(b.y<2530,'must be able to approach the visible current edge');
  const end={...createBoat({x:3840,y:518}),sail};
  direct(end,1,0,240);
  assert(end.x<3990,'final crosswind must prevent direct passage');
  // Open end of the band still leads to the destination.
  const around={...createBoat({x:3840,y:215}),sail};
  direct(around,1,0,180);
  assert(around.x>4120,'calm bypass is traversable');
}
const swirl=WHIRLPOOLS[0];
assert(Math.hypot(...Object.values(seaCurrent({x:swirl.x+95,y:swirl.y},0,true)))
 >Math.hypot(...Object.values(seaCurrent({x:swirl.x+95,y:swirl.y},0,false))));
assert(direct(createBoat({x:swirl.x+20,y:swirl.y}),0,0,1).includes('whirlpool'));
const enemy=createSeaEnemies();
assert(stepSeaEnemies(enemy,{x:enemy[0].x+3,y:enemy[0].y+3},0,dt));
assert.equal(stepSeaEnemies(enemy,{x:enemy[0].x+3,y:enemy[0].y+3},0,dt),false,'bite cooldown');
stepSeaEnemies(enemy,REFUGE,.6,dt);
assert.equal(enemy.some(e=>e.chase),false,'safe harbor breaks a chase');

function followRoute(boat,points) {
  for(const point of points){
    let frame=0;
    for(;frame<720&&distance(boat,point)>42;frame++){
      const dx=point.x-boat.x,dy=point.y-boat.y;
      sailStep(boat,dx,dy,dt,elapsed+=dt);
      assert.equal(seaCollision(boat),undefined);
    }
    assert(frame<720,'cannot reach waypoint '+JSON.stringify(point)+' from '+JSON.stringify(boat));
  }
}
const voyage=createBoat();
followRoute(voyage,[{x:1650,y:3490},{x:2170,y:3490},{x:3010,y:3490},EAST_SEAL]);
assert.equal(nearestSeaSite(voyage).id,'east');
followRoute(voyage,[{x:4045,y:3120},{x:4070,y:2440},{x:3990,y:2050},{x:3310,y:1965},REFUGE]);
assert.equal(nearestSeaSite(voyage).id,'refuge');
followRoute(voyage,[{x:3180,y:1680},{x:2490,y:1570},{x:2015,y:1510},{x:1390,y:1540},{x:1030,y:1605},WEST_SEAL]);
assert.equal(nearestSeaSite(voyage).id,'west');
followRoute(voyage,[{x:535,y:1230},{x:430,y:780},{x:584,y:446},{x:1225,y:344},{x:1910,y:341},{x:2070,y:434},{x:2190,y:742},SANCTUARY_MOORING]);
assert.equal(nearestSeaSite(voyage).id,'sanctuary');
followRoute(voyage,[{x:2860,y:770},{x:3075,y:465},{x:3230,y:224},{x:3760,y:197},{x:4210,y:205},ISLAND_MOORING]);
assert.equal(nearestSeaSite(voyage).id,'island');
console.log('Emerald voyage: all moorings, both compulsory seals, shortcut-blocking currents in both controls, refuge, terrain, vortex, serpent, full route and final fog access validated.');
