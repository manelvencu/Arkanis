import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../public/assets/characters/npcs/', import.meta.url));
const hashes = new Set();
for (const direction of ['down', 'right', 'up']) {
  for (const pose of [`idle-${direction}`, `walk-${direction}-01`, `walk-${direction}-02`]) {
    const path = join(root, `npc-boy-explorer-${pose}.png`);
    const file = await readFile(path);
    const hash = createHash('sha256').update(file).digest('hex');
    assert(!hashes.has(hash), `Reused motion pose: ${pose}`);
    hashes.add(hash);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 256);
    assert.equal(info.height, 256);
    let top = 256, feet = -1;
    let left = 256, right = -1;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        if (data[(y * 256 + x) * 4 + 3] < 128) continue;
        top = Math.min(top, y);
        feet = Math.max(feet, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    assert(top >= 15 && top <= 30, `Head alignment: ${pose}`);
    assert(feet >= 238 && feet <= 241, `Foot alignment: ${pose}`);
    assert(left >= 20 && right <= 235 && right - left >= 40, `Transparent side margins: ${pose}`);
  }
}
console.log('Village explorer: 9 distinct transparent walk/idle poses, same scale and baseline.');

const girlHashes = new Set();
const sideBootSpans = {};
for (const direction of ['down', 'right', 'up']) {
  for (const pose of [`idle-${direction}`, `walk-${direction}-01`, `walk-${direction}-02`]) {
    const path = join(root, `npc-girl-villager-${pose}.webp`);
    const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [256, 256, 4], pose);
    const hash = createHash('sha256').update(data).digest('hex');
    assert(!girlHashes.has(hash), `Reused motion pose: ${pose}`);
    girlHashes.add(hash);
    let top = 256, feet = -1, left = 256, right = -1, bootL = 256, bootR = -1;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        if (data[(y * 256 + x) * 4 + 3] < 128) continue;
        top = Math.min(top, y);
        feet = Math.max(feet, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
        if (y >= 213) { bootL = Math.min(bootL, x); bootR = Math.max(bootR, x); }
      }
    }
    assert(top >= 9 && top <= 38, `Head alignment: ${pose}`);
    assert(feet >= 238 && feet <= 241, `Foot alignment: ${pose}`);
    assert(left >= 20 && right <= 235 && right - left >= 38, `Transparent side margins: ${pose}`);
    if (direction === 'right') sideBootSpans[pose] = bootR - bootL;
  }
}
assert.equal(girlHashes.size, 9);
for (const phase of ['01', '02']) {
  assert(sideBootSpans[`walk-right-${phase}`] - sideBootSpans['idle-right'] >= 13,
    `Lateral phase ${phase} must visibly separate the feet rather than slide the idle pose`);
}
console.log('Village girl: 9 distinct painted poses, feet anchored to 94%, both side strides open the stance.');
