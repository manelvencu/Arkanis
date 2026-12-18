import assert from 'node:assert/strict';
import {
  TRAINING_SKILLS, DEXTERITY_MARKERS, TRAINING_BRAMBLES, TRAINING_LOG,
  TRAINING_JUMP_MS, TRAINING_JUMP_SPEED, TRAINING_LOG_CLEARANCE,
  TRAINING_COINS, TRAINING_POTS, advanceDexterity, canExitTraining, clearedTrainingLog,
  insideTrainingRect, trainingJumpHeight
} from '../src/trainingTrialLayout.ts';

let progress = 0;
assert.equal(advanceDexterity(DEXTERITY_MARKERS.at(-1), progress), 0);
for (const marker of DEXTERITY_MARKERS) {
  const prior = progress;
  progress = advanceDexterity(marker, progress);
  assert.equal(progress, prior + 1);
}
assert.equal(advanceDexterity({x: 900, y: 200}, 4), 0);
assert.equal(advanceDexterity({x: 900, y: 200}, progress), DEXTERITY_MARKERS.length);
// Each adjacent waypoint corridor lies across harmless, traversable ground.
for (let index = 1; index < DEXTERITY_MARKERS.length; index++) {
  const a = DEXTERITY_MARKERS[index - 1], b = DEXTERITY_MARKERS[index];
  for (let t = 0; t <= 1; t += 0.05) {
    const point = {x:a.x + (b.x-a.x)*t, y:a.y+(b.y-a.y)*t};
    assert(!TRAINING_BRAMBLES.some(bramble => insideTrainingRect(point,
      {x:bramble.x - 25.5, y:bramble.y - 12, w:51, h:24}, 4)),
      `zigzag leg ${index} runs into brambles`);
  }
}
assert.equal(trainingJumpHeight(0), 0);
assert(trainingJumpHeight(TRAINING_JUMP_MS) < .001);
assert(trainingJumpHeight(TRAINING_JUMP_MS / 2) > TRAINING_LOG_CLEARANCE);
const start = {x:TRAINING_LOG.x, y:TRAINING_LOG.y + 52};
const finish = {x:start.x, y:start.y - TRAINING_JUMP_SPEED * TRAINING_JUMP_MS / 1000};
assert(clearedTrainingLog(start, finish, true));
assert(clearedTrainingLog(finish, start, true));
assert(!clearedTrainingLog(start, finish, false));
assert(!clearedTrainingLog(start, {...finish, x:TRAINING_LOG.x + 200}, true));
assert(!clearedTrainingLog(start, {...start, y:TRAINING_LOG.y - 2}, true));
assert(!canExitTraining(new Set()));
for (const missing of TRAINING_SKILLS) assert(!canExitTraining(new Set(TRAINING_SKILLS.filter(s => s !== missing))));
assert(canExitTraining(new Set(TRAINING_SKILLS)));
assert.equal(TRAINING_COINS.length + 1, 17);
assert.equal(TRAINING_POTS.length, 10);
console.log('Training: ordered safe zigzag, actual-height log crossing, four mandatory runes and bonus coins.');
