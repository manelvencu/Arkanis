import assert from 'node:assert/strict';
import {
  createGuardianState, stepGuardian, isGuardianTerritory, OBSIDIAN_GUARDIAN_STATIONS
} from '../src/fireLandsGuardianBehavior.ts';
import { isFireLavaCrack, FIRE_CACHES } from '../src/fireLandsAdventure.ts';
import { FIRE_LANDS_ART_SCALE as scale, isFireLandsWalkable } from '../src/fireLandsNavigation.ts';

const safe = p => isFireLandsWalkable(p.x * scale, p.y * scale) && !isFireLavaCrack(p.x, p.y);
const run = (state, player, frames, targetIsSafe = false) => {
  let hits = 0;
  let movement = 0;
  for (let frame = 0; frame < frames; frame++) {
    const { x, y } = state;
    if (stepGuardian(state, player, 16, safe, targetIsSafe)) hits++;
    assert(isGuardianTerritory(state, state.station), state.station.id + ': station boundary');
    assert(safe(state), state.station.id + ': patrol or pursuit moves onto safe ground only');
    movement += Math.hypot(state.x - x, state.y - y);
  }
  return { hits, movement };
};

assert.deepEqual(OBSIDIAN_GUARDIAN_STATIONS.map(s => s.id), ['quarry', 'watch', 'crossroads', 'portal'],
  'one guardian on each of the four intermediate islands and none in the village or volcano');
for (const station of OBSIDIAN_GUARDIAN_STATIONS) {
  const title = station.id + ': ';
  for (const cache of FIRE_CACHES) assert(!isGuardianTerritory(cache, station), title+'caches stay safe');
  for (const [index, point] of station.patrol.entries()) {
    const next = station.patrol[(index+1)%station.patrol.length];
    for (let i=0;i<=100;i++) {
      const probe = {x:point.x+(next.x-point.x)*i/100, y:point.y+(next.y-point.y)*i/100};
      assert(safe(probe), title+'the full patrol segment is on safe ground, not only the waypoints');
    }
  }

  const far = { x: station.territory.west - 1, y: station.patrol[0].y };
  const guardian = createGuardianState(station);
  const patrol = run(guardian, far, 600);
  assert.equal(patrol.hits, 0);
  assert(patrol.movement > 120, title+'travels a visibly animated loop while undisturbed');

  const chase = createGuardianState(station);
  const near = station.patrol[1];
  let firstHit = 0;
  for (let i=0;i<55 && !firstHit;i++) firstHit = run(chase, near, 1).hits;
  assert.equal(chase.mode, 'chase');
  assert.equal(firstHit, 1, title+'contact after beginning a chase');
  assert(chase.stride > 0, title+'animated stride, rather than a fully static frame');
  assert.equal(run(chase, near, 90).hits, 0, title+'hit cooldown holds for 1.44 seconds');
  assert.equal(run(chase, far, 1).hits, 0);
  assert.equal(chase.mode, 'return', title+'leaving the territory ends the chase immediately');
  assert.equal(run(chase, far, 240).hits, 0);
  assert.equal(chase.mode, 'patrol');
  assert.equal(chase.trail.length, 0);

  const protectedHero = createGuardianState(station);
  assert.equal(run(protectedHero, near, 100, true).hits, 0, title+'a protected character is ignored');
  assert.equal(protectedHero.mode, 'patrol');
  const tired = createGuardianState(station);
  run(tired, near, 210);
  assert(tired.mode !== 'chase', title+'stationary player can still wait out the limited chase');

  const reset = createGuardianState(station);
  assert.equal(reset.x, station.patrol[0].x);
  assert.equal(reset.y, station.patrol[0].y);
  assert.equal(reset.mode, 'patrol');
}
console.log('Fire Lands guardians: four independent safe animated patrols, chase and escape verified, no village/volcano sentries.');

// Forge wave: facing matters, rock stops it, and stagger never removes a guard.
const { repelGuardian } = await import('../src/fireLandsGuardianBehavior.ts');
const sentry = createGuardianState(OBSIDIAN_GUARDIAN_STATIONS[0]);
const caster = { x: sentry.x - 7, y: sentry.y };
assert(!repelGuardian(sentry,caster,{x:-1,y:0},()=>true));
assert(!repelGuardian(sentry,caster,{x:1,y:0},point=>point.x>caster.x+5));
assert(repelGuardian(sentry,caster,{x:1,y:0},()=>true));
for(let i=0;i<20;i++) assert(!stepGuardian(sentry,caster,50,()=>true),'stagger suppresses contact');
assert(sentry.x > caster.x + 30);
assert.equal(sentry.station,OBSIDIAN_GUARDIAN_STATIONS[0]);
const stop = sentry.x + 2;
assert(repelGuardian(sentry,{x:sentry.x-8,y:sentry.y},{x:1,y:0},point=>point.x<=stop));
for(let i=0;i<6;i++) stepGuardian(sentry,caster,50,point=>point.x<=stop);
assert(sentry.x <= stop,'cannot be pushed into the edge or lava');
for(let i=0;i<120;i++) stepGuardian(sentry,{x:-500,y:-500},50,()=>true);
assert.equal(sentry.mode,'patrol','sentry resumes its original patrol');
