import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const size = 384;
const path = fileURLToPath(new URL('../public/assets/characters/npcs/npc-priest-idle.webp', import.meta.url));
const art = sharp(path);
const { width, height, hasAlpha } = await art.metadata();
assert.deepEqual({ width, height, hasAlpha }, { width: size * 2, height: size, hasAlpha: true });

const frames = [];
for (let frame = 0; frame < 2; frame++) {
  const pixels = await art.clone().extract({ left: frame * size, top: 0, width: size, height: size }).raw().toBuffer();
  assert.equal(pixels[3], 0);
  assert.equal(pixels.at(-1), 0);
  let minX = size, maxX = -1, maxY = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (pixels[(y * size + x) * 4 + 3] < 128) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      maxY = y;
    }
  }
  assert.ok(Math.abs((minX + maxX) / 2 - size / 2) <= 3, 'centered stationary pose');
  assert.ok(Math.abs(maxY - size * 0.94) <= 3, 'feet align at 94%');
  frames.push(pixels);
}
assert.ok(!frames[0].equals(frames[1]), 'blink is a distinct pose');
console.log('Church priest: authentic transparent poses with aligned feet and distinct blink.');
