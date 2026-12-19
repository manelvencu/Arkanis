import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { getVillageProgress, resetVillageProgress, obtainFireFragment, obtainDesertFragment, obtainSeaFragment, obtainIslandFragment, obtainFrozenFragment, getCollectedFragmentCount, setVillageEnergy } from '../src/villageProgress.ts';
import { jewelHolderTexture } from '../src/jewelHolder.ts';
import { claimCoins, getCoinBalance } from '../src/coinWallet.ts';
import { FROZEN_LANDFALL_START, isFrozenLandfallWalkable } from '../src/frozenMountainsLandfall.ts';
const grants = [obtainFireFragment, obtainDesertFragment, obtainSeaFragment, obtainIslandFragment, obtainFrozenFragment];
const names = ['fire','desert','sea','island','frozen'];
for(let bits=0;bits<32;bits++){
  resetVillageProgress();
  for(let i=0;i<5;i++)if(bits&(1<<i))assert(grants[i]());
  const slots = names.filter((_,i)=>bits&(1<<i));
  assert.equal(getCollectedFragmentCount(),slots.length);
  assert.equal(jewelHolderTexture(),'jewel-holder-'+(slots.join('-')||'empty'));
  if(bits&24)assert(existsSync('public/assets/story/holder-'+slots.join('-')+'.webp'));
}
resetVillageProgress();
obtainFireFragment(); obtainDesertFragment(); obtainSeaFragment(); claimCoins('island:fixture',9);setVillageEnergy(72);
assert(obtainIslandFragment());assert(!obtainIslandFragment());
assert.equal(getCollectedFragmentCount(),4);assert.equal(getCoinBalance(),9);assert.equal(getVillageProgress().energy,72);
assert(obtainFrozenFragment());assert(!obtainFrozenFragment());
assert.equal(getCollectedFragmentCount(),5);assert.equal(getCoinBalance(),9);assert.equal(getVillageProgress().energy,72);
resetVillageProgress();assert.equal(getCollectedFragmentCount(),0);assert.equal(getCoinBalance(),0);
assert(isFrozenLandfallWalkable(FROZEN_LANDFALL_START.x,FROZEN_LANDFALL_START.y));
assert(!isFrozenLandfallWalkable(1130,1200));assert(!isFrozenLandfallWalkable(1130,100));assert(!isFrozenLandfallWalkable(NaN,100));
console.log('32 holder combinations, canonical five fragments, no duplication or prior progress loss, frozen shore boundary.');
