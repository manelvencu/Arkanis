import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { getCharacterTrainingActionAssets } from '../src/characterAssets.ts';

for (const id of ['manel', 'cintia', 'lupe', 'tiana']) {
  const assets = getCharacterTrainingActionAssets(id);
  assert.equal(Object.keys(assets).length, 9);
  const frames = new Map();
  for (const [pose, path] of Object.entries(assets)) {
    const file = fileURLToPath(new URL('../public/' + path.slice(2), import.meta.url));
    assert.equal((await sharp(file).metadata()).hasAlpha, true, pose);
    const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [384, 384, 4], pose);
    let extent = -1;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 128) continue;
      opaque++;
      extent = Math.floor((i - 3) / (384 * 4));
    }
    assert.equal(data[3], 0, pose);
    assert.equal(data.at(-1), 0, pose);
    assert.ok(opaque > 8000 && opaque < 90000, pose);
    assert.ok(Math.abs(extent - 360) <= 3, pose + ' feet align at 94%');
    frames.set(pose, data);
  }
  for (const direction of ['down', 'up', 'side']) {
    assert.ok(!frames.get('push-' + direction + '-01').equals(frames.get('push-' + direction + '-02')));
    assert.ok(!frames.get('jump-' + direction).equals(frames.get('push-' + direction + '-01')));
  }
  console.log(`✔ ${id}: jump and two push phases in three directions, grounded and transparent`);
}
