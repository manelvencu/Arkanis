import assert from 'node:assert/strict';
import {FOREST_FOODS,FOREST_FOOD_NAMES,claimForestFood,getDarkForestProgress,guardianCanOpenCave} from '../src/darkForestProgress.ts';
import {getCollectedFragmentCount,seedPriorFragmentsForDevJump,obtainDarkForestFragment,getVillageProgress,resetVillageProgress} from '../src/villageProgress.ts';
import {activateSaveTotem,getActiveSaveTotem,restartAdventureAtSaveTotem} from '../src/adventureSaveTotem.ts';
import {claimCoins,getCoinBalance} from '../src/coinWallet.ts';

resetVillageProgress();
seedPriorFragmentsForDevJump(5);
assert.equal(getCollectedFragmentCount(),5,'Forest shortcut grants only the prior five chapters');
assert.equal(getVillageProgress().darkForestFragmentObtained,false);
activateSaveTotem('dark-forest');
for(const [i,id] of FOREST_FOODS.entries()){
  assert(FOREST_FOOD_NAMES[id]);
  assert.equal(guardianCanOpenCave(),false,`guard must block until offering ${i+1}`);
  assert.equal(claimForestFood(id),true);
  assert.equal(claimForestFood(id),false,'replay must not duplicate food');
}
assert(guardianCanOpenCave());
const forest=getDarkForestProgress();
forest.whip=true;forest.torchUntil=60000;forest.activeMs=4800;forest.collected.add('fruit');
assert.equal(obtainDarkForestFragment(),true);
assert.equal(obtainDarkForestFragment(),false);
assert.equal(getCollectedFragmentCount(),6);
claimCoins('forest:test',24);
assert.equal(restartAdventureAtSaveTotem(),'dark-forest');
assert.equal(getActiveSaveTotem(),'dark-forest');
assert.equal(getCollectedFragmentCount(),5,'unsaved Forest shard rolls back');
assert.equal(getCoinBalance(),0);
assert.deepEqual(getDarkForestProgress(),{foods:new Set(),whip:false,torchUntil:0,activeMs:0,collected:new Set()});
assert(!guardianCanOpenCave());
resetVillageProgress();
assert.equal(getActiveSaveTotem(),undefined);
assert.equal(getCollectedFragmentCount(),0);
console.log('Dark Forest: four unique offerings, chapter six only once, saved five retained, Forest loot and unsaved shard rolled back.');
