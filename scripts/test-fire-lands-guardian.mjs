import assert from 'node:assert/strict';
import {
  createGuardianState, stepGuardian, isGuardianTerritory, OBSIDIAN_GUARDIAN_PATROL
} from '../src/fireLandsGuardianBehavior.ts';
import { damagingFireFissure, FIRE_CACHES, newFireAdventure } from '../src/fireLandsAdventure.ts';
import { FIRE_LANDS_ART_SCALE as scale, isFireLandsWalkable } from '../src/fireLandsNavigation.ts';

const cold = newFireAdventure();
const safe = p => isFireLandsWalkable(p.x * scale, p.y * scale) && !damagingFireFissure(cold, p.x, p.y);
const run = (state, player, frames, targetIsSafe = false) => {
  let hits = 0;
  let movement = 0;
  for (let frame = 0; frame < frames; frame++) {
    const { x, y } = state;
    if (stepGuardian(state, player, 16, safe, targetIsSafe)) hits++;
    assert(isGuardianTerritory(state));
    assert(safe(state));
    movement += Math.hypot(state.x - x, state.y - y);
  }
  return { hits, movement };
};
for (const cache of FIRE_CACHES) assert(!isGuardianTerritory(cache), 'caches stay safe');
for (const point of OBSIDIAN_GUARDIAN_PATROL) assert(safe(point), 'patrol point lies on safe ground');

const far = { x: 900, y: 800 };
const guardian = createGuardianState();
const patrol = run(guardian, far, 600);
assert.equal(patrol.hits, 0);
assert(patrol.movement > 120, 'travels a visibly animated loop while undisturbed');

const chase = createGuardianState();
const near = { x: 1031, y: 788 };
const result = run(chase, near, 50);
assert.equal(chase.mode, 'chase');
assert.equal(result.hits, 1, 'contact after beginning a chase');
assert(chase.stride > 250, 'animated stride, rather than a fully static frame');
assert.equal(run(chase, near, 50).hits, 0, 'hit cooldown holds');
assert.equal(run(chase, far, 1).hits, 0);
assert.equal(chase.mode, 'return', 'leaving the territory ends the chase immediately');
assert.equal(run(chase, far, 240).hits, 0);
assert.equal(chase.mode, 'patrol');

const hint = createGuardianState();
assert.equal(run(hint, near, 100, true).hits, 0, 'a protected character is ignored');
const tired = createGuardianState();
run(tired, near, 210);
assert(tired.mode !== 'chase', 'stationary player can still wait out the limited chase');

console.log('Fire Lands guardian: safe animated patrol, chase, contact cooldown, escape, and reset.');
