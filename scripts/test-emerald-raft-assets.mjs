import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const base = new URL('../public/assets/world/emerald-voyage/raft/', import.meta.url);
const characters = ['manel', 'cintia', 'tiana', 'lupe'];
const poses = ['side', 'southeast', 'down', 'northeast', 'up'];
const kit = ['deck', 'mast', 'sail', 'folded'];
const names = kit.concat(characters.flatMap(id => poses.map(pose => id + '-' + pose)));
const files = await readdir(base);
assert.deepEqual(files.sort(), names.map(name => name + '.webp').sort());

const fingerprints = new Set();
for (const name of names) {
  const path = fileURLToPath(new URL(name + '.webp', base));
  const content = await readFile(path);
  const digest = createHash('sha256').update(content).digest('hex');
  assert.ok(!fingerprints.has(digest), name + ' must not be a duplicated texture');
  fingerprints.add(digest);
  const src = sharp(content);
  const metadata = await src.metadata();
  assert.equal(metadata.format, 'webp', name);
  assert.ok(metadata.hasAlpha, name + ' requires native alpha');
  const { data, info } = await src.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let transparent = 0, opaque = 0, bottom = -1;
  for (let i = channels - 1; i < data.length; i += channels) {
    if (data[i] === 0) transparent += 1;
    if (data[i] > 170) {
      opaque += 1;
      bottom = Math.max(bottom, Math.floor(i / channels / width));
    }
  }
  assert.ok(transparent > width * height * 0.04, name + ': isolated outline');
  assert.ok(opaque > width * height * 0.07, name + ': visible painting');
  if (kit.includes(name)) {
    assert.ok(width >= 24 && height >= 24 && width <= 560 && height <= 380, name + ': bounded tile size');
  } else {
    assert.equal(width, 384, name + ': fixed pose canvas');
    assert.equal(height, 384, name + ': fixed pose canvas');
    assert.ok(bottom >= 355 && bottom <= 361, name + ': boots anchored to deck');
    assert.equal(data[3], 0, name + ': clear corner');
    assert.equal(data.at(-1), 0, name + ': clear corner');
  }
}
console.log('✔ Balsa Esmeralda: 4 capas y 20 poses distintas; alfa, tamaño y anclaje verificados');

