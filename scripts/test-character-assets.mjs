import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { getCharacterAssets, getCharacterPlatformAssets } from '../src/characterAssets.ts';

const ids = ['tiana', 'lupe', 'manel', 'cintia'];
const assetPath = path => fileURLToPath(new URL('../public/' + path.slice(2), import.meta.url));

for (const id of ids) {
  const outdoors = getCharacterAssets(id);
  assert.equal(Object.keys(outdoors).length, 9);
  assert.equal(new Set(Object.values(outdoors)).size, 9);
  for (const path of Object.values(outdoors)) {
    assert.ok((await sharp(assetPath(path)).metadata()).hasAlpha, path);
  }
  if (id === 'manel' || id === 'cintia') {
    const portrait = await sharp(assetPath(`./assets/characters/${id}/portrait.webp`)).metadata();
    assert.equal(portrait.width, 256);
    assert.equal(portrait.height, 256);
    assert.ok(portrait.hasAlpha);
  }

  const platform = getCharacterPlatformAssets(id);
  assert.equal(Object.keys(platform).length, 7);
  for (const path of Object.values(platform)) {
    const p = assetPath(path);
    const { data: pixels, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 384, path);
    assert.equal(info.height, 384, path);
    assert.equal(pixels[3], 0, path + ' alpha background');
    assert.equal(pixels.at(-1), 0, path + ' alpha background');
    let opaque = 0;
    for (let i = 3; i < pixels.length; i += 4) opaque += +(pixels[i] >= 128);
    assert.ok(opaque > 3000 && opaque < 85000, path + ' alpha silhouette');
  }
  const jumpRise = await readFile(assetPath(platform['jump-rise']));
  const jumpFall = await readFile(assetPath(platform['jump-fall']));
  assert.ok(!jumpRise.equals(jumpFall), id + ' jump poses differ');
  const push1 = await readFile(assetPath(platform['push-01']));
  const push2 = await readFile(assetPath(platform['push-02']));
  assert.ok(!push1.equals(push2), id + ' push phases differ');
  console.log(`✔ ${id}: 9 poses cenitales y 7 laterales; transparencia verificada`);
}
