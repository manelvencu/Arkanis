import assert from 'node:assert/strict';
import {
  createVolcanoState, advanceVolcano, volcanoVentState, VOLCANO_VENTS,
  VOLCANO_GATE, VOLCANO_CRATE, VOLCANO_JEWEL, VOLCANO_CHECKPOINTS
} from '../src/fireVolcanoCourse.ts';

const tick = (s, n, axis = 0, jump = false) => {
  for (let i = 0; i < n; i++) advanceVolcano(s, 1 / 60, axis, jump && i === 0);
};

for (const vent of VOLCANO_VENTS) {
  const beginning = vent.cycle - vent.offset;
  assert.deepEqual(volcanoVentState(vent, beginning + 0.3), { projectileY: null },
    'no warning or marker state precedes the projectile');
  const initial = volcanoVentState(vent, beginning + 0.85);
  const later = volcanoVentState(vent, beginning + 1.05);
  assert(initial.projectileY !== null && later.projectileY !== null);
  assert.equal(Math.sign(later.projectileY - initial.projectileY), Math.sign(vent.endY - vent.y));
  assert.equal(volcanoVentState(vent, beginning + vent.cycle - 0.05).projectileY, null);
}

const jump = createVolcanoState();
tick(jump, 12, 1, true);
assert(jump.feet < 371 && jump.vy < 0 && !jump.grounded, 'jump rises from the floor');
tick(jump, 38, 0);
assert(jump.grounded && jump.feet === 426, 'jump lands flush with the ground');

const locked = { ...createVolcanoState(), x: VOLCANO_GATE.x - 25, feet: 405 };
tick(locked, 50, 1, true);
assert(locked.x <= VOLCANO_GATE.x - 12 && !locked.gateOpen, 'closed gate cannot be jumped');
const untouchedJewel = { ...createVolcanoState(), x: VOLCANO_JEWEL.x, feet: 383 };
tick(untouchedJewel, 3);
assert.equal(untouchedJewel.completed, false, 'jewel cannot bypass forge gate');

const pushed = {
  ...createVolcanoState(), x: VOLCANO_CRATE.x - 14, feet: 405,
  checkpoint: 1
};
tick(pushed, 20, 1);
assert(pushed.crateX > VOLCANO_CRATE.x + 15 && pushed.pushing);
tick(pushed, 170, 1);
assert(pushed.gateOpen, 'pressing the plate unlocks the gate');

const fall = { ...createVolcanoState(), x: 550, feet: 432, grounded: false, coyote: 0 };
tick(fall, 30);
assert.equal(fall.respawnCount, 1);
assert.equal(fall.x, VOLCANO_CHECKPOINTS[0].x);
assert.equal(fall.hearts, 3);

const hitVent = VOLCANO_VENTS[0];
const hit = {
  ...createVolcanoState(), x: hitVent.x, feet: 404,
  clock: (hitVent.cycle - hitVent.offset) + 0.83, hearts: 1, checkpoint: 1
};
tick(hit, 1);
assert.equal(hit.hitCount, 1);
assert.equal(hit.respawnCount, 1);
assert.equal(hit.x, VOLCANO_CHECKPOINTS[1].x);
assert.equal(hit.hearts, 3);

const course = createVolcanoState();
const jumpStarts = [246, 475, 692, 994, 1254, 1472, 1935, 2172, 2422, 2636, 2900, 3167, 3377];
for (let i = 0; !course.completed && i < 1300; i++) {
  const go = course.grounded && jumpStarts.some(start => course.x >= start - 5 && course.x <= start + 7);
  tick(course, 1, 1, go);
}
assert(course.completed, 'legitimate route must reach the fragment');
assert.equal(course.checkpoint, 2);
assert.equal(course.respawnCount, 0);
assert.equal(course.hitCount, 0);
assert(course.gateOpen && course.hearts === 3);
console.log(`Volcano: jumps, collision, push, gate, unannounced launches, both projectile directions, hit, two checkpoints and flawless route (${course.clock.toFixed(1)} s) passed.`);
