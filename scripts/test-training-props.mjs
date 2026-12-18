import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const props = {
  brambles: [425, 274], block: [279, 324], plate: [349, 209],
  gate: [418, 277], 'gate-open': [418, 277], log: [471, 168], arch: [463, 408], waystone: [192, 151],
};
const images = new Map(), hashes = new Set();
for (const [name, [width, height]] of Object.entries(props)) {
  const path = fileURLToPath(new URL('../public/assets/training/ze-' + name + '.webp', import.meta.url));
  const file = await readFile(path);
  const hash = createHash('sha256').update(file).digest('hex');
  assert(!hashes.has(hash), 'Different props should not reuse the same pixels: ' + name);
  hashes.add(hash);
  const metadata = await sharp(file).metadata();
  assert.equal(metadata.hasAlpha, true, 'Expected a true alpha channel: ' + name);
  assert.deepEqual([metadata.width, metadata.height], [width, height], 'Sprite dimensions: ' + name);
  const data = await sharp(file).ensureAlpha().raw().toBuffer();
  const opaque = Array.from({length: width * height}, (_, i) => data[i * 4 + 3] > 128).filter(Boolean).length;
  assert(opaque > width * height * 0.18 && opaque < width * height * 0.99, 'Expected useful visible art and transparent edges: ' + name);
  images.set(name, {data, width, height});
}
const alphaAt = (name, x, y) => {
  const {data, width, height} = images.get(name);
  return data[(Math.floor(y * height) * width + Math.floor(x * width)) * 4 + 3];
};
assert(alphaAt('gate', .5, .76) > 200, 'Closed doors visually block passage');
for (const x of [.36, .5, .64]) {
  for (const y of [.4, .65, .85]) {
    assert(alphaAt('gate-open', x, y) < 8, 'Open gate has a genuinely transparent passage');
  }
}
assert(alphaAt('arch', .5, .68) < 8, 'Arch must expose the passage through it');
console.log('Training props: 8 distinct transparent assets; gate states match dimensions and opening is transparent.');
